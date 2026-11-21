import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { ChangeEvent, KeyboardEvent, MouseEvent } from "react";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridFilterModel,
  DataGridFilteringApi,
  DataGridGroupRowId,
  DataGridGroupingApi,
  DataGridGroupingState,
  DataGridModuleHandle,
  DataGridPaginationApi,
  DataGridPaginationState,
  DataGridSearchApi,
  DataGridSearchOptions,
  DataGridSearchState,
  DataGridSortDirection,
  DataGridSortingApi,
  DataGridSortingModel,
  DataGridTreeApi,
  DataGridTreeState,
} from "../types/index.js";

// biome-ignore lint/suspicious/noExplicitAny: any grid instance; only getModule is used.
type AnyGrid = DataGrid<any, any, any>;

const HINT: Record<string, string> = {
  sorting: "sorting()",
  filtering: "filtering()",
  search: "search()",
  pagination: "pagination()",
  tree: "tree({ getParentId })",
  grouping: "grouping({ initial })",
};

/** Looks up an installed module or throws a message that says how to install it. */
function requireModule<TApi, TState>(
  grid: AnyGrid,
  name: "sorting" | "filtering" | "search" | "pagination" | "tree" | "grouping",
): DataGridModuleHandle<TApi, TState> {
  const handle = grid.getModule<TApi, TState>(name);

  if (!handle) {
    throw new Error(
      `The "${name}" module is not installed. Add ${HINT[name]} to createDataGrid({ modules }).`,
    );
  }

  return handle;
}

