import type { CellAddress, GridAbortSignal } from "../foundation/index.js";
import type { FilterModel, SortingModel } from "../row-model/index.js";

/** One block request. `end` is exclusive. The `signal` aborts when the model changes or the grid is disposed. */
export type DataSourceRequest<TColumnId> = {
  readonly start: number;
  readonly end: number;
  readonly sorting: SortingModel<TColumnId>;
  readonly filters: FilterModel<TColumnId>;
  readonly signal: GridAbortSignal;
};

export type DataSourceResponse<TRow> = {
  readonly rows: readonly TRow[];
  /** The total row count when known; `"unknown"` (or omitted) keeps infinite mode going. */
  readonly rowCount?: number | "unknown";
};

/** The only thing Core calls. The application owns fetching, caching libraries and transport. */
export type DataSource<TRow, TColumnId> = {
  getRows(request: DataSourceRequest<TColumnId>): Promise<DataSourceResponse<TRow>>;
};

export type DataSourceModel<TColumnId> = {
  readonly sorting: SortingModel<TColumnId>;
  readonly filters: FilterModel<TColumnId>;
};

export type DataSourceBlockStatus = "loading" | "error";

export type DataSourceLoadingState = {
  /** Blocks that are not simply loaded: in flight (`loading`) or failed (`error`). */
  readonly blocks: ReadonlyMap<number, DataSourceBlockStatus>;
  /** The most recent block error, cleared when that block loads. */
  readonly error?: unknown;
};

/** Identity of a row that has not loaded yet. Interned per index, so IDs compare with `Object.is`. */
export type PlaceholderRowId = {
  readonly kind: "placeholder";
  readonly index: number;
};

export type DataSourceOptions<TRow, TRowId, TColumnId> = {
  readonly dataSource: DataSource<TRow, TColumnId>;
  /** Identity of loaded rows (`index` is the row's position in the whole result). */
  readonly getRowId: (row: TRow, index: number) => TRowId;
  /** Known total, or `"unknown"` for infinite mode. Defaults to `"unknown"`. */
  readonly rowCount?: number | "unknown";
  /** Rows per request. Defaults to 100. */
  readonly blockSize?: number;
  /** Loaded blocks kept before least-recently-used ones are dropped. Defaults to 50. */
  readonly maxBlocksInCache?: number;
  /** Row position (in the whole result) whose block must never be evicted (active/editing cell). */
  readonly getProtectedIndex?: () => number | null;
  /** Called after rows or loading state changed. */
  readonly onChange?: () => void;
};

export type DataSourceController<TRow, TRowId, TColumnId> = {
  /** Every position as a loaded row or an interned placeholder row. Stable until something changes. */
  getRows(): readonly TRow[];
  /** Real IDs for loaded rows, `PlaceholderRowId`s for placeholders. */
  getRowId(row: TRow, index: number): TRowId | PlaceholderRowId;
  isPlaceholderRow(row: unknown): boolean;
  isPlaceholderId(id: unknown): id is PlaceholderRowId;
  /** Known total, the finalized length, or `"unknown"` while an infinite result keeps growing. */
  getRowCount(): number | "unknown";
  /** Position of a loaded row, or `-1`. */
  indexOfRow(rowId: TRowId): number;
  setModel(model: DataSourceModel<TColumnId>): void;
  /** Requests every block that overlaps `[start, end)` and is not loaded, loading or failed. */
  ensureRange(start: number, end: number): void;
  getLoadingState(): DataSourceLoadingState;
  subscribeLoading(listener: () => void): () => void;
  retryBlock(blockIndex: number): void;
  /** `purge` drops every block (placeholders again); otherwise loaded blocks refetch in place. */
  refresh(options?: { readonly purge?: boolean }): void;
  /** Refetches the blocks that hold these rows; resolves when they settled. */
  refetchRows(rowIds: readonly TRowId[]): Promise<void>;
  /** Replaces a loaded row in the cache (for example after a confirmed write). */
  replaceRow(rowId: TRowId, update: (row: TRow) => TRow): boolean;
  /** Number of loaded blocks (for tests and diagnostics). */
  getLoadedBlocks(): readonly number[];
  dispose(): void;
};

export type PendingWrite<TRowId, TColumnId> = {
  readonly id: number;
  readonly cells: readonly CellAddress<TRowId, TColumnId>[];
};

export type PendingWrites<TRowId, TColumnId> = {
  /** Registers an in-flight write; `overlay` values are shown instead of the loaded ones until settled. */
  begin(
    entries: readonly { readonly cell: CellAddress<TRowId, TColumnId>; readonly value: unknown }[],
    options?: { readonly overlay?: boolean },
  ): number;
  /** Ends a write (success or failure) and returns the cells whose displayed value changed. */
  settle(id: number): readonly CellAddress<TRowId, TColumnId>[];
  /** The overlay value for a cell, if one is pending. */
  getOverlay(cell: CellAddress<TRowId, TColumnId>): { readonly value: unknown } | undefined;
  hasOverlay(): boolean;
  list(): readonly PendingWrite<TRowId, TColumnId>[];
  subscribe(listener: () => void): () => void;
};
