import { useSyncExternalStore } from "react";
import { getInternal } from "./internal";
import type { DataGrid, DataGridHistoryState } from "./types";

/**
 * Granular history availability. Undo/redo execution is intentionally not
 * exposed here; the keyboard bridge and application commands use Core.
 */
export function useDataGridHistory<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridHistoryState {
  const store = getInternal(grid).store;

  return useSyncExternalStore(store.subscribeHistory, store.getHistoryState, store.getHistoryState);
}
