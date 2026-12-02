import { clampSize, isFiniteSize } from "./constraints.js";
import type {
  ColumnResizeStartResult,
  GridColumnResizeSession,
  GridRowResizeSession,
  ResizeCancelResult,
  ResizeCommitResult,
  ResizeSessionId,
  ResizeUpdateResult,
  RowResizeStartResult,
} from "./types.js";
import type { StoreKernel } from "../store/index.js";
import type { SizingContext } from "./context.js";

/** The single in-flight column or row resize: start, update, commit, and cancel. */
export function createResizeSession<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  z: SizingContext<TRow, TRowId, TColumnId>,
) {
  const { ensureActive } = k;
  const {
    columnWidths,
    rowHeights,
    refreshSizing,
    getColumnSize,
    getRowSize,
    notifyColumnWidths,
    notifyRowHeights,
  } = z;

  function startColumnResize(columnId: TColumnId): ColumnResizeStartResult<TRowId, TColumnId> {
    ensureActive();

    if (z.resizeSession) {
      return { status: "resize-active", session: z.resizeSession };
    }

    const size = getColumnSize(columnId);

    if (!size) {
      return { status: "invalid-column", columnId };
    }

    z.resizeSequence += 1;
    z.resizeSession = {
      id: `resize-${z.resizeSequence}` as ResizeSessionId,
      axis: "column",
      columnId,
      startSize: size.width,
      size: size.width,
      minSize: size.minWidth,
      maxSize: size.maxWidth,
    };
    refreshSizing(columnId, undefined, false);

    return {
      status: "started",
      session: z.resizeSession as GridColumnResizeSession<TColumnId>,
    };
  }

  function startRowResize(rowId: TRowId): RowResizeStartResult<TRowId, TColumnId> {
    ensureActive();

    if (z.resizeSession) {
      return { status: "resize-active", session: z.resizeSession };
    }

    const size = getRowSize(rowId);

    if (!size) {
      return { status: "invalid-row", rowId };
    }

    z.resizeSequence += 1;
    z.resizeSession = {
      id: `resize-${z.resizeSequence}` as ResizeSessionId,
      axis: "row",
      rowId,
      startSize: size.height,
      size: size.height,
      minSize: size.minHeight,
      maxSize: size.maxHeight,
    };
    refreshSizing(undefined, rowId, false);

    return {
      status: "started",
      session: z.resizeSession as GridRowResizeSession<TRowId>,
    };
  }

  function updateResize(
    sessionId: ResizeSessionId,
    size: number,
    axis: "column" | "row",
  ): ResizeUpdateResult<TRowId, TColumnId> {
    ensureActive();

    if (!z.resizeSession || z.resizeSession.id !== sessionId || z.resizeSession.axis !== axis) {
      return { status: "invalid-session", sessionId };
    }

    if (!isFiniteSize(size) || size <= 0) {
      return { status: "invalid-size", session: z.resizeSession };
    }

    const nextSize = clampSize(size, z.resizeSession.minSize, z.resizeSession.maxSize);

    if (nextSize === z.resizeSession.size) {
      return { status: "unchanged", session: z.resizeSession };
    }

    z.resizeSession = {
      ...z.resizeSession,
      size: nextSize,
    };
    refreshSizing(
      z.resizeSession.axis === "column" ? z.resizeSession.columnId : undefined,
      z.resizeSession.axis === "row" ? z.resizeSession.rowId : undefined,
      false,
    );

    return { status: "updated", session: z.resizeSession };
  }

  function commitResize(
    sessionId: ResizeSessionId,
    axis: "column" | "row",
  ): ResizeCommitResult<TRowId, TColumnId> {
    ensureActive();

    const session = z.resizeSession;

    if (!session || session.id !== sessionId || session.axis !== axis) {
      return { status: "invalid-session", sessionId };
    }

    if (session.axis === "column") {
      columnWidths.set(session.columnId, session.size);
    } else {
      rowHeights.set(session.rowId, session.size);
    }

    z.resizeSession = null;
    refreshSizing(
      session.axis === "column" ? session.columnId : undefined,
      session.axis === "row" ? session.rowId : undefined,
      true,
    );

    if (session.axis === "column") {
      notifyColumnWidths();
    } else {
      notifyRowHeights();
    }

    return {
      status: session.startSize === session.size ? "unchanged" : "committed",
      session,
      size: session.size,
    };
  }

  function cancelResize(
    sessionId: ResizeSessionId,
    axis: "column" | "row",
  ): ResizeCancelResult<TRowId, TColumnId> {
    ensureActive();

    const session = z.resizeSession;

    if (!session || session.id !== sessionId || session.axis !== axis) {
      return { status: "invalid-session", sessionId };
    }

    z.resizeSession = null;
    refreshSizing(
      session.axis === "column" ? session.columnId : undefined,
      session.axis === "row" ? session.rowId : undefined,
      false,
    );

    return { status: "cancelled", session };
  }

  return {
    startColumnResize,
    updateColumnResize(sessionId: ResizeSessionId, width: number) {
      return updateResize(sessionId, width, "column");
    },
    commitColumnResize(sessionId: ResizeSessionId) {
      return commitResize(sessionId, "column");
    },
    cancelColumnResize(sessionId: ResizeSessionId) {
      return cancelResize(sessionId, "column");
    },
    startRowResize,
    updateRowResize(sessionId: ResizeSessionId, height: number) {
      return updateResize(sessionId, height, "row");
    },
    commitRowResize(sessionId: ResizeSessionId) {
      return commitResize(sessionId, "row");
    },
    cancelRowResize(sessionId: ResizeSessionId) {
      return cancelResize(sessionId, "row");
    },
  };
}
