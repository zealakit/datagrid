import { cellAddressesEqual, createCellAddress, valuesEqual } from "../foundation/index.js";
import type { CellChange, CellChangeCommitHandler } from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";
import type {
  HistoryApplyResult,
  HistoryCellChange,
  HistoryConflict,
  HistoryOperation,
  HistoryOperationType,
  HistoryOptions,
  HistoryState,
} from "./types.js";
import { createCellChange } from "../editing/index.js";
import type { StoreKernel } from "../store/index.js";

/** Operation-based undo/redo over the application batch callback; stacks hold cell IDs and values. */
export function createHistory<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  historyOptions: HistoryOptions | undefined,
  commitCellChanges: CellChangeCommitHandler<TRow, TRowId, TColumnId> | undefined,
) {
  const { capabilities, ensureActive, getCellModel, canEditCell, touchDataCells } = k;

  const requestedHistory = historyOptions?.enabled !== false;
  const configuredHistoryLimit = historyOptions?.limit ?? 100;
  const historyLimit = Number.isFinite(configuredHistoryLimit)
    ? Math.max(0, Math.floor(configuredHistoryLimit))
    : 100;
  const historyEnabled = requestedHistory && historyLimit > 0;
  const recordCommittedValues = historyOptions?.recordCommittedValues === true;
  let historyOperationSequence = 0;
  let undoStack: HistoryOperation<TRowId, TColumnId>[] = [];
  let redoStack: HistoryOperation<TRowId, TColumnId>[] = [];
  const historyListeners = new Set<() => void>();
  let isNotifyingHistory = false;
  let historyState = createHistoryState();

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
        createCellChange<TRow, TRowId, TColumnId>(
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

  /** Records a clipboard/clear batch by converting its changes to cell-level history changes. */
  function recordBatch(
    operationType: HistoryOperationType,
    changes: readonly CellChange<TRow, TRowId, TColumnId>[],
  ): void {
    recordHistory(operationType, historyChangesFromCellChanges(changes));
  }

  function dispose(): void {
    historyListeners.clear();
    undoStack = [];
    redoStack = [];
  }

  return {
    record: recordHistory,
    recordBatch,
    commands: {
      getHistoryState() {
        return historyState;
      },
      subscribeHistory(listener: () => void) {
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
    },
    dispose,
  };
}
