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

  const sizing = createSizing(k, options.sizing, options.getRowId);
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
  const modules = createModules(
    k,
    { commitCellChanges: options.commitCellChanges },
    options.modules,
  );
  const applyView = createUpdateView(k, options.getRowId, sizing);
  const updateView: typeof applyView = (update) => {
    const result = applyView(update);

    if (result.status === "updated") {
      modules.notifyViewChange({
        rowsChanged: update.rows !== undefined,
        columnsChanged: update.columns !== undefined,
      });
    }

    return result;
  };

  return {
    ...createStoreApi(k),
    updateView,
    patchRows(patch) {
      k.ensureActive();

      return updateView({
        rows: applyRowPatch(k.rows, (rowId) => k.rowOrderIndex.get(rowId), patch, options.getRowId),
      });
    },
    getModule: modules.getModule,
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

      modules.dispose();
      sizing.dispose();
      history.dispose();
      disposeKernel(k);
    },
  };
}
