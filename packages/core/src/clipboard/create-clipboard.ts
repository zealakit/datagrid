import type { CellAlignmentEntry, CellAlignmentStore } from "../cell-alignment/index.js";
import { createClipboardCollector } from "./collect.js";
import { createPlanRegistry } from "./plan-registry.js";
import { serializeClipboardData } from "./codec.js";
import { createCellAddress, valuesEqual } from "../foundation/index.js";
import type {
  CellChange,
  CellChangeCommitHandler,
  CellChangeValidator,
  CellChangesValidator,
} from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";
import type {
  ClearCellsResult,
  ClipboardCopyOptions,
  ClipboardCopyResult,
  ClipboardCutOptions,
  ClipboardCutApplyResult,
  ClipboardCutPlan,
  ClipboardCutPlanResult,
  ClipboardCell,
  ClipboardData,
  ClipboardPasteApplyResult,
  ClipboardPasteOptions,
  ClipboardPastePlan,
  ClipboardPastePlanResult,
} from "./types.js";
import { CLIPBOARD_MAX_CELLS } from "./codec.js";
import type { FormulaGuardMode } from "./formula-guard.js";
import { validatePasteChanges } from "./validate-paste.js";
import { createCellChange } from "../editing/index.js";
import type { ResolvedCellRange } from "../view/index.js";
import type { StoreKernel } from "../store/index.js";

export type ClipboardOptions<TRow, TRowId, TColumnId> = {
  readonly validateCellChange?: CellChangeValidator<TRow, TRowId, TColumnId> | undefined;
  readonly validateCellChanges?: CellChangesValidator<TRow, TRowId, TColumnId> | undefined;
  readonly pasteValidationConcurrency?: number | undefined;
  readonly formulaGuard?: FormulaGuardMode | undefined;
  readonly commitCellChanges?: CellChangeCommitHandler<TRow, TRowId, TColumnId> | undefined;
};

/** Callbacks the clipboard domain needs from outside; history is injected, never imported. */
export type ClipboardHooks<TRow, TRowId, TColumnId> = {
  readonly recordHistory: (
    operationType: "cut" | "paste" | "clear",
    changes: readonly CellChange<TRow, TRowId, TColumnId>[],
  ) => void;
  readonly cellAlignment?: CellAlignmentStore<TRowId, TColumnId> | undefined;
};

