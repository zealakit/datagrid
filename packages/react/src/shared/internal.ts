import type { GridStore } from "@zealakit/datagrid-core/grid";
import type { FocusManager } from "./focus-manager.js";
import type { DataGrid, DataGridAutoFitOptions, DataGridColumn } from "../types/index.js";

/**
 * Internal runtime association for a public DataGrid. This keeps the private
 * Core store out of the adapter's public type surface.
 */
export type InternalGrid<TRow, TRowId, TColumnId> = {
  readonly store: GridStore<TRow, TRowId, TColumnId>;
  readonly focus: FocusManager<TRowId, TColumnId>;
  readonly rowsById: ReadonlyMap<TRowId, TRow>;
  readonly columnsById: ReadonlyMap<TColumnId, DataGridColumn<TRow, TRowId, TColumnId>>;
  readonly autoFit?: DataGridAutoFitOptions<TRow, TRowId, TColumnId>;
  readonly subscribeDispose: (listener: () => void) => () => void;
};

const internals = new WeakMap<object, unknown>();

export function registerInternal<TRow, TRowId, TColumnId>(
  grid: object,
  internal: InternalGrid<TRow, TRowId, TColumnId>,
): void {
  internals.set(grid, internal);
}

export function unregisterInternal(grid: object): void {
  internals.delete(grid);
}

export function getInternal<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): InternalGrid<TRow, TRowId, TColumnId> {
  const internal = internals.get(grid);

  if (!internal) {
    throw new Error("DataGrid instance is not registered or has already been disposed.");
  }

  return internal as InternalGrid<TRow, TRowId, TColumnId>;
}
