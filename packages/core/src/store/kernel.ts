import { GridError, createListenerGuard } from "../foundation/index.js";
import type { ListenerErrorHandler } from "../foundation/index.js";
import {
  createCellModel,
  createIndexMap,
  createNavigationOrder,
  createRangeGeometry,
  resolveCapabilities,
} from "../view/index.js";
import type {
  CellEditabilityResolver,
  CellModelApi,
  GridCapabilities,
  GridColumn,
  RangeGeometryApi,
} from "../view/index.js";
import { createCommitState } from "./commit-state.js";
import type { CommitStateApi } from "./commit-state.js";
import { createNotifier } from "./notify.js";
import { createOperationScopes } from "./operation.js";
import type { OperationScopes } from "./operation.js";
import type { NotifierApi } from "./notify.js";
import type { KernelBasicsApi, StoreKernelData } from "./types.js";

const DISPOSED_ERROR = "Grid store has been disposed.";

export type StoreKernelInit<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly GridColumn<TRow, TColumnId>[];
  readonly getRowId: (row: TRow, index: number) => TRowId;
  readonly capabilities?: GridCapabilities | undefined;
  readonly isCellEditable?: CellEditabilityResolver<TRow, TRowId, TColumnId> | undefined;
  readonly onListenerError?: ListenerErrorHandler | undefined;
};

/** Shared state plus the bound helpers every domain uses. One kernel exists per store. */
export type StoreKernel<TRow, TRowId, TColumnId> = StoreKernelData<TRow, TRowId, TColumnId> &
  KernelBasicsApi<TRowId, TColumnId> &
  CellModelApi<TRow, TRowId, TColumnId> &
  RangeGeometryApi<TRowId, TColumnId> &
  NotifierApi<TRow, TRowId, TColumnId> &
  CommitStateApi<TRow, TRowId, TColumnId> &
  OperationScopes<TRow, TRowId, TColumnId>;

/**
 * Validates identity (duplicate row/column IDs are rejected before anything else) and builds
 * the kernel. Creation order matters: each helper only reads helpers created before it.
 */
export function createStoreKernel<TRow, TRowId, TColumnId>(
  init: StoreKernelInit<TRow, TRowId, TColumnId>,
): StoreKernel<TRow, TRowId, TColumnId> {
  const rowsById = new Map<TRowId, TRow>();
  init.rows.forEach((row, index) => {
    const rowId = init.getRowId(row, index);

    if (rowsById.has(rowId)) {
      throw new GridError("DG0001", "Duplicate row ID.", { details: { index, rowId } });
    }

    rowsById.set(rowId, row);
  });

  const columnsById = new Map<TColumnId, GridColumn<TRow, TColumnId>>();
  init.columns.forEach((column, index) => {
    if (columnsById.has(column.id)) {
      throw new GridError("DG0002", "Duplicate column ID.", {
        details: { index, columnId: column.id },
      });
    }

    columnsById.set(column.id, column);
  });

  const rows = Object.freeze([...init.rows]);
  const columns = Object.freeze([...init.columns]);
  const rowOrderIndex = createIndexMap([...rowsById.keys()]);
  const columnOrderIndex = createIndexMap([...columnsById.keys()]);
  const navigationOrder = createNavigationOrder(
    Object.freeze([...rowsById.keys()]),
    Object.freeze([...columnsById.keys()]),
    rowOrderIndex,
    columnOrderIndex,
  );

  const data: StoreKernelData<TRow, TRowId, TColumnId> = {
    rowsById,
    columnsById,
    capabilities: resolveCapabilities(init.capabilities),
    editabilityResolver: init.isCellEditable,
    rows,
    columns,
    rowOrderIndex,
    columnOrderIndex,
    navigationOrder,
    state: Object.freeze({
      rows,
      columns,
      activeCell: null,
      selectedCell: null,
      range: null,
      editing: null,
      version: 0,
      dataVersion: 0,
    }),
    selectionState: Object.freeze({ activeCell: null, selectedCell: null, range: null }),
    cachedRange: null,
    stateListeners: new Set(),
    rangeListeners: new Set(),
    cellSubscriptions: new Map(),
    cellDataVersions: new Map(),
    pendingUpdates: [],
    observedCellCount: 0,
    isSyntheticRow: () => false,
    disposeCallbacks: new Set(),
    dataChangeHooks: new Set(),
    editEndHooks: new Set(),
    listenerGuard: createListenerGuard(init.onListenerError),
    rowHeaderSelectionListeners: new Map(),
    columnHeaderSelectionListeners: new Map(),
    isNotifying: false,
    disposed: false,
    batchApplyInFlight: false,
  };

  const basics: KernelBasicsApi<TRowId, TColumnId> = {
    ensureActive() {
      if (data.disposed) {
        throw new GridError("DG0003", DISPOSED_ERROR);
      }
    },
    getCellSubscriptions(address) {
      return data.cellSubscriptions.get(address.rowId)?.get(address.columnId);
    },
  };

  // The helpers close over this one object, so later field reassignment stays visible to them.
  const k = data as StoreKernel<TRow, TRowId, TColumnId>;

  Object.assign(k, basics, createCellModel(k), createRangeGeometry(k));
  Object.assign(k, createNotifier(k));
  Object.assign(k, createCommitState(k));
  Object.assign(k, createOperationScopes(k));

  return k;
}
