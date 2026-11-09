import {
  createEditChange,
  createEditingSession,
  createEditingSessionId,
  valuesEqual,
  withDraft,
  withError,
  withStatus,
} from "./editing";
import { serializeClipboardData } from "./clipboard";
import { cellAddressesEqual, createCellAddress } from "./identity";
import type { CellAddress } from "./identity";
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
  ClearRangeResult,
  CollapseRangeResult,
  CommitResult,
  EditContext,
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
} from "./types";

type CellSubscriptions<TRowId, TColumnId> = Map<TRowId, Map<TColumnId, Set<GridCellListener>>>;

const DISPOSED_ERROR = "Grid store has been disposed.";
const NOTIFYING_EDIT_ERROR = "Editing commands cannot run during store notification.";
const NOTIFYING_RANGE_ERROR = "Range commands cannot run during store notification.";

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
  const rows = Object.freeze([...options.rows]);
  const columns = Object.freeze([...options.columns]);
  const navigationOrder: GridNavigationOrder<TRowId, TColumnId> = Object.freeze({
    rowIds: Object.freeze([...rowsById.keys()]),
    columnIds: Object.freeze([...columnsById.keys()]),
  });
  const rowOrderIndex = new Map<TRowId, number>();
  const columnOrderIndex = new Map<TColumnId, number>();

  navigationOrder.rowIds.forEach((rowId, index) => {
    rowOrderIndex.set(rowId, index);
  });
  navigationOrder.columnIds.forEach((columnId, index) => {
    columnOrderIndex.set(columnId, index);
  });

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

  function isWithinRange(
    cell: CellAddress<TRowId, TColumnId>,
    range: ResolvedCellRange<TRowId, TColumnId> | null,
  ): boolean {
    if (!range) {
      return false;
    }

    const rowIndex = rowOrderIndex.get(cell.rowId);
    const columnIndex = columnOrderIndex.get(cell.columnId);
    const rowStart = rowOrderIndex.get(range.rowStart);
    const rowEnd = rowOrderIndex.get(range.rowEnd);
    const columnStart = columnOrderIndex.get(range.columnStart);
    const columnEnd = columnOrderIndex.get(range.columnEnd);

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

  function collectRangeMembershipChanges(
    previousRange: ResolvedCellRange<TRowId, TColumnId> | null,
    nextRange: ResolvedCellRange<TRowId, TColumnId> | null,
  ): CellAddress<TRowId, TColumnId>[] {
    const changed: CellAddress<TRowId, TColumnId>[] = [];

    for (const [rowId, columns] of cellSubscriptions) {
      for (const columnId of columns.keys()) {
        const cell = createCellAddress(rowId, columnId);
        const wasInRange = isWithinRange(cell, previousRange);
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
    ensureRangeMutable();

    if (!state.range) {
      return { status: "no-range" };
    }

    const cell = state.activeCell ?? state.range.focus;
    commitState(cell, cell, state.editing, null);

    return { status: "collapsed", cell };
  }

  function clearRange(): ClearRangeResult {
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

    if (valuesEqual(session.draftValue, session.initialValue)) {
      commitState(state.activeCell, state.selectedCell, null);
      return { status: "unchanged", sessionId, cell: session.cell };
    }

    const context = createEditContext(session);

    if (!context) {
      commitState(state.activeCell, state.selectedCell, null);
      return { status: "invalid-session", sessionId };
    }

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

    const committingSession = withStatus(workingSession, "committing");
    commitState(state.activeCell, state.selectedCell, committingSession);

    if (disposed) {
      return { status: "invalid-session", sessionId };
    }

    if (commitEditHandler) {
      try {
        await commitEditHandler(context);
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

  function createClipboardValue(value: unknown): ClipboardCell {
    if (value === null || value === undefined) {
      return Object.freeze({ kind: "empty" });
    }

    return Object.freeze({ kind: "value", value });
  }

  function collectClipboardData(range: ResolvedCellRange<TRowId, TColumnId>): ClipboardData | null {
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

        clipboardRow.push(createClipboardValue(column.getValue(row)));
      }

      clipboardRows.push(Object.freeze(clipboardRow));
    }

    return Object.freeze({
      rows: Object.freeze(clipboardRows),
    });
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
      const appliedValue = model ? model.column.getValue(model.row) : change.value;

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

  function copySelection(): ClipboardCopyResult {
    ensureActive();
    const range = getClipboardRange();

    if (!range) {
      return { status: "no-selection" };
    }

    const data = collectClipboardData(range);

    if (!data) {
      return { status: "no-selection" };
    }

    return {
      status: "copied",
      data,
      text: serializeClipboardData(data),
    };
  }

  function createCutPlan(): ClipboardCutPlanResult<TRow, TRowId, TColumnId> {
    ensureActive();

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

    const data = collectClipboardData(range);

    if (!data) {
      return { status: "no-selection" };
    }

    const plan: ClipboardCutPlan<TRow, TRowId, TColumnId> = Object.freeze({
      type: "cut",
      id: nextClipboardPlanId(),
      version: state.version,
      data,
      text: serializeClipboardData(data),
      changes: Object.freeze(collectCutChanges(range)),
    });

    return { status: "ready", plan };
  }

  function planPaste(
    data: ClipboardData,
    target?: CellAddress<TRowId, TColumnId>,
  ): ClipboardPastePlanResult<TRow, TRowId, TColumnId> {
    ensureActive();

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
        const value = !clipboardCell || clipboardCell.kind === "empty" ? null : clipboardCell.value;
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
      appliedClipboardPlans.add(plan.id);
      return { status: "unchanged" };
    }

    batchApplyInFlight = true;
    appliedClipboardPlans.add(plan.id);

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
      appliedClipboardPlans.add(plan.id);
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

      if (disposed || state.version !== plan.version) {
        return { status: "stale" };
      }

      appliedClipboardPlans.add(plan.id);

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

  return {
    getState() {
      return state;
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
    setActiveCell(cell) {
      const nextActiveCell = normalizeCell(cell);

      runSelectionCommand(() =>
        commitState(nextActiveCell, state.selectedCell, state.editing, null),
      );
    },
    setSelectedCell(cell) {
      const nextSelectedCell = normalizeCell(cell);

      runSelectionCommand(() =>
        commitState(state.activeCell, nextSelectedCell, state.editing, null),
      );
    },
    selectCell(cell) {
      const nextCell = normalizeCell(cell);

      runSelectionCommand(() => commitState(nextCell, nextCell, state.editing, null));
    },
    clearSelection() {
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
      cellSubscriptions.clear();
      cellDataVersions.clear();
      undoStack = [];
      redoStack = [];
      pendingUpdates.length = 0;
    },
  };
}
