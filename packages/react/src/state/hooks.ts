import { useCallback, useId, useMemo, useRef, useSyncExternalStore } from "react";
import { useIsomorphicLayoutEffect } from "../shared/use-isomorphic-layout-effect.js";
import { cellAddressesEqual, createCellAddress } from "@zealakit/datagrid-core/foundation";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridCellProps,
  DataGridCellResult,
  DataGridCellState,
  DataGridEditingSession,
  DataGridRangeEdges,
  DataGridResolvedCapabilities,
  DataGridResolvedRange,
  DataGridSelectionState,
  DataGridState,
  DataGridView,
} from "../types/index.js";

type CellSnapshot = DataGridCellState & {
  readonly dataVersion: number;
  readonly pinned: "left" | "right" | undefined;
  readonly pinnedEdge: boolean;
};

function sameEdges(a: DataGridRangeEdges | null, b: DataGridRangeEdges | null): boolean {
  if (a === null || b === null) {
    return a === b;
  }

  return a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;
}

function formatEdges(edges: DataGridRangeEdges): string | undefined {
  const sides: string[] = [];

  if (edges.top) sides.push("top");
  if (edges.right) sides.push("right");
  if (edges.bottom) sides.push("bottom");
  if (edges.left) sides.push("left");

  return sides.length > 0 ? sides.join(" ") : undefined;
}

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
  // biome-ignore lint/suspicious/noExplicitAny: any grid instance; only getModule is used.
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
  const snapshotRef = useRef<CellSnapshot | null>(null);

  const getSnapshot = useCallback((): CellSnapshot => {
    const dataVersion = internal.store.getCellVersion(address);
    const state = internal.store.getState();
    const active = cellAddressesEqual(state.activeCell, address);
    const isSelectedCell = cellAddressesEqual(state.selectedCell, address);
    const rangeInfo = internal.store.getCellRangeInfo(address);
    const selected = isSelectedCell || rangeInfo.inRange;
    const editing = state.editing !== null && cellAddressesEqual(state.editing.cell, address);
    const editable = internal.store.isCellEditable(address);
    const search = internal.store.getModule("search")?.api as
      | { isMatch(cell: typeof address): boolean; isCurrent(cell: typeof address): boolean }
      | undefined;
    const layout = internal.store.getModule("columns")?.api as
      | {
          getColumnView(): {
            hidden: ReadonlySet<unknown>;
            pinned: { left: readonly unknown[]; right: readonly unknown[] };
          };
        }
      | undefined;
    let pinned: "left" | "right" | undefined;
    let pinnedEdge = false;

    if (layout) {
      const { hidden, pinned: groups } = layout.getColumnView();
      const left = groups.left.filter((id) => !hidden.has(id));
      const right = groups.right.filter((id) => !hidden.has(id));

      if (left.includes(address.columnId)) {
        pinned = "left";
        pinnedEdge = Object.is(left[left.length - 1], address.columnId);
      } else if (right.includes(address.columnId)) {
        pinned = "right";
        pinnedEdge = Object.is(right[0], address.columnId);
      }
    }

    const searchMatch = search ? search.isMatch(address) : false;
    const searchCurrent = search ? search.isCurrent(address) : false;
    const cached = snapshotRef.current;

    if (
      cached &&
      cached.dataVersion === dataVersion &&
      cached.active === active &&
      cached.selected === selected &&
      cached.isSelectedCell === isSelectedCell &&
      cached.inRange === rangeInfo.inRange &&
      cached.isRangeAnchor === rangeInfo.isAnchor &&
      sameEdges(cached.rangeEdges, rangeInfo.edges) &&
      cached.editing === editing &&
      cached.pinned === pinned &&
      cached.pinnedEdge === pinnedEdge &&
      cached.searchMatch === searchMatch &&
      cached.searchCurrent === searchCurrent &&
      cached.editable === editable
    ) {
      return cached;
    }

    const next = Object.freeze({
      active,
      selected,
      isSelectedCell,
      inRange: rangeInfo.inRange,
      isRangeAnchor: rangeInfo.isAnchor,
      rangeEdges: rangeInfo.edges,
      editing,
      editable,
      searchMatch,
      searchCurrent,
      pinned,
      pinnedEdge,
      dataVersion,
    });
    snapshotRef.current = next;

    return next;
  }, [internal, address]);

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
      loading,
      cellProps,
    }),
    [cellState, cellProps, loading],
  );
}
