import {
  createEditChange,
  createEditingSession,
  createEditingSessionId,
  withDraft,
  withError,
  withStatus,
} from "./session.js";
import { createCellAddress, valuesEqual } from "../foundation/index.js";
import type { CellAddress, CellValue, GridAbortSignal } from "../foundation/index.js";
import type { EditingSession, EditingSessionId } from "../store/index.js";
import type {
  BeginEditOptions,
  CancelEditResult,
  CommitResult,
  EditCommitHandler,
  EditContext,
  EditValidationResult,
  EditValidator,
  StartEditingResult,
  UpdateDraftResult,
} from "./types.js";
import type { StoreKernel } from "../store/index.js";
import { GridError } from "../foundation/index.js";

const NOTIFYING_EDIT_ERROR = "Editing commands cannot run during store notification.";

export type EditingOptions<TRow, TRowId, TColumnId> = {
  readonly validateEdit?: EditValidator<TRow, TRowId, TColumnId> | undefined;
  readonly commitEdit?: EditCommitHandler<TRow, TRowId, TColumnId> | undefined;
};

/** Callbacks the editing domain needs from outside; history is injected, never imported. */
export type EditingHooks<TRowId, TColumnId> = {
  readonly recordEdit: (change: {
    readonly cell: CellAddress<TRowId, TColumnId>;
    readonly previousValue: unknown;
    readonly value: unknown;
  }) => void;
};

/** The single editing session: begin, draft, validate/commit (async-guarded), and cancel. */
export function createEditing<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  editingOptions: EditingOptions<TRow, TRowId, TColumnId>,
  { recordEdit }: EditingHooks<TRowId, TColumnId>,
) {
  const { validateEdit, commitEdit: commitEditHandler } = editingOptions;
  const {
    rowsById,
    columnsById,
    ensureActive,
    getCellModel,
    canEditCellModel,
    canEditCell,
    commitState,
  } = k;

  let sessionSequence = 0;

  function ensureEditingMutable(): void {
    ensureActive();

    if (k.isNotifying) {
      throw new GridError("DG0004", NOTIFYING_EDIT_ERROR);
    }
  }

  function createEditContext(
    session: EditingSession<TRowId, TColumnId>,
    signal: GridAbortSignal,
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
      signal,
    });
  }

  function getSession(sessionId: EditingSessionId): EditingSession<TRowId, TColumnId> | null {
    return k.state.editing?.id === sessionId ? k.state.editing : null;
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
      beginOptions && "initialDraftValue" in beginOptions
        ? beginOptions.initialDraftValue
        : initialValue,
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

    // One signal covers validation and commit. It aborts when the draft is superseded, the session
    // ends (cancel, view update, capability change) or the grid is disposed.
    const startRevision = session.revision;
    let settled = false;
    const scope = k.watch(() => {
      const live = k.state.editing;

      return (
        !settled && (live === null || live.id !== sessionId || live.revision !== startRevision)
      );
    });

    try {
      return await commitWithScope(session, sessionId, scope.signal, () => {
        settled = true;
      });
    } finally {
      scope.end();
    }
  }

  async function commitWithScope(
    session: EditingSession<TRowId, TColumnId>,
    sessionId: EditingSessionId,
    signal: GridAbortSignal,
    markSettled: () => void,
  ): Promise<CommitResult<TRowId, TColumnId>> {
    const context = createEditContext(session, signal);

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
      const refreshedContext = createEditContext(workingSession, signal);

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

    // The session ends successfully here; closing it must not abort the finished operation.
    markSettled();
    commitState(k.state.activeCell, k.state.selectedCell, null);
    recordEdit({
      cell: change.cell,
      previousValue: change.previousValue,
      value: change.value,
    });
    k.emitDataChanged([change.cell]);
    k.emitEditEnded();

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
    k.emitEditEnded();

    return {
      status: "cancelled",
      sessionId,
      cell: session.cell,
    };
  }

  return {
    beginEdit,
    updateDraft,
    commitEdit: commitEditing,
    cancelEdit,
  };
}
