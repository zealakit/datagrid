import type { GridModule } from "../modules/index.js";

export type TreeFilterMode = "keep-ancestors" | "leaf-only";

export type TreeRowInfo<TRowId> = {
  /** Zero-based nesting depth (roots are 0). */
  readonly depth: number;
  readonly parentId: TRowId | null;
  readonly canExpand: boolean;
  readonly expanded: boolean;
  /** Number of visible siblings (including this row), for `aria-setsize`. */
  readonly setSize: number;
  /** One-based position among visible siblings, for `aria-posinset`. */
  readonly posInSet: number;
};

export type TreeState<TRowId> = {
  /** `"all"` or the explicitly expanded row IDs. */
  readonly expanded: ReadonlySet<TRowId> | "all";
  readonly filterMode: TreeFilterMode;
};

export type TreeApi<TRowId> = {
  toggleExpanded(rowId: TRowId): void;
  setExpanded(rowId: TRowId, expanded: boolean): void;
  expandAll(): void;
  collapseAll(): void;
  isExpanded(rowId: TRowId): boolean;
  /** Layout facts for a displayed row, or `undefined` when it is not displayed. */
  getRowInfo(rowId: TRowId): TreeRowInfo<TRowId> | undefined;
  getParentId(rowId: TRowId): TRowId | null;
  getTreeState(): TreeState<TRowId>;
};

export type TreeOptions<TRow, TRowId> = {
  /** Parent pointer of a row (`null`/`undefined` for roots) over a flat row list. */
  readonly getParentId: (row: TRow) => TRowId | null | undefined;
  /** `"all"`, specific IDs, or nothing (default). */
  readonly defaultExpanded?: "all" | readonly TRowId[];
  /**
   * How filtering treats hierarchy: `"keep-ancestors"` (default) also shows the ancestors of
   * matching rows, `"leaf-only"` shows only matches (an orphaned match becomes a root).
   */
  readonly filterMode?: TreeFilterMode;
};

export const TREE_MODULE_NAME = "tree";

export const MAX_TREE_DEPTH = 64;

/**
 * Flattens nested rows (`getSubRows`) into the flat list plus parent pointers the tree module
 * reads. Parents come before their children. Cycles are cut.
 */
export function flattenSubRows<TRow, TRowId>(
  roots: readonly TRow[],
  getSubRows: (row: TRow) => readonly TRow[] | undefined,
  getRowId: (row: TRow, index: number) => TRowId,
): { readonly rows: TRow[]; readonly parentIds: ReadonlyMap<TRowId, TRowId | null> } {
  const rows: TRow[] = [];
  const parentIds = new Map<TRowId, TRowId | null>();
  const seen = new Set<TRow>();
  const stack: Array<{ readonly row: TRow; readonly parent: TRowId | null }> = [];

  for (let i = roots.length - 1; i >= 0; i -= 1) {
    stack.push({ row: roots[i] as TRow, parent: null });
  }

  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      continue;
    }
    const { row, parent } = entry;

    if (seen.has(row)) {
      continue;
    }

    seen.add(row);

    const rowId = getRowId(row, rows.length);

    rows.push(row);
    parentIds.set(rowId, parent);

    const children = getSubRows(row);
    if (children && children.length > 0) {
      for (let i = children.length - 1; i >= 0; i -= 1) {
        stack.push({ row: children[i] as TRow, parent: rowId });
      }
    }
  }

  return { rows, parentIds };
}

/**
 * Tree data as a `group`-kind pipeline stage. Tree rows are ordinary data rows (editable, copyable,
 * undoable). The stage receives the filtered and sorted IDs, so siblings keep the sort order; it
 * emits each root followed by its expanded descendants.
 */
