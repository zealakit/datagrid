import type {
  CellAlignmentEntry,
  CellHorizontalAlign,
  CellVerticalAlign,
} from "../cell-alignment/index.js";
import type { CellChange, CellChangeError } from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";

export type ClipboardCell =
  | {
      readonly kind: "value";
      readonly value: unknown;
      /**
       * Text produced by the column serializer. Present on internal copy/cut
       * payloads; absent on external TSV input.
       */
      readonly text?: string;
      readonly align?: CellHorizontalAlign;
      readonly verticalAlign?: CellVerticalAlign;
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

export type ClipboardCopyResult<TRowId, TColumnId> =
  | {
      readonly status: "copied";
      readonly data: ClipboardData;
      readonly text: string;
    }
  | { readonly status: "no-selection" }
  | { readonly status: "disabled" }
  | {
      /** The selection holds more cells than `maxCells`; `cells` is its size. */
      readonly status: "too-large";
      readonly cells: number;
    }
  | {
      readonly status: "codec-failed";
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    };

export type ClipboardCutOptions = {
  /** Largest selection `createCutPlan` will capture. Defaults to 100 000. */
  readonly maxCells?: number;
};

export type ClipboardCopyOptions = {
  /** Largest selection (in cells) `copySelection` will serialize. Defaults to 100 000. */
  readonly maxCells?: number;
  /** Overrides the store's formula guard for this copy. */
  readonly formulaGuard?: "off" | "prefix-quote" | "strip";
};

export type ClipboardCutPlan<TRow, TRowId, TColumnId> = {
  readonly type: "cut";
  readonly id: number;
  /** `GridState.dataVersion` when planned; a data change makes the plan stale. */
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
  | { readonly status: "too-large"; readonly cells: number }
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
  /** `GridState.dataVersion` when planned; a data change makes the plan stale. */
  readonly version: number;
  readonly data: ClipboardData;
  readonly target: CellAddress<TRowId, TColumnId>;
  /** Rows/columns dropped by `overflow: "clip"`; `null` when everything fit. */
  readonly clipped: { readonly rows: number; readonly columns: number } | null;
  readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
  readonly alignments?: readonly CellAlignmentEntry<TRowId, TColumnId>[];
};

export type ClipboardPasteOptions = {
  /** Largest paste (rows × columns of the payload). Defaults to 100 000; checked before any work. */
  readonly maxCells?: number;
  /**
   * What to do when the data does not fit below/right of the target: `"reject"` (default) returns
   * `invalid-target`; `"clip"` pastes the part that fits and reports the rest in `plan.clipped`.
   */
  readonly overflow?: "reject" | "clip";
  /**
   * `"tile"` repeats the data to fill the selected range when the range is an integer multiple of
   * the data size (a 1×1 payload fills any range). Anything else pastes normally. Ignored when an
   * explicit target is given. Defaults to `"none"`.
   */
  readonly fill?: "none" | "tile";
  /** Whether to apply pasted cell alignments from HTML/internal payloads. Defaults to `true`. */
  readonly applyAlignment?: boolean;
};

export type ClipboardParseOptions = {
  /**
   * `"strict"` (default) rejects malformed quoting. `"lenient"` reads plain text the way
   * Excel/Sheets/LibreOffice do: stray quotes are literal and text after a closing quote is kept.
   */
  readonly mode?: "strict" | "lenient";
  /** Field delimiter (one character, not a quote or newline). Defaults to a tab (TSV). */
  readonly delimiter?: string;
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
  | { readonly status: "too-large"; readonly cells: number }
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
  | { readonly status: "too-large"; readonly cells: number }
  | { readonly status: "commit-failed"; readonly error: unknown }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    };
