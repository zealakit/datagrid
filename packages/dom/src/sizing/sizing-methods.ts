import type { GridStore } from "@zealakit/datagrid-core/grid";
import type { DataGrid } from "../types/index.js";

export function createSizingMethods<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
): Pick<
  DataGrid<TRow, TRowId, TColumnId>,
  | "getSizingState"
  | "getColumnWidth"
  | "getRowHeight"
  | "getColumnSize"
  | "getRowSize"
  | "startColumnResize"
  | "updateColumnResize"
  | "commitColumnResize"
  | "cancelColumnResize"
  | "startRowResize"
  | "updateRowResize"
  | "commitRowResize"
  | "cancelRowResize"
  | "setColumnWidth"
  | "setContainerWidth"
  | "setRowHeight"
  | "resetColumnWidth"
  | "resetRowHeight"
  | "subscribeSizing"
  | "subscribeColumnSize"
  | "subscribeRowSize"
> {
  return {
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
    setContainerWidth(width) {
      return store.setContainerWidth(width);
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
  };
}
