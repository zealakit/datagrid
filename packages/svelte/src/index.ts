/**
 * Svelte 5 adapter for Zealakit Data Grid. The grid instance is the framework-free runtime shared with
 * the other adapters; this package adds rune-friendly readers (`createSubscriber`), actions that apply
 * accessibility attributes, focus registration and interactions, and editor bindings.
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
export { dataGridCellAction, dataGridContainer } from "./actions.js";
export type { DataGridCellActionParams, DataGridContainerActionParams } from "./actions.js";
export { getDataGridEditorBindings } from "./editor.js";
export type { DataGridEditorBindings } from "./editor.js";
export { getDataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
export type { DataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
export type * from "@zealakit/datagrid-dom/types/index";
export { fromTanStackTable } from "@zealakit/datagrid-dom/tanstack/bind";
export type {
  TanStackGridBinding,
  TanStackGridOptions,
  TanStackTableLike,
} from "@zealakit/datagrid-dom/tanstack/bind";
