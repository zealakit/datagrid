import { CLIPBOARD_APPLIED_PLAN_LIMIT, serializeClipboardData } from "./codec.js";
import { createCellAddress, valuesEqual } from "../foundation/index.js";
import type {
  CellChange,
  CellChangeCommitHandler,
  CellChangeError,
  CellChangeValidator,
} from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { GridColumn, ResolvedCellRange } from "../view/index.js";
import type {
  ClearCellsResult,
  ClipboardCell,
  ClipboardCopyResult,
  ClipboardCutApplyResult,
  ClipboardCutPlan,
  ClipboardCutPlanResult,
  ClipboardData,
  ClipboardPasteApplyResult,
  ClipboardPastePlan,
  ClipboardPastePlanResult,
} from "./types.js";
import { createCellChange } from "../editing/index.js";
import type { StoreKernel } from "../store/index.js";

export type ClipboardOptions<TRow, TRowId, TColumnId> = {
  readonly validateCellChange?: CellChangeValidator<TRow, TRowId, TColumnId> | undefined;
  readonly commitCellChanges?: CellChangeCommitHandler<TRow, TRowId, TColumnId> | undefined;
};

/** Callbacks the clipboard domain needs from outside; history is injected, never imported. */
export type ClipboardHooks<TRow, TRowId, TColumnId> = {
  readonly recordHistory: (
    operationType: "cut" | "paste" | "clear",
    changes: readonly CellChange<TRow, TRowId, TColumnId>[],
  ) => void;
};

