import type { DataGridCellAddress, DataGridCellValue } from "./editing.js";

export type DataGridHistoryOptions = {
  readonly enabled?: boolean;
  readonly limit?: number;
  /**
   * Record the committed target value when the application has not yet
   * reflected the change in the store (for example, an immutable React state
   * update that applies after the commit callback). Defaults to false.
   */
  readonly recordCommittedValues?: boolean;
};

export type DataGridHistoryState = {
  readonly enabled: boolean;
  readonly limit: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoDepth: number;
  readonly redoDepth: number;
};

export type DataGridHistoryOperationType =
  | "edit"
  | "paste"
  | "cut"
  | "clear"
  | "transaction"
  | "fill"
  | "replace";

export type DataGridHistoryCellChange<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly previousValue: DataGridCellValue;
  readonly value: DataGridCellValue;
};

export type DataGridHistoryOperation<TRowId, TColumnId> = {
  readonly id: number;
  readonly type: DataGridHistoryOperationType;
  /** Set for labelled transactions. */
  readonly label?: string;
  readonly changes: readonly DataGridHistoryCellChange<TRowId, TColumnId>[];
};

export type DataGridHistoryConflict<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly expectedValue: DataGridCellValue;
  readonly actualValue: DataGridCellValue;
};

/**
 * Result of a programmatic undo/redo. Mirrors the Core outcome without
 * exposing Core types; failures are explicit and never reported as success.
 */
export type DataGridHistoryResult<TRowId, TColumnId> =
  | {
      readonly status: "undone" | "redone";
      readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
    }
  | { readonly status: "empty" }
  | { readonly status: "disabled" }
  | { readonly status: "editing-active" }
  | { readonly status: "in-progress" }
  | { readonly status: "not-configured" }
  | {
      readonly status: "conflict";
      readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
      readonly conflicts: readonly DataGridHistoryConflict<TRowId, TColumnId>[];
    }
  | {
      readonly status: "invalid-cell";
      readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-failed";
      readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "not-editable";
      readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
      readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
    };
