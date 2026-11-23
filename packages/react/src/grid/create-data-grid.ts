import { createDataGrid as createDataGridRuntime } from "@zealakit/datagrid-dom/grid/create-data-grid";
import type { DataGrid, DataGridOptions } from "../types/index.js";

/**
 * Creates one adapter-owned grid instance. The implementation is the framework-free runtime shared by
 * every adapter; this wrapper only keeps the React package's declaration self-contained.
 */
export function createDataGrid<TRow, TRowId, TColumnId>(
  options: DataGridOptions<TRow, TRowId, TColumnId>,
): DataGrid<TRow, TRowId, TColumnId> {
  return createDataGridRuntime(options);
}
