/**
 * Vue adapter for Zealakit Data Grid. Exposes Hooks/Composables, Base Components,
 * Prebuilt <DataGrid>, and shared utilities over @zealakit/datagrid-dom & @zealakit/ui-engine.
 */
export { createDataGrid } from "./create-data-grid.js";
export { getDataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
export type { DataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
export {
  useDataGridCell,
  useDataGridContainer,
  useDataGridEditing,
  useDataGridKeyboard,
  useDataGridRange,
  useDataGridState,
  useDataGridView,
} from "./composables.js";
export type { DataGridCellBinding } from "./composables.js";
export {
  useDataGridAnnouncements,
  useDataGridClipboard,
  useDataGridColumnIds,
  useDataGridColumnSize,
  useDataGridExport,
  useDataGridHistory,
  useDataGridLayoutState,
  useDataGridModule,
  useDataGridRowIds,
  useDataGridRowSize,
  useDataGridSelection,
  useDataGridSizing,
} from "./composables-extra.js";
export { DataGridEditor, Grid, GridCell, GridRow } from "./components.js";
export {
  GridBody,
  GridColumnHeader,
  GridColumnResizeHandle,
  GridCornerHeader,
  GridHeader,
  GridHeaderRow,
  GridRowHeader,
  GridRowResizeHandle,
  GridSelectableColumnHeader,
} from "./components-extra.js";
export { DataGrid } from "./data-grid.js";
export type { VueDataGridColumn } from "./data-grid.js";
export { useStoreRef } from "./use-store.js";
export {
  dataGridMessagesEn,
  dataGridMessagesVi,
  dataGridMessagesZhCN,
  resolveDataGridMessages,
} from "@zealakit/datagrid-dom/shared/messages";
export type { DataGridMessages } from "@zealakit/datagrid-dom/shared/messages";
export {
  isDataGridError,
  isDataGridNoop,
  isDataGridSuccess,
} from "@zealakit/datagrid-dom/shared/results";
export type { DataGridErrorInfo } from "@zealakit/datagrid-dom/shared/results";
export {
  downloadText,
  exportDataGridCsv,
  getDataGridExportMatrix,
  importDataGridCsv,
} from "@zealakit/datagrid-dom/shared/export-csv";
export {
  getDataGridLayoutState,
  setDataGridLayoutState,
} from "@zealakit/datagrid-dom/shared/layout-state";
export {
  between,
  compareBy,
  compareDate,
  compareNumber,
  compareText,
  equals,
  flattenSubRows,
  inSet,
  includesText,
  isEmpty,
  isNotEmpty,
  notEquals,
  regex,
  startsWith,
} from "@zealakit/datagrid-dom/shared/row-model-functions";
export type * from "@zealakit/datagrid-dom/types/index";
export { fromTanStackTable } from "@zealakit/datagrid-dom/tanstack/bind";
export type {
  TanStackGridBinding,
  TanStackGridOptions,
  TanStackTableLike,
} from "@zealakit/datagrid-dom/tanstack/bind";
