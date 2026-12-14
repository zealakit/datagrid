import type { GridColumn } from "../view/index.js";
import type { GridModule } from "../modules/index.js";
import { autoCompare } from "./comparators.js";
import { includesText } from "./comparators.js";
import { BUILTIN_FILTERS, isFilterExpression } from "./filters.js";
import type { BuiltinFilterName, FilterExpression, FilterFn } from "./filters.js";

export type ColumnFilter<TColumnId, TValue = unknown> = {
  readonly columnId: TColumnId;
  readonly value: TValue;
};

export type FilterModel<TColumnId> = {
  readonly columns: readonly ColumnFilter<TColumnId>[];
  /** Quick filter applied across every column that has not opted out (`filter.global: false`). */
  readonly global?: unknown;
};

export type ColumnFacet = { readonly value: unknown; readonly count: number };

export type FilteringApi<TColumnId> = {
  setFilters(model: FilterModel<TColumnId>): void;
  /** `undefined` (or `null` / `""`) removes the column's filter. */
  setColumnFilter(columnId: TColumnId, value: unknown): void;
  setGlobalFilter(value: unknown): void;
  clearFilters(): void;
  getFilters(): FilterModel<TColumnId>;
  /** Rows that pass the filters (before paging). */
  getFilteredRowCount(): number;
  getSourceRowCount(): number;
  /**
   * Unique values and counts for an Excel-style dropdown, over the rows that pass every filter
   * except this column's own. Computed on demand.
   */
  getColumnFacets(
    columnId: TColumnId,
    options?: { readonly limit?: number },
  ): readonly ColumnFacet[];
};

export type FilteringOptions<TColumnId> = {
  readonly initial?: FilterModel<TColumnId>;
  /** The app (or server) filters; Core only stores the model and reports changes. */
  readonly manual?: boolean;
};

export const FILTERING_MODULE_NAME = "filtering";

const EMPTY_MODEL: FilterModel<never> = Object.freeze({ columns: Object.freeze([]) });

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || value === "";
}

function sameModel<TColumnId>(a: FilterModel<TColumnId>, b: FilterModel<TColumnId>): boolean {
  return (
    Object.is(a.global, b.global) &&
    a.columns.length === b.columns.length &&
    a.columns.every((item, index) => {
      const other = b.columns[index] as ColumnFilter<TColumnId>;

      return Object.is(item.columnId, other.columnId) && Object.is(item.value, other.value);
    })
  );
}

function normalize<TColumnId>(model: FilterModel<TColumnId>): FilterModel<TColumnId> {
  const columns = model.columns.filter((item) => !isBlank(item.value));

  return Object.freeze({
    columns: Object.freeze(columns.map((item) => Object.freeze({ ...item }))),
    ...(isBlank(model.global) ? {} : { global: model.global }),
  });
}

function resolveFn<TRow>(column: GridColumn<TRow, unknown>): FilterFn<TRow> {
  const fn = column.filter?.fn;

  if (typeof fn === "function") {
    return fn;
  }

  if (fn === "expression") {
    // A non-expression value for an expression column is ignored rather than hiding every row.
    return () => true;
  }

  const name = fn ?? "includesText";
  return (
    typeof name === "string" && Object.hasOwn(BUILTIN_FILTERS, name)
      ? BUILTIN_FILTERS[name as keyof typeof BUILTIN_FILTERS]
      : BUILTIN_FILTERS.includesText
  ) as FilterFn<TRow>;
}

