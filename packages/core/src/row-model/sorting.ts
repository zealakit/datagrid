import type { GridModule } from "../modules/index.js";
import { autoCompare } from "./comparators.js";

export type SortDirection = "asc" | "desc";

export type SortItem<TColumnId> = {
  readonly columnId: TColumnId;
  readonly direction: SortDirection;
};

/** Multi-column sort in priority order (first item is the primary key). */
export type SortingModel<TColumnId> = readonly SortItem<TColumnId>[];

export type SortingApi<TColumnId> = {
  setSorting(model: SortingModel<TColumnId>): void;
  /**
   * Cycles a column `asc → desc → none` (or `desc → asc → none` with `sort.descFirst`). With
   * `multi` the other sort keys are kept; otherwise the column replaces the whole model.
   */
  toggleSort(columnId: TColumnId, options?: { readonly multi?: boolean }): void;
  clearSorting(): void;
  getSorting(): SortingModel<TColumnId>;
};

export type SortingOptions<TColumnId> = {
  readonly initial?: SortingModel<TColumnId>;
  /** Locale for text comparison (`Intl.Collator`). Defaults to the runtime locale. */
  readonly locale?: string;
  /** The app (or server) orders rows; Core only stores the model and reports changes. */
  readonly manual?: boolean;
};

function sameModel<TColumnId>(a: SortingModel<TColumnId>, b: SortingModel<TColumnId>): boolean {
  return (
    a.length === b.length &&
    a.every((item, index) => {
      const other = b[index] as SortItem<TColumnId>;

      return Object.is(item.columnId, other.columnId) && item.direction === other.direction;
    })
  );
}

export const SORTING_MODULE_NAME = "sorting";

/**
 * Sorting as a feature module. Sorts are stable (ties keep source order): every key is computed
 * once per row per run, then a decorate-sort-undecorate pass orders the row indexes.
 */
export function createSortingModule<TRow, TRowId, TColumnId>(
  options: SortingOptions<TColumnId> = {},
): GridModule<TRow, TRowId, TColumnId, SortingApi<TColumnId>, SortingModel<TColumnId>> {
  return {
    name: SORTING_MODULE_NAME,
    init(kernel) {
      let model: SortingModel<TColumnId> = Object.freeze([...(options.initial ?? [])]);
      let version = 0;
      let readColumns: ReadonlySet<TColumnId> = new Set(model.map((item) => item.columnId));
      const listeners = new Set<() => void>();

      function setModel(next: SortingModel<TColumnId>): void {
        if (sameModel(model, next)) {
          return;
        }

        model = Object.freeze(next.map((item) => Object.freeze({ ...item })));
        readColumns = new Set(model.map((item) => item.columnId));
        version += 1;

        for (const listener of [...listeners]) {
          listener();
        }

        kernel.invalidateView();
      }

      const api: SortingApi<TColumnId> = {
        setSorting: (next) => setModel(next),
        clearSorting: () => setModel([]),
        getSorting: () => model,
        toggleSort(columnId, toggleOptions) {
          const column = kernel.getColumn(columnId);

          if (column?.sort?.sortable === false) {
            return;
          }

          const descFirst = column?.sort?.descFirst === true;
          const current = model.find((item) => Object.is(item.columnId, columnId));
          const first: SortDirection = descFirst ? "desc" : "asc";
          const second: SortDirection = descFirst ? "asc" : "desc";
          const nextDirection: SortDirection | null = !current
            ? first
            : current.direction === first
              ? second
              : null;
          const others = toggleOptions?.multi
            ? model.filter((item) => !Object.is(item.columnId, columnId))
            : [];

          if (nextDirection === null) {
            setModel(others);
            return;
          }

          if (toggleOptions?.multi && current) {
            setModel(
              model.map((item) =>
                Object.is(item.columnId, columnId) ? { columnId, direction: nextDirection } : item,
              ),
            );
            return;
          }

          setModel([...others, { columnId, direction: nextDirection }]);
        },
      };

      return {
        api,
        getState: () => model,
        subscribe(listener) {
          listeners.add(listener);

          return () => listeners.delete(listener);
        },
        deriveView: {
          stage: "sort",
          version: () => version,
          readsColumns: () => readColumns,
          apply(ids, ctx) {
            if (options.manual || model.length === 0) {
              return ids;
            }

            type Key = {
              readonly values: unknown[];
              readonly sign: 1 | -1;
              readonly column: NonNullable<ReturnType<typeof ctx.getColumn>>;
            };

            const keys: Key[] = [];

            for (const item of model) {
              const column = ctx.getColumn(item.columnId as never);

              if (!column || column.sort?.sortable === false) {
                continue;
              }

              const readValue = column.sort?.value ?? column.getValue;

              keys.push({
                column,
                sign: item.direction === "asc" ? 1 : -1,
                values: ids.map((rowId) => {
                  const row = ctx.getRow(rowId) as TRow;

                  return readValue(row);
                }),
              });
            }

            if (keys.length === 0) {
              return ids;
            }

            const indexes = ids.map((_, index) => index);

            indexes.sort((left, right) => {
              for (const key of keys) {
                const a = key.values[left];
                const b = key.values[right];
                const aMissing = a === null || a === undefined;
                const bMissing = b === null || b === undefined;

                if (aMissing || bMissing) {
                  if (aMissing && bMissing) {
                    continue;
                  }

                  const missingFirst = key.column.sort?.undefined === "first";

                  return aMissing === missingFirst ? -1 : 1;
                }

                const custom = key.column.sort?.comparator;
                const result = custom
                  ? custom(
                      a,
                      b,
                      ctx.getRow(ids[left] as TRowId) as TRow,
                      ctx.getRow(ids[right] as TRowId) as TRow,
                    )
                  : autoCompare(a, b, options.locale);

                if (result !== 0) {
                  return result * key.sign;
                }
              }

              return left - right;
            });

            return indexes.map((index) => ids[index] as TRowId);
          },
        },
      };
    },
  };
}