/** Copy, cut, paste, and clear planning/apply over the application batch callback. */
export function createClipboard<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  { validateCellChange, commitCellChanges }: ClipboardOptions<TRow, TRowId, TColumnId>,
  { recordHistory }: ClipboardHooks<TRow, TRowId, TColumnId>,
) {
  const {
    rowsById,
    columnsById,
    capabilities,
    ensureActive,
    getCellModel,
    canEditCell,
    resolveRange,
    touchDataCells,
  } = k;

  let clipboardPlanSequence = 0;
  const appliedClipboardPlans = new Set<number>();

  function getClipboardRange(): ResolvedCellRange<TRowId, TColumnId> | null {
    if (k.state.range !== null) {
      return k.cachedRange;
    }

    const cell = k.state.selectedCell ?? k.state.activeCell;

    if (!cell) {
      return null;
    }

    return resolveRange({ anchor: cell, focus: cell });
  }

  type ClipboardFailure = {
    readonly status: "codec-failed";
    readonly cell: CellAddress<TRowId, TColumnId>;
    readonly error: unknown;
  };

  type ClipboardCollection =
    | { readonly status: "ok"; readonly data: ClipboardData }
    | ClipboardFailure;

  type ClipboardValueResult =
    | { readonly status: "ok"; readonly cell: ClipboardCell }
    | ClipboardFailure;

  function createClipboardValue(
    value: unknown,
    column: GridColumn<TRow, TColumnId>,
    cell: CellAddress<TRowId, TColumnId>,
  ): ClipboardValueResult {
    if (value === null || value === undefined) {
      return { status: "ok", cell: Object.freeze({ kind: "empty" }) };
    }

    const serializer = column.clipboardCodec?.serialize;

    if (!serializer) {
      return { status: "ok", cell: Object.freeze({ kind: "value", value }) };
    }

    try {
      const text = serializer(value);

      if (typeof text !== "string") {
        return {
          status: "codec-failed",
          cell,
          error: new TypeError("Clipboard serializer must return a string."),
        };
      }

      return { status: "ok", cell: Object.freeze({ kind: "value", value, text }) };
    } catch (error) {
      return { status: "codec-failed", cell, error };
    }
  }

  function collectClipboardData(
    range: ResolvedCellRange<TRowId, TColumnId>,
  ): ClipboardCollection | null {
    const rowStart = k.rowOrderIndex.get(range.rowStart);
    const rowEnd = k.rowOrderIndex.get(range.rowEnd);
    const columnStart = k.columnOrderIndex.get(range.columnStart);
    const columnEnd = k.columnOrderIndex.get(range.columnEnd);

    if (
      rowStart === undefined ||
      rowEnd === undefined ||
      columnStart === undefined ||
      columnEnd === undefined
    ) {
      return null;
    }

    const clipboardRows: (readonly ClipboardCell[])[] = [];

    for (let rowIndex = rowStart; rowIndex <= rowEnd; rowIndex += 1) {
      const rowId = k.navigationOrder.rowIds[rowIndex];

      if (rowId === undefined) {
        return null;
      }

      const row = rowsById.get(rowId);

      if (!row) {
        return null;
      }

      const clipboardRow: ClipboardCell[] = [];

      for (let columnIndex = columnStart; columnIndex <= columnEnd; columnIndex += 1) {
        const columnId = k.navigationOrder.columnIds[columnIndex];

        if (columnId === undefined) {
          return null;
        }

        const column = columnsById.get(columnId);

        if (!column) {
          return null;
        }

        const cell = createCellAddress(rowId, columnId);
        const clipboardValue = createClipboardValue(column.getValue(row), column, cell);

        if (clipboardValue.status !== "ok") {
          return clipboardValue;
        }

        clipboardRow.push(clipboardValue.cell);
      }

      clipboardRows.push(Object.freeze(clipboardRow));
    }

    return {
      status: "ok",
      data: Object.freeze({
        rows: Object.freeze(clipboardRows),
      }),
    };
  }

  function collectCutChanges(
    range: ResolvedCellRange<TRowId, TColumnId>,
  ): CellChange<TRow, TRowId, TColumnId>[] {
    const rowStart = k.rowOrderIndex.get(range.rowStart);
    const rowEnd = k.rowOrderIndex.get(range.rowEnd);
    const columnStart = k.columnOrderIndex.get(range.columnStart);
    const columnEnd = k.columnOrderIndex.get(range.columnEnd);

    if (
      rowStart === undefined ||
      rowEnd === undefined ||
      columnStart === undefined ||
      columnEnd === undefined
    ) {
      return [];
    }

    const changes: CellChange<TRow, TRowId, TColumnId>[] = [];

    for (let rowIndex = rowStart; rowIndex <= rowEnd; rowIndex += 1) {
      const rowId = k.navigationOrder.rowIds[rowIndex];

      if (rowId === undefined) {
        continue;
      }

      const row = rowsById.get(rowId);

      if (!row) {
        continue;
      }

      for (let columnIndex = columnStart; columnIndex <= columnEnd; columnIndex += 1) {
        const columnId = k.navigationOrder.columnIds[columnIndex];

        if (columnId === undefined) {
          continue;
        }

        const column = columnsById.get(columnId);

        if (!column) {
          continue;
        }

        const previousValue = column.getValue(row);

        if (previousValue === null || previousValue === undefined) {
          continue;
        }

        changes.push(
          createCellChange<TRow, TRowId, TColumnId>(
            createCellAddress(rowId, columnId),
            row,
            column,
            previousValue,
            null,
          ),
        );
      }
    }

    return changes;
  }

  function markClipboardPlanApplied(planId: number): void {
    appliedClipboardPlans.add(planId);

    while (appliedClipboardPlans.size > CLIPBOARD_APPLIED_PLAN_LIMIT) {
      const oldestPlanId = appliedClipboardPlans.values().next().value;

      if (oldestPlanId === undefined) {
        break;
      }

      appliedClipboardPlans.delete(oldestPlanId);
    }
  }

  function nextClipboardPlanId(): number {
    clipboardPlanSequence += 1;
    return clipboardPlanSequence;
  }

  function copySelection(): ClipboardCopyResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.clipboard.copy) {
      return { status: "disabled" };
    }

    const range = getClipboardRange();

    if (!range) {
      return { status: "no-selection" };
    }

    const collected = collectClipboardData(range);

    if (!collected) {
      return { status: "no-selection" };
    }

    if (collected.status === "codec-failed") {
      return collected;
    }

    return {
      status: "copied",
      data: collected.data,
      text: serializeClipboardData(collected.data),
    };
  }

  function createCutPlan(): ClipboardCutPlanResult<TRow, TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.clipboard.cut) {
      return { status: "disabled" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    if (k.state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    const range = getClipboardRange();

    if (!range) {
      return { status: "no-selection" };
    }

    const changes = collectCutChanges(range);
    const blockedCells = changes
      .filter((change) => !canEditCell(change.cell))
      .map((change) => change.cell);

    if (blockedCells.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedCells) };
    }

    const collected = collectClipboardData(range);

    if (!collected) {
      return { status: "no-selection" };
    }

    if (collected.status === "codec-failed") {
      return collected;
    }

    const data = collected.data;
    const plan: ClipboardCutPlan<TRow, TRowId, TColumnId> = Object.freeze({
      type: "cut",
      id: nextClipboardPlanId(),
      version: k.state.version,
      data,
      text: serializeClipboardData(data),
      changes: Object.freeze(changes),
    });

    return { status: "ready", plan };
  }

  function planPaste(
    data: ClipboardData,
    target?: CellAddress<TRowId, TColumnId>,
  ): ClipboardPastePlanResult<TRow, TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.clipboard.paste) {
      return { status: "disabled" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    if (k.state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    const targetCell = target ?? k.state.activeCell ?? k.state.selectedCell;

    if (!targetCell) {
      return { status: "no-target" };
    }

    const targetModel = getCellModel(targetCell);

    if (!targetModel) {
      return { status: "invalid-target" };
    }

    if (data.rows.length === 0) {
      return { status: "no-data" };
    }

    const width = data.rows.reduce((max, row) => Math.max(max, row.length), 0);

    if (width === 0) {
      return { status: "no-data" };
    }

    const rowStart = k.rowOrderIndex.get(targetCell.rowId);
    const columnStart = k.columnOrderIndex.get(targetCell.columnId);

    if (rowStart === undefined || columnStart === undefined) {
      return { status: "invalid-target" };
    }

    if (
      rowStart + data.rows.length > k.navigationOrder.rowIds.length ||
      columnStart + width > k.navigationOrder.columnIds.length
    ) {
      return { status: "invalid-target" };
    }

    const blockedTargets: CellAddress<TRowId, TColumnId>[] = [];

    for (let rowOffset = 0; rowOffset < data.rows.length; rowOffset += 1) {
      const rowId = k.navigationOrder.rowIds[rowStart + rowOffset];

      if (rowId === undefined) {
        return { status: "invalid-target" };
      }

      for (let columnOffset = 0; columnOffset < width; columnOffset += 1) {
        const columnId = k.navigationOrder.columnIds[columnStart + columnOffset];

        if (columnId === undefined) {
          return { status: "invalid-target" };
        }

        const cell = createCellAddress(rowId, columnId);

        if (!canEditCell(cell)) {
          blockedTargets.push(cell);
        }
      }
    }

    if (blockedTargets.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedTargets) };
    }

    const changes: CellChange<TRow, TRowId, TColumnId>[] = [];

    for (let rowOffset = 0; rowOffset < data.rows.length; rowOffset += 1) {
      const rowId = k.navigationOrder.rowIds[rowStart + rowOffset];

      if (rowId === undefined) {
        return { status: "invalid-target" };
      }

      const row = rowsById.get(rowId);

      if (!row) {
        return { status: "invalid-target" };
      }

      const clipboardRow = data.rows[rowOffset];

      if (!clipboardRow) {
        continue;
      }

      for (let columnOffset = 0; columnOffset < width; columnOffset += 1) {
        const columnId = k.navigationOrder.columnIds[columnStart + columnOffset];

        if (columnId === undefined) {
          return { status: "invalid-target" };
        }

        const column = columnsById.get(columnId);

        if (!column) {
          return { status: "invalid-target" };
        }

        const clipboardCell = clipboardRow[columnOffset];
        const cellAddress = createCellAddress(rowId, columnId);
        let value: unknown;

        if (!clipboardCell || clipboardCell.kind === "empty") {
          value = null;
        } else if (
          clipboardCell.text === undefined &&
          typeof clipboardCell.value === "string" &&
          column.clipboardCodec?.parse
        ) {
          try {
            value = column.clipboardCodec.parse(clipboardCell.value);
          } catch (error) {
            return { status: "codec-failed", cell: cellAddress, error };
          }
        } else {
          value = clipboardCell.value;
        }

        const previousValue = column.getValue(row);

        if (valuesEqual(previousValue, value)) {
          continue;
        }

        changes.push(
          createCellChange<TRow, TRowId, TColumnId>(
            createCellAddress(rowId, columnId),
            row,
            column,
            previousValue,
            value,
          ),
        );
      }
    }

    const plan: ClipboardPastePlan<TRow, TRowId, TColumnId> = Object.freeze({
      type: "paste",
      id: nextClipboardPlanId(),
      version: k.state.version,
      data,
      target: createCellAddress(targetCell.rowId, targetCell.columnId),
      changes: Object.freeze(changes),
    });

    return { status: "ready", plan };
  }

  async function applyCut(
    plan: ClipboardCutPlan<TRow, TRowId, TColumnId>,
  ): Promise<ClipboardCutApplyResult<TRow, TRowId, TColumnId>> {
    if (k.disposed || plan.type !== "cut") {
      return { status: "invalid-plan" };
    }

    if (!capabilities.clipboard.cut) {
      return { status: "disabled" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    const blockedCells = plan.changes
      .filter((change) => !canEditCell(change.cell))
      .map((change) => change.cell);

    if (blockedCells.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedCells) };
    }

    if (k.batchApplyInFlight) {
      return { status: "in-progress" };
    }

    if (appliedClipboardPlans.has(plan.id)) {
      return { status: "duplicate" };
    }

    if (k.state.version !== plan.version) {
      return { status: "stale" };
    }

    if (!commitCellChanges) {
      return { status: "invalid-plan" };
    }

    if (plan.changes.length === 0) {
      markClipboardPlanApplied(plan.id);
      return { status: "unchanged" };
    }

    k.batchApplyInFlight = true;
    markClipboardPlanApplied(plan.id);

    try {
      if (k.disposed || k.state.version !== plan.version) {
        return { status: "stale" };
      }

      try {
        await commitCellChanges(plan.changes);
      } catch (error) {
        return { status: "commit-failed", error };
      }

      recordHistory("cut", plan.changes);
      touchDataCells(plan.changes);

      return { status: "cut", changes: plan.changes };
    } finally {
      k.batchApplyInFlight = false;
    }
  }

  async function applyPaste(
    plan: ClipboardPastePlan<TRow, TRowId, TColumnId>,
  ): Promise<ClipboardPasteApplyResult<TRow, TRowId, TColumnId>> {
    if (k.disposed || plan.type !== "paste") {
      return { status: "invalid-plan" };
    }

    if (!capabilities.clipboard.paste) {
      return { status: "disabled" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    const blockedCells = plan.changes
      .filter((change) => !canEditCell(change.cell))
      .map((change) => change.cell);

    if (blockedCells.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedCells) };
    }

    if (k.batchApplyInFlight) {
      return { status: "in-progress" };
    }

    if (appliedClipboardPlans.has(plan.id)) {
      return { status: "duplicate" };
    }

    if (k.state.version !== plan.version) {
      return { status: "stale" };
    }

    if (!commitCellChanges) {
      return { status: "invalid-plan" };
    }

    if (plan.changes.length === 0) {
      markClipboardPlanApplied(plan.id);
      return { status: "unchanged" };
    }

    k.batchApplyInFlight = true;

    try {
      const errors: CellChangeError<TRowId, TColumnId>[] = [];

      if (validateCellChange) {
        for (const change of plan.changes) {
          try {
            const result = await validateCellChange(change);

            if (!result.valid) {
              errors.push({
                cell: change.cell,
                error: result.error,
              });
            }
          } catch (error) {
            errors.push({ cell: change.cell, error });
          }
        }
      }

      if (errors.length > 0) {
        return { status: "validation-failed", errors };
      }

      const revokedCells = plan.changes
        .filter((change) => !canEditCell(change.cell))
        .map((change) => change.cell);

      if (revokedCells.length > 0) {
        return { status: "not-editable", cells: Object.freeze(revokedCells) };
      }

      if (k.disposed || k.state.version !== plan.version) {
        return { status: "stale" };
      }

      markClipboardPlanApplied(plan.id);

      try {
        await commitCellChanges(plan.changes);
      } catch (error) {
        return { status: "commit-failed", error };
      }

      recordHistory("paste", plan.changes);
      touchDataCells(plan.changes);

      return { status: "pasted", changes: plan.changes };
    } finally {
      k.batchApplyInFlight = false;
    }
  }

  async function clearSelectedCells(): Promise<ClearCellsResult<TRow, TRowId, TColumnId>> {
    ensureActive();

    if (k.state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    if (!capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    if (k.batchApplyInFlight) {
      return { status: "in-progress" };
    }

    const range = getClipboardRange();

    if (!range) {
      return { status: "no-selection" };
    }

    const changes = collectCutChanges(range);

    if (changes.length === 0) {
      return { status: "unchanged" };
    }

    const blockedCells = changes
      .filter((change) => !canEditCell(change.cell))
      .map((change) => change.cell);

    if (blockedCells.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedCells) };
    }

    k.batchApplyInFlight = true;

    try {
      try {
        await commitCellChanges(changes);
      } catch (error) {
        return { status: "commit-failed", error };
      }

      recordHistory("clear", changes);
      touchDataCells(changes);

      return { status: "cleared", changes };
    } finally {
      k.batchApplyInFlight = false;
    }
  }

  return {
    copySelection,
    createCutPlan,
    applyCut,
    planPaste,
    applyPaste,
    clearSelectedCells,
  };
}
