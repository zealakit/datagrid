import { useSyncExternalStore } from "react";
import type { DataGrid, DataGridLoadingState, DataGridPendingWrite } from "../types/index.js";

const NO_LOADING: DataGridLoadingState = Object.freeze({ blocks: new Map() });
const NO_WRITES: readonly never[] = Object.freeze([]);
const noopSubscribe = (): (() => void) => () => {};

/** Block loading/error state of a grid created with `dataSource` (always idle otherwise). */
export function useDataGridLoading<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridLoadingState {
  const server = grid.server;

  return useSyncExternalStore(
    server ? server.subscribeLoading : noopSubscribe,
    server ? server.getLoadingState : () => NO_LOADING,
    server ? server.getLoadingState : () => NO_LOADING,
  );
}

/** Writes sent to the server and not yet confirmed, for "saving…" indicators. */
export function useDataGridPendingWrites<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): readonly DataGridPendingWrite<TRowId, TColumnId>[] {
  const server = grid.server;

  return useSyncExternalStore(
    server ? server.subscribePendingWrites : noopSubscribe,
    server ? server.getPendingWrites : () => NO_WRITES,
    server ? server.getPendingWrites : () => NO_WRITES,
  );
}
