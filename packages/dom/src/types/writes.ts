import type { DataGridCellAddress, DataGridCellChangeError } from "./editing.js";
import type { DataGridRange } from "./range.js";

/** Result of a grouped write (transaction, fill, replace, range edit). */
export type DataGridWriteResult<TRowId, TColumnId> =
  | { readonly status: "committed"; readonly cells: number }
  | { readonly status: "unchanged" }
  | {
      readonly status: "validation-failed";
      readonly errors: readonly DataGridCellChangeError<TRowId, TColumnId>[];
    }
  | { readonly status: "commit-failed"; readonly error: unknown }
  | {
      readonly status: "not-editable";
      readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
    }
  | { readonly status: "invalid-cell"; readonly cell: DataGridCellAddress<TRowId, TColumnId> }
  | { readonly status: "aborted"; readonly error: unknown }
  | { readonly status: "in-progress" }
  | { readonly status: "not-configured" }
  | { readonly status: "editing-active" }
  | { readonly status: "disabled" }
  | { readonly status: "too-large"; readonly cells: number };

export type DataGridTransactionContext<TRowId, TColumnId> = {
  /** Queues a write; the last write to a cell wins. Nothing is applied until the callback ends. */
  set(cell: DataGridCellAddress<TRowId, TColumnId>, value: unknown): void;
};

export type DataGridTransactionOptions = {
  /** Stored on the history operation. */
  readonly label?: string;
};

export type DataGridFillDirection = "down" | "up" | "right" | "left";
export type DataGridFillMode = "copy" | "series";

export type DataGridFillOptions = {
  /** `"series"` (default) continues numbers, dates and trailing-number text; otherwise copies. */
  readonly mode?: DataGridFillMode;
  readonly maxCells?: number;
};

/** A planned fill. Pass it to `applyFill`; it goes stale when the data changes first. */
export type DataGridFillPlan<TRowId, TColumnId> = {
  readonly type: "fill";
  readonly direction: DataGridFillDirection;
  readonly mode: DataGridFillMode;
  readonly source: DataGridRange<TRowId, TColumnId>;
  readonly target: DataGridRange<TRowId, TColumnId>;
  /** Number of cells that will change. */
  readonly cells: number;
};

export type DataGridFillPlanResult<TRowId, TColumnId> =
  | { readonly status: "ready"; readonly plan: DataGridFillPlan<TRowId, TColumnId> }
  | {
      readonly status:
        | "invalid-range"
        | "invalid-direction"
        | "nothing-to-fill"
        | "no-selection"
        | "not-configured"
        | "editing-active"
        | "disabled";
    }
  | { readonly status: "too-large"; readonly cells: number }
  | {
      readonly status: "not-editable";
      readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
    };

export type DataGridFillApplyResult<TRowId, TColumnId> =
  | DataGridWriteResult<TRowId, TColumnId>
  | { readonly status: "stale" | "duplicate" | "invalid-plan" };