function useModuleState<TApi, TState>(
  grid: AnyGrid,
  name: "sorting" | "filtering" | "search" | "pagination" | "tree" | "grouping",
): { handle: DataGridModuleHandle<TApi, TState>; state: TState } {
  const handle = requireModule<TApi, TState>(grid, name);
  const subscribe = useCallback((listener: () => void) => handle.subscribe(listener), [handle]);
  const getSnapshot = useCallback(() => handle.getState() as TState, [handle]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return { handle, state };
}

/**
 * Always-called hook that follows a module's state when it is installed and is inert otherwise, so
 * components can read optional modules without conditional hooks.
 */
export function useOptionalModuleState(
  grid: AnyGrid,
  name: "sorting" | "filtering" | "search" | "pagination" | "tree" | "grouping",
): unknown {
  const handle = grid.getModule(name);
  const subscribe = useCallback(
    (listener: () => void) => handle?.subscribe(listener) ?? (() => {}),
    [handle],
  );
  const getSnapshot = useCallback(() => handle?.getState(), [handle]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// --- sorting ------------------------------------------------------------------------------------

export type DataGridSortingResult<TColumnId> = {
  readonly sorting: DataGridSortingModel<TColumnId>;
  readonly setSorting: DataGridSortingApi<TColumnId>["setSorting"];
  readonly toggleSort: DataGridSortingApi<TColumnId>["toggleSort"];
  readonly clearSorting: DataGridSortingApi<TColumnId>["clearSorting"];
};

/** The sort model and commands. Re-renders when the model changes. */
export function useDataGridSorting<TColumnId = string>(
  grid: AnyGrid,
): DataGridSortingResult<TColumnId> {
  const { handle, state } = useModuleState<
    DataGridSortingApi<TColumnId>,
    DataGridSortingModel<TColumnId>
  >(grid, "sorting");

  return useMemo(
    () => ({
      sorting: state,
      setSorting: handle.api.setSorting,
      toggleSort: handle.api.toggleSort,
      clearSorting: handle.api.clearSorting,
    }),
    [handle, state],
  );
}

export type DataGridSortHeaderProps = {
  readonly "aria-sort": "ascending" | "descending" | "none";
  readonly "data-sort"?: DataGridSortDirection;
  /** 1-based priority, present only when several columns are sorted. */
  readonly "data-sort-index"?: number;
  readonly tabIndex: 0;
  readonly onClick: (event: MouseEvent<HTMLElement>) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
};

/**
 * Props for a column header that sorts: `aria-sort`, click (Shift for multi-sort) and Enter/Space.
 * Labels stay app-owned. Read at render time, so call `useDataGridSorting` in the same component
 * (or a parent) to re-render when the model changes.
 */
export function getDataGridSortHeaderProps<TColumnId = string>(
  grid: AnyGrid,
  columnId: TColumnId,
): DataGridSortHeaderProps {
  const api = requireModule<DataGridSortingApi<TColumnId>, unknown>(grid, "sorting").api;
  const model = api.getSorting();
  const index = model.findIndex((item) => Object.is(item.columnId, columnId));
  const item = index >= 0 ? model[index] : undefined;

  return {
    "aria-sort": !item ? "none" : item.direction === "asc" ? "ascending" : "descending",
    ...(item ? { "data-sort": item.direction } : {}),
    ...(item && model.length > 1 ? { "data-sort-index": index + 1 } : {}),
    tabIndex: 0,
    onClick: (event) => api.toggleSort(columnId, { multi: event.shiftKey }),
    onKeyDown: (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        api.toggleSort(columnId, { multi: event.shiftKey });
      }
    },
  };
}

// --- filtering ----------------------------------------------------------------------------------

export type DataGridFiltersResult<TColumnId> = {
  readonly filters: DataGridFilterModel<TColumnId>;
  readonly setFilters: DataGridFilteringApi<TColumnId>["setFilters"];
  readonly setColumnFilter: DataGridFilteringApi<TColumnId>["setColumnFilter"];
  readonly setGlobalFilter: DataGridFilteringApi<TColumnId>["setGlobalFilter"];
  readonly clearFilters: DataGridFilteringApi<TColumnId>["clearFilters"];
  readonly getColumnFacets: DataGridFilteringApi<TColumnId>["getColumnFacets"];
  readonly filteredRowCount: number;
  readonly sourceRowCount: number;
};

/** The filter model and commands, with row counts. Re-renders when the model changes. */
export function useDataGridFilters<TColumnId = string>(
  grid: AnyGrid,
): DataGridFiltersResult<TColumnId> {
  const { handle, state } = useModuleState<
    DataGridFilteringApi<TColumnId>,
    DataGridFilterModel<TColumnId>
  >(grid, "filtering");
  const api = handle.api;

  return useMemo(
    () => ({
      filters: state,
      setFilters: api.setFilters,
      setColumnFilter: api.setColumnFilter,
      setGlobalFilter: api.setGlobalFilter,
      clearFilters: api.clearFilters,
      getColumnFacets: api.getColumnFacets,
      filteredRowCount: api.getFilteredRowCount(),
      sourceRowCount: api.getSourceRowCount(),
    }),
    [api, state],
  );
}

/** One column's filter value for wiring an input. */
export function useDataGridColumnFilter<TColumnId = string>(
  grid: AnyGrid,
  columnId: TColumnId,
): { readonly value: unknown; readonly setValue: (value: unknown) => void } {
  const { handle, state } = useModuleState<
    DataGridFilteringApi<TColumnId>,
    DataGridFilterModel<TColumnId>
  >(grid, "filtering");
  const value = state.columns.find((item) => Object.is(item.columnId, columnId))?.value;
  const setValue = useCallback(
    (next: unknown) => handle.api.setColumnFilter(columnId, next),
    [handle, columnId],
  );

  return useMemo(() => ({ value, setValue }), [value, setValue]);
}

export type DataGridFilterInputProps = {
  readonly value: string;
  readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly "aria-controls"?: string;
};

/**
 * `value` / `onChange` (and optionally `aria-controls`) for a text input that filters a column.
 * The label stays app-owned. Read at render time; pair with `useDataGridFilters`.
 */
export function getDataGridFilterInputProps<TColumnId = string>(
  grid: AnyGrid,
  columnId: TColumnId,
  options?: { readonly controls?: string },
): DataGridFilterInputProps {
  const api = requireModule<DataGridFilteringApi<TColumnId>, unknown>(grid, "filtering").api;
  const current = api.getFilters().columns.find((item) => Object.is(item.columnId, columnId));

  return {
    value: current === undefined ? "" : String(current.value),
    onChange: (event) => api.setColumnFilter(columnId, event.target.value),
    ...(options?.controls ? { "aria-controls": options.controls } : {}),
  };
}

// --- search -------------------------------------------------------------------------------------

export type DataGridSearchResult<TRowId, TColumnId> = DataGridSearchState & {
  readonly setQuery: (query: string, options?: DataGridSearchOptions<TColumnId>) => void;
  readonly clear: () => void;
  /** Moves to the next match and focuses it (virtualized grids use `scrollToCell`). */
  readonly next: () => DataGridCellAddress<TRowId, TColumnId> | null;
  readonly previous: () => DataGridCellAddress<TRowId, TColumnId> | null;
};

export function useDataGridSearch<TRowId = unknown, TColumnId = string>(
  grid: AnyGrid,
): DataGridSearchResult<TRowId, TColumnId> {
  const { handle, state } = useModuleState<
    DataGridSearchApi<TRowId, TColumnId>,
    DataGridSearchState
  >(grid, "search");
  const focus = getInternal(grid).focus;
  const api = handle.api;
  const go = useCallback(
    (direction: "next" | "previous") => {
      const cell = api[direction]();

      if (cell) {
        void focus.requestFocus(cell as never, "navigation");
      }

      return cell;
    },
    [api, focus],
  );

  return useMemo(
    () => ({
      ...state,
      setQuery: api.setQuery,
      clear: api.clearSearch,
      next: () => go("next"),
      previous: () => go("previous"),
    }),
    [api, go, state],
  );
}

// --- pagination ---------------------------------------------------------------------------------

export type DataGridPaginationResult = DataGridPaginationState & {
  readonly setPageIndex: DataGridPaginationApi["setPageIndex"];
  readonly setPageSize: DataGridPaginationApi["setPageSize"];
  readonly nextPage: DataGridPaginationApi["nextPage"];
  readonly previousPage: DataGridPaginationApi["previousPage"];
  readonly setRowCount: DataGridPaginationApi["setRowCount"];
};

/** The page model, counts and navigation commands. */
export function useDataGridPagination(grid: AnyGrid): DataGridPaginationResult {
  const { handle, state } = useModuleState<DataGridPaginationApi, DataGridPaginationState>(
    grid,
    "pagination",
  );

  return useMemo(
    () => ({
      ...state,
      setPageIndex: handle.api.setPageIndex,
      setPageSize: handle.api.setPageSize,
      nextPage: handle.api.nextPage,
      previousPage: handle.api.previousPage,
      setRowCount: handle.api.setRowCount,
    }),
    [handle, state],
  );
}

// --- tree ---------------------------------------------------------------------------------------

export type DataGridTreeResult<TRowId> = {
  readonly expanded: DataGridTreeState<TRowId>["expanded"];
  readonly toggleExpanded: DataGridTreeApi<TRowId>["toggleExpanded"];
  readonly setExpanded: DataGridTreeApi<TRowId>["setExpanded"];
  readonly expandAll: DataGridTreeApi<TRowId>["expandAll"];
  readonly collapseAll: DataGridTreeApi<TRowId>["collapseAll"];
  readonly isExpanded: DataGridTreeApi<TRowId>["isExpanded"];
  readonly getRowInfo: DataGridTreeApi<TRowId>["getRowInfo"];
};

/** Expand state and commands for tree data. Re-renders when nodes expand or collapse. */
export function useDataGridTree<TRowId = unknown>(grid: AnyGrid): DataGridTreeResult<TRowId> {
  const { handle, state } = useModuleState<DataGridTreeApi<TRowId>, DataGridTreeState<TRowId>>(
    grid,
    "tree",
  );

  return useMemo(
    () => ({
      expanded: state.expanded,
      toggleExpanded: handle.api.toggleExpanded,
      setExpanded: handle.api.setExpanded,
      expandAll: handle.api.expandAll,
      collapseAll: handle.api.collapseAll,
      isExpanded: handle.api.isExpanded,
      getRowInfo: handle.api.getRowInfo,
    }),
    [handle, state],
  );
}

export type DataGridTreeRowAttributes = {
  readonly "aria-level": number;
  /** Present only for rows that can expand. */
  readonly "aria-expanded"?: boolean;
  readonly "aria-setsize": number;
  readonly "aria-posinset": number;
  readonly "data-tree-depth": number;
};

/**
 * ARIA attributes for a tree row (`treegrid` pattern), computed from the visible hierarchy, plus
 * a `toggle` command. Returns `undefined` for a row that is not displayed.
 */
export function getDataGridTreeRowProps<TRowId = unknown>(
  grid: AnyGrid,
  rowId: TRowId,
): { readonly rowProps: DataGridTreeRowAttributes; readonly toggle: () => void } | undefined {
  const api = requireModule<DataGridTreeApi<TRowId>, unknown>(grid, "tree").api;
  const info = api.getRowInfo(rowId);

  if (!info) {
    return undefined;
  }

  return {
    rowProps: {
      "aria-level": info.depth + 1,
      ...(info.canExpand ? { "aria-expanded": info.expanded } : {}),
      "aria-setsize": info.setSize,
      "aria-posinset": info.posInSet,
      "data-tree-depth": info.depth,
    },
    toggle: () => api.toggleExpanded(rowId),
  };
}

// --- grouping -----------------------------------------------------------------------------------

export type DataGridGroupingResult<TRowId, TColumnId> = {
  readonly grouping: readonly TColumnId[];
  readonly expanded: DataGridGroupingState["expanded"];
  readonly setGrouping: DataGridGroupingApi<TRowId, TColumnId>["setGrouping"];
  readonly toggleGroupExpanded: DataGridGroupingApi<TRowId, TColumnId>["toggleGroupExpanded"];
  readonly setGroupExpanded: DataGridGroupingApi<TRowId, TColumnId>["setGroupExpanded"];
  readonly expandAll: DataGridGroupingApi<TRowId, TColumnId>["expandAll"];
  readonly collapseAll: DataGridGroupingApi<TRowId, TColumnId>["collapseAll"];
  readonly isExpanded: DataGridGroupingApi<TRowId, TColumnId>["isExpanded"];
  readonly getRowKind: DataGridGroupingApi<TRowId, TColumnId>["getRowKind"];
  readonly getRowInfo: DataGridGroupingApi<TRowId, TColumnId>["getRowInfo"];
  readonly getGroupChildren: DataGridGroupingApi<TRowId, TColumnId>["getGroupChildren"];
};

/** The grouping model and commands. Re-renders when grouping or expansion changes. */
export function useDataGridGrouping<TRowId = unknown, TColumnId = string>(
  grid: AnyGrid,
): DataGridGroupingResult<TRowId, TColumnId> {
  const { handle, state } = useModuleState<
    DataGridGroupingApi<TRowId, TColumnId>,
    DataGridGroupingState
  >(grid, "grouping");
  const api = handle.api;

  return useMemo(
    () => ({
      grouping: state.grouping as readonly TColumnId[],
      expanded: state.expanded,
      setGrouping: api.setGrouping,
      toggleGroupExpanded: api.toggleGroupExpanded,
      setGroupExpanded: api.setGroupExpanded,
      expandAll: api.expandAll,
      collapseAll: api.collapseAll,
      isExpanded: api.isExpanded,
      getRowKind: api.getRowKind,
      getRowInfo: api.getRowInfo,
      getGroupChildren: api.getGroupChildren,
    }),
    [api, state],
  );
}

export type DataGridGroupRowAttributes = {
  readonly "aria-level": number;
  /** Present only on group rows (data rows and the footer do not expand). */
  readonly "aria-expanded"?: boolean;
  readonly "aria-setsize": number;
  readonly "aria-posinset": number;
  readonly "data-row-kind": "data" | "group" | "footer";
  readonly "data-tree-depth": number;
};

/**
 * ARIA attributes (`treegrid` pattern) for a displayed row of a grouped grid, from the visible
 * hierarchy, plus a `toggle` command for group rows. `undefined` when the row is not displayed.
 */
export function getDataGridGroupRowProps<TRowId = unknown>(
  grid: AnyGrid,
  rowId: TRowId | DataGridGroupRowId,
):
  | {
      readonly rowProps: DataGridGroupRowAttributes;
      readonly toggle: () => void;
      readonly info: NonNullable<ReturnType<DataGridGroupingApi<TRowId, unknown>["getRowInfo"]>>;
    }
  | undefined {
  const api = requireModule<DataGridGroupingApi<TRowId, unknown>, unknown>(grid, "grouping").api;
  const info = api.getRowInfo(rowId);

  if (!info) {
    return undefined;
  }

  return {
    info,
    rowProps: {
      "aria-level": info.depth + 1,
      ...(info.kind === "group" ? { "aria-expanded": info.expanded } : {}),
      "aria-setsize": info.setSize,
      "aria-posinset": info.posInSet,
      "data-row-kind": info.kind,
      "data-tree-depth": info.depth,
    },
    toggle: () => {
      if (info.kind === "group") {
        api.toggleGroupExpanded(rowId as DataGridGroupRowId);
      }
    },
  };
}

/** A column's aggregate over one group (or the footer); re-renders when it is invalidated. */
export function useDataGridAggregate<TColumnId = string>(
  grid: AnyGrid,
  groupRowId: DataGridGroupRowId,
  columnId: TColumnId,
): unknown {
  const api = requireModule<DataGridGroupingApi<unknown, TColumnId>, unknown>(grid, "grouping").api;
  const subscribe = useCallback(
    (listener: () => void) =>
      grid.subscribeCell({ rowId: groupRowId, columnId } as never, listener),
    [grid, groupRowId, columnId],
  );
  const getSnapshot = useCallback(
    () => api.getAggregate(groupRowId, columnId),
    [api, groupRowId, columnId],
  );

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
