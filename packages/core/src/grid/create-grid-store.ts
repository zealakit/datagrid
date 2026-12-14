import { createCellAlignmentStore } from "../cell-alignment/index.js";
import { CLIPBOARD_MAX_CELLS, createClipboard } from "../clipboard/index.js";
import { GridError, type CellAddress } from "../foundation/index.js";
import type { CellRange } from "../view/index.js";
import { createEditing } from "../editing/index.js";
import { createFill } from "../fill/index.js";
import { createHeaders } from "../headers/index.js";
import { createHistory } from "../history/index.js";
import { createSelection } from "../selection/index.js";
import { createSizing } from "../sizing/index.js";
import { createStoreApi, createStoreKernel, disposeKernel } from "../store/index.js";
import { applyRowPatch } from "../view/index.js";
import { createModules } from "../modules/index.js";
import { createRuntimeConfig } from "./runtime-config.js";
import { createUpdateView } from "./update-view.js";
import type { GridOptions, GridStore } from "./types.js";

/**
 * Creates an independent framework-agnostic grid store.
 *
 * Identity is validated at creation: duplicate row/column IDs are rejected,
 * and every selected/edited address must reference an existing row and
 * column. The store keeps immutable snapshots, defers re-entrant selection
 * commands until the current notification pass finishes, and notifies only
 * relevant cell subscribers.
 *
 * This is the composition root: one kernel is shared by every domain, and domains never import
 * each other sideways. History is injected into editing and clipboard here.
 */
