import { createPlanRegistry } from "../clipboard/plan-registry.js";
import { CLIPBOARD_MAX_CELLS } from "../clipboard/codec.js";
import { validatePasteChanges } from "../clipboard/validate-paste.js";
import { createCellChange } from "../editing/index.js";
import type {
  CellChange,
  CellChangeCommitHandler,
  CellChangeError,
  CellChangeValidator,
  CellChangesValidator,
} from "../editing/index.js";
import { createCellAddress, valuesEqual } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { StoreKernel } from "../store/index.js";
import type { CellRange } from "../view/index.js";
import { inferSeries } from "./series.js";
import type {
  CellValueEntry,
  FillApplyResult,
  FillDirection,
  FillMode,
  FillOptions,
  FillPlan,
  FillPlanResult,
  TransactionContext,
  TransactionOptions,
  WriteResult,
  WriteType,
} from "./types.js";

export type FillStoreOptions<TRow, TRowId, TColumnId> = {
  readonly validateCellChange?: CellChangeValidator<TRow, TRowId, TColumnId> | undefined;
  readonly validateCellChanges?: CellChangesValidator<TRow, TRowId, TColumnId> | undefined;
  readonly pasteValidationConcurrency?: number | undefined;
  readonly commitCellChanges?: CellChangeCommitHandler<TRow, TRowId, TColumnId> | undefined;
};

export type FillHooks<TRow, TRowId, TColumnId> = {
  readonly recordHistory: (
    type: WriteType,
    changes: readonly CellChange<TRow, TRowId, TColumnId>[],
    label?: string,
  ) => void;
};

/**
 * Grouped writes: transactions, fill and find-and-replace share one path (write lock, validation,
 * editability re-check, commit, one history operation, data notifications), plus the last
 * validation error per cell for inline markers.
 */
