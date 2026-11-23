/**
 * Vue adapter for Zealakit Data Grid. The grid instance is the framework-free runtime shared with
 * the other adapters; this package adds Vue reactivity (readonly refs over the store), attribute
 * helpers and slot-based Base components.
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
export { DataGridEditor, Grid, GridCell, GridRow } from "./components.js";
export { useStoreRef } from "./use-store.js";
export type * from "@zealakit/datagrid-dom/types/index";
export { fromTanStackTable } from "@zealakit/datagrid-dom/tanstack/bind";
export type {
  TanStackGridBinding,
  TanStackGridOptions,
  TanStackTableLike,
} from "@zealakit/datagrid-dom/tanstack/bind";
