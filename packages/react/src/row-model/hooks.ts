import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import type { ChangeEvent, KeyboardEvent, MouseEvent } from "react";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridColumnCommandStatus,
  DataGridColumnLayoutApi,
  DataGridColumnViewState,
  DataGridFilterModel,
  DataGridHeaderRow,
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

const HINT: Record<string, string> = {
  sorting: "sorting()",
  filtering: "filtering()",
  search: "search()",
  pagination: "pagination()",
  tree: "tree({ getParentId })",
  grouping: "grouping({ initial })",
  columns: "columnLayout()",
};

/** Looks up an installed module or throws a message that says how to install it. */
function requireModule<TApi, TState>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  name: "sorting" | "filtering" | "search" | "pagination" | "tree" | "grouping" | "columns",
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  name: "sorting" | "filtering" | "search" | "pagination" | "tree" | "grouping" | "columns",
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  name: "sorting" | "filtering" | "search" | "pagination" | "tree" | "grouping" | "columns",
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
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
  /** Replaces in the current match (one history operation). */
  readonly replaceCurrent: DataGridSearchApi<TRowId, TColumnId>["replaceCurrent"];
  /** Replaces in every editable match as one grouped write. */
  readonly replaceAll: DataGridSearchApi<TRowId, TColumnId>["replaceAll"];
};

