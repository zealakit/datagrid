import type { CellAddress } from "../foundation/index.js";
import type { GridModule } from "../modules/index.js";
import type { GridColumn } from "../view/index.js";
import { resolveAggregate } from "./aggregate.js";

/**
 * Identity of a synthetic row. Equal paths give the identical (interned) object, so `===` works
 * with `Map`/`Set` keys and selection by ID survives re-grouping.
 */
export type GroupRowId = {
  readonly kind: "group" | "footer";
  readonly path: readonly unknown[];
};

export type RowKind = "data" | "group" | "footer";

export type GroupRowInfo<TRowId> = {
  readonly kind: RowKind;
  /** Zero-based nesting depth (top-level groups are 0; data rows sit below their last group). */
  readonly depth: number;
  readonly parentId: TRowId | GroupRowId | null;
  readonly canExpand: boolean;
  readonly expanded: boolean;
  readonly setSize: number;
  readonly posInSet: number;
  /** Group key (group rows only). */
  readonly key?: unknown;
  /** Column the group was made from (group rows only). */
  readonly columnId?: unknown;
  /** Number of data rows below the group (group and footer rows). */
  readonly count?: number;
};

export type GroupingState = {
  readonly grouping: readonly unknown[];
  readonly expanded: ReadonlySet<GroupRowId> | "all";
  readonly footer: boolean;
};

export type GroupingApi<TRowId, TColumnId> = {
  setGrouping(columns: readonly TColumnId[]): void;
  toggleGroupExpanded(groupRowId: GroupRowId): void;
  setGroupExpanded(groupRowId: GroupRowId, expanded: boolean): void;
  expandAll(): void;
  collapseAll(): void;
  isExpanded(groupRowId: GroupRowId): boolean;
  getGrouping(): readonly TColumnId[];
  getRowKind(rowId: TRowId | GroupRowId): RowKind;
  /** Direct children (groups, then data rows) of a group, in display order. */
  getGroupChildren(groupRowId: GroupRowId): readonly (TRowId | GroupRowId)[];
  /** Layout facts for a displayed row (data, group or footer), or `undefined` when not displayed. */
  getRowInfo(rowId: TRowId | GroupRowId): GroupRowInfo<TRowId> | undefined;
  /** The aggregate of a column over a group (or the footer), computed lazily and cached. */
  getAggregate(groupRowId: GroupRowId, columnId: TColumnId): unknown;
  getGroupingState(): GroupingState;
};

export type GroupingOptions<TColumnId> = {
  /** Nesting order of the grouped columns. */
  readonly initial?: readonly TColumnId[];
  /** `true` / `"all"` expands every group; the default is collapsed. */
  readonly defaultExpanded?: boolean | "all";
  /** Add a totals row at the end of the (filtered) rows. `label` fills its first column. */
  readonly footer?: boolean | { readonly label?: unknown };
};

export const GROUPING_MODULE_NAME = "grouping";

/** The object Core stores as the row of a group header or footer. */
type SyntheticRow<TRowId> = {
  readonly __datagridSynthetic: true;
  readonly id: GroupRowId;
  readonly kind: "group" | "footer";
  readonly depth: number;
  readonly key: unknown;
  readonly columnId: unknown;
  readonly leafIds: readonly TRowId[];
  readonly count: number;
};

type Node<TRowId> = {
  readonly id: GroupRowId;
  readonly depth: number;
  readonly key: unknown;
  readonly columnId: unknown;
  readonly parent: Node<TRowId> | null;
  readonly childMap: Map<unknown, Node<TRowId>>;
  readonly children: Node<TRowId>[];
  readonly leaves: TRowId[];
  readonly all: TRowId[];
};

type InternNode = { readonly next: Map<unknown, InternNode>; id?: GroupRowId };

function normalizeKey(value: unknown): unknown {
  return value instanceof Date ? value.getTime() : value;
}

function sameIds<T>(a: readonly T[], b: readonly T[]): boolean {
  return (
    a === b || (a.length === b.length && a.every((value, index) => Object.is(value, b[index])))
  );
}

/**
 * Grouping, aggregation and a footer as a `group`-kind pipeline stage. Group headers and the footer
 * are synthetic rows with interned `GroupRowId`s: Core never passes them to application callbacks,
 * they are never editable, and a paste or cut skips them. Their cells show the group key (in the
 * grouped column) or a lazily computed, cached aggregate; copy writes that displayed text.
 *
 * It cannot be combined with the tree module (both are `group` stages).
 */
