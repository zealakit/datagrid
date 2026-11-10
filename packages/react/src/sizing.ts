import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { KeyboardEventHandler, MouseEventHandler, PointerEventHandler } from "react";
import { autoFitColumn, autoFitRow } from "./auto-fit";
import { getInternal } from "./internal";
import type {
  DataGrid,
  DataGridColumnResizeStartResult,
  DataGridColumnSize,
  DataGridResizeSession,
  DataGridRowSize,
  DataGridSizingState,
} from "./types";

export type DataGridColumnSizeResult = DataGridColumnSize & {
  readonly resizing: boolean;
};

export type DataGridRowSizeResult = DataGridRowSize & {
  readonly resizing: boolean;
};

export type DataGridResizeHandleProps = {
  readonly role: "separator";
  /**
   * Resize handles are pointer-focusable and keyboard-operable when focused, but
   * are not page tab stops. Header keyboard resizing provides tab-free access.
   */
  readonly tabIndex: -1;
  readonly "aria-orientation": "vertical" | "horizontal";
  readonly "aria-valuenow": number;
  readonly "aria-valuemin": number;
  readonly "aria-valuemax": number;
  readonly "data-data-grid-resize-handle": "column" | "row";
  readonly "data-resizing"?: "true";
  readonly onPointerDown: PointerEventHandler<HTMLElement>;
  readonly onKeyDown: KeyboardEventHandler<HTMLElement>;
  readonly onDoubleClick: MouseEventHandler<HTMLElement>;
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

type ResizeAxis = "column" | "row";

type ResizeInteractionOptions<TRowId, TColumnId> = {
  readonly axis: ResizeAxis;
  readonly id: TRowId | TColumnId;
  readonly size: number;
  readonly minSize: number;
  readonly maxSize: number;
  readonly resizing: boolean;
  readonly start: () =>
    | DataGridColumnResizeStartResult<TRowId, TColumnId>
    | ReturnType<DataGrid<unknown, TRowId, TColumnId>["startRowResize"]>;
  readonly update: (sessionId: import("./types").DataGridResizeSessionId, size: number) => void;
  readonly commit: (sessionId: import("./types").DataGridResizeSessionId) => void;
  readonly cancel: (sessionId: import("./types").DataGridResizeSessionId) => void;
  readonly setSize: (size: number) => void;
  readonly autoFit: (handle: HTMLElement) => void;
};

function useResizeInteraction<TRowId, TColumnId>(
  options: ResizeInteractionOptions<TRowId, TColumnId>,
): DataGridResizeHandleProps {
  const cleanupRef = useRef<(() => void) | null>(null);
  const activeSessionRef = useRef<import("./types").DataGridResizeSessionId | null>(null);
  const {
    axis,
    size,
    minSize,
    maxSize,
    resizing,
    start,
    update,
    commit,
    cancel,
    setSize,
    autoFit,
  } = options;

  const finish = useCallback((): void => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  useEffect(
    () => () => {
      finish();
      const activeSession = activeSessionRef.current;
      activeSessionRef.current = null;

      if (activeSession) {
        try {
          cancel(activeSession);
        } catch {
          // The grid may already be disposed while the handle unmounts.
        }
      }
    },
    [cancel, finish],
  );

  const onPointerDown = useCallback<PointerEventHandler<HTMLElement>>(
    (event) => {
      if (event.button !== 0 || event.isPrimary === false) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const pointerId = event.pointerId;
      const target = event.currentTarget;
      const startCoordinate = axis === "column" ? event.clientX : event.clientY;
      const previousUserSelect = document.body.style.userSelect;
      const previousCursor = document.body.style.cursor;
      let sessionId: import("./types").DataGridResizeSessionId | null = null;
      let sessionStartSize = 0;

      document.body.style.userSelect = "none";
      document.body.style.cursor = axis === "column" ? "col-resize" : "row-resize";

      try {
        target.setPointerCapture(pointerId);
      } catch {
        // Pointer capture is unavailable in some environments; window listeners
        // still keep the drag alive.
      }

      const cleanup = (): void => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleCancel);
        document.body.style.userSelect = previousUserSelect;
        document.body.style.cursor = previousCursor;

        try {
          if (target.hasPointerCapture(pointerId)) {
            target.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore environments without pointer capture.
        }
      };

      const startSession = (): boolean => {
        if (sessionId) {
          return true;
        }

        const result = start();

        if (result.status !== "started") {
          return false;
        }

        sessionId = result.session.id;
        sessionStartSize = result.session.startSize;
        activeSessionRef.current = sessionId;

        return true;
      };

      const handleMove = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId !== pointerId) {
          return;
        }

        if (nativeEvent.buttons === 0) {
          cleanup();
          cleanupRef.current = null;
          activeSessionRef.current = null;

          if (sessionId) {
            commit(sessionId);
          }

          return;
        }

        if (!startSession()) {
          cleanup();
          cleanupRef.current = null;
          return;
        }

        const coordinate = axis === "column" ? nativeEvent.clientX : nativeEvent.clientY;

        update(
          sessionId as import("./types").DataGridResizeSessionId,
          sessionStartSize + coordinate - startCoordinate,
        );
      };

      const handleUp = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId !== pointerId) {
          return;
        }

        cleanup();
        cleanupRef.current = null;
        activeSessionRef.current = null;

        if (sessionId) {
          commit(sessionId);
        }
      };

      const handleCancel = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId !== pointerId) {
          return;
        }

        cleanup();
        cleanupRef.current = null;
        activeSessionRef.current = null;

        if (sessionId) {
          cancel(sessionId);
        }
      };

      window.addEventListener("pointermove", handleMove, { passive: true });
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleCancel);
      cleanupRef.current = cleanup;
    },
    [axis, cancel, commit, start, update],
  );

  const onDoubleClick = useCallback<MouseEventHandler<HTMLElement>>(
    (event) => {
      if (event.button !== 0) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (!resizing) {
        autoFit(event.currentTarget);
      }
    },
    [autoFit, resizing],
  );

  const onKeyDown = useCallback<KeyboardEventHandler<HTMLElement>>(
    (event) => {
      const step = event.shiftKey ? 24 : 8;
      let delta = 0;

      if (axis === "column") {
        if (event.key === "ArrowLeft") {
          delta = -step;
        } else if (event.key === "ArrowRight") {
          delta = step;
        }
      } else if (event.key === "ArrowUp") {
        delta = -step;
      } else if (event.key === "ArrowDown") {
        delta = step;
      }

      if (delta === 0) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      setSize(size + delta);
    },
    [axis, setSize, size],
  );

  return useMemo(
    () => ({
      role: "separator",
      tabIndex: -1,
      "aria-orientation": axis === "column" ? "vertical" : "horizontal",
      "aria-valuenow": size,
      "aria-valuemin": minSize,
      "aria-valuemax": maxSize,
      "data-data-grid-resize-handle": axis,
      ...(resizing ? { "data-resizing": "true" as const } : {}),
      onPointerDown,
      onKeyDown,
      onDoubleClick,
    }),
    [axis, maxSize, minSize, onDoubleClick, onKeyDown, onPointerDown, resizing, size],
  );
}

export function useDataGridColumnResize<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  columnId: TColumnId,
): DataGridColumnResizeResult {
  const size = useColumnSizeSnapshot(grid, columnId);
  const start = useCallback(() => grid.startColumnResize(columnId), [grid, columnId]);
  const update = useCallback(
    (sessionId: import("./types").DataGridResizeSessionId, width: number) => {
      grid.updateColumnResize(sessionId, width);
    },
    [grid],
  );
  const commit = useCallback(
    (sessionId: import("./types").DataGridResizeSessionId) => {
      grid.commitColumnResize(sessionId);
    },
    [grid],
  );
  const cancel = useCallback(
    (sessionId: import("./types").DataGridResizeSessionId) => {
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
    (sessionId: import("./types").DataGridResizeSessionId, height: number) => {
      grid.updateRowResize(sessionId, height);
    },
    [grid],
  );
  const commit = useCallback(
    (sessionId: import("./types").DataGridResizeSessionId) => {
      grid.commitRowResize(sessionId);
    },
    [grid],
  );
  const cancel = useCallback(
    (sessionId: import("./types").DataGridResizeSessionId) => {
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
