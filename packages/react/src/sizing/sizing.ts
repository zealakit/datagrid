import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { autoFitColumn, autoFitRow } from "./auto-fit.js";
import { getInternal } from "../shared/internal.js";
import { useResizeInteraction, type DataGridResizeHandleProps } from "./resize-interaction.js";
import type {
  DataGrid,
  DataGridColumnSize,
  DataGridResizeSession,
  DataGridResizeSessionId,
  DataGridRowSize,
  DataGridSizingState,
} from "../types/index.js";

export type { DataGridResizeHandleProps } from "./resize-interaction.js";

export type DataGridColumnSizeResult = DataGridColumnSize & {
  readonly resizing: boolean;
};

export type DataGridRowSizeResult = DataGridRowSize & {
  readonly resizing: boolean;
};

export type DataGridColumnResizeResult = DataGridColumnSizeResult & {
  readonly handleProps: DataGridResizeHandleProps;
};

export type DataGridRowResizeResult = DataGridRowSizeResult & {
  readonly handleProps: DataGridResizeHandleProps;
};

function useColumnSizeSnapshot<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  columnId: TColumnId,
): DataGridColumnSizeResult {
  const internal = getInternal(grid);
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribeColumnSize(columnId, listener),
    [internal, columnId],
  );
  const snapshotRef = useRef<DataGridColumnSizeResult | null>(null);

  const getSnapshot = useCallback((): DataGridColumnSizeResult => {
    const size = internal.store.getColumnSize(columnId);

    if (!size) {
      throw new Error(`Unknown column for sizing: ${String(columnId)}.`);
    }

    const resize = internal.store.getSizingState().resize;
    const resizing =
      resize?.axis === "column" && (resize.columnId as unknown) === (columnId as unknown);
    const cached = snapshotRef.current;

    if (
      cached &&
      cached.width === size.width &&
      cached.minWidth === size.minWidth &&
      cached.maxWidth === size.maxWidth &&
      cached.resizing === resizing
    ) {
      return cached;
    }

    const next = Object.freeze({ ...size, resizing });
    snapshotRef.current = next;

    return next;
  }, [internal, columnId]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

function useRowSizeSnapshot<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  rowId: TRowId,
): DataGridRowSizeResult {
  const internal = getInternal(grid);
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribeRowSize(rowId, listener),
    [internal, rowId],
  );
  const snapshotRef = useRef<DataGridRowSizeResult | null>(null);

  const getSnapshot = useCallback((): DataGridRowSizeResult => {
    const size = internal.store.getRowSize(rowId);

    if (!size) {
      throw new Error(`Unknown row for sizing: ${String(rowId)}.`);
    }

    const resize = internal.store.getSizingState().resize;
    const resizing = resize?.axis === "row" && (resize.rowId as unknown) === (rowId as unknown);
    const cached = snapshotRef.current;

    if (
      cached &&
      cached.height === size.height &&
      cached.minHeight === size.minHeight &&
      cached.maxHeight === size.maxHeight &&
      cached.resizing === resizing
    ) {
      return cached;
    }

    const next = Object.freeze({ ...size, resizing });
    snapshotRef.current = next;

    return next;
  }, [internal, rowId]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useDataGridSizing<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridSizingState<TRowId, TColumnId> {
  const internal = getInternal(grid);
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribeSizing(listener),
    [internal],
  );
  const getSnapshot = useCallback(() => internal.store.getSizingState(), [internal]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useDataGridResizeSession<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridResizeSession<TRowId, TColumnId> | null {
  const internal = getInternal(grid);
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribeSizing(listener),
    [internal],
  );
  const getSnapshot = useCallback(() => internal.store.getSizingState().resize, [internal]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useDataGridColumnSize<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  columnId: TColumnId,
): DataGridColumnSizeResult {
  return useColumnSizeSnapshot(grid, columnId);
}

export function useDataGridRowSize<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  rowId: TRowId,
): DataGridRowSizeResult {
  return useRowSizeSnapshot(grid, rowId);
}

export function useDataGridColumnResize<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  columnId: TColumnId,
): DataGridColumnResizeResult {
  const size = useColumnSizeSnapshot(grid, columnId);
  const start = useCallback(() => grid.startColumnResize(columnId), [grid, columnId]);
  const update = useCallback(
    (sessionId: DataGridResizeSessionId, width: number) => {
      grid.updateColumnResize(sessionId, width);
    },
    [grid],
  );
  const commit = useCallback(
    (sessionId: DataGridResizeSessionId) => {
      grid.commitColumnResize(sessionId);
    },
    [grid],
  );
  const cancel = useCallback(
    (sessionId: DataGridResizeSessionId) => {
      grid.cancelColumnResize(sessionId);
    },
    [grid],
  );
  const setSize = useCallback(
    (width: number) => {
      grid.setColumnWidth(columnId, width);
    },
    [grid, columnId],
  );
  const autoFit = useCallback(
    (handle: HTMLElement) => {
      autoFitColumn(grid, columnId, handle);
    },
    [columnId, grid],
  );
  const handleProps = useResizeInteraction({
    axis: "column",
    id: columnId,
    size: size.width,
    minSize: size.minWidth,
    maxSize: size.maxWidth,
    resizing: size.resizing,
    start,
    update,
    commit,
    cancel,
    setSize,
    autoFit,
  });

  return useMemo(() => ({ ...size, handleProps }), [handleProps, size]);
}

export function useDataGridRowResize<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  rowId: TRowId,
): DataGridRowResizeResult {
  const size = useRowSizeSnapshot(grid, rowId);
  const start = useCallback(() => grid.startRowResize(rowId), [grid, rowId]);
  const update = useCallback(
    (sessionId: DataGridResizeSessionId, height: number) => {
      grid.updateRowResize(sessionId, height);
    },
    [grid],
  );
  const commit = useCallback(
    (sessionId: DataGridResizeSessionId) => {
      grid.commitRowResize(sessionId);
    },
    [grid],
  );
  const cancel = useCallback(
    (sessionId: DataGridResizeSessionId) => {
      grid.cancelRowResize(sessionId);
    },
    [grid],
  );
  const setSize = useCallback(
    (height: number) => {
      grid.setRowHeight(rowId, height);
    },
    [grid, rowId],
  );
  const autoFit = useCallback(
    (handle: HTMLElement) => {
      autoFitRow(grid, rowId, handle);
    },
    [grid, rowId],
  );
  const handleProps = useResizeInteraction({
    axis: "row",
    id: rowId,
    size: size.height,
    minSize: size.minHeight,
    maxSize: size.maxHeight,
    resizing: size.resizing,
    start,
    update,
    commit,
    cancel,
    setSize,
    autoFit,
  });

  return useMemo(() => ({ ...size, handleProps }), [handleProps, size]);
}
