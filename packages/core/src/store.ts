import {
  createEditChange,
  createEditingSession,
  createEditingSessionId,
  valuesEqual,
  withDraft,
  withError,
  withStatus,
} from "./editing.js";
import { CLIPBOARD_APPLIED_PLAN_LIMIT, serializeClipboardData } from "./clipboard.js";
import { cellAddressesEqual, createCellAddress } from "./identity.js";
import { columnIndexToLabel, normalizeHeaderConfig } from "./headers.js";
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
} from "./sizing.js";
import type { CellAddress } from "./identity.js";
import type {
  BeginEditOptions,
  CancelEditResult,
  CellChange,
  CellChangeError,
  CellRange,
  CellValue,
  ClipboardCell,
  ClipboardCopyResult,
  ClipboardCutApplyResult,
  ClipboardCutPlan,
  ClipboardCutPlanResult,
  ClipboardData,
  ClipboardPasteApplyResult,
  ClipboardPastePlan,
  ClipboardPastePlanResult,
  ClearCellsResult,
  ClearRangeResult,
  CollapseRangeResult,
  CommitResult,
  DataViewEditingStatus,
  DataViewSelectionStatus,
  DataViewUpdate,
  DataViewUpdateResult,
  EditContext,
  GridCapabilities,
  ResolvedGridCapabilities,
  EditValidationResult,
  EditingSession,
  EditingSessionId,
  ExtendRangeResult,
  GridCellListener,
  GridColumn,
  GridNavigationOrder,
  GridOptions,
  GridRangeListener,
  GridSelectionState,
  GridState,
  GridStateListener,
  GridStore,
  HistoryApplyResult,
  HistoryCellChange,
  HistoryConflict,
  HistoryOperation,
  HistoryOperationType,
  HistoryState,
  RangeChangeResult,
  RangeDirection,
  ResolvedCellRange,
  StartEditingResult,
  UpdateDraftResult,
} from "./types.js";
import type {
  ColumnResizeStartResult,
  ColumnSize,
  GridSizingState,
  GridColumnResizeSession,
  GridResizeSession,
  GridRowResizeSession,
  ResetDimensionResult,
  ResizeCancelResult,
  ResizeCommitResult,
  ResizeSessionId,
  ResizeUpdateResult,
  RowResizeStartResult,
  RowSize,
  SetColumnWidthResult,
  SetRowHeightResult,
} from "./sizing.js";

type CellSubscriptions<TRowId, TColumnId> = Map<TRowId, Map<TColumnId, Set<GridCellListener>>>;

const DISPOSED_ERROR = "Grid store has been disposed.";
const NOTIFYING_EDIT_ERROR = "Editing commands cannot run during store notification.";
const NOTIFYING_RANGE_ERROR = "Range commands cannot run during store notification.";
const NOTIFYING_VIEW_ERROR = "View updates cannot run during store notification.";

function resolveCapabilities(input: GridCapabilities | undefined): ResolvedGridCapabilities {
  return Object.freeze({
    editable: input?.editable ?? true,
    selectable: input?.selectable ?? true,
    rangeSelectable: input?.rangeSelectable ?? true,
    clipboard: Object.freeze({
      copy: input?.clipboard?.copy ?? true,
      cut: input?.clipboard?.cut ?? true,
      paste: input?.clipboard?.paste ?? true,
    }),
  });
}

function createIndexMap<T>(ids: readonly T[]): Map<T, number> {
  const index = new Map<T, number>();

  ids.forEach((id, position) => {
    index.set(id, position);
  });

  return index;
}

function createNavigationOrder<TRowId, TColumnId>(
  rowIds: readonly TRowId[],
  columnIds: readonly TColumnId[],
  rowOrderIndex: Map<TRowId, number>,
  columnOrderIndex: Map<TColumnId, number>,
): GridNavigationOrder<TRowId, TColumnId> {
  return Object.freeze({
    rowIds,
    columnIds,
    getRowIndex: (rowId: TRowId) => rowOrderIndex.get(rowId) ?? -1,
    getColumnIndex: (columnId: TColumnId) => columnOrderIndex.get(columnId) ?? -1,
  });
}

function isNaNIdentifier(value: unknown): boolean {
  return typeof value === "number" && Number.isNaN(value);
}

function sameIdentifier<T>(left: T, right: T): boolean {
  return left === right || (isNaNIdentifier(left) && isNaNIdentifier(right));
}

function sameIdentifierOrder<T>(left: readonly T[], right: readonly T[]): boolean {
  if (left.length !== right.length) {
    return false;
  }

  for (let index = 0; index < left.length; index += 1) {
    if (!sameIdentifier(left[index] as T, right[index] as T)) {
      return false;
    }
  }

  return true;
}

/**
 * Creates an independent framework-agnostic grid store.
 *
 * Identity is validated at creation: duplicate row/column IDs are rejected,
 * and every selected/edited address must reference an existing row and
 * column. The store keeps immutable snapshots, defers re-entrant selection
 * commands until the current notification pass finishes, and notifies only
 * relevant cell subscribers.
 */
