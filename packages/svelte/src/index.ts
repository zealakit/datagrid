/**
 * Svelte 5 adapter for Zealakit Data Grid: rune readers, actions, composable
 * Base components, prebuilt <DataGrid>, and shared helpers.
 */
export { createDataGrid } from "./create-data-grid.js";
export {
  dataGridCell,
  dataGridEditing,
  dataGridRange,
  dataGridState,
  dataGridView,
} from "./readers.js";
export type { DataGridCellReader, Reader } from "./readers.js";
export {
  dataGridAnnouncements,
  dataGridClipboard,
  dataGridColumnIds,
  dataGridExport,
  dataGridHistory,
  dataGridLayoutState,
  dataGridModule,
  dataGridRowIds,
  dataGridSelection,
  dataGridSizing,
} from "./readers-extra.js";
export { dataGridCellAction, dataGridContainer } from "./actions.js";
export type { DataGridCellActionParams, DataGridContainerActionParams } from "./actions.js";
export { getDataGridEditorBindings } from "./editor.js";
export type { DataGridEditorBindings } from "./editor.js";
export { getDataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
export type { DataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";

export { default as Grid } from "./components/Grid.svelte";
export { default as GridHeader } from "./components/GridHeader.svelte";
export { default as GridHeaderRow } from "./components/GridHeaderRow.svelte";
export { default as GridBody } from "./components/GridBody.svelte";
export { default as GridRow } from "./components/GridRow.svelte";
export { default as GridCell } from "./components/GridCell.svelte";
export { default as GridColumnHeader } from "./components/GridColumnHeader.svelte";
export { default as GridSelectableColumnHeader } from "./components/GridSelectableColumnHeader.svelte";
export { default as GridRowHeader } from "./components/GridRowHeader.svelte";
export { default as GridCornerHeader } from "./components/GridCornerHeader.svelte";
export { default as GridColumnResizeHandle } from "./components/GridColumnResizeHandle.svelte";
export { default as GridRowResizeHandle } from "./components/GridRowResizeHandle.svelte";
export { default as DataGridEditor } from "./components/DataGridEditor.svelte";
export { default as DataGrid } from "./components/DataGrid.svelte";
export type { SvelteDataGridColumn } from "./types.js";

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