export function useDataGridSearch<TRowId = unknown, TColumnId = string>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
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
      replaceCurrent: api.replaceCurrent,
      replaceAll: api.replaceAll,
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
export function useDataGridPagination(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridPaginationResult {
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
export function useDataGridTree<TRowId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridTreeResult<TRowId> {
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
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
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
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

// --- column layout ------------------------------------------------------------------------------

export type DataGridColumnLayoutResult<TColumnId> = {
  readonly view: DataGridColumnViewState<TColumnId>;
  /** Displayed column IDs: left pinned, centre, right pinned. */
  readonly displayedColumnIds: readonly TColumnId[];
  readonly headerRows: readonly DataGridHeaderRow<TColumnId>[];
  readonly setColumnView: DataGridColumnLayoutApi<TColumnId>["setColumnView"];
  readonly setColumnHidden: DataGridColumnLayoutApi<TColumnId>["setColumnHidden"];
  readonly toggleColumn: DataGridColumnLayoutApi<TColumnId>["toggleColumn"];
  readonly showAllColumns: DataGridColumnLayoutApi<TColumnId>["showAllColumns"];
  readonly moveColumn: DataGridColumnLayoutApi<TColumnId>["moveColumn"];
  readonly setColumnOrder: DataGridColumnLayoutApi<TColumnId>["setColumnOrder"];
  readonly pinColumn: DataGridColumnLayoutApi<TColumnId>["pinColumn"];
};

/** The column layout and its commands. Re-renders when it changes. */
export function useDataGridColumnLayout<TColumnId = string>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridColumnLayoutResult<TColumnId> {
  const { handle, state } = useModuleState<
    DataGridColumnLayoutApi<TColumnId>,
    DataGridColumnViewState<TColumnId>
  >(grid, "columns");
  const api = handle.api;

  return useMemo(
    () => ({
      view: state,
      displayedColumnIds: api.getDisplayedColumnIds(),
      headerRows: api.getHeaderRows(),
      setColumnView: api.setColumnView,
      setColumnHidden: api.setColumnHidden,
      toggleColumn: api.toggleColumn,
      showAllColumns: api.showAllColumns,
      moveColumn: api.moveColumn,
      setColumnOrder: api.setColumnOrder,
      pinColumn: api.pinColumn,
    }),
    [api, state],
  );
}

export type DataGridColumnVisibilityItem<TColumnId> = {
  readonly id: TColumnId;
  readonly visible: boolean;
  /** `false` when the column definition sets `hideable: false`. */
  readonly hideable: boolean;
};

/** Everything needed for an app-owned "columns" menu: each column with its visibility. */
export function useDataGridColumnVisibility<TColumnId = string>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): {
  readonly columns: readonly DataGridColumnVisibilityItem<TColumnId>[];
  readonly toggleColumn: (columnId: TColumnId) => DataGridColumnCommandStatus;
  readonly setColumnHidden: (columnId: TColumnId, hidden: boolean) => DataGridColumnCommandStatus;
  readonly showAllColumns: () => DataGridColumnCommandStatus;
} {
  const layout = useDataGridColumnLayout<TColumnId>(grid);

  return useMemo(
    () => ({
      columns: (grid.columns as readonly { id: TColumnId; hideable?: boolean }[]).map((column) => ({
        id: column.id,
        visible: !layout.view.hidden.has(column.id),
        hideable: column.hideable !== false,
      })),
      toggleColumn: layout.toggleColumn,
      setColumnHidden: layout.setColumnHidden,
      showAllColumns: layout.showAllColumns,
    }),
    [grid, layout],
  );
}

/** Header rows (group spans and depth) for multi-level headers. */
export function useDataGridHeaderRows<TColumnId = string>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): readonly DataGridHeaderRow<TColumnId>[] {
  return useDataGridColumnLayout<TColumnId>(grid).headerRows;
}

export type DataGridColumnDragState<TColumnId> = {
  readonly columnId: TColumnId;
  readonly overColumnId: TColumnId | null;
  readonly position: "before" | "after";
};

type DragStore = {
  state: DataGridColumnDragState<unknown> | null;
  readonly listeners: Set<() => void>;
  readonly ids: Map<string, unknown>;
  suppressClick: boolean;
};

const dragStores = new WeakMap<object, DragStore>();

function dragStoreFor(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DragStore {
  let store = dragStores.get(grid);

  if (!store) {
    store = { state: null, listeners: new Set(), ids: new Map(), suppressClick: false };
    dragStores.set(grid, store);
  }

  return store;
}

function publishDrag(store: DragStore, next: DataGridColumnDragState<unknown> | null): void {
  store.state = next;

  for (const listener of [...store.listeners]) {
    listener();
  }
}

/** The live drag (or `null`) for drawing a drop indicator. */
export function useDataGridColumnDragState<TColumnId = string>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridColumnDragState<TColumnId> | null {
  const store = dragStoreFor(grid);
  const subscribe = useCallback(
    (listener: () => void) => {
      store.listeners.add(listener);

      return () => {
        store.listeners.delete(listener);
      };
    },
    [store],
  );
  const getSnapshot = useCallback(() => store.state, [store]);

  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  ) as DataGridColumnDragState<TColumnId> | null;
}

export type DataGridColumnDragProps = {
  readonly "data-column-drag-id": string;
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  /** Swallows the click that ends a drag so it does not also sort or select. */
  readonly onClickCapture: (event: { stopPropagation(): void; preventDefault(): void }) => void;
  /** Ctrl/Cmd+Shift+ArrowLeft/ArrowRight moves the column one slot. */
  readonly onKeyDown: (event: {
    readonly key: string;
    readonly ctrlKey: boolean;
    readonly metaKey: boolean;
    readonly shiftKey: boolean;
    preventDefault(): void;
  }) => void;
};

const DRAG_THRESHOLD_PX = 4;

/**
 * Pointer-based column reorder for a header (no HTML5 drag and drop, which is unreliable on
 * touch), plus the keyboard move. Temporary window listeners exist only during a drag and are
 * removed on pointer up, cancel or window blur. `onMove` receives the command status for an
 * app-owned announcement.
 */
export function getDataGridColumnDragProps<TColumnId = string>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  columnId: TColumnId,
  options?: { readonly onMove?: (status: DataGridColumnCommandStatus) => void },
): DataGridColumnDragProps {
  const api = requireModule<DataGridColumnLayoutApi<TColumnId>, unknown>(grid, "columns").api;
  const store = dragStoreFor(grid);
  const key = String(columnId);

  store.ids.set(key, columnId);

  return {
    "data-column-drag-id": key,
    onPointerDown(event) {
      if (event.button !== 0 || event.isPrimary === false) {
        return;
      }

      const startX = event.clientX;
      const startY = event.clientY;
      let dragging = false;

      const finish = (apply: boolean): void => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        window.removeEventListener("blur", cancel);

        const current = store.state;

        publishDrag(store, null);

        if (apply && dragging && current && current.overColumnId !== null) {
          const target =
            current.position === "before"
              ? { before: current.overColumnId as TColumnId }
              : { after: current.overColumnId as TColumnId };

          const status = api.moveColumn(columnId, target);

          options?.onMove?.(status);
        }
      };
      const move = (moveEvent: PointerEvent): void => {
        if (
          !dragging &&
          Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < DRAG_THRESHOLD_PX
        ) {
          return;
        }

        dragging = true;
        store.suppressClick = true;

        const target = document
          .elementFromPoint(moveEvent.clientX, moveEvent.clientY)
          ?.closest<HTMLElement>("[data-column-drag-id]");
        const overKey = target?.getAttribute("data-column-drag-id");
        const over = overKey !== null && overKey !== undefined ? store.ids.get(overKey) : undefined;
        const rect = target?.getBoundingClientRect();

        publishDrag(store, {
          columnId,
          overColumnId: over === undefined || Object.is(over, columnId) ? null : over,
          position: rect && moveEvent.clientX < rect.left + rect.width / 2 ? "before" : "after",
        });
      };
      const up = (): void => finish(true);
      const cancel = (): void => finish(false);

      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      window.addEventListener("blur", cancel);
    },
    onClickCapture(event) {
      if (store.suppressClick) {
        store.suppressClick = false;
        event.stopPropagation();
        event.preventDefault();
      }
    },
    onKeyDown(event) {
      if (
        !(event.ctrlKey || event.metaKey) ||
        !event.shiftKey ||
        (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
      ) {
        return;
      }

      const displayed = api.getDisplayedColumnIds();
      const index = displayed.findIndex((id) => Object.is(id, columnId));

      if (index < 0) {
        return;
      }

      event.preventDefault();
      const status = api.moveColumn(columnId, index + (event.key === "ArrowLeft" ? -1 : 1));

      options?.onMove?.(status);
    },
  };
}

