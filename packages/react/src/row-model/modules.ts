import { createColumnsModule } from "@zealakit/datagrid-core/columns";
import { createRowsModule } from "@zealakit/datagrid-core/rows";
import {
  createFilteringModule,
  createGroupingModule,
  createPaginationModule,
  createSearchModule,
  createSortingModule,
  createTreeModule,
} from "@zealakit/datagrid-core/row-model";
import { CORE_MODULE } from "../shared/core-module.js";
import type {
  DataGridFilterModel,
  DataGridColumnLayoutApi,
  DataGridColumnLayoutOptions,
  DataGridColumnViewState,
  DataGridFilteringApi,
  DataGridFilteringOptions,
  DataGridGroupingApi,
  DataGridGroupingOptions,
  DataGridGroupingState,
  DataGridModule,
  DataGridRowsApi,
  DataGridRowsOptions,
  DataGridRowsState,
  DataGridPaginationApi,
  DataGridPaginationOptions,
  DataGridPaginationState,
  DataGridSearchApi,
  DataGridSearchState,
  DataGridSortingApi,
  DataGridSortingModel,
  DataGridSortingOptions,
  DataGridTreeApi,
  DataGridTreeOptions,
  DataGridTreeState,
} from "../types/index.js";

function builtIn<TModule>(name: string, core: unknown): TModule {
  return {
    name,
    // Built-ins are registered through CORE_MODULE; the public init is never called by the adapter.
    init() {
      throw new Error(`The "${name}" module is built in and cannot be initialized directly.`);
    },
    [CORE_MODULE]: core,
  } as TModule;
}

/**
 * Sorting module: `createDataGrid({ modules: [sorting()] })`. Rows are never mutated; the grid
 * derives the displayed order from the source rows. Use `useDataGridSorting` for UI.
 */
export function sorting<TRow = unknown, TRowId = unknown, TColumnId = string>(
  options?: DataGridSortingOptions<TColumnId>,
): DataGridModule<
  TRow,
  TRowId,
  TColumnId,
  DataGridSortingApi<TColumnId>,
  DataGridSortingModel<TColumnId>
> {
  return builtIn("sorting", createSortingModule<TRow, TRowId, TColumnId>(options));
}

/** Filtering module with column filters, a quick filter, expressions and facets. */
export function filtering<TRow = unknown, TRowId = unknown, TColumnId = string>(
  options?: DataGridFilteringOptions<TColumnId>,
): DataGridModule<
  TRow,
  TRowId,
  TColumnId,
  DataGridFilteringApi<TColumnId>,
  DataGridFilterModel<TColumnId>
> {
  return builtIn("filtering", createFilteringModule<TRow, TRowId, TColumnId>(options));
}

/** Find-and-highlight search module (not filtering). */
export function search<TRow = unknown, TRowId = unknown, TColumnId = string>(): DataGridModule<
  TRow,
  TRowId,
  TColumnId,
  DataGridSearchApi<TRowId, TColumnId>,
  DataGridSearchState
> {
  return builtIn("search", createSearchModule<TRow, TRowId, TColumnId>());
}

/** Pagination as the last pipeline stage: slices the filtered, sorted, flattened rows. */
export function pagination<TRow = unknown, TRowId = unknown, TColumnId = string>(
  options?: DataGridPaginationOptions,
): DataGridModule<TRow, TRowId, TColumnId, DataGridPaginationApi, DataGridPaginationState> {
  return builtIn("pagination", createPaginationModule<TRow, TRowId, TColumnId>(options));
}

/**
 * Tree data over a flat row list with parent pointers. Tree rows are ordinary data rows. Use
 * `flattenSubRows` first when your data is nested.
 */
export function tree<TRow = unknown, TRowId = unknown, TColumnId = string>(
  options: DataGridTreeOptions<TRow, TRowId>,
): DataGridModule<TRow, TRowId, TColumnId, DataGridTreeApi<TRowId>, DataGridTreeState<TRowId>> {
  return builtIn("tree", createTreeModule<TRow, TRowId, TColumnId>(options));
}

/**
 * Grouping, aggregation and a footer. Group headers and the footer are synthetic rows: they are
 * never editable, are skipped by paste and cut, and show the group key or a lazily computed
 * aggregate (`column.aggregate`). With grouping, `rowId`s from the view can be
 * `DataGridGroupRowId`s. It cannot be combined with `tree()`.
 */
export function grouping<TRow = unknown, TRowId = unknown, TColumnId = string>(
  options?: DataGridGroupingOptions<TColumnId>,
): DataGridModule<
  TRow,
  TRowId,
  TColumnId,
  DataGridGroupingApi<TRowId, TColumnId>,
  DataGridGroupingState
> {
  return builtIn("grouping", createGroupingModule<TRow, TRowId, TColumnId>(options));
}

/**
 * Column layout: visibility, order, pinning and multi-level headers, keyed by column ID. Your
 * column definitions are never mutated or reordered; range, clipboard, history and keyboard follow
 * the visible order. Hidden columns still sort, filter and aggregate.
 */
export function columnLayout<TRow = unknown, TRowId = unknown, TColumnId = string>(
  options?: DataGridColumnLayoutOptions<TColumnId>,
): DataGridModule<
  TRow,
  TRowId,
  TColumnId,
  DataGridColumnLayoutApi<TColumnId>,
  DataGridColumnViewState<TColumnId>
> {
  return builtIn("columns", createColumnsModule<TRow, TRowId, TColumnId>(options as never));
}

/**
 * Row features: checked-row selection (include/exclude), master-detail expansion, pinned rows and
 * row operations (insert, delete, duplicate, move) with their own conflict-checked undo. Your rows
 * are never mutated; `commitRowChanges` applies the operations.
 */
export function rows<TRow = unknown, TRowId = unknown, TColumnId = string>(
  options?: DataGridRowsOptions<TRow, TRowId>,
): DataGridModule<
  TRow,
  TRowId,
  TColumnId,
  DataGridRowsApi<TRow, TRowId>,
  DataGridRowsState<TRowId>
> {
  return builtIn("rows", createRowsModule<TRow, TRowId, TColumnId>(options as never));
}
