import { createClipboard } from "../clipboard/index.js";
import { createEditing } from "../editing/index.js";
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
    { recordHistory: history.recordBatch },
  );
  const viewListeners = new Set<() => void>();
  const rowIdOf = (row: TRow, index: number): TRowId =>
    syntheticIdOf(row) ?? options.getRowId(row, index);
  const applyRawView = createUpdateView(k, rowIdOf, sizing);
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
    { commitCellChanges: options.commitCellChanges, selectCell: selection.selectCell },
    options.modules,
    { getRowId: rowIdOf, applyView, options: options.rowModel },
  );
  const pipeline = modules.pipeline;

  syntheticIdOf = pipeline.syntheticIdOf;
  const updateView: typeof applyView = (update) => {
    const result = pipeline.active ? pipeline.updateView(update) : applyView(update);

    if (result.status === "updated") {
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
    dispose() {
      if (k.disposed) {
        return;
      }

      viewListeners.clear();
      modules.dispose();
      sizing.dispose();
      history.dispose();
      disposeKernel(k);
    },
  };
}