export function createGroupingModule<TRow, TRowId, TColumnId>(
  options: GroupingOptions<TColumnId> = {},
): GridModule<TRow, TRowId, TColumnId, GroupingApi<TRowId, TColumnId>, GroupingState> {
  return {
    name: GROUPING_MODULE_NAME,
    init(kernel) {
      const footerOption = options.footer === true || typeof options.footer === "object";
      const footerLabel = typeof options.footer === "object" ? options.footer.label : undefined;
      let grouping: readonly TColumnId[] = Object.freeze([...(options.initial ?? [])]);
      let expanded: ReadonlySet<GroupRowId> | "all" =
        options.defaultExpanded === true || options.defaultExpanded === "all"
          ? "all"
          : new Set<GroupRowId>();
      let version = 0;
      let state: GroupingState = Object.freeze({ grouping, expanded, footer: footerOption });
      const listeners = new Set<() => void>();

      const internRoots = {
        group: { next: new Map() } as InternNode,
        footer: { next: new Map() } as InternNode,
      };
      const rowObjects = new Map<GroupRowId, SyntheticRow<TRowId>>();
      let infoById = new Map<unknown, GroupRowInfo<TRowId>>();
      let allGroupIds: GroupRowId[] = [];
      let childrenOf = new Map<GroupRowId, (TRowId | GroupRowId)[]>();
      let groupsOfRow = new Map<TRowId, GroupRowId[]>();
      // Keyed by the row object (not the ID): a replaced row object must never see the old value.
      let aggregateCache = new WeakMap<SyntheticRow<TRowId>, Map<unknown, unknown>>();
      let pendingTouch = new Map<string, CellAddress<unknown, TColumnId>>();
      type CachedGroupTree = {
        readonly dataVersion: number;
        readonly ids: readonly TRowId[];
        readonly columns: readonly TColumnId[];
        readonly footerOption: boolean;
        readonly roots: readonly Node<TRowId>[];
        readonly allGroupIds: readonly GroupRowId[];
        readonly rowGroups: Map<TRowId, GroupRowId[]>;
        readonly objects: Map<GroupRowId, SyntheticRow<TRowId>>;
        readonly children: Map<GroupRowId, (TRowId | GroupRowId)[]>;
      };
      let cachedTree: CachedGroupTree | null = null;

      function pruneInternNode(node: InternNode, activeIds: ReadonlySet<GroupRowId>): boolean {
        for (const [key, child] of node.next) {
          if (!pruneInternNode(child, activeIds)) {
            node.next.delete(key);
          }
        }

        if (node.id !== undefined && !activeIds.has(node.id)) {
          delete node.id;
        }

        return node.id !== undefined || node.next.size > 0;
      }

      function intern(kind: "group" | "footer", path: readonly unknown[]): GroupRowId {
        let node = internRoots[kind];

        for (const part of path) {
          const key = normalizeKey(part);
          let child = node.next.get(key);

          if (!child) {
            child = { next: new Map() };
            node.next.set(key, child);
          }

          node = child;
        }

        node.id ??= Object.freeze({ kind, path: Object.freeze([...path]) });

        return node.id;
      }

      function isOpen(groupId: GroupRowId): boolean {
        return expanded === "all" || expanded.has(groupId);
      }

      function setModel(next: {
        grouping?: readonly TColumnId[];
        expanded?: typeof expanded;
      }): void {
        grouping = next.grouping ?? grouping;
        expanded = next.expanded ?? expanded;
        version += 1;
        state = Object.freeze({ grouping, expanded, footer: footerOption });
        if (next.grouping !== undefined) {
          aggregateCache = new WeakMap();
          cachedTree = null;
        }

        for (const listener of [...listeners]) {
          listener();
        }

        kernel.invalidateView();
      }

      function isSynthetic(row: unknown): row is SyntheticRow<TRowId> {
        return typeof row === "object" && row !== null && "__datagridSynthetic" in row;
      }

      function aggregateOf(
        row: SyntheticRow<TRowId>,
        column: GridColumn<TRow, TColumnId>,
      ): unknown {
        const fn = resolveAggregate<TRow>(column.aggregate);

        if (!fn) {
          return null;
        }

        let perGroup = aggregateCache.get(row);

        if (!perGroup) {
          perGroup = new Map();
          aggregateCache.set(row, perGroup);
        }

        if (perGroup.has(column.id)) {
          return perGroup.get(column.id);
        }

        const rows = row.leafIds
          .map((rowId) => kernel.getSourceRow(rowId))
          .filter((source): source is TRow => source !== undefined);
        const value = fn(
          rows.map((source) => column.getValue(source)),
          rows,
        );

        perGroup.set(column.id, value);

        return value;
      }

      const api: GroupingApi<TRowId, TColumnId> = {
        setGrouping(columns) {
          if (
            grouping.length === columns.length &&
            grouping.every((id, i) => Object.is(id, columns[i]))
          ) {
            return;
          }

          setModel({ grouping: Object.freeze([...columns]) });
        },
        isExpanded: isOpen,
        setGroupExpanded(groupRowId, open) {
          if (groupRowId.kind !== "group" || isOpen(groupRowId) === open) {
            return;
          }

          const next = new Set<GroupRowId>(expanded === "all" ? allGroupIds : expanded);

          if (open) {
            next.add(groupRowId);
          } else {
            next.delete(groupRowId);
          }

          setModel({ expanded: next });
        },
        toggleGroupExpanded: (groupRowId) => api.setGroupExpanded(groupRowId, !isOpen(groupRowId)),
        expandAll() {
          if (expanded !== "all") {
            setModel({ expanded: "all" });
          }
        },
        collapseAll() {
          if (expanded === "all" || expanded.size > 0) {
            setModel({ expanded: new Set() });
          }
        },
        getGrouping: () => grouping,
        getRowKind(rowId) {
          const info = infoById.get(rowId);

          if (info) {
            return info.kind;
          }

          return typeof rowId === "object" && rowId !== null && "kind" in rowId
            ? ((rowId as GroupRowId).kind as RowKind)
            : "data";
        },
        getGroupChildren: (groupRowId) => childrenOf.get(groupRowId) ?? [],
        getRowInfo: (rowId) => infoById.get(rowId),
        getAggregate(groupRowId, columnId) {
          const row = rowObjects.get(groupRowId);
          const column = kernel.getColumn(columnId);

          return row && column ? aggregateOf(row, column) : undefined;
        },
        getGroupingState: () => state,
      };

      function touchAggregates(groupIds: Iterable<GroupRowId>, columnId: TColumnId): void {
        for (const groupId of groupIds) {
          const current = rowObjects.get(groupId);

          if (current) {
            aggregateCache.get(current)?.delete(columnId);
          }

          pendingTouch.set(
            `${String(groupId.kind)}:${groupId.path.map(String).join("\u0000")}:${String(columnId)}`,
            {
              rowId: groupId,
              columnId,
            },
          );
        }
      }

      function flushTouches(): void {
        if (pendingTouch.size === 0) {
          return;
        }

        const cells = [...pendingTouch.values()].filter(
          (cell) => kernel.getNavigationOrder().getRowIndex(cell.rowId as TRowId) >= 0,
        );

        pendingTouch = new Map();

        if (cells.length > 0) {
          kernel.touchDataCells(
            cells.map((cell) => ({ cell: cell as CellAddress<TRowId, TColumnId> })),
          );
        }
      }

      return {
        api,
        getState: () => state,
        subscribe(listener) {
          listeners.add(listener);

          return () => listeners.delete(listener);
        },
        deriveView: {
          stage: "group",
          version: () => version,
          // Membership depends only on the grouped columns; aggregates are invalidated separately.
          readsColumns: () => new Set(grouping),
          synthetic: {
            isRow: (row) => isSynthetic(row),
            idOf: (row) => (row as unknown as SyntheticRow<TRowId>).id as unknown as TRowId,
            getRow: (rowId) =>
              rowObjects.get(rowId as unknown as GroupRowId) as unknown as TRow | undefined,
          },
          wrapColumn(column) {
            return {
              ...column,
              getValue(row) {
                if (!isSynthetic(row)) {
                  return column.getValue(row);
                }

                const synthetic = row as SyntheticRow<TRowId>;

                if (synthetic.kind === "group") {
                  const target = grouping[synthetic.depth];

                  return Object.is(target, column.id)
                    ? synthetic.key
                    : aggregateOf(synthetic, column as unknown as GridColumn<TRow, TColumnId>);
                }

                if (
                  footerLabel !== undefined &&
                  Object.is(kernel.getNavigationOrder().columnIds[0], column.id)
                ) {
                  return footerLabel;
                }

                return aggregateOf(synthetic, column as unknown as GridColumn<TRow, TColumnId>);
              },
            };
          },
          onRowsReplaced(rowIds) {
            // Replaced data rows change their ancestors' aggregates; cells are touched after the
            // new view is applied.
            for (const rowId of rowIds) {
              const groups = groupsOfRow.get(rowId);

              if (groups) {
                for (const column of kernel.getColumns()) {
                  if (column.aggregate !== undefined) {
                    touchAggregates(groups, column.id);
                  }
                }
              }
            }
          },
          afterCommit: flushTouches,
          onDataChanged(cells) {
            for (const cell of cells) {
              const groups = groupsOfRow.get(cell.rowId as TRowId);
              const column = kernel.getColumn(cell.columnId as TColumnId);

              if (groups && column?.aggregate !== undefined) {
                touchAggregates(groups, column.id);
              }
            }

            flushTouches();
          },
          apply(ids, ctx) {
            const columns = grouping.filter((id) => ctx.getColumn(id as never) !== undefined);
            const dataVersion = kernel.getState().dataVersion;

            if (columns.length === 0 && !footerOption) {
              infoById = new Map();
              childrenOf = new Map();
              groupsOfRow = new Map();
              allGroupIds = [];
              rowObjects.clear();
              cachedTree = null;
              const retained = expanded === "all" ? new Set<GroupRowId>() : expanded;
              pruneInternNode(internRoots.group, retained);
              pruneInternNode(internRoots.footer, new Set());

              return ids;
            }

            if (
              cachedTree !== null &&
              cachedTree.dataVersion === dataVersion &&
              cachedTree.footerOption === footerOption &&
              sameIds(cachedTree.columns, columns) &&
              (cachedTree.ids === ids || sameIds(cachedTree.ids, ids))
            ) {
              const activeCache = cachedTree;
              const out: unknown[] = [];
              const info = new Map<unknown, GroupRowInfo<TRowId>>();

              function visitCached(node: Node<TRowId>, position: number, size: number): void {
                const open = isOpen(node.id);
                const kids = activeCache.children.get(node.id) ?? [];

                info.set(node.id, {
                  kind: "group",
                  depth: node.depth,
                  parentId: node.parent ? node.parent.id : null,
                  canExpand: kids.length > 0,
                  expanded: open,
                  setSize: size,
                  posInSet: position,
                  key: node.key,
                  columnId: node.columnId,
                  count: node.all.length,
                });
                out.push(node.id);

                if (!open) {
                  return;
                }

                node.children.forEach((child, index) => {
                  visitCached(child, index + 1, node.children.length);
                });
                node.leaves.forEach((rowId, index) => {
                  out.push(rowId);
                  info.set(rowId, {
                    kind: "data",
                    depth: node.depth + 1,
                    parentId: node.id,
                    canExpand: false,
                    expanded: false,
                    setSize: node.leaves.length,
                    posInSet: index + 1,
                  });
                });
              }

              if (columns.length === 0) {
                for (const rowId of ids) {
                  out.push(rowId);
                }
              } else {
                activeCache.roots.forEach((node, index) => {
                  visitCached(node, index + 1, activeCache.roots.length);
                });
              }

              if (footerOption) {
                const footerId = intern("footer", []);

                info.set(footerId, {
                  kind: "footer",
                  depth: 0,
                  parentId: null,
                  canExpand: false,
                  expanded: false,
                  setSize: 1,
                  posInSet: 1,
                  count: ids.length,
                });
                out.push(footerId);
              }

              infoById = info;

              return out as TRowId[];
            }

            aggregateCache = new WeakMap();

            const roots: Node<TRowId>[] = [];
            const rootMap = new Map<unknown, Node<TRowId>>();
            const rowGroups = new Map<TRowId, GroupRowId[]>();
            const nodes: Node<TRowId>[] = [];

            for (const rowId of ids) {
              const row = ctx.getRow(rowId) as TRow;
              const path: unknown[] = [];
              const ancestors: GroupRowId[] = [];
              let parent: Node<TRowId> | null = null;

              for (let depth = 0; depth < columns.length; depth += 1) {
                const column = ctx.getColumn(columns[depth] as never) as GridColumn<
                  TRow,
                  TColumnId
                >;
                const value = (column.group?.value ?? column.getValue)(row);

                path.push(value);

                const map: Map<unknown, Node<TRowId>> = parent ? parent.childMap : rootMap;
                const key = normalizeKey(value);
                let node: Node<TRowId> | undefined = map.get(key);

                if (!node) {
                  node = {
                    id: intern("group", path),
                    depth,
                    key: value,
                    columnId: columns[depth],
                    parent,
                    childMap: new Map(),
                    children: [],
                    leaves: [],
                    all: [],
                  };
                  map.set(key, node);
                  (parent ? parent.children : roots).push(node);
                  nodes.push(node);
                }

                node.all.push(rowId);
                ancestors.push(node.id);
                parent = node;
              }

              parent?.leaves.push(rowId);

              if (footerOption) {
                ancestors.push(intern("footer", []));
              }

              rowGroups.set(rowId, ancestors);
            }

            const out: unknown[] = [];
            const info = new Map<unknown, GroupRowInfo<TRowId>>();
            const children = new Map<GroupRowId, (TRowId | GroupRowId)[]>();
            const objects = new Map<GroupRowId, SyntheticRow<TRowId>>();

            function objectFor(
              id: GroupRowId,
              kind: "group" | "footer",
              depth: number,
              key: unknown,
              columnId: unknown,
              leafIds: readonly TRowId[],
            ): SyntheticRow<TRowId> {
              const previous = rowObjects.get(id);

              if (
                previous &&
                previous.depth === depth &&
                Object.is(previous.key, key) &&
                sameIds(previous.leafIds, leafIds)
              ) {
                return previous;
              }

              return Object.freeze({
                __datagridSynthetic: true as const,
                id,
                kind,
                depth,
                key,
                columnId,
                leafIds,
                count: leafIds.length,
              });
            }

            for (const node of nodes) {
              const kids: (TRowId | GroupRowId)[] = [
                ...node.children.map((child) => child.id),
                ...node.leaves,
              ];

              objects.set(
                node.id,
                objectFor(node.id, "group", node.depth, node.key, node.columnId, node.all),
              );
              children.set(node.id, kids);
            }

            function visit(node: Node<TRowId>, position: number, size: number): void {
              const open = isOpen(node.id);
              const kids = children.get(node.id) ?? [];

              info.set(node.id, {
                kind: "group",
                depth: node.depth,
                parentId: node.parent ? node.parent.id : null,
                canExpand: kids.length > 0,
                expanded: open,
                setSize: size,
                posInSet: position,
                key: node.key,
                columnId: node.columnId,
                count: node.all.length,
              });
              out.push(node.id);

              if (!open) {
                return;
              }

              node.children.forEach((child, index) => {
                visit(child, index + 1, node.children.length);
              });
              node.leaves.forEach((rowId, index) => {
                out.push(rowId);
                info.set(rowId, {
                  kind: "data",
                  depth: node.depth + 1,
                  parentId: node.id,
                  canExpand: false,
                  expanded: false,
                  setSize: node.leaves.length,
                  posInSet: index + 1,
                });
              });
            }

            if (columns.length === 0) {
              for (const rowId of ids) {
                out.push(rowId);
              }
            } else {
              roots.forEach((node, index) => {
                visit(node, index + 1, roots.length);
              });
            }

            if (footerOption) {
              const footerId = intern("footer", []);

              objects.set(footerId, objectFor(footerId, "footer", 0, null, null, ids));
              info.set(footerId, {
                kind: "footer",
                depth: 0,
                parentId: null,
                canExpand: false,
                expanded: false,
                setSize: 1,
                posInSet: 1,
                count: ids.length,
              });
              out.push(footerId);
            }

            rowObjects.clear();
            for (const [id, object] of objects) {
              rowObjects.set(id, object);
            }
            const activeGroupIds = new Set<GroupRowId>(nodes.map((node) => node.id));
            if (expanded !== "all") {
              for (const id of expanded) {
                activeGroupIds.add(id);
              }
            }
            if (footerOption) {
              activeGroupIds.add(intern("footer", []));
            }
            pruneInternNode(internRoots.group, activeGroupIds);
            pruneInternNode(internRoots.footer, activeGroupIds);
            infoById = info;
            childrenOf = children;
            groupsOfRow = rowGroups;
            allGroupIds = nodes.map((node) => node.id);
            cachedTree = {
              dataVersion,
              ids: [...ids],
              columns: [...columns],
              footerOption,
              roots,
              allGroupIds,
              rowGroups,
              objects,
              children,
            };

            return out as TRowId[];
          },
        },
      };
    },
  };
}