/** Filtering as a feature module: AND across columns, ANDed with the quick filter. */
export function createFilteringModule<TRow, TRowId, TColumnId>(
  options: FilteringOptions<TColumnId> = {},
): GridModule<TRow, TRowId, TColumnId, FilteringApi<TColumnId>, FilterModel<TColumnId>> {
  return {
    name: FILTERING_MODULE_NAME,
    init(kernel) {
      let model: FilterModel<TColumnId> = normalize(options.initial ?? EMPTY_MODEL);
      let version = 0;
      let filteredCount = kernel.getSourceRows().length;
      const listeners = new Set<() => void>();

      function setModel(next: FilterModel<TColumnId>): void {
        const normalized = normalize(next);

        if (sameModel(model, normalized)) {
          return;
        }

        model = normalized;
        version += 1;

        for (const listener of [...listeners]) {
          listener();
        }

        kernel.invalidateView();
      }

      const MAX_FILTER_EXPR_DEPTH = 32;

      function evaluateExpression(
        expression: FilterExpression<TColumnId>,
        row: TRow,
        getColumn: (id: TColumnId) => GridColumn<TRow, TColumnId> | undefined,
        depth = 0,
      ): boolean {
        if (depth >= MAX_FILTER_EXPR_DEPTH || !expression || typeof expression !== "object") {
          return false;
        }

        if ("op" in expression) {
          if (expression.op === "not") {
            return expression.arg && typeof expression.arg === "object"
              ? !evaluateExpression(expression.arg, row, getColumn, depth + 1)
              : false;
          }

          if (!Array.isArray(expression.args)) {
            return false;
          }

          if (expression.op === "and") {
            return expression.args.every((arg) =>
              evaluateExpression(arg, row, getColumn, depth + 1),
            );
          }

          if (expression.op === "or") {
            return expression.args.some((arg) =>
              evaluateExpression(arg, row, getColumn, depth + 1),
            );
          }

          return false;
        }

        if (!("columnId" in expression)) {
          return false;
        }

        const column = getColumn(expression.columnId);

        if (!column) {
          return false;
        }

        const fn =
          typeof expression.fn === "function"
            ? expression.fn
            : typeof expression.fn === "string" && Object.hasOwn(BUILTIN_FILTERS, expression.fn)
              ? BUILTIN_FILTERS[expression.fn as keyof typeof BUILTIN_FILTERS]
              : BUILTIN_FILTERS.includesText;
        const value = (column.filter?.value ?? column.getValue)(row);

        return fn(value, expression.value, row);
      }

      function matcher(
        getColumn: (id: TColumnId) => GridColumn<TRow, TColumnId> | undefined,
        columns: readonly GridColumn<TRow, TColumnId>[],
        skip?: TColumnId,
        includeGlobal = true,
      ): (row: TRow) => boolean {
        const parts: Array<(row: TRow) => boolean> = [];

        for (const item of model.columns) {
          if (skip !== undefined && Object.is(item.columnId, skip)) {
            continue;
          }

          const column = getColumn(item.columnId);

          if (!column) {
            continue;
          }

          const readValue = column.filter?.value ?? column.getValue;

          if (column.filter?.fn === "expression" && isFilterExpression(item.value)) {
            const expression = item.value as FilterExpression<TColumnId>;

            parts.push((row) => evaluateExpression(expression, row, getColumn));
            continue;
          }

          const fn = resolveFn(column as GridColumn<TRow, unknown>);
          const filterValue = item.value;

          parts.push((row) => fn(readValue(row), filterValue, row));
        }

        if (includeGlobal && !isBlank(model.global)) {
          const global = model.global;
          const searchable = columns.filter((column) => column.filter?.global !== false);

          parts.push((row) =>
            searchable.some((column) =>
              includesText((column.filter?.value ?? column.getValue)(row), global),
            ),
          );
        }

        return (row) => parts.every((part) => part(row));
      }

      const api: FilteringApi<TColumnId> = {
        setFilters: (next) => setModel(next),
        clearFilters: () => setModel(EMPTY_MODEL),
        getFilters: () => model,
        setColumnFilter(columnId, value) {
          const others = model.columns.filter((item) => !Object.is(item.columnId, columnId));

          setModel({
            ...model,
            columns: isBlank(value) ? others : [...others, { columnId, value }],
          });
        },
        setGlobalFilter: (value) =>
          setModel({ columns: model.columns, ...(isBlank(value) ? {} : { global: value }) }),
        getFilteredRowCount: () => filteredCount,
        getSourceRowCount: () => kernel.getSourceRows().length,
        getColumnFacets(columnId, facetOptions) {
          const column = kernel.getColumn(columnId);

          if (!column) {
            return [];
          }

          const keep = matcher((id) => kernel.getColumn(id), kernel.getColumns(), columnId, false);
          const readValue = column.filter?.value ?? column.getValue;
          const counts = new Map<unknown, number>();

          for (const row of kernel.getSourceRows()) {
            if (keep(row)) {
              const value = readValue(row);

              counts.set(value, (counts.get(value) ?? 0) + 1);
            }
          }

          return [...counts]
            .map(([value, count]) => ({ value, count }))
            .sort((a, b) => autoCompare(a.value, b.value))
            .slice(0, facetOptions?.limit ?? 100);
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
          stage: "filter",
          version: () => version,
          readsColumns: () => {
            if (!isBlank(model.global)) {
              return "all";
            }

            return new Set(model.columns.map((item) => item.columnId));
          },
          apply(ids, ctx) {
            if (options.manual || (model.columns.length === 0 && isBlank(model.global))) {
              filteredCount = ids.length;

              return ids;
            }

            const keep = matcher(ctx.getColumn as never, ctx.getColumns() as never);
            const out = ids.filter((rowId) => keep(ctx.getRow(rowId) as TRow));

            filteredCount = out.length;

            return out.length === ids.length ? ids : out;
          },
        },
      };
    },
  };
}

export type { BuiltinFilterName };
