import { subscribeSet } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { GridCellListener, GridRangeListener, GridStateListener } from "./types.js";
import type { StoreKernel } from "./kernel.js";

/** Store-level reads and subscriptions that every `GridStore` exposes. */
export function createStoreApi<TRow, TRowId, TColumnId>(k: StoreKernel<TRow, TRowId, TColumnId>) {
  const {
    stateListeners,
    rangeListeners,
    cellSubscriptions,
    cellDataVersions,
    ensureActive,
    assertCellExists,
    canEditCell,
  } = k;

  return {
    getState() {
      return k.state;
    },
    /** Current row object for an ID (internal accessor; avoids adapters mirroring the row map). */
    getRow(rowId: TRowId): TRow | undefined {
      return k.rowsById.get(rowId);
    },
    /** Current column object for an ID (internal accessor; reflects committed view updates immediately). */
    getColumn(columnId: TColumnId) {
      return k.columnsById.get(columnId);
    },
    /** The value shown in a cell (group headers and footers included); `undefined` if unknown. */
    getCellValue(cell: CellAddress<TRowId, TColumnId>): unknown {
      const model = k.getCellModel(cell);

      return model ? model.column.getValue(model.row) : undefined;
    },
    getCapabilities() {
      return k.capabilities;
    },
    isCellEditable(cell: CellAddress<TRowId, TColumnId>) {
      return canEditCell(cell);
    },
    getSelectionState() {
      return k.selectionState;
    },
    getRange() {
      return k.cachedRange;
    },
    getNavigationOrder() {
      return k.navigationOrder;
    },
    getCellVersion(cell: CellAddress<TRowId, TColumnId>) {
      return cellDataVersions.get(cell.rowId)?.get(cell.columnId) ?? 0;
    },
    subscribe(listener: GridStateListener<TRow, TRowId, TColumnId>) {
      ensureActive();
      return subscribeSet(stateListeners, listener);
    },
    subscribeCell(address: CellAddress<TRowId, TColumnId>, listener: GridCellListener) {
      ensureActive();
      assertCellExists(address);

      const rowId = address.rowId;
      const columnId = address.columnId;
      let rowSubscriptions = cellSubscriptions.get(rowId);

      if (!rowSubscriptions) {
        rowSubscriptions = new Map();
        cellSubscriptions.set(rowId, rowSubscriptions);
      }

      let listeners = rowSubscriptions.get(columnId);

      if (!listeners) {
        listeners = new Set();
        rowSubscriptions.set(columnId, listeners);
        k.observedCellCount += 1;
      }

      listeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;

        const currentRowSubscriptions = cellSubscriptions.get(rowId);

        if (!currentRowSubscriptions) {
          return;
        }

        const currentListeners = currentRowSubscriptions.get(columnId);

        if (!currentListeners) {
          return;
        }

        currentListeners.delete(listener);

        if (currentListeners.size === 0) {
          currentRowSubscriptions.delete(columnId);
          k.observedCellCount -= 1;

          if (currentRowSubscriptions.size === 0) {
            cellSubscriptions.delete(rowId);
          }
        }
      };
    },
    subscribeRange(listener: GridRangeListener) {
      ensureActive();
      return subscribeSet(rangeListeners, listener);
    },
  };
}
