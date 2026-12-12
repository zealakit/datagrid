import { useCallback, useId, useMemo, useRef, useSyncExternalStore } from "react";
import { useIsomorphicLayoutEffect } from "../shared/use-isomorphic-layout-effect.js";
import { createCellAddress } from "@zealakit/datagrid/foundation";
import { getInternal } from "../shared/internal.js";
import { createCellStateReader, formatEdges } from "@zealakit/datagrid-dom/state/cell-state";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridCellProps,
  DataGridCellResult,
  DataGridEditingSession,
  DataGridResolvedCapabilities,
  DataGridResolvedRange,
  DataGridSelectionState,
  DataGridState,
  DataGridView,
} from "../types/index.js";

export function useDataGridState<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridState<TRowId, TColumnId> {
  const subscribe = useCallback((listener: () => void) => grid.subscribe(listener), [grid]);
  const getSnapshot = useCallback(() => grid.getState(), [grid]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Re-renders when `setCapabilities` changes the grid's interaction capabilities. */
export function useDataGridCapabilities<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridResolvedCapabilities {
  const subscribe = useCallback((listener: () => void) => grid.subscribe(listener), [grid]);
  const getSnapshot = useCallback(() => grid.getCapabilities(), [grid]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Reads a module registered through `createDataGrid({ modules })`. Returns `undefined` when no
 * module has that name. The state re-renders on the module's own `subscribe`.
 */
export function useDataGridModule<TApi = unknown, TState = unknown>(
  // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance; only getModule is used
  grid: DataGrid<any, any, any>,
  name: string,
): { readonly api: TApi; readonly state: TState | undefined } | undefined {
  const handle = grid.getModule<TApi, TState>(name);
  const subscribe = useCallback(
    (listener: () => void) => handle?.subscribe(listener) ?? (() => {}),
    [handle],
  );
  const getSnapshot = useCallback(() => handle?.getState(), [handle]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return useMemo(() => (handle ? { api: handle.api, state } : undefined), [handle, state]);
}

/**
 * Row IDs in display order. The array keeps its identity across data-only edits and row
 * replacement, so row lists re-render only when rows are added, removed or reordered.
 */
export function useDataGridRowIds<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): readonly TRowId[] {
  const subscribe = useCallback((listener: () => void) => grid.subscribeView(listener), [grid]);
  const getSnapshot = useCallback(() => grid.getView().rowIds, [grid]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Column IDs in display order, with the same identity guarantee as `useDataGridRowIds`. */
export function useDataGridColumnIds<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): readonly TColumnId[] {
  const subscribe = useCallback((listener: () => void) => grid.subscribeView(listener), [grid]);
  const getSnapshot = useCallback(() => grid.getView().columnIds, [grid]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useDataGridView<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridView<TRow, TRowId, TColumnId> {
  const subscribe = useCallback((listener: () => void) => grid.subscribeView(listener), [grid]);
  const getSnapshot = useCallback(() => grid.getView(), [grid]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useDataGridSelection<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridSelectionState<TRowId, TColumnId> {
  const internal = getInternal(grid);
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribe(() => listener()),
    [internal],
  );
  const getSnapshot = useCallback(() => internal.store.getSelectionState(), [internal]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useDataGridEditing<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridEditingSession<TRowId, TColumnId> | null {
  const internal = getInternal(grid);
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribe(() => listener()),
    [internal],
  );
  const getSnapshot = useCallback(() => internal.store.getState().editing, [internal]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useDataGridRange<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridResolvedRange<TRowId, TColumnId> | null {
  const internal = getInternal(grid);
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribeRange(listener),
    [internal],
  );
  const getSnapshot = useCallback(() => internal.store.getRange(), [internal]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useDataGridCell<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  cell: DataGridCellAddress<TRowId, TColumnId>,
): DataGridCellResult {
  const internal = getInternal(grid);
  const rowId = cell.rowId;
  const columnId = cell.columnId;
  const address = useMemo(() => createCellAddress(rowId, columnId), [rowId, columnId]);
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribeCell(address, listener),
    [internal, address],
  );
  const readSnapshot = useMemo(() => createCellStateReader(internal, address), [internal, address]);
  const getSnapshot = readSnapshot;

  const cellState = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const id = useId();
  const cellElementRef = useRef<HTMLElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const registerCell = useCallback(
    (element: HTMLElement | null) => {
      cleanupRef.current?.();
      cleanupRef.current = null;
      cellElementRef.current = element;

      if (element) {
        cleanupRef.current = internal.focus.registerCell({ rowId, columnId }, element);
      }
    },
    [internal, rowId, columnId],
  );

  useIsomorphicLayoutEffect(
    () => () => {
      const element = cellElementRef.current;
      const editing = internal.store.getState().editing;
      const editingThisCell =
        editing !== null && editing.cell.rowId === rowId && editing.cell.columnId === columnId;

      // Virtualized/Strict remounts keep the Core edit session. Falling back to
      // the container here drops focus before the remounted editor can reclaim it.
      if (
        element &&
        !editingThisCell &&
        (document.activeElement === element || element.contains(document.activeElement))
      ) {
        queueMicrotask(() => {
          internal.focus.focusFallback();
        });
      }
    },
    [internal, rowId, columnId],
  );

  // A server-side placeholder row: its block has not loaded (the ID changes once it does).
  const loading = grid.server?.isPlaceholder(rowId) ?? false;
  const edgeAttribute = cellState.rangeEdges ? formatEdges(cellState.rangeEdges) : undefined;
  const cellProps = useMemo<DataGridCellProps>(
    () => ({
      id,
      "data-data-grid-cell": "" as const,
      ref: registerCell,
      role: "gridcell",
      "aria-selected": cellState.selected,
      ...(cellState.editable ? {} : { "aria-readonly": true as const }),
      // State markers for CSS, including `forced-colors` / high-contrast styling.
      ...(cellState.active ? { "data-active": "" as const } : {}),
      ...(cellState.isSelectedCell ? { "data-selected": "" as const } : {}),
      ...(cellState.inRange ? { "data-in-range": "" as const } : {}),
      ...(cellState.editing ? { "data-editing": "" as const } : {}),
      ...(loading ? { "data-loading": "" as const } : {}),
      ...(edgeAttribute ? { "data-range-edge": edgeAttribute } : {}),
      ...(cellState.isRangeAnchor ? { "data-range-anchor": "" as const } : {}),
      ...(cellState.pinned
        ? {
            "data-pinned": cellState.pinned,
            ...(cellState.pinnedEdge ? { "data-pinned-edge": "" as const } : {}),
          }
        : {}),
      ...(cellState.searchMatch
        ? { "data-search-match": cellState.searchCurrent ? ("current" as const) : ("" as const) }
        : {}),
      ...(cellState.align ? { "data-align": cellState.align } : {}),
      ...(cellState.verticalAlign ? { "data-vertical-align": cellState.verticalAlign } : {}),
      tabIndex: cellState.active ? 0 : -1,
    }),
    [
      id,
      registerCell,
      cellState.active,
      cellState.editable,
      cellState.selected,
      cellState.isSelectedCell,
      cellState.inRange,
      cellState.editing,
      loading,
      cellState.isRangeAnchor,
      cellState.pinned,
      cellState.pinnedEdge,
      cellState.searchMatch,
      cellState.searchCurrent,
      cellState.align,
      cellState.verticalAlign,
      edgeAttribute,
    ],
  );

  return useMemo(
    () => ({
      active: cellState.active,
      selected: cellState.selected,
      isSelectedCell: cellState.isSelectedCell,
      inRange: cellState.inRange,
      isRangeAnchor: cellState.isRangeAnchor,
      rangeEdges: cellState.rangeEdges,
      editing: cellState.editing,
      editable: cellState.editable,
      searchMatch: cellState.searchMatch,
      searchCurrent: cellState.searchCurrent,
      ...(cellState.align !== undefined ? { align: cellState.align } : {}),
      ...(cellState.verticalAlign !== undefined ? { verticalAlign: cellState.verticalAlign } : {}),
      loading,
      cellProps,
    }),
    [cellState, cellProps, loading],
  );
}
