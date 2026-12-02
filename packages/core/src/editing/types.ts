import type {
  CellAddress,
  CellValue,
  GridAbortSignal,
  GridOperationContext,
} from "../foundation/index.js";
import type { EditingSession, EditingSessionId } from "../store/index.js";
import type { GridColumn } from "../view/index.js";

/**
 * Options for beginning an editing session.
 */
export type BeginEditOptions = {
  /**
   * Optional draft to seed the session with, used by type-to-edit. The
   * original cell value is still captured as `initialValue`; the character is
   * applied exactly once, atomically, when the session is created.
   */
  readonly initialDraftValue?: CellValue;
};

/**
 * Read-only context supplied to validation and commit orchestration.
 */
export type EditContext<TRow, TRowId, TColumnId> = {
  readonly sessionId: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: GridColumn<TRow, TColumnId>;
  readonly previousValue: CellValue;
  readonly value: CellValue;
  /**
   * Aborts when the draft is superseded, the session ends (cancel, view update, capability
   * change) or the grid is disposed. Pass it to `fetch` to cancel network validation.
   */
  readonly signal: GridAbortSignal;
};

export type EditValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: unknown };

export type EditValidator<TRow, TRowId, TColumnId> = (
  context: EditContext<TRow, TRowId, TColumnId>,
) => EditValidationResult | Promise<EditValidationResult>;

export type EditCommitHandler<TRow, TRowId, TColumnId> = (
  context: EditContext<TRow, TRowId, TColumnId>,
) => void | Promise<void>;

/**
 * Minimal change event produced only after successful validation and commit
 * orchestration. It is returned in the successful commit result; there is no
 * global event bus.
 */
export type EditChange<TRowId, TColumnId> = {
  readonly type: "edit-committed";
  readonly sessionId: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly previousValue: CellValue;
  readonly value: CellValue;
};

export type StartEditingResult<TRowId, TColumnId> =
  | {
      readonly status: "started";
      readonly session: EditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "session-active";
      readonly session: EditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-cell";
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "not-editable";
      readonly cell: CellAddress<TRowId, TColumnId>;
    };

export type UpdateDraftResult<TRowId, TColumnId> =
  | {
      readonly status: "updated";
      readonly session: EditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly session: EditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: EditingSessionId;
    }
  | {
      readonly status: "commit-in-progress";
      readonly session: EditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "not-editable";
      readonly session: EditingSession<TRowId, TColumnId>;
    };

export type CommitResult<TRowId, TColumnId> =
  | {
      readonly status: "committed";
      readonly change: EditChange<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "validation-failed";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "commit-failed";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: EditingSessionId;
    }
  | {
      readonly status: "superseded";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-in-progress";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly sessionStatus: "validating" | "committing";
    }
  | {
      readonly status: "not-editable";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    };

export type CancelEditResult<TRowId, TColumnId> =
  | {
      readonly status: "cancelled";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: EditingSessionId;
    }
  | {
      readonly status: "commit-in-progress";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    };

export type CellChange<TRow, TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: GridColumn<TRow, TColumnId>;
  readonly previousValue: unknown;
  readonly value: unknown;
};

export type CellChangeError<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly error: unknown;
};

export type CellChangeValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: unknown };

export type CellChangeValidator<TRow, TRowId, TColumnId> = (
  change: CellChange<TRow, TRowId, TColumnId>,
  context: GridOperationContext,
) => CellChangeValidationResult | Promise<CellChangeValidationResult>;

/**
 * Validates a whole paste at once and returns one error per invalid cell (an empty array means the
 * batch is valid). It wins over the per-cell `validateCellChange`.
 */
export type CellChangesValidator<TRow, TRowId, TColumnId> = (
  changes: readonly CellChange<TRow, TRowId, TColumnId>[],
  context: GridOperationContext,
) =>
  | readonly CellChangeError<TRowId, TColumnId>[]
  | Promise<readonly CellChangeError<TRowId, TColumnId>[]>;

export type CellChangeCommitHandler<TRow, TRowId, TColumnId> = (
  changes: readonly CellChange<TRow, TRowId, TColumnId>[],
  context: GridOperationContext,
) => void | Promise<void>;