export function createTreeModule<TRow, TRowId, TColumnId>(
  options: TreeOptions<TRow, TRowId>,
): GridModule<TRow, TRowId, TColumnId, TreeApi<TRowId>, TreeState<TRowId>> {
  return {
    name: TREE_MODULE_NAME,
    init(kernel) {
      const filterMode = options.filterMode ?? "keep-ancestors";
      let expanded: ReadonlySet<TRowId> | "all" =
        options.defaultExpanded === "all" ? "all" : new Set(options.defaultExpanded ?? []);
      let version = 0;
      let state: TreeState<TRowId> = Object.freeze({ expanded, filterMode });
      let infoById = new Map<TRowId, TreeRowInfo<TRowId>>();
      let parentOfCache = new Map<TRowId, TRowId | null>();
      const listeners = new Set<() => void>();

      function setExpandedModel(next: ReadonlySet<TRowId> | "all"): void {
        expanded = next;
        version += 1;
        state = Object.freeze({ expanded, filterMode });

        for (const listener of [...listeners]) {
          listener();
        }

        kernel.invalidateView();
      }

      function isOpen(rowId: TRowId): boolean {
        return expanded === "all" || expanded.has(rowId);
      }

      const api: TreeApi<TRowId> = {
        isExpanded: isOpen,
        toggleExpanded(rowId) {
          api.setExpanded(rowId, !isOpen(rowId));
        },
        setExpanded(rowId, open) {
          if (isOpen(rowId) === open) {
            return;
          }

          const next = new Set<TRowId>();

          if (expanded === "all") {
            for (const id of kernel.getSourceRowIds()) {
              next.add(id);
            }
          } else {
            for (const id of expanded) {
              next.add(id);
            }
          }

          if (open) {
            next.add(rowId);
          } else {
            next.delete(rowId);
          }

          setExpandedModel(next);
        },
        expandAll: () => {
          if (expanded !== "all") {
            setExpandedModel("all");
          }
        },
        collapseAll: () => {
          if (expanded === "all" || expanded.size > 0) {
            setExpandedModel(new Set());
          }
        },
        getRowInfo: (rowId) => infoById.get(rowId),
        getParentId: (rowId) => parentOfCache.get(rowId) ?? null,
        getTreeState: () => state,
      };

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
          readsColumns: () => "all",
          apply(ids, ctx) {
            // Parent pointers for every source row (cheap, and ancestors may be filtered out).
            const parentOf = new Map<TRowId, TRowId | null>();
            const parentFor = (rowId: TRowId): TRowId | null => {
              if (parentOf.has(rowId)) {
                return parentOf.get(rowId) as TRowId | null;
              }

              const row = ctx.getRow(rowId);
              const parent = row === undefined ? null : (options.getParentId(row) ?? null);

              parentOf.set(rowId, parent);

              return parent;
            };

            const present = new Set<TRowId>(ids);
            const order: TRowId[] = [...ids];

            if (filterMode === "keep-ancestors") {
              for (const rowId of ids) {
                let parent = parentFor(rowId);
                let guard = 0;

                while (parent !== null && guard < 10_000) {
                  guard += 1;

                  if (present.has(parent) || ctx.getRow(parent) === undefined) {
                    break;
                  }

                  present.add(parent);
                  order.push(parent);
                  parent = parentFor(parent);
                }
              }

              // Ancestors re-added by the filter go where they sit in the source data.
              // Map source ranks upfront so `order.sort` uses a single consistent coordinate space.
              if (order.length > ids.length) {
                const rank = new Map<TRowId, number>();

                for (let i = 0; i < order.length; i += 1) {
                  const id = order[i] as TRowId;
                  rank.set(id, ctx.getSourceIndex(id) ?? i);
                }

                order.sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0));
              }
            }

            const children = new Map<TRowId, TRowId[]>();
            const roots: TRowId[] = [];

            for (const rowId of order) {
              const parent = parentFor(rowId);

              if (parent !== null && present.has(parent)) {
                const list = children.get(parent);

                if (list) {
                  list.push(rowId);
                } else {
                  children.set(parent, [rowId]);
                }
              } else {
                roots.push(rowId);
              }
            }

            const out: TRowId[] = [];
            const info = new Map<TRowId, TreeRowInfo<TRowId>>();
            const visited = new Set<TRowId>();

            function visit(
              rowId: TRowId,
              depth: number,
              posInSet: number,
              setSize: number,
              parentId: TRowId | null,
            ): void {
              if (visited.has(rowId) || depth > MAX_TREE_DEPTH) {
                return;
              }

              visited.add(rowId);
              out.push(rowId);

              const kids = children.get(rowId) ?? [];
              const canExpand = kids.length > 0 && depth < MAX_TREE_DEPTH;
              const open = canExpand && isOpen(rowId);

              info.set(rowId, {
                depth,
                parentId,
                canExpand,
                expanded: open,
                setSize,
                posInSet,
              });

              if (open) {
                kids.forEach((child, index) => {
                  visit(child, depth + 1, index + 1, kids.length, rowId);
                });
              }
            }

            roots.forEach((rootId, index) => {
              visit(rootId, 0, index + 1, roots.length, null);
            });

            infoById = info;
            parentOfCache = parentOf;

            return out;
          },
        },
      };
    },
  };
}