export function createGridStore<TRow, TRowId, TColumnId>(
  options: GridOptions<TRow, TRowId, TColumnId>,
): GridStore<TRow, TRowId, TColumnId> {
  const k = createStoreKernel<TRow, TRowId, TColumnId>({
    rows: options.rows,
    columns: options.columns,
    getRowId: options.getRowId,
    capabilities: options.capabilities,
    isCellEditable: options.isCellEditable,
    onListenerError: options.onListenerError,
  });

  // Group headers and footers injected by pipeline stages have IDs of their own.
  let syntheticIdOf: (row: TRow) => TRowId | undefined = () => undefined;
  const sizing = createSizing(
    k,
    options.sizing,
    (row, index) => syntheticIdOf(row) ?? options.getRowId(row, index),
  );
  const headers = createHeaders(k, options.headers);
  const selection = createSelection(k);
  const cellAlignment = createCellAlignmentStore<TRowId, TColumnId>((cells) => {
    k.notify(cells, false);
  });
  const history = createHistory(k, options.history, options.commitCellChanges);
  const editing = createEditing(
    k,
    { validateEdit: options.validateEdit, commitEdit: options.commitEdit },
    { recordEdit: (change) => history.record("edit", [change]) },
  );
  const clipboard = createClipboard(
    k,
    {
      validateCellChange: options.validateCellChange,
      validateCellChanges: options.validateCellChanges,
      pasteValidationConcurrency: options.pasteValidationConcurrency,
      formulaGuard: options.formulaGuard,
      commitCellChanges: options.commitCellChanges,
    },
    { recordHistory: history.recordBatch, cellAlignment },
  );
  const fill = createFill(
    k,
    {
      validateCellChange: options.validateCellChange,
      validateCellChanges: options.validateCellChanges,
      pasteValidationConcurrency: options.pasteValidationConcurrency,
      commitCellChanges: options.commitCellChanges,
    },
    { recordHistory: history.recordBatch },
  );
  const viewListeners = new Set<() => void>();
  // Starting an edit collapses the range; remember it so Ctrl+Enter can write the draft to all of it.
  let rangeAtEditStart: CellRange<TRowId, TColumnId> | null = null;
  const rowIdOf = (row: TRow, index: number): TRowId =>
    syntheticIdOf(row) ?? options.getRowId(row, index);
  let isPipelineActive = (): boolean => false;
  const applyRawView = createUpdateView(
    k,
    rowIdOf,
    sizing,
    cellAlignment,
    () => !isPipelineActive(),
  );
  // Every applied view change (app `updateView` or a pipeline recompute from sorting/filtering)
  // flows through here so adapters can refresh their derived snapshots.
  const applyView: typeof applyRawView = (update) => {
    const result = applyRawView(update);

    if (result.status === "updated") {
      for (const listener of [...viewListeners]) {
        listener();
      }
    }

    return result;
  };
  const modules = createModules(
    k,
    {
      commitCellChanges: options.commitCellChanges,
      selectCell: selection.selectCell,
      applyCellValues: (entries, type, label) => fill.applyCellValues(entries, type, label),
    },
    options.modules,
    { getRowId: rowIdOf, applyView, options: options.rowModel },
  );
  const pipeline = modules.pipeline;

  syntheticIdOf = pipeline.syntheticIdOf;
  isPipelineActive = () => pipeline.active;
  const updateView: typeof applyView = (update) => {
    const result = pipeline.active ? pipeline.updateView(update) : applyView(update);

    if (result.status === "updated") {
      if (
        pipeline.active &&
        !cellAlignment.isEmpty() &&
        (update.rows !== undefined || update.columns !== undefined)
      ) {
        const sourceColIds = new Set<TColumnId>((update.columns ?? k.columns).map((col) => col.id));
        cellAlignment.prune({ has: (id) => pipeline.getSourceRow(id) !== undefined }, sourceColIds);
      }
      modules.notifyViewChange({
        rowsChanged: update.rows !== undefined,
        columnsChanged: update.columns !== undefined,
      });
    }

    return result;
  };

  // Stages from modules (sorting, filtering, ...) compute the first displayed order now.
  pipeline.initialize();

  return {
    ...createStoreApi(k),
    updateView,
    patchRows(patch) {
      k.ensureActive();

      return updateView({
        // Patches apply to the source rows; the pipeline then derives what is displayed.
        rows: applyRowPatch(
          pipeline.active ? pipeline.getSourceRows() : k.rows,
          (rowId) =>
            pipeline.active ? pipeline.getRowSourceIndex(rowId) : k.rowOrderIndex.get(rowId),
          patch,
          options.getRowId,
        ),
      });
    },
    subscribeView(listener: () => void) {
      k.ensureActive();
      viewListeners.add(listener);

      return () => {
        viewListeners.delete(listener);
      };
    },
    getModule: modules.getModule,
    getRowSourceIndex: (rowId) =>
      pipeline.active ? pipeline.getRowSourceIndex(rowId) : k.rowOrderIndex.get(rowId),
    getSourceRowCount: () => (pipeline.active ? pipeline.getSourceRows().length : k.rows.length),
    deriveRowOrder: modules.deriveRowOrder,
    ...createRuntimeConfig(k),
    ...headers,
    ...sizing.commands,
    ...editing,
    ...selection,
    ...clipboard,
    ...history.commands,
    beginEdit(cell, beginOptions) {
      const range = k.state.range;
      const result = editing.beginEdit(cell, beginOptions);

      rangeAtEditStart = result.status === "started" ? range : null;

      return result;
    },
    transaction: fill.transaction,
    planFill: fill.planFill,
    applyFill: fill.applyFill,
    fillSelection: fill.fillSelection,
    getCellError: fill.getCellError,
    touchCells(cells) {
      k.touchDataCells(cells.map((cell) => ({ cell })));
    },
    getCellAlignment: cellAlignment.getCellAlignment,
    setCellAlignment(cell, alignment) {
      k.ensureActive();
      if (k.isNotifying) {
        throw new GridError(
          "DG0004",
          "Cell alignment commands cannot run during store notification.",
        );
      }
      cellAlignment.setCellAlignment(cell, alignment);
    },
    setCellsAlignment(entries) {
      k.ensureActive();
      if (k.isNotifying) {
        throw new GridError(
          "DG0004",
          "Cell alignment commands cannot run during store notification.",
        );
      }
      cellAlignment.setCellsAlignment(entries);
    },
    clearCellAlignment(cell) {
      k.ensureActive();
      if (k.isNotifying) {
        throw new GridError(
          "DG0004",
          "Cell alignment commands cannot run during store notification.",
        );
      }
      cellAlignment.clearCellAlignment(cell);
    },
    clearAllCellAlignments() {
      k.ensureActive();
      if (k.isNotifying) {
        throw new GridError(
          "DG0004",
          "Cell alignment commands cannot run during store notification.",
        );
      }
      cellAlignment.clearAllCellAlignments();
    },
    async commitEditToRange(sessionId) {
      const session = k.state.editing;

      if (session === null || session.status !== "editing" || session.id !== sessionId) {
        return { status: "invalid-session" };
      }

      const range = rangeAtEditStart ?? fill.currentRange();
      const bounds = range ? k.resolveRange(range) : null;

      if (!bounds) {
        return { status: "no-range" };
      }

      const draft = session.draftValue;
      const rowStart = k.rowOrderIndex.get(bounds.rowStart) ?? 0;
      const rowEnd = k.rowOrderIndex.get(bounds.rowEnd) ?? -1;
      const columnStart = k.columnOrderIndex.get(bounds.columnStart) ?? 0;
      const columnEnd = k.columnOrderIndex.get(bounds.columnEnd) ?? -1;
      const cellCount =
        Math.max(0, rowEnd - rowStart + 1) * Math.max(0, columnEnd - columnStart + 1);

      if (cellCount > CLIPBOARD_MAX_CELLS) {
        return { status: "too-large", cells: cellCount };
      }

      const entries: { cell: CellAddress<TRowId, TColumnId>; value: unknown }[] = [];

      for (let r = rowStart; r <= rowEnd; r += 1) {
        for (let c = columnStart; c <= columnEnd; c += 1) {
          const rowId = k.navigationOrder.rowIds[r];
          const columnId = k.navigationOrder.columnIds[c];

          if (rowId !== undefined && columnId !== undefined) {
            entries.push({ cell: { rowId, columnId }, value: draft });
          }
        }
      }

      const result = await fill.applyCellValues(entries, "transaction", "range edit", true);

      if (
        !k.disposed &&
        k.state.editing?.id === sessionId &&
        (result.status === "committed" || result.status === "unchanged")
      ) {
        editing.cancelEdit(sessionId);
        rangeAtEditStart = null;
      }

      return result;
    },
    dispose() {
      if (k.disposed) {
        return;
      }

      viewListeners.clear();
      modules.dispose();
      sizing.dispose();
      history.dispose();
      cellAlignment.dispose();
      disposeKernel(k);
    },
  };
}
