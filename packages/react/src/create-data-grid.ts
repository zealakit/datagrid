import { cellAddressesEqual, createGridStore } from "@zealamic/data-grid-core";
import type {
  CellChange as CoreCellChange,
  EditContext as CoreEditContext,
  GridState as CoreGridState,
} from "@zealamic/data-grid-core";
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
