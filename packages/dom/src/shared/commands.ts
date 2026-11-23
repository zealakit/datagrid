import type {
  HistoryApplyResult,
  HistoryCellChange,
  HistoryOperation,
} from "@zealakit/datagrid-core/history";
import type {
  ClearCellsResult,
  ClipboardCopyResult,
  ClipboardData,
} from "@zealakit/datagrid-core/clipboard";
import type {
  DataGridCellAddress,
  DataGridCellChangeError,
  DataGridClearCellsResult,
  DataGridCopySelectionResult,
  DataGridHistoryCellChange,
  DataGridHistoryConflict,
  DataGridHistoryOperation,
  DataGridHistoryResult,
  DataGridPasteTextResult,
} from "../types/index.js";

export function clipboardDimensions(data: ClipboardData): {
  readonly rows: number;
  readonly columns: number;
} {
  return {
    rows: data.rows.length,
    columns: data.rows.reduce((max, row) => Math.max(max, row.length), 0),
  };
}

function toHistoryCellChange<TRowId, TColumnId>(
  change: HistoryCellChange<TRowId, TColumnId>,
): DataGridHistoryCellChange<TRowId, TColumnId> {
  return {
    cell: change.cell,
    previousValue: change.previousValue,
    value: change.value,
  };
}

function toHistoryOperation<TRowId, TColumnId>(
  operation: HistoryOperation<TRowId, TColumnId>,
): DataGridHistoryOperation<TRowId, TColumnId> {
  return {
    id: operation.id,
    type: operation.type,
    ...(operation.label !== undefined ? { label: operation.label } : {}),
    changes: operation.changes.map((change) => toHistoryCellChange(change)),
  };
}

export function toHistoryResult<TRowId, TColumnId>(
  result: HistoryApplyResult<TRowId, TColumnId>,
): DataGridHistoryResult<TRowId, TColumnId> {
  switch (result.status) {
    case "undone":
    case "redone":
      return {
        status: result.status,
        operation: toHistoryOperation(result.operation),
      };
    case "empty":
    case "disabled":
    case "editing-active":
    case "in-progress":
    case "not-configured":
      return { status: result.status };
    case "conflict":
      return {
        status: "conflict",
        operation: toHistoryOperation(result.operation),
        conflicts: result.conflicts.map(
          (conflict): DataGridHistoryConflict<TRowId, TColumnId> => ({
            cell: conflict.cell,
            expectedValue: conflict.expectedValue,
            actualValue: conflict.actualValue,
          }),
        ),
      };
    case "invalid-cell":
      return {
        status: "invalid-cell",
        operation: toHistoryOperation(result.operation),
        cell: result.cell,
      };
    case "commit-failed":
      return {
        status: "commit-failed",
        operation: toHistoryOperation(result.operation),
        error: result.error,
      };
    case "not-editable":
      return {
        status: "not-editable",
        operation: toHistoryOperation(result.operation),
        cells: result.cells,
      };
  }
}

export function toCopySelectionResult<TRowId, TColumnId>(
  result: ClipboardCopyResult<TRowId, TColumnId>,
): DataGridCopySelectionResult<TRowId, TColumnId> {
  if (result.status === "disabled") {
    return { status: "disabled" };
  }

  if (result.status === "codec-failed") {
    return {
      status: "failed",
      reason: "codec-failed",
      cells: [result.cell],
      error: result.error,
    };
  }

  if (result.status === "too-large") {
    return { status: "too-large", cells: result.cells };
  }

  if (result.status !== "copied") {
    return { status: "no-selection" };
  }

  return {
    status: "copied",
    text: result.text,
    ...clipboardDimensions(result.data),
  };
}

export function toClearCellsResult<TRow, TRowId, TColumnId>(
  result: ClearCellsResult<TRow, TRowId, TColumnId>,
): DataGridClearCellsResult<TRowId, TColumnId> {
  switch (result.status) {
    case "cleared":
      return { status: "cleared", cells: result.changes.length };
    case "unchanged":
      return { status: "unchanged" };
    case "commit-failed":
      return { status: "failed", reason: "commit-failed", error: result.error };
    case "not-editable":
      return { status: "failed", reason: "not-editable", cells: result.cells };
    default:
      return { status: "failed", reason: result.status };
  }
}

export function pasteValidationErrors<TRowId, TColumnId>(
  errors: readonly DataGridCellChangeError<TRowId, TColumnId>[],
): readonly DataGridCellChangeError<TRowId, TColumnId>[] {
  return errors.map((error) => ({ cell: error.cell, error: error.error }));
}

export function failedPaste<TRowId, TColumnId>(
  reason: Extract<DataGridPasteTextResult<TRowId, TColumnId>, { status: "failed" }>["reason"],
  error?: unknown,
  cells?: readonly DataGridCellAddress<TRowId, TColumnId>[],
): DataGridPasteTextResult<TRowId, TColumnId> {
  return {
    status: "failed",
    reason,
    ...(error === undefined ? {} : { error }),
    ...(cells === undefined ? {} : { cells }),
  };
}
