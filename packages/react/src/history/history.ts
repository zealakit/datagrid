import { useSyncExternalStore } from "react";
import { getInternal } from "../shared/internal.js";
import type { DataGrid, DataGridHistoryState } from "../types/index.js";

/**
 * Granular history availability. Execution lives on the `DataGrid` instance
 * (`grid.undo()` / `grid.redo()`) so toolbar commands and the keyboard bridge
 * share one path; this hook stays state-only.
 */
export function useDataGridHistory<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridHistoryState {
  const store = getInternal(grid).store;

  return useSyncExternalStore(store.subscribeHistory, store.getHistoryState, store.getHistoryState);
}
