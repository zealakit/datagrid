import type { CellChange, CellChangeError } from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { CellRange } from "../view/index.js";

export type CellValueEntry<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly value: unknown;
};

export type WriteType = "transaction" | "fill" | "replace";

/** Result of any grouped write (transaction, fill, replace, range edit). */
export type WriteResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "committed";
      readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
    }
  | { readonly status: "unchanged" }
  | {
      readonly status: "validation-failed";
      readonly errors: readonly CellChangeError<TRowId, TColumnId>[];
    }
  | { readonly status: "commit-failed"; readonly error: unknown }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    }
  | { readonly status: "invalid-cell"; readonly cell: CellAddress<TRowId, TColumnId> }
  | { readonly status: "aborted"; readonly error: unknown }
  | { readonly status: "in-progress" }
  | { readonly status: "not-configured" }
  | { readonly status: "editing-active" }
  | { readonly status: "disabled" }
  | { readonly status: "too-large"; readonly cells: number };

export type TransactionContext<TRowId, TColumnId> = {
  /** Queues a write; the last write to a cell wins. Nothing is applied until the callback ends. */
  set(cell: CellAddress<TRowId, TColumnId>, value: unknown): void;
};

export type TransactionOptions = {
  /** Shown by apps that list history; stored on the history operation. */
  readonly label?: string;
};

export type FillDirection = "down" | "up" | "right" | "left";
export type FillMode = "copy" | "series";

export type FillSeriesContext<TColumnId> = {
  readonly columnId: TColumnId;
  readonly direction: FillDirection;
};

export type FillOptions = {
  /** `"series"` (default) infers numbers, dates and trailing-number text; falls back to copy. */
  readonly mode?: FillMode;
  /** Largest number of cells a fill may write. Defaults to 100 000. */
  readonly maxCells?: number;
};

export type FillPlan<TRow, TRowId, TColumnId> = {
  readonly type: "fill";
  readonly id: number;
  /** `GridState.dataVersion` when planned; a data change makes the plan stale. */
  readonly version: number;
  readonly direction: FillDirection;
  readonly mode: FillMode;
  readonly source: CellRange<TRowId, TColumnId>;
  readonly target: CellRange<TRowId, TColumnId>;
  readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
};

export type FillPlanResult<TRow, TRowId, TColumnId> =
  | { readonly status: "ready"; readonly plan: FillPlan<TRow, TRowId, TColumnId> }
  | { readonly status: "invalid-range" }
  | { readonly status: "invalid-direction" }
  | { readonly status: "nothing-to-fill" }
  | { readonly status: "too-large"; readonly cells: number }
  | { readonly status: "no-selection" }
  | { readonly status: "not-configured" | "editing-active" | "disabled" }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    };

export type FillApplyResult<TRow, TRowId, TColumnId> =
  | WriteResult<TRow, TRowId, TColumnId>
  | { readonly status: "stale" | "duplicate" | "invalid-plan" };
