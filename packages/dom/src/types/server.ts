import type { DataGridCellAddress, DataGridCellValue } from "./editing.js";
import type { DataGridFilterModel, DataGridSortingModel } from "./row-model.js";

/** One block request. `end` is exclusive. Aborts when the model changes or the grid is disposed. */
export type DataGridDataSourceRequest<TColumnId> = {
  readonly start: number;
  readonly end: number;
  readonly sorting: DataGridSortingModel<TColumnId>;
  readonly filters: DataGridFilterModel<TColumnId>;
  /** Pass it to `fetch` to cancel stale requests. */
  readonly signal: AbortSignal;
};

export type DataGridDataSourceResponse<TRow> = {
  readonly rows: readonly TRow[];
  /** The total when known; `"unknown"` (or omitted) keeps an infinite result going. */
  readonly rowCount?: number | "unknown";
};

/** Everything the grid asks of the application: rows for a window, sorted and filtered by the server. */
export type DataGridDataSource<TRow, TColumnId> = {
  getRows(request: DataGridDataSourceRequest<TColumnId>): Promise<DataGridDataSourceResponse<TRow>>;
};

/** Identity of a row that has not loaded yet (the only identity a placeholder has is its position). */
export type DataGridPlaceholderRowId = {
  readonly kind: "placeholder";
  readonly index: number;
};

export type DataGridLoadingState = {
  /** Blocks in flight (`loading`) or failed (`error`); loaded blocks are absent. */
  readonly blocks: ReadonlyMap<number, "loading" | "error">;
  /** The most recent block error, cleared once the failed block loads. */
  readonly error?: unknown;
};

export type DataGridPendingWrite<TRowId, TColumnId> = {
  readonly id: number;
  readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
};

export type DataGridWriteError<TRowId, TColumnId> = {
  readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
  readonly error: unknown;
};

/** Options of `createDataGrid` that switch the grid to server-side rows. */
export type DataGridServerOptions<TRow, TRowId, TColumnId> = {
  /**
   * Rows come from here in blocks. Install `sorting({ manual: true })` and `filtering({ manual: true })`
   * so their models are sent in each request. `rows` is ignored.
   */
  readonly dataSource: DataGridDataSource<TRow, TColumnId>;
  /** Known total, or `"unknown"` for infinite mode (default). */
  readonly rowCount?: number | "unknown";
  /** Rows per request. Defaults to 100. */
  readonly blockSize?: number;
  /** Loaded blocks kept before the least recently used ones are dropped. Defaults to 50. */
  readonly maxBlocksInCache?: number;
  /**
   * `"optimistic"` shows written values at once (a per-cell overlay) while the server call is in
   * flight; a rejected write drops the overlay and calls `onWriteError`. Defaults to `"confirmed"`.
   */
  readonly writes?: "optimistic" | "confirmed";
  readonly onWriteError?: (error: DataGridWriteError<TRowId, TColumnId>) => void;
  /**
   * Builds the updated row after a confirmed write so the cache can be patched without a refetch.
   * Without it the affected blocks are refetched.
   */
  readonly applyCellChange?: (row: TRow, columnId: TColumnId, value: DataGridCellValue) => TRow;
};

export type DataGridServerApi<TRowId, TColumnId> = {
  /** Requests every block overlapping `[start, end)` that is not loaded, loading or failed. */
  ensureRange(start: number, end: number): void;
  getLoadingState(): DataGridLoadingState;
  subscribeLoading(listener: () => void): () => void;
  retryBlock(blockIndex: number): void;
  /** `purge` drops every block (placeholders again); otherwise loaded blocks refetch in place. */
  refresh(options?: { readonly purge?: boolean }): void;
  /** Known total, the finalized length, or `"unknown"` while an infinite result still grows. */
  getRowCount(): number | "unknown";
  /** True for the ID of a row that has not loaded. */
  isPlaceholder(rowId: unknown): boolean;
  /** Writes sent to the server and not yet settled (for "saving…" indicators). */
  getPendingWrites(): readonly DataGridPendingWrite<TRowId, TColumnId>[];
  subscribePendingWrites(listener: () => void): () => void;
};
