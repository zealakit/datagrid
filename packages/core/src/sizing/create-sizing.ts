import {
  DEFAULT_COLUMN_WIDTH,
  DEFAULT_ROW_HEIGHT,
  MAX_COLUMN_WIDTH,
  MAX_ROW_HEIGHT,
  MIN_COLUMN_WIDTH,
  MIN_ROW_HEIGHT,
  clampSize,
  isFiniteSize,
  validateConstraintRange,
  validatePositiveSize,
} from "./constraints.js";
import type { GridColumn } from "../view/index.js";
import type {
  ColumnResizeStartResult,
  ColumnSize,
  GridColumnResizeSession,
  GridResizeSession,
  GridRowResizeSession,
  GridSizingOptions,
  GridSizingState,
  ResetDimensionResult,
  ResizeCancelResult,
  ResizeCommitResult,
  ResizeSessionId,
  ResizeUpdateResult,
  RowResizeStartResult,
  RowSize,
  SetColumnWidthResult,
  SetRowHeightResult,
} from "./types.js";
import type { StoreKernel } from "../store/index.js";

/**
 * Core-owned row/column sizing: constraints, user sizes, resize sessions, and listeners.
 * All sizing state is private to this factory; `updateView` talks to it through `planViewUpdate`.
 */
export function createSizing<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  sizingOptions: GridSizingOptions<TRow, TRowId, TColumnId> | undefined,
  getRowId: (row: TRow, index: number) => TRowId,
) {
  const { rowsById, columnsById, ensureActive } = k;

  const rowSizing = sizingOptions?.rowSizing;
  const defaultColumnWidth = validatePositiveSize(
    sizingOptions?.defaultColumnWidth,
    DEFAULT_COLUMN_WIDTH,
    "defaultColumnWidth",
  );
  const defaultRowHeight = validatePositiveSize(
    sizingOptions?.defaultRowHeight,
    DEFAULT_ROW_HEIGHT,
    "defaultRowHeight",
  );
  const minimumColumnWidth = validatePositiveSize(
    sizingOptions?.minimumColumnWidth,
    MIN_COLUMN_WIDTH,
    "minimumColumnWidth",
  );
  const maximumColumnWidth = validatePositiveSize(
    sizingOptions?.maximumColumnWidth,
    MAX_COLUMN_WIDTH,
    "maximumColumnWidth",
  );
  const minimumRowHeight = validatePositiveSize(
    sizingOptions?.minimumRowHeight,
    MIN_ROW_HEIGHT,
    "minimumRowHeight",
  );
  const maximumRowHeight = validatePositiveSize(
    sizingOptions?.maximumRowHeight,
    MAX_ROW_HEIGHT,
    "maximumRowHeight",
  );

  validateConstraintRange(minimumColumnWidth, maximumColumnWidth, "Column width");
  validateConstraintRange(minimumRowHeight, maximumRowHeight, "Row height");

  if (defaultColumnWidth < minimumColumnWidth || defaultColumnWidth > maximumColumnWidth) {
    throw new RangeError("defaultColumnWidth must be within the configured column width range.");
  }

  if (defaultRowHeight < minimumRowHeight || defaultRowHeight > maximumRowHeight) {
    throw new RangeError("defaultRowHeight must be within the configured row height range.");
  }

  let columnConstraints = buildColumnConstraints(k.columns);
  let rowConstraints = buildRowConstraints(k.rows);

  const columnWidths = new Map<TColumnId, number>();
  const rowHeights = new Map<TRowId, number>();

  sizingOptions?.columnWidths?.forEach((width, columnId) => {
    if (!columnsById.has(columnId)) {
      return;
    }

    if (!isFiniteSize(width) || width <= 0) {
      throw new RangeError(`Column width must be a finite positive number: ${String(columnId)}.`);
    }

    const constraints = columnConstraints.get(columnId);
    columnWidths.set(
      columnId,
      constraints ? clampSize(width, constraints.minWidth, constraints.maxWidth) : width,
    );
  });

  sizingOptions?.rowHeights?.forEach((height, rowId) => {
    if (!rowsById.has(rowId)) {
      return;
    }

    if (!isFiniteSize(height) || height <= 0) {
      throw new RangeError(`Row height must be a finite positive number: ${String(rowId)}.`);
    }

    const constraints = rowConstraints.get(rowId);
    rowHeights.set(
      rowId,
      constraints ? clampSize(height, constraints.minHeight, constraints.maxHeight) : height,
    );
  });

  const sizingListeners = new Set<() => void>();
  const columnSizeListeners = new Map<TColumnId, Set<() => void>>();
  const rowSizeListeners = new Map<TRowId, Set<() => void>>();
  let sizingVersion = 0;
  let resizeSequence = 0;
  let resizeSession: GridResizeSession<TRowId, TColumnId> | null = null;
  let sizingState = createSizingState();
  const onColumnWidthsChange = sizingOptions?.onColumnWidthsChange;
  const onRowHeightsChange = sizingOptions?.onRowHeightsChange;

  function buildColumnConstraints(
    sourceColumns: readonly GridColumn<TRow, TColumnId>[],
  ): Map<TColumnId, { minWidth: number; maxWidth: number }> {
    const constraints = new Map<TColumnId, { minWidth: number; maxWidth: number }>();

    sourceColumns.forEach((column) => {
      const minWidth = validatePositiveSize(column.minWidth, minimumColumnWidth, "column.minWidth");
      const maxWidth = validatePositiveSize(column.maxWidth, maximumColumnWidth, "column.maxWidth");
      validateConstraintRange(minWidth, maxWidth, `Column ${String(column.id)}`);
      constraints.set(column.id, { minWidth, maxWidth });
    });

    return constraints;
  }

  function buildRowConstraints(
    sourceRows: readonly TRow[],
  ): Map<TRowId, { minHeight: number; maxHeight: number }> {
    const constraints = new Map<TRowId, { minHeight: number; maxHeight: number }>();

    sourceRows.forEach((row, index) => {
      const rowId = getRowId(row, index);
      const rowConstraints = rowSizing?.(row, index);
      const minHeight = validatePositiveSize(
        rowConstraints?.minHeight,
        minimumRowHeight,
        "row.minHeight",
      );
      const maxHeight = validatePositiveSize(
        rowConstraints?.maxHeight,
        maximumRowHeight,
        "row.maxHeight",
      );
      validateConstraintRange(minHeight, maxHeight, `Row ${String(rowId)}`);
      constraints.set(rowId, { minHeight, maxHeight });
    });

    return constraints;
  }

  function createSizingState(): GridSizingState<TRowId, TColumnId> {
    return Object.freeze({
      defaultColumnWidth,
      defaultRowHeight,
      columnWidths: new Map(columnWidths),
      rowHeights: new Map(rowHeights),
      resize: resizeSession,
      version: sizingVersion,
    });
  }

  function refreshSizing(columnId?: TColumnId, rowId?: TRowId, mapsChanged = false): void {
    sizingVersion += 1;
    sizingState = Object.freeze({
      defaultColumnWidth,
      defaultRowHeight,
      columnWidths: mapsChanged ? new Map(columnWidths) : sizingState.columnWidths,
      rowHeights: mapsChanged ? new Map(rowHeights) : sizingState.rowHeights,
      resize: resizeSession,
      version: sizingVersion,
    });

    const sizingSnapshot = [...sizingListeners];
    const columnSnapshot =
      columnId !== undefined ? [...(columnSizeListeners.get(columnId) ?? [])] : [];
    const rowSnapshot = rowId !== undefined ? [...(rowSizeListeners.get(rowId) ?? [])] : [];

    for (const listener of sizingSnapshot) {
      if (k.disposed) {
        break;
      }

      listener();
    }

    if (!k.disposed) {
      for (const listener of columnSnapshot) {
        if (k.disposed) {
          break;
        }

        listener();
      }
    }

    if (!k.disposed) {
      for (const listener of rowSnapshot) {
        if (k.disposed) {
          break;
        }

        listener();
      }
    }
  }

  function publishSizingView(
    changedColumnIds: ReadonlySet<TColumnId>,
    changedRowIds: ReadonlySet<TRowId>,
    mapsChanged: boolean,
    resizeChanged: boolean,
  ): void {
    if (!mapsChanged && !resizeChanged && changedColumnIds.size === 0 && changedRowIds.size === 0) {
      return;
    }

    sizingVersion += 1;
    sizingState = Object.freeze({
      defaultColumnWidth,
      defaultRowHeight,
      columnWidths: mapsChanged ? new Map(columnWidths) : sizingState.columnWidths,
      rowHeights: mapsChanged ? new Map(rowHeights) : sizingState.rowHeights,
      resize: resizeSession,
      version: sizingVersion,
    });

    const sizingSnapshot = [...sizingListeners];
    const columnSnapshots = [...changedColumnIds].map(
      (columnId) => [...(columnSizeListeners.get(columnId) ?? [])] as const,
    );
    const rowSnapshots = [...changedRowIds].map(
      (rowId) => [...(rowSizeListeners.get(rowId) ?? [])] as const,
    );

    for (const listener of sizingSnapshot) {
      if (k.disposed) {
        break;
      }

      listener();
    }

    if (!k.disposed) {
      for (const listeners of columnSnapshots) {
        for (const listener of listeners) {
          if (k.disposed) {
            break;
          }

          listener();
        }
      }
    }

    if (!k.disposed) {
      for (const listeners of rowSnapshots) {
        for (const listener of listeners) {
          if (k.disposed) {
            break;
          }

          listener();
        }
      }
    }
  }

  function getColumnConstraints(
    columnId: TColumnId,
  ): { minWidth: number; maxWidth: number } | null {
    return columnConstraints.get(columnId) ?? null;
  }

  function getRowConstraints(rowId: TRowId): { minHeight: number; maxHeight: number } | null {
    return rowConstraints.get(rowId) ?? null;
  }

  function getColumnSize(columnId: TColumnId): ColumnSize | null {
    const constraints = getColumnConstraints(columnId);

    if (!constraints) {
      return null;
    }

    if (resizeSession?.axis === "column" && resizeSession.columnId === columnId) {
      return {
        width: resizeSession.size,
        minWidth: resizeSession.minSize,
        maxWidth: resizeSession.maxSize,
      };
    }

    const width =
      columnWidths.get(columnId) ??
      clampSize(defaultColumnWidth, constraints.minWidth, constraints.maxWidth);

    return {
      width,
      minWidth: constraints.minWidth,
      maxWidth: constraints.maxWidth,
    };
  }

  function getRowSize(rowId: TRowId): RowSize | null {
    const constraints = getRowConstraints(rowId);

    if (!constraints) {
      return null;
    }

    if (resizeSession?.axis === "row" && resizeSession.rowId === rowId) {
      return {
        height: resizeSession.size,
        minHeight: resizeSession.minSize,
        maxHeight: resizeSession.maxSize,
      };
    }

    const height =
      rowHeights.get(rowId) ??
      clampSize(defaultRowHeight, constraints.minHeight, constraints.maxHeight);

    return {
      height,
      minHeight: constraints.minHeight,
      maxHeight: constraints.maxHeight,
    };
  }

  function notifyColumnWidths(): void {
    onColumnWidthsChange?.(new Map(columnWidths));
  }

  function notifyRowHeights(): void {
    onRowHeightsChange?.(new Map(rowHeights));
  }

  function startColumnResize(columnId: TColumnId): ColumnResizeStartResult<TRowId, TColumnId> {
    ensureActive();

    if (resizeSession) {
      return { status: "resize-active", session: resizeSession };
    }

    const size = getColumnSize(columnId);

    if (!size) {
      return { status: "invalid-column", columnId };
    }

    resizeSequence += 1;
    resizeSession = {
      id: `resize-${resizeSequence}` as ResizeSessionId,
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
      session: resizeSession as GridColumnResizeSession<TColumnId>,
    };
  }

  function startRowResize(rowId: TRowId): RowResizeStartResult<TRowId, TColumnId> {
    ensureActive();

    if (resizeSession) {
      return { status: "resize-active", session: resizeSession };
    }

    const size = getRowSize(rowId);

    if (!size) {
      return { status: "invalid-row", rowId };
    }

    resizeSequence += 1;
    resizeSession = {
      id: `resize-${resizeSequence}` as ResizeSessionId,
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
      session: resizeSession as GridRowResizeSession<TRowId>,
    };
  }

  function updateResize(
    sessionId: ResizeSessionId,
    size: number,
    axis: "column" | "row",
  ): ResizeUpdateResult<TRowId, TColumnId> {
    ensureActive();

    if (!resizeSession || resizeSession.id !== sessionId || resizeSession.axis !== axis) {
      return { status: "invalid-session", sessionId };
    }

    if (!isFiniteSize(size) || size <= 0) {
      return { status: "invalid-size", session: resizeSession };
    }

    const nextSize = clampSize(size, resizeSession.minSize, resizeSession.maxSize);

    if (nextSize === resizeSession.size) {
      return { status: "unchanged", session: resizeSession };
    }

    resizeSession = {
      ...resizeSession,
      size: nextSize,
    };
    refreshSizing(
      resizeSession.axis === "column" ? resizeSession.columnId : undefined,
      resizeSession.axis === "row" ? resizeSession.rowId : undefined,
      false,
    );

    return { status: "updated", session: resizeSession };
  }

  function commitResize(
    sessionId: ResizeSessionId,
    axis: "column" | "row",
  ): ResizeCommitResult<TRowId, TColumnId> {
    ensureActive();

    const session = resizeSession;

    if (!session || session.id !== sessionId || session.axis !== axis) {
      return { status: "invalid-session", sessionId };
    }

    if (session.axis === "column") {
      columnWidths.set(session.columnId, session.size);
    } else {
      rowHeights.set(session.rowId, session.size);
    }

    resizeSession = null;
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

    const session = resizeSession;

    if (!session || session.id !== sessionId || session.axis !== axis) {
      return { status: "invalid-session", sessionId };
    }

    resizeSession = null;
    refreshSizing(
      session.axis === "column" ? session.columnId : undefined,
      session.axis === "row" ? session.rowId : undefined,
      false,
    );

    return { status: "cancelled", session };
  }

  function setColumnWidth(columnId: TColumnId, width: number): SetColumnWidthResult<TColumnId> {
    ensureActive();

    if (!isFiniteSize(width) || width <= 0) {
      return { status: "invalid-size", columnId, size: width };
    }

    const size = getColumnSize(columnId);

    if (!size) {
      return { status: "invalid-column", columnId };
    }

    const nextWidth = clampSize(width, size.minWidth, size.maxWidth);

    if (columnWidths.get(columnId) === nextWidth) {
      return { status: "unchanged", columnId, width: nextWidth };
    }

    columnWidths.set(columnId, nextWidth);
    refreshSizing(columnId, undefined, true);
    notifyColumnWidths();

    return { status: "set", columnId, width: nextWidth };
  }

  function setRowHeight(rowId: TRowId, height: number): SetRowHeightResult<TRowId> {
    ensureActive();

    if (!isFiniteSize(height) || height <= 0) {
      return { status: "invalid-size", rowId, size: height };
    }

    const size = getRowSize(rowId);

    if (!size) {
      return { status: "invalid-row", rowId };
    }

    const nextHeight = clampSize(height, size.minHeight, size.maxHeight);

    if (rowHeights.get(rowId) === nextHeight) {
      return { status: "unchanged", rowId, height: nextHeight };
    }

    rowHeights.set(rowId, nextHeight);
    refreshSizing(undefined, rowId, true);
    notifyRowHeights();

    return { status: "set", rowId, height: nextHeight };
  }

  function resetColumnWidth(columnId: TColumnId): ResetDimensionResult<TColumnId> {
    ensureActive();

    const size = getColumnSize(columnId);

    if (!size) {
      return { status: "invalid-dimension", id: columnId };
    }

    if (!columnWidths.has(columnId)) {
      return { status: "unchanged", id: columnId, size: size.width };
    }

    columnWidths.delete(columnId);
    refreshSizing(columnId, undefined, true);
    notifyColumnWidths();
    const nextSize = getColumnSize(columnId);

    return {
      status: "reset",
      id: columnId,
      size: nextSize?.width ?? defaultColumnWidth,
    };
  }

  function resetRowHeight(rowId: TRowId): ResetDimensionResult<TRowId> {
    ensureActive();

    const size = getRowSize(rowId);

    if (!size) {
      return { status: "invalid-dimension", id: rowId };
    }

    if (!rowHeights.has(rowId)) {
      return { status: "unchanged", id: rowId, size: size.height };
    }

    rowHeights.delete(rowId);
    refreshSizing(undefined, rowId, true);
    notifyRowHeights();
    const nextSize = getRowSize(rowId);

    return {
      status: "reset",
      id: rowId,
      size: nextSize?.height ?? defaultRowHeight,
    };
  }

  type SizingViewInput = {
    /** Present only when the column model is being replaced. */
    readonly columns: readonly GridColumn<TRow, TColumnId>[] | undefined;
    /** Present only when the row model is being replaced. */
    readonly rows: readonly TRow[] | undefined;
    readonly nextColumnsById: ReadonlyMap<TColumnId, unknown>;
    readonly nextRowsById: ReadonlyMap<TRowId, unknown>;
    readonly nextColumnIds: readonly TColumnId[];
    readonly nextRowIds: readonly TRowId[];
  };

  /**
   * Phase 1 of a view update. Validates constraints (throws before any state changes) and
   * computes which sizes change. `commit` applies them; `publish` notifies after the store has
   * published its own transaction.
   */
  function planViewUpdate(input: SizingViewInput) {
    const { nextColumnsById, nextRowsById, nextColumnIds, nextRowIds } = input;
    // Omitted dimensions keep their existing constraints.
    const nextColumnConstraints = input.columns
      ? buildColumnConstraints(input.columns)
      : columnConstraints;
    const nextRowConstraints = input.rows ? buildRowConstraints(input.rows) : rowConstraints;

    const nextColumnWidths = new Map<TColumnId, number>();
    let widthsChanged = false;

    for (const [columnId, width] of columnWidths) {
      if (!nextColumnsById.has(columnId)) {
        widthsChanged = true;
        continue;
      }

      const constraints = nextColumnConstraints.get(columnId);
      const nextWidth = constraints
        ? clampSize(width, constraints.minWidth, constraints.maxWidth)
        : width;

      if (nextWidth !== width) {
        widthsChanged = true;
      }

      nextColumnWidths.set(columnId, nextWidth);
    }

    const nextRowHeights = new Map<TRowId, number>();
    let heightsChanged = false;

    for (const [rowId, height] of rowHeights) {
      if (!nextRowsById.has(rowId)) {
        heightsChanged = true;
        continue;
      }

      const constraints = nextRowConstraints.get(rowId);
      const nextHeight = constraints
        ? clampSize(height, constraints.minHeight, constraints.maxHeight)
        : height;

      if (nextHeight !== height) {
        heightsChanged = true;
      }

      nextRowHeights.set(rowId, nextHeight);
    }

    const changedColumnIds = new Set<TColumnId>();

    for (const columnId of nextColumnIds) {
      const previousConstraints = columnConstraints.get(columnId);
      const nextConstraints = nextColumnConstraints.get(columnId);

      if (!nextConstraints) {
        continue;
      }

      if (
        !previousConstraints ||
        previousConstraints.minWidth !== nextConstraints.minWidth ||
        previousConstraints.maxWidth !== nextConstraints.maxWidth ||
        columnWidths.get(columnId) !== nextColumnWidths.get(columnId)
      ) {
        changedColumnIds.add(columnId);
      }
    }

    const changedRowIds = new Set<TRowId>();

    for (const rowId of nextRowIds) {
      const previousConstraints = rowConstraints.get(rowId);
      const nextConstraints = nextRowConstraints.get(rowId);

      if (!nextConstraints) {
        continue;
      }

      if (
        !previousConstraints ||
        previousConstraints.minHeight !== nextConstraints.minHeight ||
        previousConstraints.maxHeight !== nextConstraints.maxHeight ||
        rowHeights.get(rowId) !== nextRowHeights.get(rowId)
      ) {
        changedRowIds.add(rowId);
      }
    }

    function commit(): boolean {
      columnConstraints = nextColumnConstraints;
      rowConstraints = nextRowConstraints;
      columnWidths.clear();
      nextColumnWidths.forEach((width, columnId) => {
        columnWidths.set(columnId, width);
      });
      rowHeights.clear();
      nextRowHeights.forEach((height, rowId) => {
        rowHeights.set(rowId, height);
      });

      let resizeChanged = false;

      if (resizeSession) {
        const targetValid =
          resizeSession.axis === "column"
            ? nextColumnsById.has(resizeSession.columnId)
            : nextRowsById.has(resizeSession.rowId);
        const targetConstraintsChanged =
          resizeSession.axis === "column"
            ? changedColumnIds.has(resizeSession.columnId)
            : changedRowIds.has(resizeSession.rowId);

        if (!targetValid || targetConstraintsChanged) {
          resizeSession = null;
          resizeChanged = true;
        }
      }

      for (const rowId of rowSizeListeners.keys()) {
        if (!nextRowsById.has(rowId)) {
          rowSizeListeners.delete(rowId);
        }
      }

      for (const columnId of columnSizeListeners.keys()) {
        if (!nextColumnsById.has(columnId)) {
          columnSizeListeners.delete(columnId);
        }
      }

      return resizeChanged;
    }

    function publish(resizeChanged: boolean): void {
      publishSizingView(
        changedColumnIds,
        changedRowIds,
        widthsChanged || heightsChanged,
        resizeChanged,
      );

      if (widthsChanged) {
        notifyColumnWidths();
      }

      if (heightsChanged) {
        notifyRowHeights();
      }
    }

    return { changedColumnIds, changedRowIds, commit, publish };
  }

  function dispose(): void {
    sizingListeners.clear();
    columnSizeListeners.clear();
    rowSizeListeners.clear();
    resizeSession = null;
  }

  return {
    commands: {
      getSizingState() {
        return sizingState;
      },
      getColumnWidth(columnId: TColumnId) {
        return getColumnSize(columnId)?.width ?? null;
      },
      getRowHeight(rowId: TRowId) {
        return getRowSize(rowId)?.height ?? null;
      },
      getColumnSize,
      getRowSize,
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
      setColumnWidth,
      setRowHeight,
      resetColumnWidth,
      resetRowHeight,
      subscribeSizing(listener: () => void) {
        ensureActive();
        sizingListeners.add(listener);

        let subscribed = true;

        return () => {
          if (!subscribed) {
            return;
          }

          subscribed = false;
          sizingListeners.delete(listener);
        };
      },
      subscribeColumnSize(columnId: TColumnId, listener: () => void) {
        ensureActive();

        if (!columnConstraints.has(columnId)) {
          throw new Error(`Unknown column for sizing: ${String(columnId)}.`);
        }

        let listeners = columnSizeListeners.get(columnId);

        if (!listeners) {
          listeners = new Set();
          columnSizeListeners.set(columnId, listeners);
        }

        listeners.add(listener);

        let subscribed = true;

        return () => {
          if (!subscribed) {
            return;
          }

          subscribed = false;
          const current = columnSizeListeners.get(columnId);

          if (!current) {
            return;
          }

          current.delete(listener);

          if (current.size === 0) {
            columnSizeListeners.delete(columnId);
          }
        };
      },
      subscribeRowSize(rowId: TRowId, listener: () => void) {
        ensureActive();

        if (!rowConstraints.has(rowId)) {
          throw new Error(`Unknown row for sizing: ${String(rowId)}.`);
        }

        let listeners = rowSizeListeners.get(rowId);

        if (!listeners) {
          listeners = new Set();
          rowSizeListeners.set(rowId, listeners);
        }

        listeners.add(listener);

        let subscribed = true;

        return () => {
          if (!subscribed) {
            return;
          }

          subscribed = false;
          const current = rowSizeListeners.get(rowId);

          if (!current) {
            return;
          }

          current.delete(listener);

          if (current.size === 0) {
            rowSizeListeners.delete(rowId);
          }
        };
      },
    },
    planViewUpdate,
    dispose,
  };
}
