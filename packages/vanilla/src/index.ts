/**
 * Vanilla DOM adapter for Zealakit Data Grid (Zealagrid).
 */
export {
  announceDataGrid,
  attachDataGridCell,
  attachDataGridContainer,
  attachDataGridEditor,
  createDataGrid,
} from "./attach.js";
export type {
  AttachDataGridCellOptions,
  AttachDataGridContainerOptions,
  Cleanup,
} from "./attach.js";
export { getDataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
export type { CellSnapshot, DataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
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
