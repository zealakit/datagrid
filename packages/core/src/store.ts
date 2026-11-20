import {
  createEditChange,
  createEditingSession,
  createEditingSessionId,
  withDraft,
  withError,
  withStatus,
} from "./editing.js";
import { CLIPBOARD_APPLIED_PLAN_LIMIT, serializeClipboardData } from "./clipboard.js";
import {
  cellAddressesEqual,
  createCellAddress,
  sameIdentifierOrder,
  valuesEqual,
} from "./foundation/index.js";
import { createIndexMap, createNavigationOrder } from "./view/index.js";
import { createStoreKernel } from "./store/index.js";
import { createSizing } from "./sizing/index.js";
import { createHeaders } from "./headers/index.js";
import type { CellAddress } from "./foundation/index.js";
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
  EditValidationResult,
  EditingSession,
  EditingSessionId,
  ExtendRangeResult,
  GridColumn,
  GridOptions,
  GridStore,
  HistoryApplyResult,
  HistoryCellChange,
  HistoryConflict,
  HistoryOperation,
  HistoryOperationType,
  HistoryState,
  RangeChangeResult,
  ResolvedCellRange,
  StartEditingResult,
  UpdateDraftResult,
} from "./types.js";

const NOTIFYING_EDIT_ERROR = "Editing commands cannot run during store notification.";
const NOTIFYING_RANGE_ERROR = "Range commands cannot run during store notification.";
const NOTIFYING_VIEW_ERROR = "View updates cannot run during store notification.";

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
  const k = createStoreKernel<TRow, TRowId, TColumnId>({
    rows: options.rows,
    columns: options.columns,
    getRowId: options.getRowId,
    capabilities: options.capabilities,
    isCellEditable: options.isCellEditable,
  });
  const {
    rowsById,
    columnsById,
    capabilities,
    stateListeners,
    rangeListeners,
    cellSubscriptions,
    cellDataVersions,
    pendingUpdates,
    rowHeaderSelectionListeners,
    columnHeaderSelectionListeners,
    ensureActive,
    assertCellExists,
    getCellModel,
    canEditCellModel,
    canEditCell,
    normalizeCell,
    sameRange,
    sameResolvedRange,
    resolveRange,
    isWithinRange,
    isFullRowInRange,
    isFullColumnInRange,
    isAllInRange,
    notify,
    collectRangeMembershipChanges,
    notifyHeaderSelectionChanges,
    commitState,
    touchDataCells,
  } = k;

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

  const sizing = createSizing(k, options.sizing, options.getRowId);
  const headers = createHeaders(k, options.headers);

  let historyOperationSequence = 0;
  let undoStack: HistoryOperation<TRowId, TColumnId>[] = [];
  let redoStack: HistoryOperation<TRowId, TColumnId>[] = [];
  const historyListeners = new Set<() => void>();
  let historyState = createHistoryState();

  let sessionSequence = 0;
  let clipboardPlanSequence = 0;
  const appliedClipboardPlans = new Set<number>();
  let isNotifyingHistory = false;

  function ensureEditingMutable(): void {
    ensureActive();

    if (k.isNotifying) {
      throw new Error(NOTIFYING_EDIT_ERROR);
    }
  }

  function getSession(sessionId: EditingSessionId): EditingSession<TRowId, TColumnId> | null {
    return k.state.editing?.id === sessionId ? k.state.editing : null;
  }

  function ensureSelectionMutable(): void {
    if (k.state.editing !== null) {
      throw new Error("Cannot change selection while editing. Commit or cancel the session first.");
    }
  }

  function runSelectionCommand(command: () => void): void {
    ensureActive();
    ensureSelectionMutable();

    if (k.isNotifying) {
      pendingUpdates.push(command);
      return;
    }

    command();
  }

  function ensureRangeMutable(): void {
    ensureActive();
    ensureSelectionMutable();

    if (k.isNotifying) {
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
    const changed = commitState(normalizedFocus, normalizedFocus, k.state.editing, nextRange);

    if (!k.cachedRange) {
      return { status: "invalid-cell", cell: focus };
    }

    return {
      status: changed ? "set" : "unchanged",
      range: k.cachedRange,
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

    const anchor = k.state.range?.anchor ?? k.state.activeCell ?? k.state.selectedCell;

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
    const changed = commitState(normalizedFocus, normalizedFocus, k.state.editing, nextRange);

    if (!k.cachedRange) {
      return { status: "invalid-cell", cell: focus };
    }

    return {
      status: changed ? "set" : "unchanged",
      range: k.cachedRange,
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

    if (!k.state.range) {
      return { status: "no-range" };
    }

    const cell = k.state.activeCell ?? k.state.range.focus;
    commitState(cell, cell, k.state.editing, null);

    return { status: "collapsed", cell };
  }

  function clearRange(): ClearRangeResult {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    if (!k.state.range) {
      return { status: "no-range" };
    }

    commitState(k.state.activeCell, null, k.state.editing, null);

    return { status: "cleared" };
  }

  function isCellInRange(cell: CellAddress<TRowId, TColumnId>): boolean {
    return isWithinRange(cell, k.cachedRange);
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

    const anchorRowIndex = k.rowOrderIndex.get(anchorRowId);
    const focusRowIndex = k.rowOrderIndex.get(focusRowId);
    const anchorColumnIndex = k.columnOrderIndex.get(anchorColumnId);
    const focusColumnIndex = k.columnOrderIndex.get(focusColumnId);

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
    const rowStartId = k.navigationOrder.rowIds[rowStartIndex] as TRowId;
    const rowEndId = k.navigationOrder.rowIds[rowEndIndex] as TRowId;
    const columnStartId = k.navigationOrder.columnIds[columnStartIndex] as TColumnId;
    const columnEndId = k.navigationOrder.columnIds[columnEndIndex] as TColumnId;
    const anchor = createCellAddress(rowStartId, columnStartId);
    const focus = createCellAddress(rowEndId, columnEndId);
    const active = createCellAddress(activeRowId, activeColumnId);
    const changed = commitState(active, active, k.state.editing, { anchor, focus });

    if (!k.cachedRange) {
      return { status: "invalid-cell", cell: focus };
    }

    return {
      status: changed ? "set" : "unchanged",
      range: k.cachedRange,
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

    if (k.navigationOrder.columnIds.length === 0) {
      return { status: "invalid-cell", cell: createCellAddress(anchorRowId, "" as TColumnId) };
    }

    const firstColumnId = k.navigationOrder.columnIds[0] as TColumnId;
    const lastColumnId = k.navigationOrder.columnIds[
      k.navigationOrder.columnIds.length - 1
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

    if (k.navigationOrder.rowIds.length === 0) {
      return { status: "invalid-cell", cell: createCellAddress("" as TRowId, anchorColumnId) };
    }

    const firstRowId = k.navigationOrder.rowIds[0] as TRowId;
    const lastRowId = k.navigationOrder.rowIds[k.navigationOrder.rowIds.length - 1] as TRowId;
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

    if (k.navigationOrder.rowIds.length === 0 || k.navigationOrder.columnIds.length === 0) {
      return { status: "invalid-cell", cell: createCellAddress("" as TRowId, "" as TColumnId) };
    }

    const firstRowId = k.navigationOrder.rowIds[0] as TRowId;
    const lastRowId = k.navigationOrder.rowIds[k.navigationOrder.rowIds.length - 1] as TRowId;
    const firstColumnId = k.navigationOrder.columnIds[0] as TColumnId;
    const lastColumnId = k.navigationOrder.columnIds[
      k.navigationOrder.columnIds.length - 1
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

    if (k.state.editing) {
      return { status: "session-active", session: k.state.editing };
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
    commitState(k.state.activeCell, k.state.selectedCell, nextSession);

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
      commitState(k.state.activeCell, k.state.selectedCell, null);
      return { status: "unchanged", sessionId, cell: session.cell };
    }

    const context = createEditContext(session);

    if (!context) {
      commitState(k.state.activeCell, k.state.selectedCell, null);
      return { status: "invalid-session", sessionId };
    }

    let commitContext = context;
    let workingSession = session;

    if (validateEdit) {
      workingSession = withStatus(session, "validating");
      commitState(k.state.activeCell, k.state.selectedCell, workingSession);
      const validationRevision = workingSession.revision;

      let validation: EditValidationResult;

      try {
        validation = await validateEdit(context);
      } catch (error) {
        validation = { valid: false, error };
      }

      if (k.disposed) {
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
        commitState(k.state.activeCell, k.state.selectedCell, failedSession);

        return {
          status: "validation-failed",
          sessionId,
          cell: failedSession.cell,
          error: validation.error,
        };
      }

      workingSession = liveSession;
    }

    if (k.disposed) {
      return { status: "invalid-session", sessionId };
    }

    // A view update may have replaced the row object while validation was
    // running. Refresh the context only when the captured model is stale so
    // unchanged commits keep the established context identity.
    const currentRow = rowsById.get(workingSession.cell.rowId);
    const currentColumn = columnsById.get(workingSession.cell.columnId);

    if (currentRow === undefined || currentColumn === undefined) {
      commitState(k.state.activeCell, k.state.selectedCell, null);
      return { status: "invalid-session", sessionId };
    }

    if (!canEditCellModel(workingSession.cell.rowId, currentRow, workingSession.cell.columnId)) {
      commitState(k.state.activeCell, k.state.selectedCell, null);
      return { status: "not-editable", sessionId, cell: workingSession.cell };
    }

    if (currentRow !== commitContext.row || currentColumn !== commitContext.column) {
      const refreshedContext = createEditContext(workingSession);

      if (!refreshedContext) {
        commitState(k.state.activeCell, k.state.selectedCell, null);
        return { status: "invalid-session", sessionId };
      }

      commitContext = refreshedContext;
    }

    const committingSession = withStatus(workingSession, "committing");
    commitState(k.state.activeCell, k.state.selectedCell, committingSession);

    if (k.disposed) {
      return { status: "invalid-session", sessionId };
    }

    if (commitEditHandler) {
      try {
        await commitEditHandler(commitContext);
      } catch (error) {
        if (k.disposed) {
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
        commitState(k.state.activeCell, k.state.selectedCell, failedSession);

        return {
          status: "commit-failed",
          sessionId,
          cell: failedSession.cell,
          error,
        };
      }
    }

    if (k.disposed) {
      return { status: "invalid-session", sessionId };
    }

    const liveSession = getSession(sessionId);

    if (liveSession?.status !== "committing") {
      return { status: "invalid-session", sessionId };
    }

    const change = createEditChange(liveSession);
    commitState(k.state.activeCell, k.state.selectedCell, null);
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

    commitState(k.state.activeCell, k.state.selectedCell, null);

    return {
      status: "cancelled",
      sessionId,
      cell: session.cell,
    };
  }

  function getClipboardRange(): ResolvedCellRange<TRowId, TColumnId> | null {
    if (k.state.range !== null) {
      return k.cachedRange;
    }

    const cell = k.state.selectedCell ?? k.state.activeCell;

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
    const rowStart = k.rowOrderIndex.get(range.rowStart);
    const rowEnd = k.rowOrderIndex.get(range.rowEnd);
    const columnStart = k.columnOrderIndex.get(range.columnStart);
    const columnEnd = k.columnOrderIndex.get(range.columnEnd);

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
      const rowId = k.navigationOrder.rowIds[rowIndex];

      if (rowId === undefined) {
        return null;
      }

      const row = rowsById.get(rowId);

      if (!row) {
        return null;
      }

      const clipboardRow: ClipboardCell[] = [];

      for (let columnIndex = columnStart; columnIndex <= columnEnd; columnIndex += 1) {
        const columnId = k.navigationOrder.columnIds[columnIndex];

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
    const rowStart = k.rowOrderIndex.get(range.rowStart);
    const rowEnd = k.rowOrderIndex.get(range.rowEnd);
    const columnStart = k.columnOrderIndex.get(range.columnStart);
    const columnEnd = k.columnOrderIndex.get(range.columnEnd);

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
      const rowId = k.navigationOrder.rowIds[rowIndex];

      if (rowId === undefined) {
        continue;
      }

      const row = rowsById.get(rowId);

      if (!row) {
        continue;
      }

      for (let columnIndex = columnStart; columnIndex <= columnEnd; columnIndex += 1) {
        const columnId = k.navigationOrder.columnIds[columnIndex];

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
        if (k.disposed) {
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

    if (k.state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    if (k.batchApplyInFlight || isNotifyingHistory) {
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

    k.batchApplyInFlight = true;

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
      k.batchApplyInFlight = false;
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

    if (k.state.editing !== null) {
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
      version: k.state.version,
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

    if (k.state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    const targetCell = target ?? k.state.activeCell ?? k.state.selectedCell;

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

    const rowStart = k.rowOrderIndex.get(targetCell.rowId);
    const columnStart = k.columnOrderIndex.get(targetCell.columnId);

    if (rowStart === undefined || columnStart === undefined) {
      return { status: "invalid-target" };
    }

    if (
      rowStart + data.rows.length > k.navigationOrder.rowIds.length ||
      columnStart + width > k.navigationOrder.columnIds.length
    ) {
      return { status: "invalid-target" };
    }

    const blockedTargets: CellAddress<TRowId, TColumnId>[] = [];

    for (let rowOffset = 0; rowOffset < data.rows.length; rowOffset += 1) {
      const rowId = k.navigationOrder.rowIds[rowStart + rowOffset];

      if (rowId === undefined) {
        return { status: "invalid-target" };
      }

      for (let columnOffset = 0; columnOffset < width; columnOffset += 1) {
        const columnId = k.navigationOrder.columnIds[columnStart + columnOffset];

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
      const rowId = k.navigationOrder.rowIds[rowStart + rowOffset];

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
        const columnId = k.navigationOrder.columnIds[columnStart + columnOffset];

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
      version: k.state.version,
      data,
      target: createCellAddress(targetCell.rowId, targetCell.columnId),
      changes: Object.freeze(changes),
    });

    return { status: "ready", plan };
  }

  async function applyCut(
    plan: ClipboardCutPlan<TRow, TRowId, TColumnId>,
  ): Promise<ClipboardCutApplyResult<TRow, TRowId, TColumnId>> {
    if (k.disposed || plan.type !== "cut") {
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

    if (k.batchApplyInFlight) {
      return { status: "in-progress" };
    }

    if (appliedClipboardPlans.has(plan.id)) {
      return { status: "duplicate" };
    }

    if (k.state.version !== plan.version) {
      return { status: "stale" };
    }

    if (!commitCellChanges) {
      return { status: "invalid-plan" };
    }

    if (plan.changes.length === 0) {
      markClipboardPlanApplied(plan.id);
      return { status: "unchanged" };
    }

    k.batchApplyInFlight = true;
    markClipboardPlanApplied(plan.id);

    try {
      if (k.disposed || k.state.version !== plan.version) {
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
      k.batchApplyInFlight = false;
    }
  }

  async function applyPaste(
    plan: ClipboardPastePlan<TRow, TRowId, TColumnId>,
  ): Promise<ClipboardPasteApplyResult<TRow, TRowId, TColumnId>> {
    if (k.disposed || plan.type !== "paste") {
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

    if (k.batchApplyInFlight) {
      return { status: "in-progress" };
    }

    if (appliedClipboardPlans.has(plan.id)) {
      return { status: "duplicate" };
    }

    if (k.state.version !== plan.version) {
      return { status: "stale" };
    }

    if (!commitCellChanges) {
      return { status: "invalid-plan" };
    }

    if (plan.changes.length === 0) {
      markClipboardPlanApplied(plan.id);
      return { status: "unchanged" };
    }

    k.batchApplyInFlight = true;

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

      if (k.disposed || k.state.version !== plan.version) {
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
      k.batchApplyInFlight = false;
    }
  }

  async function clearSelectedCells(): Promise<ClearCellsResult<TRow, TRowId, TColumnId>> {
    ensureActive();

    if (k.state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    if (k.batchApplyInFlight) {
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

    k.batchApplyInFlight = true;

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
      k.batchApplyInFlight = false;
    }
  }

  function updateView(update: DataViewUpdate<TRow, TColumnId>): DataViewUpdateResult {
    ensureActive();

    if (k.isNotifying) {
      throw new Error(NOTIFYING_VIEW_ERROR);
    }

    const rowsProvided = update.rows !== undefined;
    const columnsProvided = update.columns !== undefined;

    if (
      (!rowsProvided || update.rows === k.rows) &&
      (!columnsProvided || update.columns === k.columns)
    ) {
      return Object.freeze({
        status: "unchanged",
        selection: "preserved",
        editing: "preserved",
        version: k.state.version,
      });
    }

    const nextRowsSource = update.rows ?? k.rows;
    const nextColumnsSource = update.columns ?? k.columns;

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

    const nextRows =
      rowsProvided && update.rows !== k.rows ? Object.freeze([...nextRowsSource]) : k.rows;
    const nextColumns =
      columnsProvided && update.columns !== k.columns
        ? Object.freeze([...nextColumnsSource])
        : k.columns;
    const nextRowIds = Object.freeze([...nextRowsById.keys()]);
    const nextColumnIds = Object.freeze([...nextColumnsById.keys()]);
    const nextRowOrderIndex = createIndexMap(nextRowIds);
    const nextColumnOrderIndex = createIndexMap(nextColumnIds);

    const previousRowIds = k.navigationOrder.rowIds;
    const previousColumnIds = k.navigationOrder.columnIds;
    const rowOrderChanged = !sameIdentifierOrder(previousRowIds, nextRowIds);
    const columnOrderChanged = !sameIdentifierOrder(previousColumnIds, nextColumnIds);

    const sizingPlan = sizing.planViewUpdate({
      columns: columnsProvided ? nextColumnsSource : undefined,
      rows: rowsProvided ? nextRowsSource : undefined,
      nextColumnsById,
      nextRowsById,
      nextColumnIds,
      nextRowIds,
    });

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

    const previousActiveCell = k.state.activeCell;
    const previousSelectedCell = k.state.selectedCell;
    const previousEditing = k.state.editing;
    const previousRange = k.state.range;
    const previousRangeResolved = k.cachedRange;
    const previousRowOrderIndex = k.rowOrderIndex;
    const previousColumnOrderIndex = k.columnOrderIndex;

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

      const previousRowIndex = k.rowOrderIndex.get(cell.rowId);
      const previousColumnIndex = k.columnOrderIndex.get(cell.columnId);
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

    const nextVersion = k.state.version + 1;

    rowsById.clear();
    nextRowsById.forEach((row, rowId) => {
      rowsById.set(rowId, row);
    });
    columnsById.clear();
    nextColumnsById.forEach((column, columnId) => {
      columnsById.set(columnId, column);
    });
    k.rows = nextRows;
    k.columns = nextColumns;
    k.rowOrderIndex = nextRowOrderIndex;
    k.columnOrderIndex = nextColumnOrderIndex;
    k.navigationOrder = createNavigationOrder(
      nextRowIds,
      nextColumnIds,
      nextRowOrderIndex,
      nextColumnOrderIndex,
    );
    const resizeChanged = sizingPlan.commit();

    const nextRangeResolved = resolveRange(nextRange);
    const rangeChanged =
      !sameRange(previousRange, nextRange) ||
      !sameResolvedRange(previousRangeResolved, nextRangeResolved);
    const selectionStateChanged =
      activeChanged || selectedChanged || !sameRange(previousRange, nextRange);

    k.state = Object.freeze({
      rows: nextRows,
      columns: nextColumns,
      activeCell: nextActiveCell,
      selectedCell: nextSelectedCell,
      range: nextRange,
      editing: nextEditing,
      version: nextVersion,
    });

    if (selectionStateChanged) {
      k.selectionState = Object.freeze({
        activeCell: nextActiveCell,
        selectedCell: nextSelectedCell,
        range: nextRange,
      });
    }

    k.cachedRange = nextRangeResolved;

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
    }

    for (const columnId of previousColumnIds) {
      if (nextColumnsById.has(columnId)) {
        continue;
      }

      columnHeaderSelectionListeners.delete(columnId);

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

    sizingPlan.publish(resizeChanged);

    return Object.freeze({
      status: "updated",
      selection: selectionStatus,
      editing: editingStatus,
      version: nextVersion,
    });
  }

  return {
    getState() {
      return k.state;
    },
    getCapabilities() {
      return capabilities;
    },
    isCellEditable(cell) {
      return canEditCell(cell);
    },
    getSelectionState() {
      return k.selectionState;
    },
    getRange() {
      return k.cachedRange;
    },
    getNavigationOrder() {
      return k.navigationOrder;
    },
    updateView,
    ...headers,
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
      return isFullRowInRange(k.cachedRange, rowId);
    },
    isColumnSelected(columnId) {
      return isFullColumnInRange(k.cachedRange, columnId);
    },
    isAllSelected() {
      return isAllInRange(k.cachedRange);
    },
    subscribeRowSelection(rowId, listener) {
      ensureActive();

      if (!k.rowOrderIndex.has(rowId)) {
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
        commitState(nextActiveCell, k.state.selectedCell, k.state.editing, null),
      );
    },
    setSelectedCell(cell) {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      const nextSelectedCell = normalizeCell(cell);

      runSelectionCommand(() =>
        commitState(k.state.activeCell, nextSelectedCell, k.state.editing, null),
      );
    },
    selectCell(cell) {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      const nextCell = normalizeCell(cell);

      runSelectionCommand(() => commitState(nextCell, nextCell, k.state.editing, null));
    },
    clearSelection() {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      runSelectionCommand(() => commitState(null, null, k.state.editing, null));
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
    ...sizing.commands,
    subscribeColumnSelection(columnId, listener) {
      ensureActive();

      if (!k.columnOrderIndex.has(columnId)) {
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
      if (k.disposed) {
        return;
      }

      k.disposed = true;

      if (k.state.editing) {
        k.state = Object.freeze({
          ...k.state,
          editing: null,
          version: k.state.version + 1,
        });
      }

      stateListeners.clear();
      rangeListeners.clear();
      historyListeners.clear();
      sizing.dispose();
      rowHeaderSelectionListeners.clear();
      columnHeaderSelectionListeners.clear();
      cellSubscriptions.clear();
      cellDataVersions.clear();
      undoStack = [];
      redoStack = [];
      pendingUpdates.length = 0;
    },
  };
}
