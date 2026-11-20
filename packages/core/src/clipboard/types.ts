import type { CellAddress } from "../foundation/index.js";
import type { GridColumn } from "../view/index.js";

export type ClipboardCell =
  | {
      readonly kind: "value";
      readonly value: unknown;
      /**
       * Text produced by the column serializer. Present on internal copy/cut
       * payloads; absent on external TSV input.
       */
      readonly text?: string;
    }
  | {
      readonly kind: "empty";
    };

export type ClipboardData = {
  readonly rows: readonly (readonly ClipboardCell[])[];
};

export type ClipboardParseResult =
  | { readonly status: "ok"; readonly data: ClipboardData }
  | { readonly status: "invalid"; readonly reason: string }
  | { readonly status: "too-large" };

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
) => CellChangeValidationResult | Promise<CellChangeValidationResult>;

export type CellChangeCommitHandler<TRow, TRowId, TColumnId> = (
  changes: readonly CellChange<TRow, TRowId, TColumnId>[],
) => void | Promise<void>;

export type ClipboardCopyResult<TRowId, TColumnId> =
  | {
      readonly status: "copied";
      readonly data: ClipboardData;
      readonly text: string;
    }
  | { readonly status: "no-selection" }
  | { readonly status: "disabled" }
  | {
      readonly status: "codec-failed";
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    };

export type ClipboardCutPlan<TRow, TRowId, TColumnId> = {
  readonly type: "cut";
  readonly id: number;
  readonly version: number;
  readonly data: ClipboardData;
  readonly text: string;
  readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
};

export type ClipboardCutPlanResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "ready";
      readonly plan: ClipboardCutPlan<TRow, TRowId, TColumnId>;
    }
  | { readonly status: "no-selection" }
  | { readonly status: "not-configured" }
  | { readonly status: "editing-active" }
  | { readonly status: "disabled" }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    }
  | {
      readonly status: "codec-failed";
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    };

export type ClipboardCutApplyResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "cut";
      readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
    }
  | { readonly status: "unchanged" }
  | { readonly status: "commit-failed"; readonly error: unknown }
  | { readonly status: "stale" }
  | { readonly status: "in-progress" }
  | { readonly status: "duplicate" }
  | { readonly status: "invalid-plan" }
  | { readonly status: "disabled" }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    };

export type ClipboardPastePlan<TRow, TRowId, TColumnId> = {
  readonly type: "paste";
  readonly id: number;
  readonly version: number;
  readonly data: ClipboardData;
  readonly target: CellAddress<TRowId, TColumnId>;
  readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
};

export type ClipboardPastePlanResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "ready";
      readonly plan: ClipboardPastePlan<TRow, TRowId, TColumnId>;
    }
  | { readonly status: "no-data" }
  | { readonly status: "no-target" }
  | { readonly status: "invalid-target" }
  | { readonly status: "not-configured" }
  | { readonly status: "editing-active" }
  | { readonly status: "disabled" }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    }
  | {
      readonly status: "codec-failed";
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    };

export type ClipboardPasteApplyResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "pasted";
      readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
    }
  | { readonly status: "unchanged" }
  | {
      readonly status: "validation-failed";
      readonly errors: readonly CellChangeError<TRowId, TColumnId>[];
    }
  | { readonly status: "commit-failed"; readonly error: unknown }
  | { readonly status: "stale" }
  | { readonly status: "in-progress" }
  | { readonly status: "duplicate" }
  | { readonly status: "invalid-plan" }
  | { readonly status: "disabled" }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    };

/**
 * Result of clearing the selected cells through the application batch callback.
 * Clearing uses the same write lock and history channel as cut/paste, but it is
 * not a clipboard plan and is never validated.
 */
export type ClearCellsResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "cleared";
      readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
    }
  | { readonly status: "unchanged" }
  | { readonly status: "no-selection" }
  | { readonly status: "not-configured" }
  | { readonly status: "editing-active" }
  | { readonly status: "in-progress" }
  | { readonly status: "commit-failed"; readonly error: unknown }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    };
