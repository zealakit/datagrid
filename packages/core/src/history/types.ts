import type { CellAddress } from "../foundation/index.js";

export type HistoryOperationType =
  | "edit"
  | "paste"
  | "cut"
  | "clear"
  | "transaction"
  | "fill"
  | "replace";

export type HistoryCellChange<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly previousValue: unknown;
  readonly value: unknown;
};

export type HistoryOperation<TRowId, TColumnId> = {
  readonly id: number;
  readonly type: HistoryOperationType;
  /** Set for transactions that were given a label. */
  readonly label?: string;
  readonly changes: readonly HistoryCellChange<TRowId, TColumnId>[];
};

export type HistoryState = {
  readonly enabled: boolean;
  readonly limit: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoDepth: number;
  readonly redoDepth: number;
};

export type HistoryConflict<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly expectedValue: unknown;
  readonly actualValue: unknown;
};

export type HistoryApplyResult<TRowId, TColumnId> =
  | {
      readonly status: "undone";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
    }
  | {
      readonly status: "redone";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
    }
  | { readonly status: "empty" }
  | { readonly status: "disabled" }
  | { readonly status: "editing-active" }
  | { readonly status: "in-progress" }
  | { readonly status: "not-configured" }
  | {
      readonly status: "conflict";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
      readonly conflicts: readonly HistoryConflict<TRowId, TColumnId>[];
    }
  | {
      readonly status: "invalid-cell";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-failed";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "not-editable";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    };

export type HistoryOptions = {
  readonly enabled?: boolean;
  readonly limit?: number;
  /**
   * Record the committed target value when the application has not yet
   * reflected the change in the store (for example, an immutable React state
   * update that applies after the commit callback). Defaults to false.
   */
  readonly recordCommittedValues?: boolean;
};