/** Copy, cut, paste, and clear planning/apply over the application batch callback. */
export function createClipboard<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  {
    validateCellChange,
    validateCellChanges,
    pasteValidationConcurrency,
    formulaGuard,
    commitCellChanges,
  }: ClipboardOptions<TRow, TRowId, TColumnId>,
  { recordHistory, cellAlignment }: ClipboardHooks<TRow, TRowId, TColumnId>,
) {
  const {
    rowsById,
    columnsById,
    ensureActive,
    getCellModel,
    canEditCell,
    touchDataCells,
    runCommit,
  } = k;

  const {
    markApplied: markClipboardPlanApplied,
    nextId: nextClipboardPlanId,
    hasApplied,
  } = createPlanRegistry();
  const { getClipboardRange, collectClipboardData, collectCutChanges } = createClipboardCollector(
    k,
    cellAlignment?.getCellAlignment,
  );

  function copySelection(options?: ClipboardCopyOptions): ClipboardCopyResult<TRowId, TColumnId> {
    ensureActive();

    if (!k.capabilities.clipboard.copy) {
      return { status: "disabled" };
    }

    const range = getClipboardRange();

    if (!range) {
      return { status: "no-selection" };
    }

    const maxCells = options?.maxCells ?? CLIPBOARD_MAX_CELLS;
    const cellCount = countRangeCells(range);

    if (cellCount > maxCells) {
      return { status: "too-large", cells: cellCount };
    }

    const collected = collectClipboardData(
      range,
      options?.formulaGuard ?? formulaGuard ?? "prefix-quote",
    );

    if (!collected) {
      return { status: "no-selection" };
    }

    if (collected.status === "codec-failed") {
      return collected;
    }

    return {
      status: "copied",
      data: collected.data,
      text: serializeClipboardData(collected.data, { formulaGuard: "off" }),
    };
  }

  function countRangeCells(range: ResolvedCellRange<TRowId, TColumnId>): number {
    const rowStart = k.rowOrderIndex.get(range.rowStart) ?? 0;
    const rowEnd = k.rowOrderIndex.get(range.rowEnd) ?? -1;
    const columnStart = k.columnOrderIndex.get(range.columnStart) ?? 0;
    const columnEnd = k.columnOrderIndex.get(range.columnEnd) ?? -1;

    return Math.max(0, rowEnd - rowStart + 1) * Math.max(0, columnEnd - columnStart + 1);
  }

  /** Repeats `data` over the selected range when the range is a whole multiple of it. */
  function tileIntoRange(
    data: ClipboardData,
    maxCells: number,
  ): { data: ClipboardData; target: CellAddress<TRowId, TColumnId> } | null {
    const range = k.state.range !== null ? k.cachedRange : null;
    const height = data.rows.length;
    const width = data.rows[0]?.length ?? 0;

    if (!range || height === 0 || width === 0 || data.rows.some((row) => row.length !== width)) {
      return null;
    }

    const rangeRows =
      (k.rowOrderIndex.get(range.rowEnd) ?? -1) - (k.rowOrderIndex.get(range.rowStart) ?? 0) + 1;
    const rangeColumns =
      (k.columnOrderIndex.get(range.columnEnd) ?? -1) -
      (k.columnOrderIndex.get(range.columnStart) ?? 0) +
      1;

    if (
      rangeRows < height ||
      rangeColumns < width ||
      rangeRows % height !== 0 ||
      rangeColumns % width !== 0 ||
      (rangeRows === height && rangeColumns === width) ||
      rangeRows * rangeColumns > maxCells
    ) {
      return null;
    }

    return {
      data: {
        rows: Array.from(
          { length: rangeRows },
          (_, row) =>
            Array.from(
              { length: rangeColumns },
              (_, column) => (data.rows[row % height] as readonly ClipboardCell[])[column % width],
            ) as ClipboardCell[],
        ),
      },
      target: createCellAddress(range.rowStart, range.columnStart),
    };
  }

  function createCutPlan(
    options?: ClipboardCutOptions,
  ): ClipboardCutPlanResult<TRow, TRowId, TColumnId> {
    ensureActive();

    if (!k.capabilities.clipboard.cut) {
      return { status: "disabled" };
    }

    if (!k.capabilities.editable) {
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

    const cutCells = countRangeCells(range);

    if (cutCells > (options?.maxCells ?? CLIPBOARD_MAX_CELLS)) {
      return { status: "too-large", cells: cutCells };
    }

    const changes = collectCutChanges(range);
    const blockedCells = changes
      .filter((change) => !canEditCell(change.cell))
      .map((change) => change.cell);

    if (blockedCells.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedCells) };
    }

    const collected = collectClipboardData(range, formulaGuard ?? "prefix-quote");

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
      version: k.state.dataVersion,
      data,
      text: serializeClipboardData(data, { formulaGuard: "off" }),
      changes: Object.freeze(changes),
    });

    return { status: "ready", plan };
  }

  function planPaste(
    data: ClipboardData,
    target?: CellAddress<TRowId, TColumnId>,
    pasteOptions?: ClipboardPasteOptions,
  ): ClipboardPastePlanResult<TRow, TRowId, TColumnId> {
    ensureActive();

    if (!k.capabilities.clipboard.paste) {
      return { status: "disabled" };
    }

    if (!k.capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    if (k.state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!commitCellChanges) {
      return { status: "not-configured" };
    }

    let tiled: { data: ClipboardData; target: CellAddress<TRowId, TColumnId> } | null = null;

    if (pasteOptions?.fill === "tile" && target === undefined) {
      tiled = tileIntoRange(data, pasteOptions.maxCells ?? CLIPBOARD_MAX_CELLS);
    }

    if (tiled) {
      data = tiled.data;
      target = tiled.target;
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

    const fullWidth = data.rows.reduce((max, row) => Math.max(max, row.length), 0);

    if (fullWidth === 0) {
      return { status: "no-data" };
    }

    // Bound the work before iterating: internal payloads skip the parser's limits.
    const payloadCells = data.rows.length * fullWidth;

    if (payloadCells > (pasteOptions?.maxCells ?? CLIPBOARD_MAX_CELLS)) {
      return { status: "too-large", cells: payloadCells };
    }

    const rowStart = k.rowOrderIndex.get(targetCell.rowId);
    const columnStart = k.columnOrderIndex.get(targetCell.columnId);

    if (rowStart === undefined || columnStart === undefined) {
      return { status: "invalid-target" };
    }

    const availableRows = k.navigationOrder.rowIds.length - rowStart;
    const availableColumns = k.navigationOrder.columnIds.length - columnStart;
    const overflows = data.rows.length > availableRows || fullWidth > availableColumns;

    if (overflows && pasteOptions?.overflow !== "clip") {
      return { status: "invalid-target" };
    }

    const rowCount = Math.min(data.rows.length, availableRows);
    const width = Math.min(fullWidth, availableColumns);
    const clipped = overflows
      ? Object.freeze({ rows: data.rows.length - rowCount, columns: fullWidth - width })
      : null;

    const blockedTargets: CellAddress<TRowId, TColumnId>[] = [];

    for (let rowOffset = 0; rowOffset < rowCount; rowOffset += 1) {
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
    const alignments: CellAlignmentEntry<TRowId, TColumnId>[] = [];
    const shouldApplyAlignment = pasteOptions?.applyAlignment !== false;

    for (let rowOffset = 0; rowOffset < rowCount; rowOffset += 1) {
      const rowId = k.navigationOrder.rowIds[rowStart + rowOffset];

      if (rowId === undefined) {
        return { status: "invalid-target" };
      }

      const row = rowsById.get(rowId);

      if (row === undefined) {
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
        if (
          shouldApplyAlignment &&
          clipboardCell?.kind === "value" &&
          (clipboardCell.align !== undefined || clipboardCell.verticalAlign !== undefined)
        ) {
          alignments.push({
            cell: cellAddress,
            alignment: {
              ...(clipboardCell.align === undefined ? {} : { align: clipboardCell.align }),
              ...(clipboardCell.verticalAlign === undefined
                ? {}
                : { verticalAlign: clipboardCell.verticalAlign }),
            },
          });
        }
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
      version: k.state.dataVersion,
      data,
      target: createCellAddress(targetCell.rowId, targetCell.columnId),
      clipped,
      changes: Object.freeze(changes),
      ...(alignments.length > 0 ? { alignments: Object.freeze(alignments) } : {}),
    });

    return { status: "ready", plan };
  }

  async function applyCut(
    plan: ClipboardCutPlan<TRow, TRowId, TColumnId>,
  ): Promise<ClipboardCutApplyResult<TRow, TRowId, TColumnId>> {
    if (k.disposed || plan.type !== "cut") {
      return { status: "invalid-plan" };
    }

    if (!k.capabilities.clipboard.cut) {
      return { status: "disabled" };
    }

    if (!k.capabilities.editable) {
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

    if (hasApplied(plan.id)) {
      return { status: "duplicate" };
    }

    if (k.state.dataVersion !== plan.version) {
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
      if (k.disposed || k.state.dataVersion !== plan.version) {
        return { status: "stale" };
      }

      try {
        await runCommit(commitCellChanges, plan.changes);
      } catch (error) {
        return { status: "commit-failed", error };
      }

      // Marked only after a successful commit so a failed batch can be retried.
      markClipboardPlanApplied(plan.id);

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

    if (!k.capabilities.clipboard.paste) {
      return { status: "disabled" };
    }

    if (!k.capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    const collectNonEditableCells = (): CellAddress<TRowId, TColumnId>[] => {
      const blocked: CellAddress<TRowId, TColumnId>[] = [];
      const seenByRow = new Map<TRowId, Set<TColumnId>>();
      const addBlocked = (cell: CellAddress<TRowId, TColumnId>): void => {
        let cols = seenByRow.get(cell.rowId);
        if (!cols) {
          cols = new Set<TColumnId>();
          seenByRow.set(cell.rowId, cols);
        }
        if (!cols.has(cell.columnId)) {
          cols.add(cell.columnId);
          blocked.push(cell);
        }
      };

      for (const change of plan.changes) {
        if (!canEditCell(change.cell)) {
          addBlocked(change.cell);
        }
      }
      if (plan.alignments) {
        for (const entry of plan.alignments) {
          if (!canEditCell(entry.cell)) {
            addBlocked(entry.cell);
          }
        }
      }
      return blocked;
    };

    const blockedCells = collectNonEditableCells();

    if (blockedCells.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blockedCells) };
    }

    if (k.batchApplyInFlight) {
      return { status: "in-progress" };
    }

    if (hasApplied(plan.id)) {
      return { status: "duplicate" };
    }

    if (k.state.dataVersion !== plan.version) {
      return { status: "stale" };
    }

    if (!commitCellChanges) {
      return { status: "invalid-plan" };
    }

    if (plan.changes.length === 0) {
      markClipboardPlanApplied(plan.id);
      if (plan.alignments && plan.alignments.length > 0) {
        cellAlignment?.setCellsAlignment(plan.alignments);
      }
      return { status: "unchanged" };
    }

    k.batchApplyInFlight = true;

    try {
      const validationScope = k.watch(() => k.state.dataVersion !== plan.version);
      let validation: Awaited<ReturnType<typeof validatePasteChanges<TRow, TRowId, TColumnId>>>;

      try {
        validation = await validatePasteChanges(
          plan.changes,
          { validateCellChange, validateCellChanges, concurrency: pasteValidationConcurrency },
          () => k.disposed || k.state.dataVersion !== plan.version,
          { signal: validationScope.signal },
        );
      } finally {
        validationScope.end();
      }

      if (validation.status === "stale") {
        return { status: "stale" };
      }

      if (validation.errors.length > 0) {
        return { status: "validation-failed", errors: validation.errors };
      }

      const revokedCells = collectNonEditableCells();

      if (revokedCells.length > 0) {
        return { status: "not-editable", cells: Object.freeze(revokedCells) };
      }

      if (k.disposed || k.state.dataVersion !== plan.version) {
        return { status: "stale" };
      }

      try {
        await runCommit(commitCellChanges, plan.changes);
      } catch (error) {
        return { status: "commit-failed", error };
      }

      markClipboardPlanApplied(plan.id);
      recordHistory("paste", plan.changes);
      touchDataCells(plan.changes);
      if (plan.alignments && plan.alignments.length > 0) {
        cellAlignment?.setCellsAlignment(plan.alignments);
      }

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

    if (!k.capabilities.editable) {
      return { status: "not-editable", cells: [] };
    }

    if (k.batchApplyInFlight) {
      return { status: "in-progress" };
    }

    const range = getClipboardRange();

    if (!range) {
      return { status: "no-selection" };
    }

    const cellCount = countRangeCells(range);

    if (cellCount > CLIPBOARD_MAX_CELLS) {
      return { status: "too-large", cells: cellCount };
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
        await runCommit(commitCellChanges, changes);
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
