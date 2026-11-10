import { cellAddressesEqual, createGridStore, parseClipboardText } from "@zealakit/data-grid-core";
import type {
  CellChange as CoreCellChange,
  EditContext as CoreEditContext,
  GridColumn as CoreGridColumn,
  GridState as CoreGridState,
} from "@zealakit/data-grid-core";
import { emitGridAnnouncement } from "./announcement-events";
import {
  clipboardDimensions,
  failedPaste,
  pasteValidationErrors,
  toClearCellsResult,
  toCopySelectionResult,
  toHistoryResult,
} from "./commands";
import { createFocusManager } from "./focus-manager";
import { registerInternal, unregisterInternal } from "./internal";
import type {
  DataGrid,
  DataGridCellChange,
  DataGridColumn,
  DataGridEditContext,
  DataGridOptions,
  DataGridState,
  DataGridView,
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
  const coreColumnsById = new Map<TColumnId, CoreGridColumn<TRow, TColumnId>>();
  const cellActivationMode =
    options.cellActivationMode === "double-click" ? "double-click" : "single-click";
  const disposeListeners = new Set<() => void>();

  let currentRows = options.rows;
  let currentColumns = options.columns;
  let currentCoreColumns = toCoreColumns(options.columns);
  let currentView: DataGridView<TRow, TRowId, TColumnId> = Object.freeze({
    rows: currentRows,
    columns: Object.freeze([...currentColumns]),
    rowIds: Object.freeze([]),
    columnIds: Object.freeze([]),
    version: 0,
  });
  const viewListeners = new Set<() => void>();

  function toCoreColumns(
    source: readonly DataGridColumn<TRow, TRowId, TColumnId>[],
  ): readonly CoreGridColumn<TRow, TColumnId>[] {
    return source.map((column) => {
      const existingDefinition = columnsById.get(column.id);
      const existingCoreColumn = coreColumnsById.get(column.id);

      if (existingDefinition === column && existingCoreColumn) {
        return existingCoreColumn;
      }

      return Object.freeze({
        id: column.id,
        getValue: column.getValue,
        ...(column.minWidth !== undefined ? { minWidth: column.minWidth } : {}),
        ...(column.maxWidth !== undefined ? { maxWidth: column.maxWidth } : {}),
        ...(column.clipboardCodec !== undefined ? { clipboardCodec: column.clipboardCodec } : {}),
      });
    });
  }

  currentCoreColumns.forEach((column) => {
    coreColumnsById.set(column.id, column);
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
    rows: currentRows,
    columns: currentCoreColumns,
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
    ...(options.capabilities ? { capabilities: options.capabilities } : {}),
    ...(options.isCellEditable ? { isCellEditable: options.isCellEditable } : {}),
  });

  currentRows = store.getState().rows;
  const initialOrder = store.getNavigationOrder();
  currentView = Object.freeze({
    rows: currentRows,
    columns: currentView.columns,
    rowIds: initialOrder.rowIds,
    columnIds: initialOrder.columnIds,
    version: 0,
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
    get rows() {
      return currentView.rows;
    },
    get columns() {
      return currentView.columns;
    },
    getCapabilities() {
      return store.getCapabilities();
    },
    getCellActivationMode() {
      return cellActivationMode;
    },
    isCellEditable(cell) {
      return store.isCellEditable(cell);
    },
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
    updateView(update) {
      const previousActiveCell = store.getState().activeCell;
      const nextRowsById = update.rows
        ? new Map(update.rows.map((row, index) => [options.getRowId(row, index), row] as const))
        : null;
      const nextColumnsById = update.columns
        ? new Map(update.columns.map((column) => [column.id, column] as const))
        : null;
      const focusedElement =
        typeof document === "undefined"
          ? null
          : document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
      const focusedCell = focusedElement ? focus.getCellForElement(focusedElement) : null;
      const nextCoreColumns = update.columns ? toCoreColumns(update.columns) : undefined;
      const result = store.updateView({
        ...(update.rows ? { rows: update.rows } : {}),
        ...(nextCoreColumns ? { columns: nextCoreColumns } : {}),
      });

      if (result.status !== "updated") {
        return result;
      }

      const nextRows = store.getState().rows;

      if (nextRowsById) {
        rowsById.clear();
        nextRowsById.forEach((row, rowId) => {
          rowsById.set(rowId, row);
        });
      }

      currentRows = nextRows;

      if (update.columns) {
        currentColumns = update.columns;
        currentCoreColumns = nextCoreColumns as readonly CoreGridColumn<TRow, TColumnId>[];
        columnsById.clear();
        coreColumnsById.clear();
        nextColumnsById?.forEach((column, columnId) => {
          columnsById.set(columnId, column);
        });
        currentCoreColumns.forEach((column) => {
          coreColumnsById.set(column.id, column);
        });
      }

      const order = store.getNavigationOrder();
      currentView = Object.freeze({
        rows: currentRows,
        columns: Object.freeze([...currentColumns]),
        rowIds: order.rowIds,
        columnIds: order.columnIds,
        version: result.version,
      });

      for (const listener of [...viewListeners]) {
        listener();
      }

      if (focusedCell) {
        const focusedStillValid =
          rowsById.has(focusedCell.rowId) && columnsById.has(focusedCell.columnId);
        const focusWasActive =
          previousActiveCell !== null && cellAddressesEqual(focusedCell, previousActiveCell);

        if (!focusedStillValid || (focusWasActive && result.selection !== "preserved")) {
          const nextActive = store.getState().activeCell;

          if (nextActive) {
            void focus.requestFocus(nextActive, "restore");
          } else {
            focus.focusFallback();
          }
        }
      }

      return result;
    },
    getView() {
      return currentView;
    },
    subscribeView(listener) {
      viewListeners.add(listener);

      return () => {
        viewListeners.delete(listener);
      };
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
    undo() {
      return store.undo().then((result) => {
        if (result.status === "undone") {
          emitGridAnnouncement(grid, { type: "history", action: "undo" });
        }

        return toHistoryResult(result);
      });
    },
    redo() {
      return store.redo().then((result) => {
        if (result.status === "redone") {
          emitGridAnnouncement(grid, { type: "history", action: "redo" });
        }

        return toHistoryResult(result);
      });
    },
    copySelection() {
      const result = store.copySelection();

      if (result.status === "copied") {
        const dimensions = clipboardDimensions(result.data);
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "copy",
          status: "success",
          ...dimensions,
        });
      } else {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "copy",
          status: "failure",
          reason:
            result.status === "codec-failed"
              ? "codec-failed"
              : result.status === "disabled"
                ? "disabled"
                : "no-selection",
        });
      }

      return toCopySelectionResult(result);
    },
    async cutSelection() {
      const planned = store.createCutPlan();

      if (planned.status !== "ready") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "cut",
          status: "failure",
          reason: planned.status === "not-editable" ? "not-editable" : planned.status,
        });

        if (planned.status === "not-editable") {
          return { status: "failed", reason: "not-editable", cells: planned.cells };
        }

        if (planned.status === "codec-failed") {
          return {
            status: "failed",
            reason: "codec-failed",
            cells: [planned.cell],
            error: planned.error,
          };
        }

        return { status: "failed", reason: planned.status };
      }

      const dimensions = clipboardDimensions(planned.plan.data);
      const result = await store.applyCut(planned.plan);

      if (result.status === "cut") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "cut",
          status: "success",
          ...dimensions,
          changes: result.changes.length,
        });

        return {
          status: "cut",
          text: planned.plan.text,
          ...dimensions,
          changes: result.changes.length,
        };
      }

      if (result.status === "unchanged") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "cut",
          status: "success",
          ...dimensions,
          changes: 0,
        });

        return {
          status: "unchanged",
          text: planned.plan.text,
          ...dimensions,
          changes: 0,
        };
      }

      if (result.status === "commit-failed") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "cut",
          status: "failure",
          reason: "commit-failed",
        });

        return {
          status: "failed",
          reason: "commit-failed",
          text: planned.plan.text,
          ...dimensions,
          error: result.error,
        };
      }

      if (result.status === "not-editable") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "cut",
          status: "failure",
          reason: "not-editable",
        });

        return {
          status: "failed",
          reason: "not-editable",
          text: planned.plan.text,
          ...dimensions,
          cells: result.cells,
        };
      }

      emitGridAnnouncement(grid, {
        type: "clipboard",
        operation: "cut",
        status: "failure",
        reason: result.status,
      });

      return {
        status: "failed",
        reason: result.status,
        text: planned.plan.text,
        ...dimensions,
      };
    },
    async pasteText(text, target) {
      const parsed = parseClipboardText(text);

      if (parsed.status === "invalid") {
        return failedPaste("parse-failed");
      }

      if (parsed.status === "too-large") {
        return failedPaste("too-large");
      }

      if (parsed.data.rows.length === 0) {
        return failedPaste("no-data");
      }

      const planned = target ? store.planPaste(parsed.data, target) : store.planPaste(parsed.data);

      if (planned.status !== "ready") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "paste",
          status: "failure",
          reason:
            planned.status === "not-editable"
              ? "not-editable"
              : planned.status === "codec-failed"
                ? "codec-failed"
                : planned.status,
        });

        if (planned.status === "not-editable") {
          return failedPaste("not-editable", undefined, planned.cells);
        }

        if (planned.status === "codec-failed") {
          return failedPaste("codec-failed", planned.error, [planned.cell]);
        }

        return failedPaste(planned.status);
      }

      const dimensions = clipboardDimensions(planned.plan.data);
      const result = await store.applyPaste(planned.plan);

      if (result.status === "pasted") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "paste",
          status: "success",
          ...dimensions,
          changes: result.changes.length,
        });

        return {
          status: "pasted",
          ...dimensions,
          changes: result.changes.length,
        };
      }

      if (result.status === "unchanged") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "paste",
          status: "success",
          ...dimensions,
          changes: 0,
        });

        return { status: "unchanged", ...dimensions, changes: 0 };
      }

      if (result.status === "validation-failed") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "paste",
          status: "failure",
          reason: "validation-failed",
        });

        return {
          status: "failed",
          reason: "validation-failed",
          errors: pasteValidationErrors(result.errors),
        };
      }

      if (result.status === "commit-failed") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "paste",
          status: "failure",
          reason: "commit-failed",
        });

        return { status: "failed", reason: "commit-failed", error: result.error };
      }

      if (result.status === "not-editable") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "paste",
          status: "failure",
          reason: "not-editable",
        });

        return failedPaste("not-editable", undefined, result.cells);
      }

      emitGridAnnouncement(grid, {
        type: "clipboard",
        operation: "paste",
        status: "failure",
        reason: result.status,
      });

      return failedPaste(result.status);
    },
    async clearSelectedCells() {
      const result = await store.clearSelectedCells();

      if (result.status === "cleared") {
        emitGridAnnouncement(grid, {
          type: "clear",
          status: "success",
          cells: result.changes.length,
        });
      } else if (result.status === "unchanged") {
        emitGridAnnouncement(grid, { type: "clear", status: "unchanged" });
      } else if (result.status === "commit-failed") {
        emitGridAnnouncement(grid, {
          type: "clear",
          status: "failure",
          reason: "commit-failed",
        });
      } else if (result.status === "not-editable") {
        emitGridAnnouncement(grid, {
          type: "clear",
          status: "failure",
          reason: "not-editable",
        });
      } else {
        emitGridAnnouncement(grid, {
          type: "clear",
          status: "failure",
          reason: result.status,
        });
      }

      return toClearCellsResult(result);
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
      viewListeners.clear();
      store.dispose();
      unregisterInternal(grid);

      for (const listener of [...disposeListeners]) {
        listener();
      }

      disposeListeners.clear();
    },
  };

  registerInternal(grid, {
    store,
    focus,
    rowsById,
    columnsById,
    ...(options.sizing?.autoFit ? { autoFit: options.sizing.autoFit } : {}),
    subscribeDispose(listener) {
      disposeListeners.add(listener);

      return () => {
        disposeListeners.delete(listener);
      };
    },
  });

  return Object.freeze(grid);
}
