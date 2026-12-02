import type { GridModule } from "../modules/index.js";

/** Column layout state, keyed by column ID and independent of the application's column definitions. */
export type ColumnViewState<TColumnId> = {
  /** Full order including hidden columns. */
  readonly order: readonly TColumnId[];
  readonly hidden: ReadonlySet<TColumnId>;
  readonly pinned: {
    readonly left: readonly TColumnId[];
    readonly right: readonly TColumnId[];
  };
};

/** A header group; children are column IDs or nested groups. */
export type ColumnGroup<TColumnId> = {
  readonly id: string;
  readonly children: readonly (TColumnId | ColumnGroup<TColumnId>)[];
};

export type HeaderCell<TColumnId> = {
  /** Column ID, group ID, or `null` for the empty cell above an ungrouped column. */
  readonly id: TColumnId | string | null;
  readonly kind: "group" | "column" | "empty";
  /** One-based start position among the displayed columns (for `aria-colindex`). */
  readonly colStart: number;
  readonly colSpan: number;
  /** Zero-based header row. */
  readonly depth: number;
  /** Displayed column IDs the cell covers (for selecting a group's span). */
  readonly columnIds: readonly TColumnId[];
};

export type HeaderRow<TColumnId> = { readonly cells: readonly HeaderCell<TColumnId>[] };

export type ColumnMoveTarget<TColumnId> =
  | number
  | { readonly before: TColumnId }
  | { readonly after: TColumnId };

export type ColumnCommandStatus =
  | "updated"
  | "unchanged"
  | "unknown-column"
  | "not-hideable"
  | "not-reorderable"
  | "last-visible";

export type ColumnsApi<TColumnId> = {
  getColumnView(): ColumnViewState<TColumnId>;
  /** Replaces the whole layout (controlled mode). Unknown IDs are ignored. */
  setColumnView(view: Partial<ColumnViewState<TColumnId>>): void;
  /** The displayed column IDs: left pinned, centre, right pinned. */
  getDisplayedColumnIds(): readonly TColumnId[];
  setColumnHidden(columnId: TColumnId, hidden: boolean): ColumnCommandStatus;
  toggleColumn(columnId: TColumnId): ColumnCommandStatus;
  showAllColumns(): ColumnCommandStatus;
  /** `toIndex` is a position among the displayed columns, clamped to the column's pin group. */
  moveColumn(columnId: TColumnId, target: ColumnMoveTarget<TColumnId>): ColumnCommandStatus;
  setColumnOrder(order: readonly TColumnId[]): ColumnCommandStatus;
  pinColumn(columnId: TColumnId, side: "left" | "right" | null): ColumnCommandStatus;
  /** Header rows for the current layout (group spans split when columns stop being contiguous). */
  getHeaderRows(): readonly HeaderRow<TColumnId>[];
};

export type ColumnsOptions<TColumnId> = {
  readonly initial?: Partial<ColumnViewState<TColumnId>>;
  readonly groups?: readonly ColumnGroup<TColumnId>[];
  /** Called after every layout change, for persistence or controlled state. */
  readonly onChange?: (view: ColumnViewState<TColumnId>) => void;
};

export const COLUMNS_MODULE_NAME = "columns";

function isGroup<TColumnId>(
  value: TColumnId | ColumnGroup<TColumnId>,
): value is ColumnGroup<TColumnId> {
  return typeof value === "object" && value !== null && "children" in (value as object);
}

function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

/**
 * Visibility, order, pinning and multi-level headers as a column stage. The application's column
 * definitions are never mutated or reordered; Core only sees the derived columns, so range,
 * clipboard, history and keyboard follow the visible order by ID with no further changes. Hidden
 * columns stay available to sorting, filtering and aggregation.
 */