export function createFill<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  options: FillStoreOptions<TRow, TRowId, TColumnId>,
  { recordHistory }: FillHooks<TRow, TRowId, TColumnId>,
) {
  const registry = createPlanRegistry();
  const cellErrors = new Map<TRowId, Map<TColumnId, unknown>>();

  function setCellErrors(errors: readonly CellChangeError<TRowId, TColumnId>[]): void {
    for (const { cell, error } of errors) {
      let row = cellErrors.get(cell.rowId);

      if (!row) {
        row = new Map();
        cellErrors.set(cell.rowId, row);
      }

      row.set(cell.columnId, error);
    }

    k.notify(
      errors.map(({ cell }) => cell),
      false,
    );
  }

  function clearCellErrors(cells: readonly CellAddress<TRowId, TColumnId>[]): void {
    const cleared: CellAddress<TRowId, TColumnId>[] = [];

    for (const cell of cells) {
      const row = cellErrors.get(cell.rowId);

      if (row?.delete(cell.columnId)) {
        cleared.push(cell);

        if (row.size === 0) {
          cellErrors.delete(cell.rowId);
        }
      }
    }

    if (cleared.length > 0) {
      k.notify(cleared, false);
    }
  }

  function toChanges(
    entries: readonly CellValueEntry<TRowId, TColumnId>[],
  ):
    | { readonly status: "ready"; readonly changes: CellChange<TRow, TRowId, TColumnId>[] }
    | { readonly status: "invalid-cell"; readonly cell: CellAddress<TRowId, TColumnId> } {
    const latest = new Map<TRowId, Map<TColumnId, unknown>>();

    for (const { cell, value } of entries) {
      let row = latest.get(cell.rowId);

      if (!row) {
        row = new Map();
        latest.set(cell.rowId, row);
      }

      row.set(cell.columnId, value);
    }

    const changes: CellChange<TRow, TRowId, TColumnId>[] = [];

    for (const [rowId, columns] of latest) {
      for (const [columnId, value] of columns) {
        const address = createCellAddress(rowId, columnId);
        const model = k.getCellModel(address);

        if (!model) {
          return { status: "invalid-cell", cell: address };
        }

        const previous = model.column.getValue(model.row);

        if (!valuesEqual(previous, value)) {
          changes.push(createCellChange(address, model.row, model.column, previous, value));
        }
      }
    }

    return { status: "ready", changes };
  }

  async function applyChanges(
    changes: readonly CellChange<TRow, TRowId, TColumnId>[],
    type: WriteType,
    label?: string,
    isStale: () => boolean = () => false,
    allowActiveEdit = false,
  ): Promise<WriteResult<TRow, TRowId, TColumnId>> {
    k.ensureActive();

    if (!k.capabilities.editable) {
      return { status: "disabled" };
    }

    if (!allowActiveEdit && k.state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!options.commitCellChanges) {
      return { status: "not-configured" };
    }

    if (k.batchApplyInFlight) {
      return { status: "in-progress" };
    }

    if (changes.length === 0) {
      return { status: "unchanged" };
    }

    const blocked = changes.filter((change) => !k.canEditCell(change.cell)).map((c) => c.cell);

    if (blocked.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blocked) };
    }

    k.batchApplyInFlight = true;

    try {
      const version = k.state.dataVersion;
      const scope = k.watch(() => k.state.dataVersion !== version);
      let validation: Awaited<ReturnType<typeof validatePasteChanges<TRow, TRowId, TColumnId>>>;

      try {
        validation = await validatePasteChanges(
          changes,
          {
            validateCellChange: options.validateCellChange,
            validateCellChanges: options.validateCellChanges,
            concurrency: options.pasteValidationConcurrency,
          },
          () => k.disposed || k.state.dataVersion !== version || isStale(),
          { signal: scope.signal },
        );
      } finally {
        scope.end();
      }

      if (validation.status === "stale") {
        return {
          status: "commit-failed",
          error: new Error("The grid data changed during the write."),
        };
      }

      if (validation.errors.length > 0) {
        setCellErrors(validation.errors);

        return { status: "validation-failed", errors: validation.errors };
      }

      const revoked = changes.filter((change) => !k.canEditCell(change.cell)).map((c) => c.cell);

      if (revoked.length > 0) {
        return { status: "not-editable", cells: Object.freeze(revoked) };
      }

      if (k.disposed || k.state.dataVersion !== version) {
        return {
          status: "commit-failed",
          error: new Error("The grid data changed during the write."),
        };
      }

      try {
        await k.runCommit(options.commitCellChanges, changes);
      } catch (error) {
        return { status: "commit-failed", error };
      }

      recordHistory(type, changes, label);
      clearCellErrors(changes.map((change) => change.cell));
      k.touchDataCells(changes);

      return { status: "committed", changes };
    } finally {
      k.batchApplyInFlight = false;
    }
  }

  async function applyCellValues(
    entries: readonly CellValueEntry<TRowId, TColumnId>[],
    type: WriteType,
    label?: string,
    allowActiveEdit = false,
  ): Promise<WriteResult<TRow, TRowId, TColumnId>> {
    const built = toChanges(entries);

    if (built.status === "invalid-cell") {
      return built;
    }

    return applyChanges(built.changes, type, label, undefined, allowActiveEdit);
  }

  async function transaction(
    run: (tx: TransactionContext<TRowId, TColumnId>) => void | Promise<void>,
    txOptions?: TransactionOptions,
  ): Promise<WriteResult<TRow, TRowId, TColumnId>> {
    k.ensureActive();

    const entries: CellValueEntry<TRowId, TColumnId>[] = [];

    try {
      await run({ set: (cell, value) => entries.push({ cell, value }) });
    } catch (error) {
      return { status: "aborted", error };
    }

    return applyCellValues(entries, "transaction", txOptions?.label);
  }

  // --- fill -------------------------------------------------------------------------------

  type Bounds = { r0: number; r1: number; c0: number; c1: number };

  function boundsOf(range: CellRange<TRowId, TColumnId>): Bounds | null {
    const a = k.rowOrderIndex.get(range.anchor.rowId);
    const b = k.rowOrderIndex.get(range.focus.rowId);
    const c = k.columnOrderIndex.get(range.anchor.columnId);
    const d = k.columnOrderIndex.get(range.focus.columnId);

    if (a === undefined || b === undefined || c === undefined || d === undefined) {
      return null;
    }

    return { r0: Math.min(a, b), r1: Math.max(a, b), c0: Math.min(c, d), c1: Math.max(c, d) };
  }

  function addressAt(row: number, column: number): CellAddress<TRowId, TColumnId> | null {
    const rowId = k.navigationOrder.rowIds[row];
    const columnId = k.navigationOrder.columnIds[column];

    return rowId === undefined || columnId === undefined
      ? null
      : createCellAddress(rowId, columnId);
  }

  function rangeOf(b: Bounds): CellRange<TRowId, TColumnId> | null {
    const anchor = addressAt(b.r0, b.c0);
    const focus = addressAt(b.r1, b.c1);

    return anchor && focus ? { anchor, focus } : null;
  }

  function planFill(
    source: CellRange<TRowId, TColumnId>,
    target: CellRange<TRowId, TColumnId>,
    fillOptions?: FillOptions,
  ): FillPlanResult<TRow, TRowId, TColumnId> {
    k.ensureActive();

    if (!k.capabilities.editable) {
      return { status: "disabled" };
    }

    if (k.state.editing !== null) {
      return { status: "editing-active" };
    }

    if (!options.commitCellChanges) {
      return { status: "not-configured" };
    }

    const s = boundsOf(source);
    const t = boundsOf(target);

    if (!s || !t || t.r0 > s.r0 || t.r1 < s.r1 || t.c0 > s.c0 || t.c1 < s.c1) {
      return { status: "invalid-range" };
    }

    const grewRows = t.r0 < s.r0 || t.r1 > s.r1;
    const grewColumns = t.c0 < s.c0 || t.c1 > s.c1;

    if (!grewRows && !grewColumns) {
      return { status: "nothing-to-fill" };
    }

    const sidesGrown =
      Number(t.r0 < s.r0) + Number(t.r1 > s.r1) + Number(t.c0 < s.c0) + Number(t.c1 > s.c1);

    if (sidesGrown !== 1) {
      return { status: "invalid-direction" };
    }

    const direction: FillDirection =
      t.r1 > s.r1 ? "down" : t.r0 < s.r0 ? "up" : t.c1 > s.c1 ? "right" : "left";
    const vertical = direction === "down" || direction === "up";
    const cells = (t.r1 - t.r0 + 1) * (t.c1 - t.c0 + 1) - (s.r1 - s.r0 + 1) * (s.c1 - s.c0 + 1);
    const maxCells = fillOptions?.maxCells ?? CLIPBOARD_MAX_CELLS;

    if (cells > maxCells) {
      return { status: "too-large", cells };
    }

    const mode: FillMode = fillOptions?.mode ?? "series";
    const lines = vertical ? s.c1 - s.c0 + 1 : s.r1 - s.r0 + 1;
    const sourceLength = vertical ? s.r1 - s.r0 + 1 : s.c1 - s.c0 + 1;
    const targetLength = vertical ? t.r1 - t.r0 + 1 - sourceLength : t.c1 - t.c0 + 1 - sourceLength;
    const forward = direction === "down" || direction === "right";
    const changes: CellChange<TRow, TRowId, TColumnId>[] = [];
    const blocked: CellAddress<TRowId, TColumnId>[] = [];

    for (let line = 0; line < lines; line += 1) {
      const positionAt = (offset: number): CellAddress<TRowId, TColumnId> | null =>
        vertical ? addressAt(s.r0 + offset, s.c0 + line) : addressAt(s.r0 + line, s.c0 + offset);
      const values: unknown[] = [];

      for (let offset = 0; offset < sourceLength; offset += 1) {
        const address = positionAt(offset);
        const model = address ? k.getCellModel(address) : undefined;

        if (!model) {
          return { status: "invalid-range" };
        }

        values.push(model.column.getValue(model.row));
      }

      // Fill order: for up/left the series continues away from the source, i.e. reversed.
      const ordered = forward ? values : [...values].reverse();
      const series = mode === "series" ? inferSeries(ordered) : null;

      for (let step = 0; step < targetLength; step += 1) {
        const offset = forward ? sourceLength + step : -(step + 1);
        const address = positionAt(offset);

        if (!address) {
          return { status: "invalid-range" };
        }

        const model = k.getCellModel(address);

        if (!model) {
          return { status: "invalid-range" };
        }

        const custom = mode === "series" ? model.column.fillSeries : undefined;
        let value: unknown;

        if (custom) {
          value = custom(ordered, step, { columnId: model.column.id, direction });
        } else if (series) {
          value = series(step);
        } else {
          value = ordered[step % ordered.length];
        }

        if (!k.canEditCell(address)) {
          blocked.push(address);
          continue;
        }

        const previous = model.column.getValue(model.row);

        if (!valuesEqual(previous, value)) {
          changes.push(createCellChange(address, model.row, model.column, previous, value));
        }
      }
    }

    if (blocked.length > 0) {
      return { status: "not-editable", cells: Object.freeze(blocked) };
    }

    const plan: FillPlan<TRow, TRowId, TColumnId> = Object.freeze({
      type: "fill",
      id: registry.nextId(),
      version: k.state.dataVersion,
      direction,
      mode,
      source: rangeOf(s) as CellRange<TRowId, TColumnId>,
      target: rangeOf(t) as CellRange<TRowId, TColumnId>,
      changes: Object.freeze(changes),
    });

    return { status: "ready", plan };
  }

  async function applyFill(
    plan: FillPlan<TRow, TRowId, TColumnId>,
  ): Promise<FillApplyResult<TRow, TRowId, TColumnId>> {
    if (k.disposed || plan.type !== "fill") {
      return { status: "invalid-plan" };
    }

    if (registry.hasApplied(plan.id)) {
      return { status: "duplicate" };
    }

    if (k.state.dataVersion !== plan.version) {
      return { status: "stale" };
    }

    if (plan.changes.length === 0) {
      registry.markApplied(plan.id);

      return { status: "unchanged" };
    }

    const result = await applyChanges(plan.changes, "fill");

    if (result.status === "committed") {
      registry.markApplied(plan.id);
    }

    return result;
  }

  /** The selection as a range (the active/selected cell when there is no range). */
  function currentRange(): CellRange<TRowId, TColumnId> | null {
    if (k.state.range !== null) {
      return { anchor: k.state.range.anchor, focus: k.state.range.focus };
    }

    const cell = k.state.selectedCell ?? k.state.activeCell;

    return cell ? { anchor: cell, focus: cell } : null;
  }

  /** Ctrl+D / Ctrl+R: the first row/column of the range is the source; the range is the target. */
  async function fillSelection(
    direction: "down" | "right",
    fillOptions?: FillOptions,
  ): Promise<FillApplyResult<TRow, TRowId, TColumnId> | FillPlanResult<TRow, TRowId, TColumnId>> {
    const range = currentRange();
    const b = range ? boundsOf(range) : null;

    if (!range || !b) {
      return { status: "no-selection" };
    }

    const sourceBounds: Bounds = direction === "down" ? { ...b, r1: b.r0 } : { ...b, c1: b.c0 };
    const source = rangeOf(sourceBounds);
    const target = rangeOf(b);

    if (!source || !target) {
      return { status: "invalid-range" };
    }

    const planned = planFill(source, target, { mode: "copy", ...fillOptions });

    return planned.status === "ready" ? applyFill(planned.plan) : planned;
  }

  return {
    applyChanges,
    applyCellValues,
    transaction,
    planFill,
    applyFill,
    fillSelection,
    currentRange,
    setCellErrors,
    getCellError(cell: CellAddress<TRowId, TColumnId>): unknown {
      return cellErrors.get(cell.rowId)?.get(cell.columnId);
    },
    clearCellErrors,
  };
}
