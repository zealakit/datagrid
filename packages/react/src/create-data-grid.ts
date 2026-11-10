import { cellAddressesEqual, createGridStore } from "@zealakit/data-grid-core";
import type {
  CellChange as CoreCellChange,
  EditContext as CoreEditContext,
  GridState as CoreGridState,
} from "@zealakit/data-grid-core";
import { createFocusManager } from "./focus-manager";
import { registerInternal, unregisterInternal } from "./internal";
import type {
  DataGrid,
  DataGridCellChange,
  DataGridColumn,
  DataGridEditContext,
  DataGridOptions,
  DataGridState,
} from "./types";

function toPublicState<TRow, TRowId, TColumnId>(
  state: CoreGridState<TRow, TRowId, TColumnId>,
): DataGridState<TRowId, TColumnId> {
  return Object.freeze({
    activeCell: state.activeCell,
    selectedCell: state.selectedCell,
    range: state.range,
    editing: state.editing,
    version: state.version,
  });
}

export function createDataGrid<TRow, TRowId, TColumnId>(
  options: DataGridOptions<TRow, TRowId, TColumnId>,
): DataGrid<TRow, TRowId, TColumnId> {
  const rowsById = new Map<TRowId, TRow>();
  options.rows.forEach((row, index) => {
    rowsById.set(options.getRowId(row, index), row);
  });

  const columnsById = new Map<TColumnId, DataGridColumn<TRow, TRowId, TColumnId>>();
  options.columns.forEach((column) => {
    columnsById.set(column.id, column);
  });

  const validateEdit = options.validateEdit;
  const commitEdit = options.commitEdit;
  const validateCellChange = options.validateCellChange;
  const commitCellChanges = options.commitCellChanges;

  function toCellChange(
    change: CoreCellChange<TRow, TRowId, TColumnId>,
  ): DataGridCellChange<TRow, TRowId, TColumnId> {
    const column = columnsById.get(change.column.id);

    if (!column) {
      throw new Error(`Column definition is missing for '${String(change.column.id)}'.`);
    }

    return Object.freeze({ ...change, column });
  }

  function toEditContext(
    context: CoreEditContext<TRow, TRowId, TColumnId>,
  ): DataGridEditContext<TRow, TRowId, TColumnId> {
    const column = columnsById.get(context.column.id);

    if (!column) {
      throw new Error(`Column definition is missing for '${String(context.column.id)}'.`);
    }

    return Object.freeze({ ...context, column });
  }

  const store = createGridStore<TRow, TRowId, TColumnId>({
    rows: options.rows,
    columns: options.columns,
    getRowId: options.getRowId,
    ...(validateEdit
      ? {
          validateEdit: (context) => validateEdit(toEditContext(context)),
        }
      : {}),
    ...(commitEdit
      ? {
          commitEdit: (context) => commitEdit(toEditContext(context)),
        }
      : {}),
    ...(validateCellChange
      ? {
          validateCellChange: (change) => validateCellChange(toCellChange(change)),
        }
      : {}),
    ...(commitCellChanges
      ? {
          commitCellChanges: (changes) =>
            commitCellChanges(changes.map((change) => toCellChange(change))),
        }
      : {}),
    ...(options.history ? { history: options.history } : {}),
    ...(options.sizing ? { sizing: options.sizing } : {}),
    ...(options.headers ? { headers: options.headers } : {}),
  });

  const virtualization = options.virtualization;
  const focus = createFocusManager<TRowId, TColumnId>({
    isCurrentCell: (cell) => cellAddressesEqual(store.getState().activeCell, cell),
    ...(virtualization?.scrollToCell ? { scrollToCell: virtualization.scrollToCell } : {}),
    ...(virtualization?.focusTimeoutMs !== undefined
      ? { focusTimeoutMs: virtualization.focusTimeoutMs }
      : {}),
  });
  let cachedCoreState = store.getState();
  let cachedPublicState = toPublicState(cachedCoreState);

  const grid: DataGrid<TRow, TRowId, TColumnId> = {
    rows: options.rows,
    columns: options.columns,
    getState() {
      const coreState = store.getState();

      if (coreState !== cachedCoreState) {
        cachedCoreState = coreState;
        cachedPublicState = toPublicState(coreState);
      }

      return cachedPublicState;
    },
    subscribe(listener) {
      return store.subscribe(() => listener());
    },
    subscribeCell(cell, listener) {
      return store.subscribeCell(cell, listener);
    },
    selectCell(cell) {
      store.selectCell(cell);
    },
    beginEdit(cell, beginOptions) {
      return store.beginEdit(cell, beginOptions);
    },
    updateDraft(sessionId, value) {
      return store.updateDraft(sessionId, value);
    },
    commitEdit(sessionId) {
      return store.commitEdit(sessionId);
    },
    cancelEdit(sessionId) {
      return store.cancelEdit(sessionId);
    },
    getRange() {
      return store.getRange();
    },
    setRange(anchor, focus) {
      return store.setRange(anchor, focus);
    },
    extendRange(focus) {
      return store.extendRange(focus);
    },
    replaceRange(range) {
      return store.replaceRange(range);
    },
    collapseRange() {
      return store.collapseRange();
    },
    clearRange() {
      return store.clearRange();
    },
    isCellInRange(cell) {
      return store.isCellInRange(cell);
    },
    clearHistory() {
      store.clearHistory();
    },
    getHeaderConfig() {
      return store.getHeaderConfig();
    },
    getRowHeaderLabel(rowId) {
      return store.getRowHeaderLabel(rowId);
    },
    getColumnHeaderLabel(columnId) {
      return store.getColumnHeaderLabel(columnId);
    },
    selectRow(rowId) {
      return store.selectRow(rowId);
    },
    selectRows(anchorRowId, focusRowId) {
      return store.selectRows(anchorRowId, focusRowId);
    },
    selectColumn(columnId) {
      return store.selectColumn(columnId);
    },
    selectColumns(anchorColumnId, focusColumnId) {
      return store.selectColumns(anchorColumnId, focusColumnId);
    },
    selectAll() {
      return store.selectAll();
    },
    isRowSelected(rowId) {
      return store.isRowSelected(rowId);
    },
    isColumnSelected(columnId) {
      return store.isColumnSelected(columnId);
    },
    isAllSelected() {
      return store.isAllSelected();
    },
    subscribeRowSelection(rowId, listener) {
      return store.subscribeRowSelection(rowId, listener);
    },
    subscribeColumnSelection(columnId, listener) {
      return store.subscribeColumnSelection(columnId, listener);
    },
    getSizingState() {
      return store.getSizingState();
    },
    getColumnWidth(columnId) {
      return store.getColumnWidth(columnId);
    },
    getRowHeight(rowId) {
      return store.getRowHeight(rowId);
    },
    getColumnSize(columnId) {
      return store.getColumnSize(columnId);
    },
    getRowSize(rowId) {
      return store.getRowSize(rowId);
    },
    startColumnResize(columnId) {
      return store.startColumnResize(columnId);
    },
    updateColumnResize(sessionId, width) {
      return store.updateColumnResize(sessionId, width);
    },
    commitColumnResize(sessionId) {
      return store.commitColumnResize(sessionId);
    },
    cancelColumnResize(sessionId) {
      return store.cancelColumnResize(sessionId);
    },
    startRowResize(rowId) {
      return store.startRowResize(rowId);
    },
    updateRowResize(sessionId, height) {
      return store.updateRowResize(sessionId, height);
    },
    commitRowResize(sessionId) {
      return store.commitRowResize(sessionId);
    },
    cancelRowResize(sessionId) {
      return store.cancelRowResize(sessionId);
    },
    setColumnWidth(columnId, width) {
      return store.setColumnWidth(columnId, width);
    },
    setRowHeight(rowId, height) {
      return store.setRowHeight(rowId, height);
    },
    resetColumnWidth(columnId) {
      return store.resetColumnWidth(columnId);
    },
    resetRowHeight(rowId) {
      return store.resetRowHeight(rowId);
    },
    subscribeSizing(listener) {
      return store.subscribeSizing(listener);
    },
    subscribeColumnSize(columnId, listener) {
      return store.subscribeColumnSize(columnId, listener);
    },
    subscribeRowSize(rowId, listener) {
      return store.subscribeRowSize(rowId, listener);
    },
    dispose() {
      focus.clear();
      store.dispose();
      unregisterInternal(grid);
    },
  };

  registerInternal(grid, {
    store,
    focus,
    rowsById,
    columnsById,
  });

  return Object.freeze(grid);
}