export type DataGridPinnedOffsets<TColumnId> = {
  readonly left: ReadonlyMap<TColumnId, number>;
  readonly right: ReadonlyMap<TColumnId, number>;
  readonly leftWidth: number;
  readonly rightWidth: number;
  /** Logical aliases: columns pinned to the start / end of the row (left / right in LTR). */
  readonly start: ReadonlyMap<TColumnId, number>;
  readonly end: ReadonlyMap<TColumnId, number>;
  /** Sticky style for a pinned column's cells and header (empty for unpinned columns). */
  readonly getStyle: (columnId: TColumnId) => CSSProperties | undefined;
};

/**
 * Sticky offsets for pinned columns from the current widths. Opt in by applying `getStyle` to
 * the cells; headless users can ignore it and lay out with the `data-pinned` attributes instead.
 */
export function useDataGridPinnedOffsets<TColumnId = string>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  options?: DataGridPinnedOffsetsOptions,
): DataGridPinnedOffsets<TColumnId> {
  requireModule(grid, "columns");

  return usePinnedOffsets<TColumnId>(grid, options?.direction);
}

export type DataGridPinnedOffsetsOptions = {
  /**
   * `"rtl"` swaps the physical sticky sides (start-pinned columns stick to the right) while
   * `left`/`right` keep meaning "start"/"end" of the displayed order. Defaults to `"ltr"`.
   */
  readonly direction?: "ltr" | "rtl";
};

/** Like `useDataGridPinnedOffsets` but inert (no pinned columns) when the module is not installed. */
export function useOptionalPinnedOffsets<TColumnId = string>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridPinnedOffsets<TColumnId> {
  return usePinnedOffsets<TColumnId>(grid);
}

function usePinnedOffsets<TColumnId>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  direction: "ltr" | "rtl" = "ltr",
): DataGridPinnedOffsets<TColumnId> {
  const view = useOptionalModuleState(grid, "columns") as
    | DataGridColumnViewState<TColumnId>
    | undefined;
  const subscribe = useCallback((listener: () => void) => grid.subscribeSizing(listener), [grid]);
  const getSnapshot = useCallback(() => grid.getSizingState().version, [grid]);
  const sizingVersion = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return useMemo(() => {
    const widthOf = (id: TColumnId): number => (grid.getColumnWidth(id) as number | null) ?? 0;
    const left = new Map<TColumnId, number>();
    const right = new Map<TColumnId, number>();
    let leftWidth = 0;
    let rightWidth = 0;

    if (view) {
      for (const id of view.pinned.left.filter((candidate) => !view.hidden.has(candidate))) {
        left.set(id, leftWidth);
        leftWidth += widthOf(id);
      }

      for (const id of [...view.pinned.right]
        .reverse()
        .filter((candidate) => !view.hidden.has(candidate))) {
        right.set(id, rightWidth);
        rightWidth += widthOf(id);
      }
    }

    void sizingVersion;

    return {
      left,
      right,
      leftWidth,
      rightWidth,
      start: left,
      end: right,
      getStyle(columnId) {
        const startSide = direction === "rtl" ? "right" : "left";
        const endSide = direction === "rtl" ? "left" : "right";

        if (left.has(columnId)) {
          return { position: "sticky", [startSide]: left.get(columnId) as number, zIndex: 1 };
        }

        if (right.has(columnId)) {
          return { position: "sticky", [endSide]: right.get(columnId) as number, zIndex: 1 };
        }

        return undefined;
      },
    };
  }, [grid, view, sizingVersion, direction]);
}

/** Reads the container's width and feeds `grid.setContainerWidth` so `flex` columns fill it. */
export function useDataGridContainerWidth(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  element: HTMLElement | null,
): void {
  useEffect(() => {
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }

    const apply = (): void => {
      grid.setContainerWidth(element.clientWidth);
    };

    apply();

    const observer = new ResizeObserver(apply);

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [grid, element]);
}
