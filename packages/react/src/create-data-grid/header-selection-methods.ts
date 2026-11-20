import type { GridStore } from "@zealakit/datagrid-core/grid";
import type { DataGrid } from "../types/index.js";

export function createHeaderSelectionMethods<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
): Pick<
  DataGrid<TRow, TRowId, TColumnId>,
  | "getHeaderConfig"
  | "getRowHeaderLabel"
  | "getColumnHeaderLabel"
  | "selectRow"
  | "selectRows"
  | "selectColumn"
  | "selectColumns"
  | "selectAll"
  | "isRowSelected"
  | "isColumnSelected"
  | "isAllSelected"
  | "subscribeRowSelection"
  | "subscribeColumnSelection"
> {
  return {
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
  };
}
