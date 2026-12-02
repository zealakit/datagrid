import { createDataGrid as createDataGridRuntime } from "@zealakit/datagrid-dom/grid/create-data-grid";
import type { DataGrid, DataGridOptions } from "@zealakit/datagrid-dom/types/index";

/**
 * Creates one adapter-owned grid instance (the framework-free runtime shared by every adapter).
 * Create it once, outside component setup: there is no provider and no store creation per render.
 */
export function createDataGrid<TRow, TRowId, TColumnId>(
  options: DataGridOptions<TRow, TRowId, TColumnId>,
): DataGrid<TRow, TRowId, TColumnId> {
  return createDataGridRuntime(options);
}
