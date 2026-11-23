import type { GridAbortSignal } from "../foundation/index.js";
import type {
  DataSourceBlockStatus,
  DataSourceController,
  DataSourceLoadingState,
  DataSourceModel,
  DataSourceOptions,
  PlaceholderRowId,
} from "./types.js";

// Core is DOM-free; the runtime object is the platform AbortController (see foundation/abort.ts).
type AbortHandle = {
  readonly signal: GridAbortSignal;
  abort(reason?: unknown): void;
};
declare const AbortController: new () => AbortHandle;

const DEFAULT_BLOCK_SIZE = 100;
const DEFAULT_MAX_BLOCKS = 50;

type Block<TRow> = {
  status: "loaded" | "loading" | "error";
  rows: readonly TRow[] | null;
  controller: AbortHandle | null;
  requestId: number;
  lastUsed: number;
  error?: unknown;
};

function modelKeyOf(model: unknown): string {
  return JSON.stringify(model, (_key, value) => (value === undefined ? null : value));
}

/**
 * Block cache over an application `DataSource`: LRU eviction (never the block of the protected
 * row), stale-response guards (a model change aborts in-flight requests and out-of-order responses
 * are dropped), interned placeholder rows for unloaded positions, finite and infinite row counts,
 * and refetch for rows whose data changed. Framework- and DOM-free; no fetching library is used.
 */
