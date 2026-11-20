import {
  cellAddressesEqual,
  createCellAddress,
  sameIdentifierOrder,
  valuesEqual,
} from "./foundation/index.js";
import { createIndexMap, createNavigationOrder } from "./view/index.js";
import { createStoreKernel } from "./store/index.js";
import { createSizing } from "./sizing/index.js";
import { createHeaders } from "./headers/index.js";
import { createSelection } from "./selection/index.js";
import { createEditing } from "./editing/index.js";
import { createHistory } from "./history/index.js";
import { createClipboard } from "./clipboard/index.js";
import type { CellAddress } from "./foundation/index.js";
import type {
  DataViewEditingStatus,
  DataViewSelectionStatus,
  DataViewUpdate,
  DataViewUpdateResult,
  GridColumn,
  GridOptions,
  GridStore,
} from "./types.js";

const NOTIFYING_VIEW_ERROR = "View updates cannot run during store notification.";

/**
 * Creates an independent framework-agnostic grid store.
 *
 * Identity is validated at creation: duplicate row/column IDs are rejected,
 * and every selected/edited address must reference an existing row and
 * column. The store keeps immutable snapshots, defers re-entrant selection
 * commands until the current notification pass finishes, and notifies only
 * relevant cell subscribers.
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
  });
  const {
    rowsById,
    columnsById,
    capabilities,
    stateListeners,
    rangeListeners,
    cellSubscriptions,
    cellDataVersions,
    pendingUpdates,
    rowHeaderSelectionListeners,
    columnHeaderSelectionListeners,
    ensureActive,
    assertCellExists,
    canEditCellModel,
    canEditCell,
    sameRange,
    sameResolvedRange,
    resolveRange,
    notify,
    collectRangeMembershipChanges,
    notifyHeaderSelectionChanges,
  } = k;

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
      commitCellChanges: options.commitCellChanges,
    },
    { recordHistory: history.recordBatch },
  );

  function updateView(update: DataViewUpdate<TRow, TColumnId>): DataViewUpdateResult {
    ensureActive();

    if (k.isNotifying) {
      throw new Error(NOTIFYING_VIEW_ERROR);
    }

    const rowsProvided = update.rows !== undefined;
    const columnsProvided = update.columns !== undefined;

    if (
      (!rowsProvided || update.rows === k.rows) &&
      (!columnsProvided || update.columns === k.columns)
    ) {
      return Object.freeze({
        status: "unchanged",
        selection: "preserved",
        editing: "preserved",
        version: k.state.version,
      });
    }

    const nextRowsSource = update.rows ?? k.rows;
    const nextColumnsSource = update.columns ?? k.columns;

    const nextRowsById = new Map<TRowId, TRow>();
    nextRowsSource.forEach((row, index) => {
      const rowId = options.getRowId(row, index);

      if (nextRowsById.has(rowId)) {
        throw new Error(`Duplicate row ID at index ${index}: ${String(rowId)}`);
      }

      nextRowsById.set(rowId, row);
    });

    const nextColumnsById = new Map<TColumnId, GridColumn<TRow, TColumnId>>();
    nextColumnsSource.forEach((column, index) => {
      if (nextColumnsById.has(column.id)) {
        throw new Error(`Duplicate column ID at index ${index}: ${String(column.id)}`);
      }

      nextColumnsById.set(column.id, column);
    });

    const nextRows =
      rowsProvided && update.rows !== k.rows ? Object.freeze([...nextRowsSource]) : k.rows;
    const nextColumns =
      columnsProvided && update.columns !== k.columns
        ? Object.freeze([...nextColumnsSource])
        : k.columns;
    const nextRowIds = Object.freeze([...nextRowsById.keys()]);
    const nextColumnIds = Object.freeze([...nextColumnsById.keys()]);
    const nextRowOrderIndex = createIndexMap(nextRowIds);
    const nextColumnOrderIndex = createIndexMap(nextColumnIds);

    const previousRowIds = k.navigationOrder.rowIds;
    const previousColumnIds = k.navigationOrder.columnIds;
    const rowOrderChanged = !sameIdentifierOrder(previousRowIds, nextRowIds);
    const columnOrderChanged = !sameIdentifierOrder(previousColumnIds, nextColumnIds);

    const sizingPlan = sizing.planViewUpdate({
      columns: columnsProvided ? nextColumnsSource : undefined,
      rows: rowsProvided ? nextRowsSource : undefined,
      nextColumnsById,
      nextRowsById,
      nextColumnIds,
      nextRowIds,
    });

    const changedAccessorColumns = new Set<TColumnId>();

    for (const columnId of nextColumnIds) {
      const previousColumn = columnsById.get(columnId);
      const nextColumn = nextColumnsById.get(columnId) as GridColumn<TRow, TColumnId>;

      if (previousColumn && previousColumn.getValue !== nextColumn.getValue) {
        changedAccessorColumns.add(columnId);
      }
    }

    const changedCells: CellAddress<TRowId, TColumnId>[] = [];

    for (const rowId of nextRowIds) {
      const previousRow = rowsById.get(rowId);

      if (previousRow === undefined) {
        continue;
      }

      const nextRow = nextRowsById.get(rowId) as TRow;
      const rowReplaced = previousRow !== nextRow;

      for (const columnId of nextColumnIds) {
        const previousColumn = columnsById.get(columnId);

        if (!previousColumn) {
          continue;
        }

        const accessorChanged = changedAccessorColumns.has(columnId);

        // Same row object and unchanged accessor means the effective value is
        // necessarily unchanged. Metadata-only column changes do not affect values.
        if (!rowReplaced && !accessorChanged) {
          continue;
        }

        const nextColumn = nextColumnsById.get(columnId) as GridColumn<TRow, TColumnId>;

        if (!valuesEqual(previousColumn.getValue(previousRow), nextColumn.getValue(nextRow))) {
          changedCells.push(createCellAddress(rowId, columnId));
        }
      }
    }

    const permissionChangedCells: CellAddress<TRowId, TColumnId>[] = [];

    for (const [rowId, observedColumns] of cellSubscriptions) {
      for (const columnId of observedColumns.keys()) {
        const previousRow = rowsById.get(rowId);
        const previousColumn = columnsById.get(columnId);
        const nextRow = nextRowsById.get(rowId);
        const nextColumn = nextColumnsById.get(columnId);

        if (!previousRow || !previousColumn || !nextRow || !nextColumn) {
          continue;
        }

        const wasEditable = canEditCellModel(rowId, previousRow, columnId);
        const isEditable = canEditCellModel(rowId, nextRow, columnId);

        if (wasEditable !== isEditable) {
          permissionChangedCells.push(createCellAddress(rowId, columnId));
        }
      }
    }

    const previousActiveCell = k.state.activeCell;
    const previousSelectedCell = k.state.selectedCell;
    const previousEditing = k.state.editing;
    const previousRange = k.state.range;
    const previousRangeResolved = k.cachedRange;
    const previousRowOrderIndex = k.rowOrderIndex;
    const previousColumnOrderIndex = k.columnOrderIndex;

    const clampCell = (
      cell: CellAddress<TRowId, TColumnId> | null,
    ): CellAddress<TRowId, TColumnId> | null => {
      if (cell === null) {
        return null;
      }

      if (nextRowsById.has(cell.rowId) && nextColumnsById.has(cell.columnId)) {
        return cell;
      }

      if (nextRowIds.length === 0 || nextColumnIds.length === 0) {
        return null;
      }

      const previousRowIndex = k.rowOrderIndex.get(cell.rowId);
      const previousColumnIndex = k.columnOrderIndex.get(cell.columnId);
      const rowIndex =
        previousRowIndex === undefined
          ? 0
          : Math.min(Math.max(previousRowIndex, 0), nextRowIds.length - 1);
      const columnIndex =
        previousColumnIndex === undefined
          ? 0
          : Math.min(Math.max(previousColumnIndex, 0), nextColumnIds.length - 1);

      return createCellAddress(
        nextRowIds[rowIndex] as TRowId,
        nextColumnIds[columnIndex] as TColumnId,
      );
    };

    const nextActiveCell = clampCell(previousActiveCell);
    let nextSelectedCell = clampCell(previousSelectedCell);
    const activeChanged = !cellAddressesEqual(previousActiveCell, nextActiveCell);
    const selectedChanged = !cellAddressesEqual(previousSelectedCell, nextSelectedCell);
    let selectionChanged = activeChanged || selectedChanged;

    if ((activeChanged || selectedChanged) && nextActiveCell && nextSelectedCell) {
      nextSelectedCell = nextActiveCell;
    }

    let nextRange = previousRange;

    if (nextRange) {
      const anchorValid =
        nextRowsById.has(nextRange.anchor.rowId) && nextColumnsById.has(nextRange.anchor.columnId);
      const focusValid =
        nextRowsById.has(nextRange.focus.rowId) && nextColumnsById.has(nextRange.focus.columnId);

      if (!anchorValid || !focusValid || nextActiveCell === null) {
        nextRange = null;
        selectionChanged = true;
      }
    }

    let nextEditing = previousEditing;
    let editingStatus: DataViewEditingStatus = "preserved";

    if (previousEditing) {
      const cell = previousEditing.cell;
      const nextRow = nextRowsById.get(cell.rowId);
      const nextColumn = nextColumnsById.get(cell.columnId);
      let cancelEditing = nextRow === undefined || nextColumn === undefined;

      if (!cancelEditing) {
        const previousRow = rowsById.get(cell.rowId);
        const previousColumn = columnsById.get(cell.columnId);
        const modelChanged = previousRow !== nextRow || previousColumn !== nextColumn;

        // An in-flight async phase captured row/column references. Replacing
        // either object would make its eventual commit target a stale model, so
        // invalidate the session instead. Idle drafts survive model replacement.
        if (modelChanged && previousEditing.status !== "editing") {
          cancelEditing = true;
        }

        if (!canEditCellModel(cell.rowId, nextRow as TRow, cell.columnId)) {
          cancelEditing = true;
        }
      }

      if (cancelEditing) {
        nextEditing = null;
        editingStatus = "cancelled";
      }
    }

    const hadSelection =
      previousActiveCell !== null || previousSelectedCell !== null || previousRange !== null;
    let selectionStatus: DataViewSelectionStatus = "preserved";

    if (
      hadSelection &&
      nextActiveCell === null &&
      nextSelectedCell === null &&
      nextRange === null
    ) {
      selectionStatus = "cleared";
    } else if (selectionChanged) {
      selectionStatus = "clamped";
    }

    const nextVersion = k.state.version + 1;

    rowsById.clear();
    nextRowsById.forEach((row, rowId) => {
      rowsById.set(rowId, row);
    });
    columnsById.clear();
    nextColumnsById.forEach((column, columnId) => {
      columnsById.set(columnId, column);
    });
    k.rows = nextRows;
    k.columns = nextColumns;
    k.rowOrderIndex = nextRowOrderIndex;
    k.columnOrderIndex = nextColumnOrderIndex;
    k.navigationOrder = createNavigationOrder(
      nextRowIds,
      nextColumnIds,
      nextRowOrderIndex,
      nextColumnOrderIndex,
    );
    const resizeChanged = sizingPlan.commit();

    const nextRangeResolved = resolveRange(nextRange);
    const rangeChanged =
      !sameRange(previousRange, nextRange) ||
      !sameResolvedRange(previousRangeResolved, nextRangeResolved);
    const selectionStateChanged =
      activeChanged || selectedChanged || !sameRange(previousRange, nextRange);

    k.state = Object.freeze({
      rows: nextRows,
      columns: nextColumns,
      activeCell: nextActiveCell,
      selectedCell: nextSelectedCell,
      range: nextRange,
      editing: nextEditing,
      version: nextVersion,
    });

    if (selectionStateChanged) {
      k.selectionState = Object.freeze({
        activeCell: nextActiveCell,
        selectedCell: nextSelectedCell,
        range: nextRange,
      });
    }

    k.cachedRange = nextRangeResolved;

    for (const cell of changedCells) {
      let columnVersions = cellDataVersions.get(cell.rowId);

      if (!columnVersions) {
        columnVersions = new Map();
        cellDataVersions.set(cell.rowId, columnVersions);
      }

      columnVersions.set(cell.columnId, nextVersion);
    }

    for (const rowId of previousRowIds) {
      if (nextRowsById.has(rowId)) {
        continue;
      }

      cellDataVersions.delete(rowId);
      cellSubscriptions.delete(rowId);
      rowHeaderSelectionListeners.delete(rowId);
    }

    for (const columnId of previousColumnIds) {
      if (nextColumnsById.has(columnId)) {
        continue;
      }

      columnHeaderSelectionListeners.delete(columnId);

      for (const rowId of nextRowIds) {
        cellDataVersions.get(rowId)?.delete(columnId);
        cellSubscriptions.get(rowId)?.delete(columnId);
      }
    }

    for (const rowId of nextRowIds) {
      const columnVersions = cellDataVersions.get(rowId);
      const subscriptions = cellSubscriptions.get(rowId);

      if (columnVersions?.size === 0) {
        cellDataVersions.delete(rowId);
      }

      if (subscriptions?.size === 0) {
        cellSubscriptions.delete(rowId);
      }
    }

    const affectedCells: Array<CellAddress<TRowId, TColumnId> | null> = [];

    if (activeChanged) {
      affectedCells.push(previousActiveCell, nextActiveCell);
    }

    if (selectedChanged) {
      affectedCells.push(previousSelectedCell, nextSelectedCell);
    }

    if (previousEditing !== nextEditing) {
      affectedCells.push(previousEditing?.cell ?? null, nextEditing?.cell ?? null);
    }

    if (rangeChanged || rowOrderChanged || columnOrderChanged) {
      affectedCells.push(
        ...collectRangeMembershipChanges(
          previousRangeResolved,
          nextRangeResolved,
          previousRowOrderIndex,
          previousColumnOrderIndex,
        ),
      );
    }

    affectedCells.push(...changedCells, ...permissionChangedCells);

    notify(affectedCells, rangeChanged);

    if (rowOrderChanged || columnOrderChanged || rangeChanged) {
      notifyHeaderSelectionChanges(
        previousRangeResolved,
        nextRangeResolved,
        rowOrderChanged,
        columnOrderChanged,
      );
    }

    sizingPlan.publish(resizeChanged);

    return Object.freeze({
      status: "updated",
      selection: selectionStatus,
      editing: editingStatus,
      version: nextVersion,
    });
  }

  return {
    getState() {
      return k.state;
    },
    getCapabilities() {
      return capabilities;
    },
    isCellEditable(cell) {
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
    updateView,
    ...headers,
    ...sizing.commands,
    ...editing,
    ...selection,
    getCellVersion(cell) {
      return cellDataVersions.get(cell.rowId)?.get(cell.columnId) ?? 0;
    },
    ...clipboard,
    ...history.commands,
    subscribe(listener) {
      ensureActive();
      stateListeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;
        stateListeners.delete(listener);
      };
    },
    subscribeCell(address, listener) {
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

          if (currentRowSubscriptions.size === 0) {
            cellSubscriptions.delete(rowId);
          }
        }
      };
    },
    subscribeRange(listener) {
      ensureActive();
      rangeListeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;
        rangeListeners.delete(listener);
      };
    },
    dispose() {
      if (k.disposed) {
        return;
      }

      k.disposed = true;

      if (k.state.editing) {
        k.state = Object.freeze({
          ...k.state,
          editing: null,
          version: k.state.version + 1,
        });
      }

      stateListeners.clear();
      rangeListeners.clear();
      history.dispose();
      sizing.dispose();
      rowHeaderSelectionListeners.clear();
      columnHeaderSelectionListeners.clear();
      cellSubscriptions.clear();
      cellDataVersions.clear();
      pendingUpdates.length = 0;
    },
  };
}