export function createColumnsModule<TRow, TRowId, TColumnId>(
  options: ColumnsOptions<TColumnId> = {},
): GridModule<TRow, TRowId, TColumnId, ColumnsApi<TColumnId>, ColumnViewState<TColumnId>> {
  return {
    name: COLUMNS_MODULE_NAME,
    init(kernel) {
      let view: ColumnViewState<TColumnId> = freeze({
        order: options.initial?.order ?? [],
        hidden: options.initial?.hidden ?? new Set(),
        pinned: options.initial?.pinned ?? { left: [], right: [] },
      });
      let version = 0;
      let displayed: readonly TColumnId[] = [];
      const listeners = new Set<() => void>();

      function freeze(next: {
        order: readonly TColumnId[];
        hidden: ReadonlySet<TColumnId>;
        pinned: { left: readonly TColumnId[]; right: readonly TColumnId[] };
      }): ColumnViewState<TColumnId> {
        return Object.freeze({
          order: Object.freeze([...next.order]),
          hidden: new Set(next.hidden),
          pinned: Object.freeze({
            left: Object.freeze([...next.pinned.left]),
            right: Object.freeze([...next.pinned.right]),
          }),
        });
      }

      function sourceIds(): TColumnId[] {
        return kernel.getColumns().map((column) => column.id);
      }

      /** The state with unknown IDs dropped and new columns appended to the order. */
      function normalized(next: ColumnViewState<TColumnId>): ColumnViewState<TColumnId> {
        const known = new Set(sourceIds());
        const order = unique(next.order.filter((id) => known.has(id)));

        for (const id of sourceIds()) {
          if (!order.includes(id)) {
            order.push(id);
          }
        }

        const left = unique(next.pinned.left.filter((id) => known.has(id)));
        const right = unique(next.pinned.right.filter((id) => known.has(id) && !left.includes(id)));

        return freeze({
          order,
          hidden: new Set([...next.hidden].filter((id) => known.has(id))),
          pinned: { left, right },
        });
      }

      function derive(state: ColumnViewState<TColumnId>): {
        left: TColumnId[];
        center: TColumnId[];
        right: TColumnId[];
      } {
        const effective = normalized(state);
        const hidden = effective.hidden;
        const pinnedSet = new Set([...effective.pinned.left, ...effective.pinned.right]);

        return {
          left: effective.pinned.left.filter((id) => !hidden.has(id)),
          center: effective.order.filter((id) => !hidden.has(id) && !pinnedSet.has(id)),
          right: effective.pinned.right.filter((id) => !hidden.has(id)),
        };
      }

      function displayedIds(): TColumnId[] {
        const { left, center, right } = derive(view);

        return [...left, ...center, ...right];
      }

      function commit(next: ColumnViewState<TColumnId>): ColumnCommandStatus {
        const candidate = normalized(next);
        const same =
          candidate.order.length === view.order.length &&
          candidate.order.every((id, index) => Object.is(id, view.order[index])) &&
          candidate.hidden.size === view.hidden.size &&
          [...candidate.hidden].every((id) => view.hidden.has(id)) &&
          candidate.pinned.left.length === view.pinned.left.length &&
          candidate.pinned.left.every((id, i) => Object.is(id, view.pinned.left[i])) &&
          candidate.pinned.right.length === view.pinned.right.length &&
          candidate.pinned.right.every((id, i) => Object.is(id, view.pinned.right[i]));

        if (same) {
          return "unchanged";
        }

        view = candidate;
        version += 1;

        for (const listener of [...listeners]) {
          listener();
        }

        options.onChange?.(view);
        kernel.invalidateView();
        displayed = displayedIds();

        return "updated";
      }

      function column(id: TColumnId) {
        return kernel.getColumn(id);
      }

      const api: ColumnsApi<TColumnId> = {
        getColumnView: () => view,
        setColumnView: (next) =>
          void commit(
            freeze({
              order: next.order ?? view.order,
              hidden: next.hidden ?? view.hidden,
              pinned: next.pinned ?? view.pinned,
            }),
          ),
        getDisplayedColumnIds: () => displayed,
        setColumnHidden(columnId, hidden) {
          const target = column(columnId);

          if (!target) {
            return "unknown-column";
          }

          if (hidden === view.hidden.has(columnId)) {
            return "unchanged";
          }

          if (hidden) {
            if (target.hideable === false) {
              return "not-hideable";
            }

            if (displayedIds().filter((id) => !Object.is(id, columnId)).length === 0) {
              return "last-visible";
            }
          }

          const next = new Set(view.hidden);

          if (hidden) {
            next.add(columnId);
          } else {
            next.delete(columnId);
          }

          return commit(freeze({ ...view, hidden: next }));
        },
        toggleColumn: (columnId) => api.setColumnHidden(columnId, !view.hidden.has(columnId)),
        showAllColumns: () => commit(freeze({ ...view, hidden: new Set() })),
        setColumnOrder: (order) => commit(freeze({ ...view, order })),
        moveColumn(columnId, target) {
          const source = column(columnId);

          if (!source) {
            return "unknown-column";
          }

          if (source.reorderable === false) {
            return "not-reorderable";
          }

          const groups = derive(view);
          const side = groups.left.includes(columnId)
            ? "left"
            : groups.right.includes(columnId)
              ? "right"
              : groups.center.includes(columnId)
                ? "center"
                : null;

          if (side === null) {
            return "unknown-column";
          }

          const all = [...groups.left, ...groups.center, ...groups.right];
          const start =
            side === "left"
              ? 0
              : side === "center"
                ? groups.left.length
                : all.length - groups.right.length;
          const length = groups[side].length;
          const without = groups[side].filter((id) => !Object.is(id, columnId));
          let index: number;

          if (typeof target === "number") {
            index = target - start;
          } else {
            const anchor = "before" in target ? target.before : target.after;
            const at = without.findIndex((id) => Object.is(id, anchor));

            if (at < 0) {
              return "unknown-column";
            }

            index = "before" in target ? at : at + 1;
          }

          index = Math.max(0, Math.min(index, length - 1));
          const moved = [...without.slice(0, index), columnId, ...without.slice(index)];

          if (side === "left") {
            return commit(freeze({ ...view, pinned: { left: moved, right: view.pinned.right } }));
          }

          if (side === "right") {
            return commit(freeze({ ...view, pinned: { left: view.pinned.left, right: moved } }));
          }

          // Reorder the visible centre columns inside their own slots; hidden columns stay put.
          const effective = normalized(view).order;
          const slots: number[] = [];
          const centerSet = new Set(groups.center);

          effective.forEach((id, position) => {
            if (centerSet.has(id)) {
              slots.push(position);
            }
          });

          const next = [...effective];

          slots.forEach((position, slot) => {
            next[position] = moved[slot] as TColumnId;
          });

          return commit(freeze({ ...view, order: next }));
        },
        pinColumn(columnId, side) {
          if (!column(columnId)) {
            return "unknown-column";
          }

          const left = view.pinned.left.filter((id) => !Object.is(id, columnId));
          const right = view.pinned.right.filter((id) => !Object.is(id, columnId));

          if (side === "left") {
            left.push(columnId);
          } else if (side === "right") {
            right.push(columnId);
          }

          return commit(freeze({ ...view, pinned: { left, right } }));
        },
        getHeaderRows() {
          const ids = displayed;
          const groups = options.groups ?? [];

          if (groups.length === 0) {
            return [
              {
                cells: ids.map((id, index) => ({
                  id,
                  kind: "column" as const,
                  colStart: index + 1,
                  colSpan: 1,
                  depth: 0,
                  columnIds: [id],
                })),
              },
            ];
          }

          // Path of group IDs from the root to each column.
          const paths = new Map<TColumnId, string[]>();

          const walk = (nodes: readonly (TColumnId | ColumnGroup<TColumnId>)[], path: string[]) => {
            for (const node of nodes) {
              if (isGroup(node)) {
                walk(node.children, [...path, node.id]);
              } else {
                paths.set(node, path);
              }
            }
          };

          walk(groups, []);

          const depth = Math.max(0, ...ids.map((id) => paths.get(id)?.length ?? 0));
          const rows: HeaderRow<TColumnId>[] = [];

          for (let level = 0; level < depth; level += 1) {
            const cells: HeaderCell<TColumnId>[] = [];

            ids.forEach((id, index) => {
              const groupId = paths.get(id)?.[level] ?? null;
              const key =
                groupId === null
                  ? null
                  : (paths.get(id) as string[]).slice(0, level + 1).join("\u0000");
              const last = cells.at(-1) as
                | (HeaderCell<TColumnId> & { key?: string | null })
                | undefined;

              if (last && (last as { key?: string | null }).key === key) {
                const merged = {
                  ...last,
                  colSpan: last.colSpan + 1,
                  columnIds: [...last.columnIds, id],
                };

                (merged as { key?: string | null }).key = key;
                cells[cells.length - 1] = merged;
                return;
              }

              const cell = {
                id: groupId,
                kind: groupId === null ? ("empty" as const) : ("group" as const),
                colStart: index + 1,
                colSpan: 1,
                depth: level,
                columnIds: [id],
              } as HeaderCell<TColumnId> & { key?: string | null };

              cell.key = key;
              cells.push(cell);
            });

            rows.push({
              cells: cells.map(
                ({ key: _key, ...cell }: HeaderCell<TColumnId> & { key?: string | null }) => cell,
              ),
            });
          }

          rows.push({
            cells: ids.map((id, index) => ({
              id,
              kind: "column" as const,
              colStart: index + 1,
              colSpan: 1,
              depth,
              columnIds: [id],
            })),
          });

          return rows;
        },
      };

      return {
        api,
        getState: () => view,
        subscribe(listener) {
          listeners.add(listener);

          return () => listeners.delete(listener);
        },
        onViewChange() {
          const next = normalized(view);

          if (next.order.length !== view.order.length) {
            // Columns were added or removed: keep the state normalized and the order complete.
            view = next;
            version += 1;
          }

          displayed = displayedIds();
        },
        deriveColumns: {
          version: () => version,
          apply(columns) {
            const byId = new Map(columns.map((item) => [item.id as TColumnId, item] as const));

            // First run (and every run after columns changed): drop unknown IDs, append new ones.
            const clean = normalized(view);

            if (
              clean.order.length !== view.order.length ||
              clean.order.some((id, i) => !Object.is(id, view.order[i]))
            ) {
              view = clean;
            }

            displayed = displayedIds().filter((id) => byId.has(id));

            return displayed.map((id) => byId.get(id) as (typeof columns)[number]);
          },
        },
      };
    },
  };
}