export function createDataSourceController<TRow, TRowId, TColumnId>(
  options: DataSourceOptions<TRow, TRowId, TColumnId>,
): DataSourceController<TRow, TRowId, TColumnId> {
  const blockSize = Math.max(1, Math.floor(options.blockSize ?? DEFAULT_BLOCK_SIZE));
  const maxBlocks = Math.max(1, Math.floor(options.maxBlocksInCache ?? DEFAULT_MAX_BLOCKS));
  const initialTotal: number | "unknown" =
    typeof options.rowCount === "number" ? Math.max(0, Math.floor(options.rowCount)) : "unknown";
  const blocks = new Map<number, Block<TRow>>();
  const placeholderIds = new Map<number, PlaceholderRowId>();
  const placeholderRows: TRow[] = [];
  const placeholderRowIds = new WeakMap<object, PlaceholderRowId>();
  const placeholderIdSet = new WeakSet<object>();
  const loadingListeners = new Set<() => void>();

  let model: DataSourceModel<TColumnId> = { sorting: [], filters: { columns: [] } as never };
  let modelKey: string | null = null;
  let generation = 0;
  let requestCounter = 0;
  let clock = 0;
  let total: number | "unknown" = initialTotal;
  let lastError: unknown;
  let hasError = false;
  let lastRange: { start: number; end: number } = { start: 0, end: blockSize };
  let rowsCache: readonly TRow[] | null = null;
  let loadingCache: DataSourceLoadingState | null = null;
  let indexCache: Map<TRowId, number> | null = null;
  let disposed = false;

  function placeholderId(index: number): PlaceholderRowId {
    let id = placeholderIds.get(index);

    if (!id) {
      id = Object.freeze({ kind: "placeholder" as const, index });
      placeholderIds.set(index, id);
      placeholderIdSet.add(id);
    }

    return id;
  }

  function placeholderRow(index: number): TRow {
    let row = placeholderRows[index];

    if (row === undefined) {
      const created = Object.freeze({ placeholder: index });

      placeholderRowIds.set(created, placeholderId(index));
      row = created as unknown as TRow;
      placeholderRows[index] = row;
    }

    return row;
  }

  function maxLoadedEnd(): number {
    let end = 0;

    for (const [index, block] of blocks) {
      if (block.rows) {
        end = Math.max(end, index * blockSize + block.rows.length);
      }
    }

    return end;
  }

  function length(): number {
    return typeof total === "number" ? total : Math.max(blockSize, maxLoadedEnd() + blockSize);
  }

  /** `rowsChanged: false` is for loading/error status only: the composed rows are identical. */
  function emit(rowsChanged = true): void {
    loadingCache = null;

    if (rowsChanged) {
      rowsCache = null;
      indexCache = null;
    }

    if (disposed) {
      return;
    }

    if (rowsChanged) {
      options.onChange?.();
    }

    for (const listener of [...loadingListeners]) {
      listener();
    }
  }

  function protectedBlock(): number | null {
    const index = options.getProtectedIndex?.();

    return index === null || index === undefined || index < 0
      ? null
      : Math.floor(index / blockSize);
  }

  function evict(): void {
    const keep = protectedBlock();

    while (true) {
      const loaded = [...blocks].filter(([, block]) => block.status === "loaded");

      if (loaded.length <= maxBlocks) {
        return;
      }

      const victim = loaded
        .filter(([index]) => index !== keep)
        .sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0];

      if (!victim) {
        return;
      }

      blocks.delete(victim[0]);
    }
  }

  function abortAll(): void {
    for (const block of blocks.values()) {
      block.controller?.abort();
    }
  }

  function applyTotal(next: number): void {
    total = Math.max(0, Math.floor(next));

    // Blocks that start beyond the final length are meaningless now.
    for (const [index, block] of [...blocks]) {
      if (index * blockSize >= total) {
        block.controller?.abort();
        blocks.delete(index);
      }
    }
  }

  function startLoad(blockIndex: number, refreshing: boolean): Promise<void> {
    const existing = blocks.get(blockIndex);

    existing?.controller?.abort();

    const controller = new AbortController();
    const requestId = ++requestCounter;
    const requestGeneration = generation;
    const start = blockIndex * blockSize;
    const end = typeof total === "number" ? Math.min(total, start + blockSize) : start + blockSize;
    const block: Block<TRow> =
      refreshing && existing?.rows
        ? { ...existing, controller, requestId, status: "loaded" }
        : {
            status: "loading",
            rows: null,
            controller,
            requestId,
            lastUsed: ++clock,
          };

    blocks.set(blockIndex, block);

    const current = (): boolean =>
      !disposed &&
      !controller.signal.aborted &&
      requestGeneration === generation &&
      blocks.get(blockIndex)?.requestId === requestId;

    const fail = (error: unknown): void => {
      if (!current()) {
        return;
      }

      hasError = true;
      lastError = error;

      if (refreshing && block.rows) {
        blocks.set(blockIndex, { ...block, controller: null });
      } else {
        blocks.set(blockIndex, {
          status: "error",
          rows: null,
          controller: null,
          requestId,
          lastUsed: block.lastUsed,
          error,
        });
      }

      emit(false);
    };

    let pending: Promise<void>;

    try {
      pending = options.dataSource
        .getRows({
          start,
          end,
          sorting: model.sorting,
          filters: model.filters,
          signal: controller.signal,
        })
        .then((response) => {
          if (!current()) {
            return;
          }

          const rows = response.rows.slice(0, blockSize);

          blocks.set(blockIndex, {
            status: "loaded",
            rows,
            controller: null,
            requestId,
            lastUsed: ++clock,
          });

          if (typeof response.rowCount === "number") {
            applyTotal(response.rowCount);
          } else if (typeof total !== "number" && rows.length < blockSize) {
            // A short block ends an infinite result.
            applyTotal(start + rows.length);
          }

          if (hasError && [...blocks.values()].every((entry) => entry.status !== "error")) {
            hasError = false;
            lastError = undefined;
          }

          evict();
          emit();
        }, fail);
    } catch (error) {
      fail(error);
      pending = Promise.resolve();
    }

    if (!refreshing) {
      emit(false);
    }

    return pending.then(
      () => undefined,
      () => undefined,
    );
  }

  function ensureRange(start: number, end: number): void {
    if (disposed) {
      return;
    }

    const limit = length();
    const from = Math.max(0, Math.floor(start));
    const to = Math.min(limit, Math.max(from + 1, Math.ceil(end)));

    lastRange = { start: from, end: to };

    if (from >= limit) {
      return;
    }

    for (
      let blockIndex = Math.floor(from / blockSize);
      blockIndex <= Math.floor((to - 1) / blockSize);
      blockIndex += 1
    ) {
      const block = blocks.get(blockIndex);

      if (!block) {
        void startLoad(blockIndex, false);
      } else if (block.status === "loaded") {
        block.lastUsed = ++clock;
      }
    }
  }

  function reset(): void {
    generation += 1;
    abortAll();
    blocks.clear();
    total = initialTotal;
    hasError = false;
    lastError = undefined;
    emit();
    ensureRange(lastRange.start, lastRange.end);
  }

  function indexMap(): Map<TRowId, number> {
    if (indexCache) {
      return indexCache;
    }

    const map = new Map<TRowId, number>();

    for (const [blockIndex, block] of blocks) {
      block.rows?.forEach((row, offset) => {
        const index = blockIndex * blockSize + offset;

        map.set(options.getRowId(row, index), index);
      });
    }

    indexCache = map;

    return map;
  }

  return {
    getRows() {
      if (rowsCache) {
        return rowsCache;
      }

      const rows: TRow[] = new Array(length());

      for (let index = 0; index < rows.length; index += 1) {
        rows[index] = placeholderRow(index);
      }

      for (const [blockIndex, block] of blocks) {
        block.rows?.forEach((row, offset) => {
          const index = blockIndex * blockSize + offset;

          if (index < rows.length) {
            rows[index] = row;
          }
        });
      }

      rowsCache = Object.freeze(rows);

      return rowsCache;
    },
    getRowId(row, index) {
      const placeholder =
        typeof row === "object" && row !== null ? placeholderRowIds.get(row) : undefined;

      return placeholder ?? options.getRowId(row, index);
    },
    isPlaceholderRow: (row) =>
      typeof row === "object" && row !== null && placeholderRowIds.has(row),
    isPlaceholderId: (id): id is PlaceholderRowId =>
      typeof id === "object" && id !== null && placeholderIdSet.has(id),
    getRowCount: () => total,
    indexOfRow: (rowId) => indexMap().get(rowId) ?? -1,
    setModel(next) {
      const key = modelKeyOf(next);

      model = next;

      if (key === modelKey) {
        return;
      }

      const first = modelKey === null;

      modelKey = key;

      if (!first) {
        reset();
      }
    },
    ensureRange,
    getLoadingState() {
      if (loadingCache) {
        return loadingCache;
      }

      const statuses = new Map<number, DataSourceBlockStatus>();

      for (const [index, block] of blocks) {
        if (block.status !== "loaded") {
          statuses.set(index, block.status);
        }
      }

      loadingCache = Object.freeze({
        blocks: statuses,
        ...(hasError ? { error: lastError } : {}),
      });

      return loadingCache;
    },
    subscribeLoading(listener) {
      loadingListeners.add(listener);

      return () => {
        loadingListeners.delete(listener);
      };
    },
    retryBlock(blockIndex) {
      if (blocks.get(blockIndex)?.status === "error") {
        blocks.delete(blockIndex);
        void startLoad(blockIndex, false);
      }
    },
    refresh(refreshOptions) {
      if (refreshOptions?.purge) {
        reset();

        return;
      }

      for (const [blockIndex, block] of [...blocks]) {
        if (block.status === "loaded") {
          void startLoad(blockIndex, true);
        } else if (block.status === "error") {
          blocks.delete(blockIndex);
          void startLoad(blockIndex, false);
        }
      }
    },
    refetchRows(rowIds) {
      const map = indexMap();
      const affected = new Set<number>();

      for (const rowId of rowIds) {
        const index = map.get(rowId);

        if (index !== undefined) {
          affected.add(Math.floor(index / blockSize));
        }
      }

      return Promise.all([...affected].map((blockIndex) => startLoad(blockIndex, true))).then(
        () => undefined,
      );
    },
    replaceRow(rowId, update) {
      const index = indexMap().get(rowId);

      if (index === undefined) {
        return false;
      }

      const blockIndex = Math.floor(index / blockSize);
      const block = blocks.get(blockIndex);

      if (!block?.rows) {
        return false;
      }

      const rows = [...block.rows];
      const offset = index - blockIndex * blockSize;

      rows[offset] = update(rows[offset] as TRow);
      blocks.set(blockIndex, { ...block, rows });
      emit();

      return true;
    },
    getLoadedBlocks: () =>
      [...blocks]
        .filter(([, block]) => block.status === "loaded")
        .map(([index]) => index)
        .sort((a, b) => a - b),
    dispose() {
      disposed = true;
      abortAll();
      blocks.clear();
      loadingListeners.clear();
    },
  };
}
