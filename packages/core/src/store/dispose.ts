import type { StoreKernel } from "./kernel.js";

/**
 * Kernel part of `dispose`: marks the store disposed, drops any editing session, and clears every
 * listener. Domains with private state expose their own `dispose`, which the composition calls.
 */
export function disposeKernel<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
): void {
  k.disposed = true;

  for (const callback of [...k.disposeCallbacks]) {
    callback();
  }

  k.disposeCallbacks.clear();
  k.dataChangeHooks.clear();
  k.editEndHooks.clear();

  if (k.state.editing) {
    k.state = Object.freeze({
      ...k.state,
      editing: null,
      version: k.state.version + 1,
    });
  }

  k.stateListeners.clear();
  k.rangeListeners.clear();
  k.rowHeaderSelectionListeners.clear();
  k.columnHeaderSelectionListeners.clear();
  k.cellSubscriptions.clear();
  k.observedCellCount = 0;
  k.cellDataVersions.clear();
  k.pendingUpdates.length = 0;
}