export function createGridStore<TRow, TRowId, TColumnId>(
  options: GridOptions<TRow, TRowId, TColumnId>,
): GridStore<TRow, TRowId, TColumnId> {
  const rowsById = new Map<TRowId, TRow>();
  options.rows.forEach((row, index) => {
    const rowId = options.getRowId(row, index);

    if (rowsById.has(rowId)) {
      throw new Error(`Duplicate row ID at index ${index}: ${String(rowId)}`);
    }

    rowsById.set(rowId, row);
  });

  const columnsById = new Map<TColumnId, GridColumn<TRow, TColumnId>>();
  options.columns.forEach((column, index) => {
    if (columnsById.has(column.id)) {
      throw new Error(`Duplicate column ID at index ${index}: ${String(column.id)}`);
    }

    columnsById.set(column.id, column);
  });

  const capabilities = resolveCapabilities(options.capabilities);
  const editabilityResolver = options.isCellEditable;
  const validateEdit = options.validateEdit;
  const commitEditHandler = options.commitEdit;
  const validateCellChange = options.validateCellChange;
  const commitCellChanges = options.commitCellChanges;
  const historyOptions = options.history;
  const requestedHistory = historyOptions?.enabled !== false;
  const configuredHistoryLimit = historyOptions?.limit ?? 100;
  const historyLimit = Number.isFinite(configuredHistoryLimit)
    ? Math.max(0, Math.floor(configuredHistoryLimit))
    : 100;
  const historyEnabled = requestedHistory && historyLimit > 0;
  const recordCommittedValues = historyOptions?.recordCommittedValues === true;
  let rows = Object.freeze([...options.rows]);
  let columns = Object.freeze([...options.columns]);
  let rowOrderIndex = createIndexMap([...rowsById.keys()]);
  let columnOrderIndex = createIndexMap([...columnsById.keys()]);
  let navigationOrder = createNavigationOrder(
    Object.freeze([...rowsById.keys()]),
    Object.freeze([...columnsById.keys()]),
    rowOrderIndex,
    columnOrderIndex,
  );

  const sizingOptions = options.sizing;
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

  let columnConstraints = buildColumnConstraints(options.columns);
  let rowConstraints = buildRowConstraints(options.rows);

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
  const headerConfig = normalizeHeaderConfig(options.headers);
  const rowHeaderSelectionListeners = new Map<TRowId, Set<() => void>>();
  const columnHeaderSelectionListeners = new Map<TColumnId, Set<() => void>>();

  let state: GridState<TRow, TRowId, TColumnId> = Object.freeze({
    rows,
    columns,
    activeCell: null,
    selectedCell: null,
    range: null,
    editing: null,
    version: 0,
  });
  let selectionState: GridSelectionState<TRowId, TColumnId> = Object.freeze({
    activeCell: null,
    selectedCell: null,
    range: null,
  });
  let cachedRange: ResolvedCellRange<TRowId, TColumnId> | null = null;
  let historyOperationSequence = 0;
  let undoStack: HistoryOperation<TRowId, TColumnId>[] = [];
  let redoStack: HistoryOperation<TRowId, TColumnId>[] = [];
  const historyListeners = new Set<() => void>();
  let historyState = createHistoryState();

  const stateListeners = new Set<GridStateListener<TRow, TRowId, TColumnId>>();
  const rangeListeners = new Set<GridRangeListener>();
  const cellSubscriptions: CellSubscriptions<TRowId, TColumnId> = new Map();
  const cellDataVersions = new Map<TRowId, Map<TColumnId, number>>();
  const pendingUpdates: Array<() => void> = [];
  let sessionSequence = 0;
  let clipboardPlanSequence = 0;
  let batchApplyInFlight = false;
  const appliedClipboardPlans = new Set<number>();
  let isNotifying = false;
  let isNotifyingHistory = false;
  let disposed = false;

  function ensureActive(): void {
    if (disposed) {
      throw new Error(DISPOSED_ERROR);
    }
  }

  function ensureEditingMutable(): void {
    ensureActive();

    if (isNotifying) {
      throw new Error(NOTIFYING_EDIT_ERROR);
    }
  }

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
      const rowId = options.getRowId(row, index);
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
      if (disposed) {
        break;
      }

      listener();
    }

    if (!disposed) {
      for (const listener of columnSnapshot) {
        if (disposed) {
          break;
        }

        listener();
      }
    }

    if (!disposed) {
      for (const listener of rowSnapshot) {
        if (disposed) {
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
      if (disposed) {
        break;
      }

      listener();
    }

    if (!disposed) {
      for (const listeners of columnSnapshots) {
        for (const listener of listeners) {
          if (disposed) {
            break;
          }

          listener();
        }
      }
    }

    if (!disposed) {
      for (const listeners of rowSnapshots) {
        for (const listener of listeners) {
          if (disposed) {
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

  function assertCellExists(cell: CellAddress<TRowId, TColumnId>): void {
    if (!rowsById.has(cell.rowId) || !columnsById.has(cell.columnId)) {
      throw new Error(
        `Cell address does not exist in this grid: ${String(cell.rowId)} / ${String(cell.columnId)}`,
      );
    }
  }

  function getCellModel(cell: CellAddress<TRowId, TColumnId>): {
    row: TRow;
    column: GridColumn<TRow, TColumnId>;
  } | null {
    if (!rowsById.has(cell.rowId) || !columnsById.has(cell.columnId)) {
      return null;
    }

    return {
      row: rowsById.get(cell.rowId) as TRow,
      column: columnsById.get(cell.columnId) as GridColumn<TRow, TColumnId>,
    };
  }

  function canEditCellModel(rowId: TRowId, row: TRow, columnId: TColumnId): boolean {
    if (!capabilities.editable) {
      return false;
    }

    if (!editabilityResolver) {
      return true;
    }

    try {
      return editabilityResolver({ row, rowId, columnId });
    } catch {
      return false;
    }
  }

  function canEditCell(cell: CellAddress<TRowId, TColumnId>): boolean {
    const model = getCellModel(cell);

    return model ? canEditCellModel(cell.rowId, model.row, cell.columnId) : false;
  }

  function normalizeCell(
    cell: CellAddress<TRowId, TColumnId> | null,
  ): CellAddress<TRowId, TColumnId> | null {
    if (cell === null) {
      return null;
    }

    assertCellExists(cell);

    // Copy the address so later mutation of a caller-owned object cannot
    // silently mutate store state.
    return createCellAddress(cell.rowId, cell.columnId);
  }

  function getSession(sessionId: EditingSessionId): EditingSession<TRowId, TColumnId> | null {
    return state.editing?.id === sessionId ? state.editing : null;
  }

  function getCellSubscriptions(
    address: CellAddress<TRowId, TColumnId>,
  ): Set<GridCellListener> | undefined {
    return cellSubscriptions.get(address.rowId)?.get(address.columnId);
  }

  function sameRange(
    left: CellRange<TRowId, TColumnId> | null,
    right: CellRange<TRowId, TColumnId> | null,
  ): boolean {
    if (left === null || right === null) {
      return left === right;
    }

    return (
      cellAddressesEqual(left.anchor, right.anchor) && cellAddressesEqual(left.focus, right.focus)
    );
  }

  function sameResolvedRange(
    left: ResolvedCellRange<TRowId, TColumnId> | null,
    right: ResolvedCellRange<TRowId, TColumnId> | null,
  ): boolean {
    if (left === right) {
      return true;
    }

    if (!left || !right) {
      return false;
    }

    return (
      cellAddressesEqual(left.anchor, right.anchor) &&
      cellAddressesEqual(left.focus, right.focus) &&
      sameIdentifier(left.rowStart, right.rowStart) &&
      sameIdentifier(left.rowEnd, right.rowEnd) &&
      sameIdentifier(left.columnStart, right.columnStart) &&
      sameIdentifier(left.columnEnd, right.columnEnd) &&
      left.rowDirection === right.rowDirection &&
      left.columnDirection === right.columnDirection
    );
  }

  function resolveRange(
    range: CellRange<TRowId, TColumnId> | null,
  ): ResolvedCellRange<TRowId, TColumnId> | null {
    if (!range) {
      return null;
    }

    const anchorRowIndex = rowOrderIndex.get(range.anchor.rowId);
    const anchorColumnIndex = columnOrderIndex.get(range.anchor.columnId);
    const focusRowIndex = rowOrderIndex.get(range.focus.rowId);
    const focusColumnIndex = columnOrderIndex.get(range.focus.columnId);

    if (
      anchorRowIndex === undefined ||
      anchorColumnIndex === undefined ||
      focusRowIndex === undefined ||
      focusColumnIndex === undefined
    ) {
      return null;
    }

    const rowStartIndex = Math.min(anchorRowIndex, focusRowIndex);
    const rowEndIndex = Math.max(anchorRowIndex, focusRowIndex);
    const columnStartIndex = Math.min(anchorColumnIndex, focusColumnIndex);
    const columnEndIndex = Math.max(anchorColumnIndex, focusColumnIndex);
    const rowDirection: RangeDirection =
      focusRowIndex > anchorRowIndex
        ? "forward"
        : focusRowIndex < anchorRowIndex
          ? "backward"
          : "none";
    const columnDirection: RangeDirection =
      focusColumnIndex > anchorColumnIndex
        ? "forward"
        : focusColumnIndex < anchorColumnIndex
          ? "backward"
          : "none";

    return Object.freeze({
      anchor: range.anchor,
      focus: range.focus,
      rowStart: navigationOrder.rowIds[rowStartIndex] as TRowId,
      rowEnd: navigationOrder.rowIds[rowEndIndex] as TRowId,
      columnStart: navigationOrder.columnIds[columnStartIndex] as TColumnId,
      columnEnd: navigationOrder.columnIds[columnEndIndex] as TColumnId,
      rowDirection,
      columnDirection,
    });
  }

  function isWithinRangeWithOrder(
    cell: CellAddress<TRowId, TColumnId>,
    range: ResolvedCellRange<TRowId, TColumnId> | null,
    rowIndexMap: Map<TRowId, number>,
    columnIndexMap: Map<TColumnId, number>,
  ): boolean {
    if (!range) {
      return false;
    }

    const rowIndex = rowIndexMap.get(cell.rowId);
    const columnIndex = columnIndexMap.get(cell.columnId);
    const rowStart = rowIndexMap.get(range.rowStart);
    const rowEnd = rowIndexMap.get(range.rowEnd);
    const columnStart = columnIndexMap.get(range.columnStart);
    const columnEnd = columnIndexMap.get(range.columnEnd);

    return (
      rowIndex !== undefined &&
      columnIndex !== undefined &&
      rowStart !== undefined &&
      rowEnd !== undefined &&
      columnStart !== undefined &&
      columnEnd !== undefined &&
      rowIndex >= rowStart &&
      rowIndex <= rowEnd &&
      columnIndex >= columnStart &&
      columnIndex <= columnEnd
    );
  }

  function isWithinRange(
    cell: CellAddress<TRowId, TColumnId>,
    range: ResolvedCellRange<TRowId, TColumnId> | null,
  ): boolean {
    return isWithinRangeWithOrder(cell, range, rowOrderIndex, columnOrderIndex);
  }

  function isFullRowInRange(
    range: ResolvedCellRange<TRowId, TColumnId> | null,
    rowId: TRowId,
  ): boolean {
    if (!range || navigationOrder.columnIds.length === 0) {
      return false;
    }

    const rowIndex = rowOrderIndex.get(rowId);
    const rowStart = rowOrderIndex.get(range.rowStart);
    const rowEnd = rowOrderIndex.get(range.rowEnd);
    const columnStart = columnOrderIndex.get(range.columnStart);
    const columnEnd = columnOrderIndex.get(range.columnEnd);

    return (
      rowIndex !== undefined &&
      rowStart !== undefined &&
      rowEnd !== undefined &&
      columnStart === 0 &&
      columnEnd === navigationOrder.columnIds.length - 1 &&
      rowIndex >= rowStart &&
      rowIndex <= rowEnd
    );
  }

  function isFullColumnInRange(
    range: ResolvedCellRange<TRowId, TColumnId> | null,
    columnId: TColumnId,
  ): boolean {
    if (!range || navigationOrder.rowIds.length === 0) {
      return false;
    }

    const columnIndex = columnOrderIndex.get(columnId);
    const columnStart = columnOrderIndex.get(range.columnStart);
    const columnEnd = columnOrderIndex.get(range.columnEnd);
    const rowStart = rowOrderIndex.get(range.rowStart);
    const rowEnd = rowOrderIndex.get(range.rowEnd);

    return (
      columnIndex !== undefined &&
      columnStart !== undefined &&
      columnEnd !== undefined &&
      rowStart === 0 &&
      rowEnd === navigationOrder.rowIds.length - 1 &&
      columnIndex >= columnStart &&
      columnIndex <= columnEnd
    );
  }

  function isAllInRange(range: ResolvedCellRange<TRowId, TColumnId> | null): boolean {
    if (!range) {
      return false;
    }

    const rowStart = rowOrderIndex.get(range.rowStart);
    const rowEnd = rowOrderIndex.get(range.rowEnd);
    const columnStart = columnOrderIndex.get(range.columnStart);
    const columnEnd = columnOrderIndex.get(range.columnEnd);

    return (
      rowStart === 0 &&
      rowEnd === navigationOrder.rowIds.length - 1 &&
      columnStart === 0 &&
      columnEnd === navigationOrder.columnIds.length - 1
    );
  }

  function notifyHeaderSelectionChanges(
    previousRange: ResolvedCellRange<TRowId, TColumnId> | null,
    nextRange: ResolvedCellRange<TRowId, TColumnId> | null,
    rowOrderChanged = false,
    columnOrderChanged = false,
  ): void {
    const rowChanges: Array<[TRowId, Set<() => void>]> = [];
    const columnChanges: Array<[TColumnId, Set<() => void>]> = [];

    for (const [rowId, listeners] of rowHeaderSelectionListeners) {
      if (
        rowOrderChanged ||
        isFullRowInRange(previousRange, rowId) !== isFullRowInRange(nextRange, rowId)
      ) {
        rowChanges.push([rowId, new Set(listeners)]);
      }
    }

    for (const [columnId, listeners] of columnHeaderSelectionListeners) {
      if (
        columnOrderChanged ||
        isFullColumnInRange(previousRange, columnId) !== isFullColumnInRange(nextRange, columnId)
      ) {
        columnChanges.push([columnId, new Set(listeners)]);
      }
    }

    for (const [, listeners] of rowChanges) {
      for (const listener of listeners) {
        if (disposed) {
          break;
        }

        listener();
      }
    }

    for (const [, listeners] of columnChanges) {
      for (const listener of listeners) {
        if (disposed) {
          break;
        }

        listener();
      }
    }
  }

  function collectRangeMembershipChanges(
    previousRange: ResolvedCellRange<TRowId, TColumnId> | null,
    nextRange: ResolvedCellRange<TRowId, TColumnId> | null,
    previousRowIndexMap: Map<TRowId, number> = rowOrderIndex,
    previousColumnIndexMap: Map<TColumnId, number> = columnOrderIndex,
  ): CellAddress<TRowId, TColumnId>[] {
    const changed: CellAddress<TRowId, TColumnId>[] = [];

    for (const [rowId, columns] of cellSubscriptions) {
      for (const columnId of columns.keys()) {
        const cell = createCellAddress(rowId, columnId);
        const wasInRange = isWithinRangeWithOrder(
          cell,
          previousRange,
          previousRowIndexMap,
          previousColumnIndexMap,
        );
        const isInRange = isWithinRange(cell, nextRange);

        if (wasInRange !== isInRange) {
          changed.push(cell);
        }
      }
    }

    return changed;
  }

  function getAffectedCells(
    cells: readonly (CellAddress<TRowId, TColumnId> | null)[],
  ): CellAddress<TRowId, TColumnId>[] {
    const affected: CellAddress<TRowId, TColumnId>[] = [];
    const seen = new Map<TRowId, Set<TColumnId>>();

    for (const cell of cells) {
      if (cell === null) {
        continue;
      }

      let columns = seen.get(cell.rowId);

      if (!columns) {
        columns = new Set();
        seen.set(cell.rowId, columns);
      }

      if (columns.has(cell.columnId)) {
        continue;
      }

      columns.add(cell.columnId);
      affected.push(cell);
    }

    return affected;
  }

  function notify(
    cells: readonly (CellAddress<TRowId, TColumnId> | null)[],
    rangeChanged = false,
  ): void {
    const affectedCells = getAffectedCells(cells);

    // Snapshot the listeners before notifying anyone. A listener that
    // subscribes during this transaction must not receive it.
    const cellListenerSnapshots = affectedCells.map((cell) => [
      ...(getCellSubscriptions(cell) ?? []),
    ]);
    const rangeListenerSnapshot = rangeChanged ? [...rangeListeners] : [];

    isNotifying = true;

    try {
      for (const listener of [...stateListeners]) {
        if (disposed) {
          break;
        }

        listener(state);
      }

      if (!disposed) {
        for (const listener of rangeListenerSnapshot) {
          if (disposed) {
            break;
          }

          listener();
        }
      }

      if (!disposed) {
        for (const listeners of cellListenerSnapshots) {
          if (disposed) {
            break;
          }

          for (const listener of listeners) {
            if (disposed) {
              break;
            }

            listener();
          }
        }
      }
    } finally {
      isNotifying = false;
    }

    if (disposed) {
      return;
    }

    while (pendingUpdates.length > 0) {
      const update = pendingUpdates.shift();

      if (update) {
        update();
      }
    }
  }

  /**
   * Commits one store transaction. Active/selected/editing changes are
   * evaluated together so callers cannot produce inconsistent snapshots.
   */
  function commitState(
    nextActiveCell: CellAddress<TRowId, TColumnId> | null,
    nextSelectedCell: CellAddress<TRowId, TColumnId> | null,
    nextEditing: EditingSession<TRowId, TColumnId> | null,
    nextRange: CellRange<TRowId, TColumnId> | null = state.range,
  ): boolean {
    const activeChanged = !cellAddressesEqual(state.activeCell, nextActiveCell);
    const selectedChanged = !cellAddressesEqual(state.selectedCell, nextSelectedCell);
    const editingChanged = state.editing !== nextEditing;
    const rangeChanged = !sameRange(state.range, nextRange);

    if (!activeChanged && !selectedChanged && !editingChanged && !rangeChanged) {
      return false;
    }

    const previousActiveCell = state.activeCell;
    const previousSelectedCell = state.selectedCell;
    const previousEditing = state.editing;
    const previousRange = cachedRange;
    const nextRangeResolved = resolveRange(nextRange);

    state = Object.freeze({
      rows: state.rows,
      columns: state.columns,
      activeCell: nextActiveCell,
      selectedCell: nextSelectedCell,
      range: nextRange,
      editing: nextEditing,
      version: state.version + 1,
    });

    if (activeChanged || selectedChanged || rangeChanged) {
      selectionState = Object.freeze({
        activeCell: nextActiveCell,
        selectedCell: nextSelectedCell,
        range: nextRange,
      });
    }

    cachedRange = nextRangeResolved;

    const affectedCells: Array<CellAddress<TRowId, TColumnId> | null> = [];

    if (activeChanged) {
      affectedCells.push(previousActiveCell, nextActiveCell);
    }

    if (selectedChanged) {
      affectedCells.push(previousSelectedCell, nextSelectedCell);
    }

    if (editingChanged) {
      affectedCells.push(previousEditing?.cell ?? null, nextEditing?.cell ?? null);
    }

    if (rangeChanged) {
      affectedCells.push(...collectRangeMembershipChanges(previousRange, nextRangeResolved));
    }

    notify(affectedCells, rangeChanged);

    if (rangeChanged) {
      notifyHeaderSelectionChanges(previousRange, nextRangeResolved);
    }

    return true;
  }

  function ensureSelectionMutable(): void {
    if (state.editing !== null) {
      throw new Error("Cannot change selection while editing. Commit or cancel the session first.");
    }
  }

  function runSelectionCommand(command: () => void): void {
    ensureActive();
    ensureSelectionMutable();

    if (isNotifying) {
      pendingUpdates.push(command);
      return;
    }

    command();
  }

  function ensureRangeMutable(): void {
    ensureActive();
    ensureSelectionMutable();

    if (isNotifying) {
      throw new Error(NOTIFYING_RANGE_ERROR);
    }
  }

  function createEditContext(
    session: EditingSession<TRowId, TColumnId>,
  ): EditContext<TRow, TRowId, TColumnId> | null {
    const model = getCellModel(session.cell);

    if (!model) {
      return null;
    }

    return Object.freeze({
      sessionId: session.id,
      cell: session.cell,
      row: model.row,
      column: model.column,
      previousValue: session.initialValue,
      value: session.draftValue,
    });
  }

  function setRange(
    anchor: CellAddress<TRowId, TColumnId>,
    focus: CellAddress<TRowId, TColumnId>,
  ): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    if (!getCellModel(anchor)) {
      return { status: "invalid-cell", cell: anchor };
    }

    if (!getCellModel(focus)) {
      return { status: "invalid-cell", cell: focus };
    }

    const normalizedAnchor = createCellAddress(anchor.rowId, anchor.columnId);
    const normalizedFocus = createCellAddress(focus.rowId, focus.columnId);
    const nextRange = Object.freeze({
      anchor: normalizedAnchor,
      focus: normalizedFocus,
    });
    const changed = commitState(normalizedFocus, normalizedFocus, state.editing, nextRange);

    if (!cachedRange) {
      return { status: "invalid-cell", cell: focus };
    }

    return {
      status: changed ? "set" : "unchanged",
      range: cachedRange,
    };
  }

  function extendRange(
    focus: CellAddress<TRowId, TColumnId>,
  ): ExtendRangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    if (!getCellModel(focus)) {
      return { status: "invalid-cell", cell: focus };
    }

    const anchor = state.range?.anchor ?? state.activeCell ?? state.selectedCell;

    if (!anchor) {
      return { status: "no-anchor" };
    }

    if (!getCellModel(anchor)) {
      return { status: "invalid-cell", cell: anchor };
    }

    const normalizedFocus = createCellAddress(focus.rowId, focus.columnId);
    const nextRange = Object.freeze({
      anchor,
      focus: normalizedFocus,
    });
    const changed = commitState(normalizedFocus, normalizedFocus, state.editing, nextRange);

    if (!cachedRange) {
      return { status: "invalid-cell", cell: focus };
    }

    return {
      status: changed ? "set" : "unchanged",
      range: cachedRange,
    };
  }

  function replaceRange(range: CellRange<TRowId, TColumnId>): RangeChangeResult<TRowId, TColumnId> {
    return setRange(range.anchor, range.focus);
  }

  function collapseRange(): CollapseRangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    if (!state.range) {
      return { status: "no-range" };
    }

    const cell = state.activeCell ?? state.range.focus;
    commitState(cell, cell, state.editing, null);

    return { status: "collapsed", cell };
  }

  function clearRange(): ClearRangeResult {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    if (!state.range) {
      return { status: "no-range" };
    }

    commitState(state.activeCell, null, state.editing, null);

    return { status: "cleared" };
  }

  function isCellInRange(cell: CellAddress<TRowId, TColumnId>): boolean {
    return isWithinRange(cell, cachedRange);
  }

  function createWholeRange(
    anchorRowId: TRowId,
    focusRowId: TRowId,
    anchorColumnId: TColumnId,
    focusColumnId: TColumnId,
    activeRowId: TRowId,
    activeColumnId: TColumnId,
  ): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    const anchorRowIndex = rowOrderIndex.get(anchorRowId);
    const focusRowIndex = rowOrderIndex.get(focusRowId);
    const anchorColumnIndex = columnOrderIndex.get(anchorColumnId);
    const focusColumnIndex = columnOrderIndex.get(focusColumnId);

    if (anchorRowIndex === undefined || focusRowIndex === undefined) {
      return {
        status: "invalid-cell",
        cell: createCellAddress(anchorRowId, anchorColumnId),
      };
    }

    if (anchorColumnIndex === undefined || focusColumnIndex === undefined) {
      return {
        status: "invalid-cell",
        cell: createCellAddress(anchorRowId, anchorColumnId),
      };
    }

    const rowStartIndex = Math.min(anchorRowIndex, focusRowIndex);
    const rowEndIndex = Math.max(anchorRowIndex, focusRowIndex);
    const columnStartIndex = Math.min(anchorColumnIndex, focusColumnIndex);
    const columnEndIndex = Math.max(anchorColumnIndex, focusColumnIndex);
    const rowStartId = navigationOrder.rowIds[rowStartIndex] as TRowId;
    const rowEndId = navigationOrder.rowIds[rowEndIndex] as TRowId;
    const columnStartId = navigationOrder.columnIds[columnStartIndex] as TColumnId;
    const columnEndId = navigationOrder.columnIds[columnEndIndex] as TColumnId;
    const anchor = createCellAddress(rowStartId, columnStartId);
    const focus = createCellAddress(rowEndId, columnEndId);
    const active = createCellAddress(activeRowId, activeColumnId);
    const changed = commitState(active, active, state.editing, { anchor, focus });

    if (!cachedRange) {
      return { status: "invalid-cell", cell: focus };
    }

    return {
      status: changed ? "set" : "unchanged",
      range: cachedRange,
    };
  }

  function selectRows(
    anchorRowId: TRowId,
    focusRowId: TRowId,
  ): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    if (navigationOrder.columnIds.length === 0) {
      return { status: "invalid-cell", cell: createCellAddress(anchorRowId, "" as TColumnId) };
    }

    const firstColumnId = navigationOrder.columnIds[0] as TColumnId;
    const lastColumnId = navigationOrder.columnIds[
      navigationOrder.columnIds.length - 1
    ] as TColumnId;
    return createWholeRange(
      anchorRowId,
      focusRowId,
      firstColumnId,
      lastColumnId,
      anchorRowId,
      firstColumnId,
    );
  }

  function selectColumns(
    anchorColumnId: TColumnId,
    focusColumnId: TColumnId,
  ): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    if (navigationOrder.rowIds.length === 0) {
      return { status: "invalid-cell", cell: createCellAddress("" as TRowId, anchorColumnId) };
    }

    const firstRowId = navigationOrder.rowIds[0] as TRowId;
    const lastRowId = navigationOrder.rowIds[navigationOrder.rowIds.length - 1] as TRowId;
    return createWholeRange(
      firstRowId,
      lastRowId,
      anchorColumnId,
      focusColumnId,
      firstRowId,
      anchorColumnId,
    );
  }

  function selectAll(): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    if (navigationOrder.rowIds.length === 0 || navigationOrder.columnIds.length === 0) {
      return { status: "invalid-cell", cell: createCellAddress("" as TRowId, "" as TColumnId) };
    }

    const firstRowId = navigationOrder.rowIds[0] as TRowId;
    const lastRowId = navigationOrder.rowIds[navigationOrder.rowIds.length - 1] as TRowId;
    const firstColumnId = navigationOrder.columnIds[0] as TColumnId;
    const lastColumnId = navigationOrder.columnIds[
      navigationOrder.columnIds.length - 1
    ] as TColumnId;
    return createWholeRange(
      firstRowId,
      lastRowId,
      firstColumnId,
      lastColumnId,
      firstRowId,
      firstColumnId,
    );
  }

  function beginEdit(
    cell: CellAddress<TRowId, TColumnId>,
    beginOptions?: BeginEditOptions,
  ): StartEditingResult<TRowId, TColumnId> {
    ensureEditingMutable();

    if (state.editing) {
      return { status: "session-active", session: state.editing };
    }

    const model = getCellModel(cell);

    if (!model) {
      return { status: "invalid-cell", cell };
    }

    if (!canEditCellModel(cell.rowId, model.row, cell.columnId)) {
      return { status: "not-editable", cell: createCellAddress(cell.rowId, cell.columnId) };
    }

    const normalizedCell = createCellAddress(cell.rowId, cell.columnId);
    const initialValue = model.column.getValue(model.row);

    sessionSequence += 1;

    const session = createEditingSession(
      createEditingSessionId(sessionSequence),
      normalizedCell,
      initialValue,
      beginOptions?.initialDraftValue ?? initialValue,
    );

    commitState(normalizedCell, normalizedCell, session, null);
    return { status: "started", session };
  }

  function updateDraft(
    sessionId: EditingSessionId,
    value: CellValue,
  ): UpdateDraftResult<TRowId, TColumnId> {
    ensureEditingMutable();

    const session = getSession(sessionId);

    if (!session) {
      return { status: "invalid-session", sessionId };
    }

    if (session.status === "committing") {
      return { status: "commit-in-progress", session };
    }

    if (!canEditCell(session.cell)) {
      return { status: "not-editable", session };
    }

    if (valuesEqual(session.draftValue, value)) {
      return { status: "unchanged", session };
    }

    const nextSession = withDraft(session, value);
    commitState(state.activeCell, state.selectedCell, nextSession);

    return { status: "updated", session: nextSession };
  }

  async function commitEditing(
    sessionId: EditingSessionId,
  ): Promise<CommitResult<TRowId, TColumnId>> {
    ensureEditingMutable();

    const session = getSession(sessionId);

    if (!session) {
      return { status: "invalid-session", sessionId };
    }

    if (session.status === "validating" || session.status === "committing") {
      return {
        status: "commit-in-progress",
        sessionId,
        cell: session.cell,
        sessionStatus: session.status,
      };
    }

    if (!canEditCell(session.cell)) {
      return { status: "not-editable", sessionId, cell: session.cell };
    }

    if (valuesEqual(session.draftValue, session.initialValue)) {
      commitState(state.activeCell, state.selectedCell, null);
      return { status: "unchanged", sessionId, cell: session.cell };
    }

    const context = createEditContext(session);

    if (!context) {
      commitState(state.activeCell, state.selectedCell, null);
      return { status: "invalid-session", sessionId };
    }

    let commitContext = context;
    let workingSession = session;

    if (validateEdit) {
      workingSession = withStatus(session, "validating");
      commitState(state.activeCell, state.selectedCell, workingSession);
      const validationRevision = workingSession.revision;

      let validation: EditValidationResult;

      try {
        validation = await validateEdit(context);
      } catch (error) {
        validation = { valid: false, error };
      }

      if (disposed) {
        return { status: "invalid-session", sessionId };
      }

      const liveSession = getSession(sessionId);

      if (!liveSession) {
        return { status: "invalid-session", sessionId };
      }

      if (liveSession.revision !== validationRevision) {
        return {
          status: "superseded",
          sessionId,
          cell: liveSession.cell,
        };
      }

      if (liveSession.status !== "validating") {
        return { status: "invalid-session", sessionId };
      }

      if (!validation.valid) {
        const failedSession = withError(liveSession, {
          phase: "validation",
          cause: validation.error,
        });
        commitState(state.activeCell, state.selectedCell, failedSession);

        return {
          status: "validation-failed",
          sessionId,
          cell: failedSession.cell,
          error: validation.error,
        };
      }

      workingSession = liveSession;
    }

    if (disposed) {
      return { status: "invalid-session", sessionId };
    }

    // A view update may have replaced the row object while validation was
    // running. Refresh the context only when the captured model is stale so
    // unchanged commits keep the established context identity.
    const currentRow = rowsById.get(workingSession.cell.rowId);
    const currentColumn = columnsById.get(workingSession.cell.columnId);

    if (currentRow === undefined || currentColumn === undefined) {
      commitState(state.activeCell, state.selectedCell, null);
      return { status: "invalid-session", sessionId };
    }

    if (!canEditCellModel(workingSession.cell.rowId, currentRow, workingSession.cell.columnId)) {
      commitState(state.activeCell, state.selectedCell, null);
      return { status: "not-editable", sessionId, cell: workingSession.cell };
    }

    if (currentRow !== commitContext.row || currentColumn !== commitContext.column) {
      const refreshedContext = createEditContext(workingSession);

      if (!refreshedContext) {
        commitState(state.activeCell, state.selectedCell, null);
        return { status: "invalid-session", sessionId };
      }

      commitContext = refreshedContext;
    }

    const committingSession = withStatus(workingSession, "committing");
    commitState(state.activeCell, state.selectedCell, committingSession);

    if (disposed) {
      return { status: "invalid-session", sessionId };
    }

    if (commitEditHandler) {
      try {
        await commitEditHandler(commitContext);
      } catch (error) {
        if (disposed) {
          return { status: "invalid-session", sessionId };
        }

        const liveSession = getSession(sessionId);

        if (liveSession?.status !== "committing") {
          return { status: "invalid-session", sessionId };
        }

        const failedSession = withError(liveSession, {
          phase: "commit",
          cause: error,
        });
        commitState(state.activeCell, state.selectedCell, failedSession);

        return {
          status: "commit-failed",
          sessionId,
          cell: failedSession.cell,
          error,
        };
      }
    }

    if (disposed) {
      return { status: "invalid-session", sessionId };
    }

    const liveSession = getSession(sessionId);

    if (liveSession?.status !== "committing") {
      return { status: "invalid-session", sessionId };
    }

    const change = createEditChange(liveSession);
    commitState(state.activeCell, state.selectedCell, null);
    recordHistory("edit", [
      {
        cell: change.cell,
        previousValue: change.previousValue,
        value: change.value,
      },
    ]);

    return { status: "committed", change };
  }

  function cancelEdit(sessionId: EditingSessionId): CancelEditResult<TRowId, TColumnId> {
    ensureEditingMutable();

    const session = getSession(sessionId);

    if (!session) {
      return { status: "invalid-session", sessionId };
    }

    if (session.status === "committing") {
      return {
        status: "commit-in-progress",
        sessionId,
        cell: session.cell,
      };
    }

    commitState(state.activeCell, state.selectedCell, null);

    return {
      status: "cancelled",
      sessionId,
      cell: session.cell,
    };
  }

  function getClipboardRange(): ResolvedCellRange<TRowId, TColumnId> | null {
    if (state.range !== null) {
      return cachedRange;
    }

    const cell = state.selectedCell ?? state.activeCell;

    if (!cell) {
      return null;
    }

    return resolveRange({ anchor: cell, focus: cell });
  }

  type ClipboardFailure = {
    readonly status: "codec-failed";
    readonly cell: CellAddress<TRowId, TColumnId>;
    readonly error: unknown;
  };

  type ClipboardCollection =
    | { readonly status: "ok"; readonly data: ClipboardData }
    | ClipboardFailure;

  type ClipboardValueResult =
    | { readonly status: "ok"; readonly cell: ClipboardCell }
    | ClipboardFailure;

  function createClipboardValue(
    value: unknown,
    column: GridColumn<TRow, TColumnId>,
    cell: CellAddress<TRowId, TColumnId>,
  ): ClipboardValueResult {
    if (value === null || value === undefined) {
      return { status: "ok", cell: Object.freeze({ kind: "empty" }) };
    }

    const serializer = column.clipboardCodec?.serialize;

    if (!serializer) {
      return { status: "ok", cell: Object.freeze({ kind: "value", value }) };
    }

    try {
      const text = serializer(value);

      if (typeof text !== "string") {
        return {
          status: "codec-failed",
          cell,
          error: new TypeError("Clipboard serializer must return a string."),
        };
      }

      return { status: "ok", cell: Object.freeze({ kind: "value", value, text }) };
    } catch (error) {
      return { status: "codec-failed", cell, error };
    }
  }

  function collectClipboardData(
    range: ResolvedCellRange<TRowId, TColumnId>,
  ): ClipboardCollection | null {
    const rowStart = rowOrderIndex.get(range.rowStart);
    const rowEnd = rowOrderIndex.get(range.rowEnd);
    const columnStart = columnOrderIndex.get(range.columnStart);
    const columnEnd = columnOrderIndex.get(range.columnEnd);

    if (
      rowStart === undefined ||
      rowEnd === undefined ||
      columnStart === undefined ||
      columnEnd === undefined
    ) {
      return null;
    }

    const clipboardRows: (readonly ClipboardCell[])[] = [];

    for (let rowIndex = rowStart; rowIndex <= rowEnd; rowIndex += 1) {
      const rowId = navigationOrder.rowIds[rowIndex];

      if (rowId === undefined) {
        return null;
      }

      const row = rowsById.get(rowId);

      if (!row) {
        return null;
      }

      const clipboardRow: ClipboardCell[] = [];

      for (let columnIndex = columnStart; columnIndex <= columnEnd; columnIndex += 1) {
        const columnId = navigationOrder.columnIds[columnIndex];

        if (columnId === undefined) {
          return null;
        }

        const column = columnsById.get(columnId);

        if (!column) {
          return null;
        }

        const cell = createCellAddress(rowId, columnId);
        const clipboardValue = createClipboardValue(column.getValue(row), column, cell);

        if (clipboardValue.status !== "ok") {
          return clipboardValue;
        }

        clipboardRow.push(clipboardValue.cell);
      }

      clipboardRows.push(Object.freeze(clipboardRow));
    }

    return {
      status: "ok",
      data: Object.freeze({
        rows: Object.freeze(clipboardRows),
      }),
    };
  }

  function createClipboardChange(
    cell: CellAddress<TRowId, TColumnId>,
    row: TRow,
    column: GridColumn<TRow, TColumnId>,
    previousValue: unknown,
    value: unknown,
  ): CellChange<TRow, TRowId, TColumnId> {
    return Object.freeze({
      cell: createCellAddress(cell.rowId, cell.columnId),
      row,
      column,
      previousValue,
      value,
    });
  }

  function collectCutChanges(
    range: ResolvedCellRange<TRowId, TColumnId>,
  ): CellChange<TRow, TRowId, TColumnId>[] {
    const rowStart = rowOrderIndex.get(range.rowStart);
    const rowEnd = rowOrderIndex.get(range.rowEnd);
    const columnStart = columnOrderIndex.get(range.columnStart);
    const columnEnd = columnOrderIndex.get(range.columnEnd);

    if (
      rowStart === undefined ||
      rowEnd === undefined ||
      columnStart === undefined ||
      columnEnd === undefined
    ) {
      return [];
    }

    const changes: CellChange<TRow, TRowId, TColumnId>[] = [];

    for (let rowIndex = rowStart; rowIndex <= rowEnd; rowIndex += 1) {
      const rowId = navigationOrder.rowIds[rowIndex];

      if (rowId === undefined) {
        continue;
      }

      const row = rowsById.get(rowId);

      if (!row) {
        continue;
      }

      for (let columnIndex = columnStart; columnIndex <= columnEnd; columnIndex += 1) {
        const columnId = navigationOrder.columnIds[columnIndex];

        if (columnId === undefined) {
          continue;
        }

        const column = columnsById.get(columnId);

        if (!column) {
          continue;
        }

        const previousValue = column.getValue(row);

        if (previousValue === null || previousValue === undefined) {
          continue;
        }

        changes.push(
          createClipboardChange(
            createCellAddress(rowId, columnId),
            row,
            column,
            previousValue,
            null,
          ),
        );
      }
    }

    return changes;
  }

  function createHistoryState(): HistoryState {
    return Object.freeze({
      enabled: historyEnabled,
      limit: historyLimit,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      undoDepth: undoStack.length,
      redoDepth: redoStack.length,
    });
  }

  function refreshHistory(): void {
    historyState = createHistoryState();
    isNotifyingHistory = true;

    try {
      for (const listener of [...historyListeners]) {
        if (disposed) {
          break;
        }

        listener();
      }
    } finally {
      isNotifyingHistory = false;
    }
  }

  function sameHistoryChanges(
    left: readonly HistoryCellChange<TRowId, TColumnId>[],
    right: readonly HistoryCellChange<TRowId, TColumnId>[],
  ): boolean {
    if (left.length !== right.length) {
      return false;
    }

    for (let index = 0; index < left.length; index += 1) {
      const leftChange = left[index];
      const rightChange = right[index];

      if (!leftChange || !rightChange) {
        return false;
      }

      if (
        !cellAddressesEqual(leftChange.cell, rightChange.cell) ||
        !valuesEqual(leftChange.previousValue, rightChange.previousValue) ||
        !valuesEqual(leftChange.value, rightChange.value)
      ) {
        return false;
      }
    }

    return true;
  }

  function recordHistory(
    operationType: HistoryOperationType,
    changes: readonly HistoryCellChange<TRowId, TColumnId>[],
  ): void {
    if (!historyEnabled || !commitCellChanges) {
      return;
    }

    const normalizedChanges: HistoryCellChange<TRowId, TColumnId>[] = [];

    for (const change of changes) {
      const model = getCellModel(change.cell);
      const currentValue = model ? model.column.getValue(model.row) : change.value;
      const appliedValue =
        recordCommittedValues &&
        valuesEqual(currentValue, change.previousValue) &&
        !valuesEqual(change.previousValue, change.value)
          ? change.value
          : currentValue;

      if (valuesEqual(change.previousValue, appliedValue)) {
        continue;
      }

      normalizedChanges.push(
        Object.freeze({
          cell: createCellAddress(change.cell.rowId, change.cell.columnId),
          previousValue: change.previousValue,
          value: appliedValue,
        }),
      );
    }

    if (normalizedChanges.length === 0) {
      return;
    }

    const lastOperation = undoStack[undoStack.length - 1];

    if (lastOperation && sameHistoryChanges(lastOperation.changes, normalizedChanges)) {
      return;
    }

    historyOperationSequence += 1;

    const operation: HistoryOperation<TRowId, TColumnId> = Object.freeze({
      id: historyOperationSequence,
      type: operationType,
      changes: Object.freeze(normalizedChanges),
    });

    undoStack.push(operation);

    if (undoStack.length > historyLimit) {
      undoStack.splice(0, undoStack.length - historyLimit);
    }

    redoStack = [];
    refreshHistory();
  }

  function historyChangesFromCellChanges(
    changes: readonly CellChange<TRow, TRowId, TColumnId>[],
  ): HistoryCellChange<TRowId, TColumnId>[] {
    return changes.map((change) => ({
      cell: change.cell,
      previousValue: change.previousValue,
      value: change.value,
    }));
  }

  function resolveHistoryChanges(
    operation: HistoryOperation<TRowId, TColumnId>,
    direction: "undo" | "redo",
  ):
    | {
        readonly status: "ready";
        readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
      }
    | {
        readonly status: "invalid-cell";
        readonly cell: CellAddress<TRowId, TColumnId>;
      }
    | {
        readonly status: "conflict";
        readonly conflicts: readonly HistoryConflict<TRowId, TColumnId>[];
      } {
    const changes: CellChange<TRow, TRowId, TColumnId>[] = [];
    const conflicts: HistoryConflict<TRowId, TColumnId>[] = [];

    for (const historyChange of operation.changes) {
      const model = getCellModel(historyChange.cell);

      if (!model) {
        return { status: "invalid-cell", cell: historyChange.cell };
      }

      const actualValue = model.column.getValue(model.row);
      const expectedValue =
        direction === "undo" ? historyChange.value : historyChange.previousValue;
      const targetValue = direction === "undo" ? historyChange.previousValue : historyChange.value;

      if (!valuesEqual(actualValue, expectedValue)) {
        conflicts.push(
          Object.freeze({
            cell: createCellAddress(historyChange.cell.rowId, historyChange.cell.columnId),
            expectedValue,
            actualValue,
          }),
        );
        continue;
      }

      changes.push(
        createClipboardChange(
          historyChange.cell,
          model.row,
          model.column,
          actualValue,
          targetValue,
        ),
      );
    }

    if (conflicts.length > 0) {
      return {
        status: "conflict",
        conflicts: Object.freeze(conflicts),
      };
    }

    return { status: "ready", changes: Object.freeze(changes) };
  }

  async function applyHistory(
    direction: "undo" | "redo",
  ): Promise<HistoryApplyResult<TRowId, TColumnId>> {
    ensureActive();

    if (!historyEnabled) {
      return { status: "disabled" };
    }

    if (state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    if (batchApplyInFlight || isNotifyingHistory) {
      return { status: "in-progress" };
    }

    const source = direction === "undo" ? undoStack : redoStack;
    const operation = source[source.length - 1];

    if (!operation) {
      return { status: "empty" };
    }

    if (!capabilities.editable) {
      return {
        status: "not-editable",
        operation,
        cells: Object.freeze(operation.changes.map((change) => change.cell)),
      };
    }

    const resolved = resolveHistoryChanges(operation, direction);

    if (resolved.status !== "ready") {
      if (resolved.status === "invalid-cell") {
        return {
          status: "invalid-cell",
          operation,
          cell: resolved.cell,
        };
      }

      return {
        status: "conflict",
        operation,
        conflicts: resolved.conflicts,
      };
    }

    const blockedCells = resolved.changes
      .filter((change) => !canEditCell(change.cell))
      .map((change) => change.cell);

    if (blockedCells.length > 0) {
      return {
        status: "not-editable",
        operation,
        cells: Object.freeze(blockedCells),
      };
    }

    batchApplyInFlight = true;

    try {
      try {
        await commitCellChanges(resolved.changes);
      } catch (error) {
        return {
          status: "commit-failed",
          operation,
          error,
        };
      }

      if (direction === "undo") {
        undoStack.pop();
        redoStack.push(operation);
      } else {
        redoStack.pop();
        undoStack.push(operation);

        if (undoStack.length > historyLimit) {
          undoStack.splice(0, undoStack.length - historyLimit);
        }
      }

      refreshHistory();
      touchDataCells(resolved.changes);

      return {
        status: direction === "undo" ? "undone" : "redone",
        operation,
      };
    } finally {
      batchApplyInFlight = false;
    }
  }

  function undo(): Promise<HistoryApplyResult<TRowId, TColumnId>> {
    return applyHistory("undo");
  }

  function redo(): Promise<HistoryApplyResult<TRowId, TColumnId>> {
    return applyHistory("redo");
  }

  function clearHistory(): void {
    ensureActive();

    if (undoStack.length === 0 && redoStack.length === 0) {
      return;
    }

    undoStack = [];
    redoStack = [];
    refreshHistory();
  }

  function markClipboardPlanApplied(planId: number): void {
    appliedClipboardPlans.add(planId);

    while (appliedClipboardPlans.size > CLIPBOARD_APPLIED_PLAN_LIMIT) {
      const oldestPlanId = appliedClipboardPlans.values().next().value;

      if (oldestPlanId === undefined) {
        break;
      }

      appliedClipboardPlans.delete(oldestPlanId);
    }
  }

  function nextClipboardPlanId(): number {
    clipboardPlanSequence += 1;
    return clipboardPlanSequence;
  }

  function touchDataCells(changes: readonly CellChange<TRow, TRowId, TColumnId>[]): void {
    if (disposed || changes.length === 0) {
      return;
    }

    state = Object.freeze({
      rows: state.rows,
      columns: state.columns,
      activeCell: state.activeCell,
      selectedCell: state.selectedCell,
      range: state.range,
      editing: state.editing,
      version: state.version + 1,
    });

    for (const change of changes) {
      let columns = cellDataVersions.get(change.cell.rowId);

      if (!columns) {
        columns = new Map();
        cellDataVersions.set(change.cell.rowId, columns);
      }

      columns.set(change.cell.columnId, state.version);
    }

    notify(
      changes.map((change) => change.cell),
      false,
    );
  }

  function copySelection(): ClipboardCopyResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.clipboard.copy) {
      return { status: "disabled" };
    }

    const range = getClipboardRange();

    if (!range) {
      return { status: "no-selection" };
    }

    const collected = collectClipboardData(range);

    if (!collected) {
      return { status: "no-selection" };
    }

    if (collected.status === "codec-failed") {
      return collected;
    }

    return {
      status: "copied",
      data: collected.data,
      text: serializeClipboardData(collected.data),
    };
  }

  function createCutPlan(): ClipboardCutPlanResult<TRow, TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.clipboard.cut) {
      return { status: "disabled" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    if (state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    const range = getClipboardRange();

    if (!range) {
      return { status: "no-selection" };
    }

    const changes = collectCutChanges(range);
    const blockedCells = changes
      .filter((change) => !canEditCell(change.cell))
      .map((change) => change.cell);

    if (blockedCells.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedCells) };
    }

    const collected = collectClipboardData(range);

    if (!collected) {
      return { status: "no-selection" };
    }

    if (collected.status === "codec-failed") {
      return collected;
    }

    const data = collected.data;
    const plan: ClipboardCutPlan<TRow, TRowId, TColumnId> = Object.freeze({
      type: "cut",
      id: nextClipboardPlanId(),
      version: state.version,
      data,
      text: serializeClipboardData(data),
      changes: Object.freeze(changes),
    });

    return { status: "ready", plan };
  }

  function planPaste(
    data: ClipboardData,
    target?: CellAddress<TRowId, TColumnId>,
  ): ClipboardPastePlanResult<TRow, TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.clipboard.paste) {
      return { status: "disabled" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    if (state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    const targetCell = target ?? state.activeCell ?? state.selectedCell;

    if (!targetCell) {
      return { status: "no-target" };
    }

    const targetModel = getCellModel(targetCell);

    if (!targetModel) {
      return { status: "invalid-target" };
    }

    if (data.rows.length === 0) {
      return { status: "no-data" };
    }

    const width = data.rows.reduce((max, row) => Math.max(max, row.length), 0);

    if (width === 0) {
      return { status: "no-data" };
    }

    const rowStart = rowOrderIndex.get(targetCell.rowId);
    const columnStart = columnOrderIndex.get(targetCell.columnId);

    if (rowStart === undefined || columnStart === undefined) {
      return { status: "invalid-target" };
    }

    if (
      rowStart + data.rows.length > navigationOrder.rowIds.length ||
      columnStart + width > navigationOrder.columnIds.length
    ) {
      return { status: "invalid-target" };
    }

    const blockedTargets: CellAddress<TRowId, TColumnId>[] = [];

    for (let rowOffset = 0; rowOffset < data.rows.length; rowOffset += 1) {
      const rowId = navigationOrder.rowIds[rowStart + rowOffset];

      if (rowId === undefined) {
        return { status: "invalid-target" };
      }

      for (let columnOffset = 0; columnOffset < width; columnOffset += 1) {
        const columnId = navigationOrder.columnIds[columnStart + columnOffset];

        if (columnId === undefined) {
          return { status: "invalid-target" };
        }

        const cell = createCellAddress(rowId, columnId);

        if (!canEditCell(cell)) {
          blockedTargets.push(cell);
        }
      }
    }

    if (blockedTargets.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedTargets) };
    }

    const changes: CellChange<TRow, TRowId, TColumnId>[] = [];

    for (let rowOffset = 0; rowOffset < data.rows.length; rowOffset += 1) {
      const rowId = navigationOrder.rowIds[rowStart + rowOffset];

      if (rowId === undefined) {
        return { status: "invalid-target" };
      }

      const row = rowsById.get(rowId);

      if (!row) {
        return { status: "invalid-target" };
      }

      const clipboardRow = data.rows[rowOffset];

      if (!clipboardRow) {
        continue;
      }

      for (let columnOffset = 0; columnOffset < width; columnOffset += 1) {
        const columnId = navigationOrder.columnIds[columnStart + columnOffset];

        if (columnId === undefined) {
          return { status: "invalid-target" };
        }

        const column = columnsById.get(columnId);

        if (!column) {
          return { status: "invalid-target" };
        }

        const clipboardCell = clipboardRow[columnOffset];
        const cellAddress = createCellAddress(rowId, columnId);
        let value: unknown;

        if (!clipboardCell || clipboardCell.kind === "empty") {
          value = null;
        } else if (
          clipboardCell.text === undefined &&
          typeof clipboardCell.value === "string" &&
          column.clipboardCodec?.parse
        ) {
          try {
            value = column.clipboardCodec.parse(clipboardCell.value);
          } catch (error) {
            return { status: "codec-failed", cell: cellAddress, error };
          }
        } else {
          value = clipboardCell.value;
        }

        const previousValue = column.getValue(row);

        if (valuesEqual(previousValue, value)) {
          continue;
        }

        changes.push(
          createClipboardChange(
            createCellAddress(rowId, columnId),
            row,
            column,
            previousValue,
            value,
          ),
        );
      }
    }

    const plan: ClipboardPastePlan<TRow, TRowId, TColumnId> = Object.freeze({
      type: "paste",
      id: nextClipboardPlanId(),
      version: state.version,
      data,
      target: createCellAddress(targetCell.rowId, targetCell.columnId),
      changes: Object.freeze(changes),
    });

    return { status: "ready", plan };
  }

  async function applyCut(
    plan: ClipboardCutPlan<TRow, TRowId, TColumnId>,
  ): Promise<ClipboardCutApplyResult<TRow, TRowId, TColumnId>> {
    if (disposed || plan.type !== "cut") {
      return { status: "invalid-plan" };
    }

    if (!capabilities.clipboard.cut) {
      return { status: "disabled" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    const blockedCells = plan.changes
      .filter((change) => !canEditCell(change.cell))
      .map((change) => change.cell);

    if (blockedCells.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedCells) };
    }

    if (batchApplyInFlight) {
      return { status: "in-progress" };
    }

    if (appliedClipboardPlans.has(plan.id)) {
      return { status: "duplicate" };
    }

    if (state.version !== plan.version) {
      return { status: "stale" };
    }

    if (!commitCellChanges) {
      return { status: "invalid-plan" };
    }

    if (plan.changes.length === 0) {
      markClipboardPlanApplied(plan.id);
      return { status: "unchanged" };
    }

    batchApplyInFlight = true;
    markClipboardPlanApplied(plan.id);

    try {
      if (disposed || state.version !== plan.version) {
        return { status: "stale" };
      }

      try {
        await commitCellChanges(plan.changes);
      } catch (error) {
        return { status: "commit-failed", error };
      }

      recordHistory("cut", historyChangesFromCellChanges(plan.changes));
      touchDataCells(plan.changes);

      return { status: "cut", changes: plan.changes };
    } finally {
      batchApplyInFlight = false;
    }
  }

  async function applyPaste(
    plan: ClipboardPastePlan<TRow, TRowId, TColumnId>,
  ): Promise<ClipboardPasteApplyResult<TRow, TRowId, TColumnId>> {
    if (disposed || plan.type !== "paste") {
      return { status: "invalid-plan" };
    }

    if (!capabilities.clipboard.paste) {
      return { status: "disabled" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    const blockedCells = plan.changes
      .filter((change) => !canEditCell(change.cell))
      .map((change) => change.cell);

    if (blockedCells.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedCells) };
    }

    if (batchApplyInFlight) {
      return { status: "in-progress" };
    }

    if (appliedClipboardPlans.has(plan.id)) {
      return { status: "duplicate" };
    }

    if (state.version !== plan.version) {
      return { status: "stale" };
    }

    if (!commitCellChanges) {
      return { status: "invalid-plan" };
    }

    if (plan.changes.length === 0) {
      markClipboardPlanApplied(plan.id);
      return { status: "unchanged" };
    }

    batchApplyInFlight = true;

    try {
      const errors: CellChangeError<TRowId, TColumnId>[] = [];

      if (validateCellChange) {
        for (const change of plan.changes) {
          try {
            const result = await validateCellChange(change);

            if (!result.valid) {
              errors.push({
                cell: change.cell,
                error: result.error,
              });
            }
          } catch (error) {
            errors.push({ cell: change.cell, error });
          }
        }
      }

      if (errors.length > 0) {
        return { status: "validation-failed", errors };
      }

      const revokedCells = plan.changes
        .filter((change) => !canEditCell(change.cell))
        .map((change) => change.cell);

      if (revokedCells.length > 0) {
        return { status: "not-editable", cells: Object.freeze(revokedCells) };
      }

      if (disposed || state.version !== plan.version) {
        return { status: "stale" };
      }

      markClipboardPlanApplied(plan.id);

      try {
        await commitCellChanges(plan.changes);
      } catch (error) {
        return { status: "commit-failed", error };
      }

      recordHistory("paste", historyChangesFromCellChanges(plan.changes));
      touchDataCells(plan.changes);

      return { status: "pasted", changes: plan.changes };
    } finally {
      batchApplyInFlight = false;
    }
  }

  async function clearSelectedCells(): Promise<ClearCellsResult<TRow, TRowId, TColumnId>> {
    ensureActive();

    if (state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    if (batchApplyInFlight) {
      return { status: "in-progress" };
    }

    const range = getClipboardRange();

    if (!range) {
      return { status: "no-selection" };
    }

    const changes = collectCutChanges(range);

    if (changes.length === 0) {
      return { status: "unchanged" };
    }

    const blockedCells = changes
      .filter((change) => !canEditCell(change.cell))
      .map((change) => change.cell);

    if (blockedCells.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedCells) };
    }

    batchApplyInFlight = true;

    try {
      try {
        await commitCellChanges(changes);
      } catch (error) {
        return { status: "commit-failed", error };
      }

      recordHistory("clear", historyChangesFromCellChanges(changes));
      touchDataCells(changes);

      return { status: "cleared", changes };
    } finally {
      batchApplyInFlight = false;
    }
  }

  function updateView(update: DataViewUpdate<TRow, TColumnId>): DataViewUpdateResult {
    ensureActive();

    if (isNotifying) {
      throw new Error(NOTIFYING_VIEW_ERROR);
    }

    const rowsProvided = update.rows !== undefined;
    const columnsProvided = update.columns !== undefined;

    if (
      (!rowsProvided || update.rows === rows) &&
      (!columnsProvided || update.columns === columns)
    ) {
      return Object.freeze({
        status: "unchanged",
        selection: "preserved",
        editing: "preserved",
        version: state.version,
      });
    }

    const nextRowsSource = update.rows ?? rows;
    const nextColumnsSource = update.columns ?? columns;

    const nextRowsById = new Map<TRowId, TRow>();
    nextRowsSource.forEach((row, index) => {
      const rowId = options.getRowId(row, index);

      if (nextRowsById.has(rowId)) {
        throw new Error(`Duplicate row ID at index ${index}: ${String(rowId)}`);
      }

      nextRowsById.set(rowId, row);
    });

    const nextColumnsById = new Map<TColumnId, GridColumn<TRow, TColumnId>>();
    nextColumnsSource.forEach((column, index) => {
      if (nextColumnsById.has(column.id)) {
        throw new Error(`Duplicate column ID at index ${index}: ${String(column.id)}`);
      }

      nextColumnsById.set(column.id, column);
    });

    // Validate sizing constraints before mutating any store state. Omitted
    // dimensions keep their existing constraints.
    const nextColumnConstraints = columnsProvided
      ? buildColumnConstraints(nextColumnsSource)
      : columnConstraints;
    const nextRowConstraints = rowsProvided ? buildRowConstraints(nextRowsSource) : rowConstraints;

    const nextRows =
      rowsProvided && update.rows !== rows ? Object.freeze([...nextRowsSource]) : rows;
    const nextColumns =
      columnsProvided && update.columns !== columns
        ? Object.freeze([...nextColumnsSource])
        : columns;
    const nextRowIds = Object.freeze([...nextRowsById.keys()]);
    const nextColumnIds = Object.freeze([...nextColumnsById.keys()]);
    const nextRowOrderIndex = createIndexMap(nextRowIds);
    const nextColumnOrderIndex = createIndexMap(nextColumnIds);

    const previousRowIds = navigationOrder.rowIds;
    const previousColumnIds = navigationOrder.columnIds;
    const rowOrderChanged = !sameIdentifierOrder(previousRowIds, nextRowIds);
    const columnOrderChanged = !sameIdentifierOrder(previousColumnIds, nextColumnIds);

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

    const changedAccessorColumns = new Set<TColumnId>();

    for (const columnId of nextColumnIds) {
      const previousColumn = columnsById.get(columnId);
      const nextColumn = nextColumnsById.get(columnId) as GridColumn<TRow, TColumnId>;

      if (previousColumn && previousColumn.getValue !== nextColumn.getValue) {
        changedAccessorColumns.add(columnId);
      }
    }

    const changedCells: CellAddress<TRowId, TColumnId>[] = [];

    for (const rowId of nextRowIds) {
      const previousRow = rowsById.get(rowId);

      if (previousRow === undefined) {
        continue;
      }

      const nextRow = nextRowsById.get(rowId) as TRow;
      const rowReplaced = previousRow !== nextRow;

      for (const columnId of nextColumnIds) {
        const previousColumn = columnsById.get(columnId);

        if (!previousColumn) {
          continue;
        }

        const accessorChanged = changedAccessorColumns.has(columnId);

        // Same row object and unchanged accessor means the effective value is
        // necessarily unchanged. Metadata-only column changes do not affect values.
        if (!rowReplaced && !accessorChanged) {
          continue;
        }

        const nextColumn = nextColumnsById.get(columnId) as GridColumn<TRow, TColumnId>;

        if (!valuesEqual(previousColumn.getValue(previousRow), nextColumn.getValue(nextRow))) {
          changedCells.push(createCellAddress(rowId, columnId));
        }
      }
    }

    const permissionChangedCells: CellAddress<TRowId, TColumnId>[] = [];

    for (const [rowId, observedColumns] of cellSubscriptions) {
      for (const columnId of observedColumns.keys()) {
        const previousRow = rowsById.get(rowId);
        const previousColumn = columnsById.get(columnId);
        const nextRow = nextRowsById.get(rowId);
        const nextColumn = nextColumnsById.get(columnId);

        if (!previousRow || !previousColumn || !nextRow || !nextColumn) {
          continue;
        }

        const wasEditable = canEditCellModel(rowId, previousRow, columnId);
        const isEditable = canEditCellModel(rowId, nextRow, columnId);

        if (wasEditable !== isEditable) {
          permissionChangedCells.push(createCellAddress(rowId, columnId));
        }
      }
    }

    const previousActiveCell = state.activeCell;
    const previousSelectedCell = state.selectedCell;
    const previousEditing = state.editing;
    const previousRange = state.range;
    const previousRangeResolved = cachedRange;
    const previousRowOrderIndex = rowOrderIndex;
    const previousColumnOrderIndex = columnOrderIndex;

    const clampCell = (
      cell: CellAddress<TRowId, TColumnId> | null,
    ): CellAddress<TRowId, TColumnId> | null => {
      if (cell === null) {
        return null;
      }

      if (nextRowsById.has(cell.rowId) && nextColumnsById.has(cell.columnId)) {
        return cell;
      }

      if (nextRowIds.length === 0 || nextColumnIds.length === 0) {
        return null;
      }

      const previousRowIndex = rowOrderIndex.get(cell.rowId);
      const previousColumnIndex = columnOrderIndex.get(cell.columnId);
      const rowIndex =
        previousRowIndex === undefined
          ? 0
          : Math.min(Math.max(previousRowIndex, 0), nextRowIds.length - 1);
      const columnIndex =
        previousColumnIndex === undefined
          ? 0
          : Math.min(Math.max(previousColumnIndex, 0), nextColumnIds.length - 1);

      return createCellAddress(
        nextRowIds[rowIndex] as TRowId,
        nextColumnIds[columnIndex] as TColumnId,
      );
    };

    const nextActiveCell = clampCell(previousActiveCell);
    let nextSelectedCell = clampCell(previousSelectedCell);
    const activeChanged = !cellAddressesEqual(previousActiveCell, nextActiveCell);
    const selectedChanged = !cellAddressesEqual(previousSelectedCell, nextSelectedCell);
    let selectionChanged = activeChanged || selectedChanged;

    if ((activeChanged || selectedChanged) && nextActiveCell && nextSelectedCell) {
      nextSelectedCell = nextActiveCell;
    }

    let nextRange = previousRange;

    if (nextRange) {
      const anchorValid =
        nextRowsById.has(nextRange.anchor.rowId) && nextColumnsById.has(nextRange.anchor.columnId);
      const focusValid =
        nextRowsById.has(nextRange.focus.rowId) && nextColumnsById.has(nextRange.focus.columnId);

      if (!anchorValid || !focusValid || nextActiveCell === null) {
        nextRange = null;
        selectionChanged = true;
      }
    }

    let nextEditing = previousEditing;
    let editingStatus: DataViewEditingStatus = "preserved";

    if (previousEditing) {
      const cell = previousEditing.cell;
      const nextRow = nextRowsById.get(cell.rowId);
      const nextColumn = nextColumnsById.get(cell.columnId);
      let cancelEditing = nextRow === undefined || nextColumn === undefined;

      if (!cancelEditing) {
        const previousRow = rowsById.get(cell.rowId);
        const previousColumn = columnsById.get(cell.columnId);
        const modelChanged = previousRow !== nextRow || previousColumn !== nextColumn;

        // An in-flight async phase captured row/column references. Replacing
        // either object would make its eventual commit target a stale model, so
        // invalidate the session instead. Idle drafts survive model replacement.
        if (modelChanged && previousEditing.status !== "editing") {
          cancelEditing = true;
        }

        if (!canEditCellModel(cell.rowId, nextRow as TRow, cell.columnId)) {
          cancelEditing = true;
        }
      }

      if (cancelEditing) {
        nextEditing = null;
        editingStatus = "cancelled";
      }
    }

    const hadSelection =
      previousActiveCell !== null || previousSelectedCell !== null || previousRange !== null;
    let selectionStatus: DataViewSelectionStatus = "preserved";

    if (
      hadSelection &&
      nextActiveCell === null &&
      nextSelectedCell === null &&
      nextRange === null
    ) {
      selectionStatus = "cleared";
    } else if (selectionChanged) {
      selectionStatus = "clamped";
    }

    const nextVersion = state.version + 1;

    rowsById.clear();
    nextRowsById.forEach((row, rowId) => {
      rowsById.set(rowId, row);
    });
    columnsById.clear();
    nextColumnsById.forEach((column, columnId) => {
      columnsById.set(columnId, column);
    });
    rows = nextRows;
    columns = nextColumns;
    rowOrderIndex = nextRowOrderIndex;
    columnOrderIndex = nextColumnOrderIndex;
    navigationOrder = createNavigationOrder(
      nextRowIds,
      nextColumnIds,
      nextRowOrderIndex,
      nextColumnOrderIndex,
    );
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

    const nextRangeResolved = resolveRange(nextRange);
    const rangeChanged =
      !sameRange(previousRange, nextRange) ||
      !sameResolvedRange(previousRangeResolved, nextRangeResolved);
    const selectionStateChanged =
      activeChanged || selectedChanged || !sameRange(previousRange, nextRange);

    state = Object.freeze({
      rows: nextRows,
      columns: nextColumns,
      activeCell: nextActiveCell,
      selectedCell: nextSelectedCell,
      range: nextRange,
      editing: nextEditing,
      version: nextVersion,
    });

    if (selectionStateChanged) {
      selectionState = Object.freeze({
        activeCell: nextActiveCell,
        selectedCell: nextSelectedCell,
        range: nextRange,
      });
    }

    cachedRange = nextRangeResolved;

    for (const cell of changedCells) {
      let columnVersions = cellDataVersions.get(cell.rowId);

      if (!columnVersions) {
        columnVersions = new Map();
        cellDataVersions.set(cell.rowId, columnVersions);
      }

      columnVersions.set(cell.columnId, nextVersion);
    }

    for (const rowId of previousRowIds) {
      if (nextRowsById.has(rowId)) {
        continue;
      }

      cellDataVersions.delete(rowId);
      cellSubscriptions.delete(rowId);
      rowHeaderSelectionListeners.delete(rowId);
      rowSizeListeners.delete(rowId);
    }

    for (const columnId of previousColumnIds) {
      if (nextColumnsById.has(columnId)) {
        continue;
      }

      columnHeaderSelectionListeners.delete(columnId);
      columnSizeListeners.delete(columnId);

      for (const rowId of nextRowIds) {
        cellDataVersions.get(rowId)?.delete(columnId);
        cellSubscriptions.get(rowId)?.delete(columnId);
      }
    }

    for (const rowId of nextRowIds) {
      const columnVersions = cellDataVersions.get(rowId);
      const subscriptions = cellSubscriptions.get(rowId);

      if (columnVersions?.size === 0) {
        cellDataVersions.delete(rowId);
      }

      if (subscriptions?.size === 0) {
        cellSubscriptions.delete(rowId);
      }
    }

    const affectedCells: Array<CellAddress<TRowId, TColumnId> | null> = [];

    if (activeChanged) {
      affectedCells.push(previousActiveCell, nextActiveCell);
    }

    if (selectedChanged) {
      affectedCells.push(previousSelectedCell, nextSelectedCell);
    }

    if (previousEditing !== nextEditing) {
      affectedCells.push(previousEditing?.cell ?? null, nextEditing?.cell ?? null);
    }

    if (rangeChanged || rowOrderChanged || columnOrderChanged) {
      affectedCells.push(
        ...collectRangeMembershipChanges(
          previousRangeResolved,
          nextRangeResolved,
          previousRowOrderIndex,
          previousColumnOrderIndex,
        ),
      );
    }

    affectedCells.push(...changedCells, ...permissionChangedCells);

    notify(affectedCells, rangeChanged);

    if (rowOrderChanged || columnOrderChanged || rangeChanged) {
      notifyHeaderSelectionChanges(
        previousRangeResolved,
        nextRangeResolved,
        rowOrderChanged,
        columnOrderChanged,
      );
    }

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

    return Object.freeze({
      status: "updated",
      selection: selectionStatus,
      editing: editingStatus,
      version: nextVersion,
    });
  }

  return {
    getState() {
      return state;
    },
    getCapabilities() {
      return capabilities;
    },
    isCellEditable(cell) {
      return canEditCell(cell);
    },
    getSelectionState() {
      return selectionState;
    },
    getRange() {
      return cachedRange;
    },
    getNavigationOrder() {
      return navigationOrder;
    },
    updateView,
    getHeaderConfig() {
      return headerConfig;
    },
    getRowHeaderLabel(rowId) {
      const index = rowOrderIndex.get(rowId);
      return index === undefined ? null : String(index + 1);
    },
    getColumnHeaderLabel(columnId) {
      const index = columnOrderIndex.get(columnId);
      return index === undefined ? null : columnIndexToLabel(index + 1);
    },
    selectRow(rowId) {
      return selectRows(rowId, rowId);
    },
    selectRows,
    selectColumn(columnId) {
      return selectColumns(columnId, columnId);
    },
    selectColumns,
    selectAll,
    isRowSelected(rowId) {
      return isFullRowInRange(cachedRange, rowId);
    },
    isColumnSelected(columnId) {
      return isFullColumnInRange(cachedRange, columnId);
    },
    isAllSelected() {
      return isAllInRange(cachedRange);
    },
    subscribeRowSelection(rowId, listener) {
      ensureActive();

      if (!rowOrderIndex.has(rowId)) {
        throw new Error(`Unknown row header: ${String(rowId)}.`);
      }

      let listeners = rowHeaderSelectionListeners.get(rowId);

      if (!listeners) {
        listeners = new Set();
        rowHeaderSelectionListeners.set(rowId, listeners);
      }

      listeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;
        const current = rowHeaderSelectionListeners.get(rowId);

        if (!current) {
          return;
        }

        current.delete(listener);

        if (current.size === 0) {
          rowHeaderSelectionListeners.delete(rowId);
        }
      };
    },
    setActiveCell(cell) {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      const nextActiveCell = normalizeCell(cell);

      runSelectionCommand(() =>
        commitState(nextActiveCell, state.selectedCell, state.editing, null),
      );
    },
    setSelectedCell(cell) {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      const nextSelectedCell = normalizeCell(cell);

      runSelectionCommand(() =>
        commitState(state.activeCell, nextSelectedCell, state.editing, null),
      );
    },
    selectCell(cell) {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      const nextCell = normalizeCell(cell);

      runSelectionCommand(() => commitState(nextCell, nextCell, state.editing, null));
    },
    clearSelection() {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      runSelectionCommand(() => commitState(null, null, state.editing, null));
    },
    setRange,
    extendRange,
    replaceRange,
    collapseRange,
    clearRange,
    isCellInRange,
    getCellVersion(cell) {
      return cellDataVersions.get(cell.rowId)?.get(cell.columnId) ?? 0;
    },
    copySelection,
    createCutPlan,
    applyCut,
    planPaste,
    applyPaste,
    clearSelectedCells,
    getHistoryState() {
      return historyState;
    },
    subscribeHistory(listener) {
      ensureActive();
      historyListeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;
        historyListeners.delete(listener);
      };
    },
    undo,
    redo,
    clearHistory,
    getSizingState() {
      return sizingState;
    },
    getColumnWidth(columnId) {
      return getColumnSize(columnId)?.width ?? null;
    },
    getRowHeight(rowId) {
      return getRowSize(rowId)?.height ?? null;
    },
    getColumnSize,
    getRowSize,
    startColumnResize,
    updateColumnResize(sessionId, width) {
      return updateResize(sessionId, width, "column");
    },
    commitColumnResize(sessionId) {
      return commitResize(sessionId, "column");
    },
    cancelColumnResize(sessionId) {
      return cancelResize(sessionId, "column");
    },
    startRowResize,
    updateRowResize(sessionId, height) {
      return updateResize(sessionId, height, "row");
    },
    commitRowResize(sessionId) {
      return commitResize(sessionId, "row");
    },
    cancelRowResize(sessionId) {
      return cancelResize(sessionId, "row");
    },
    setColumnWidth,
    setRowHeight,
    resetColumnWidth,
    resetRowHeight,
    subscribeSizing(listener) {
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
    subscribeColumnSize(columnId, listener) {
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
    subscribeRowSize(rowId, listener) {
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
    subscribeColumnSelection(columnId, listener) {
      ensureActive();

      if (!columnOrderIndex.has(columnId)) {
        throw new Error(`Unknown column header: ${String(columnId)}.`);
      }

      let listeners = columnHeaderSelectionListeners.get(columnId);

      if (!listeners) {
        listeners = new Set();
        columnHeaderSelectionListeners.set(columnId, listeners);
      }

      listeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;
        const current = columnHeaderSelectionListeners.get(columnId);

        if (!current) {
          return;
        }

        current.delete(listener);

        if (current.size === 0) {
          columnHeaderSelectionListeners.delete(columnId);
        }
      };
    },
    beginEdit,
    updateDraft,
    commitEdit: commitEditing,
    cancelEdit,
    subscribe(listener) {
      ensureActive();
      stateListeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;
        stateListeners.delete(listener);
      };
    },
    subscribeCell(address, listener) {
      ensureActive();
      assertCellExists(address);

      const rowId = address.rowId;
      const columnId = address.columnId;
      let rowSubscriptions = cellSubscriptions.get(rowId);

      if (!rowSubscriptions) {
        rowSubscriptions = new Map();
        cellSubscriptions.set(rowId, rowSubscriptions);
      }

      let listeners = rowSubscriptions.get(columnId);

      if (!listeners) {
        listeners = new Set();
        rowSubscriptions.set(columnId, listeners);
      }

      listeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;

        const currentRowSubscriptions = cellSubscriptions.get(rowId);

        if (!currentRowSubscriptions) {
          return;
        }

        const currentListeners = currentRowSubscriptions.get(columnId);

        if (!currentListeners) {
          return;
        }

        currentListeners.delete(listener);

        if (currentListeners.size === 0) {
          currentRowSubscriptions.delete(columnId);

          if (currentRowSubscriptions.size === 0) {
            cellSubscriptions.delete(rowId);
          }
        }
      };
    },
    subscribeRange(listener) {
      ensureActive();
      rangeListeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;
        rangeListeners.delete(listener);
      };
    },
    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;

      if (state.editing) {
        state = Object.freeze({
          ...state,
          editing: null,
          version: state.version + 1,
        });
      }

      stateListeners.clear();
      rangeListeners.clear();
      historyListeners.clear();
      sizingListeners.clear();
      columnSizeListeners.clear();
      rowSizeListeners.clear();
      rowHeaderSelectionListeners.clear();
      columnHeaderSelectionListeners.clear();
      cellSubscriptions.clear();
      cellDataVersions.clear();
      resizeSession = null;
      undoStack = [];
      redoStack = [];
      pendingUpdates.length = 0;
    },
  };
}
