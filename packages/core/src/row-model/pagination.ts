import type { GridModule } from "../modules/index.js";

export type PaginationModel = {
  readonly pageIndex: number;
  readonly pageSize: number;
};

export type PaginationState = PaginationModel & {
  /** At least 1, even for an empty grid. */
  readonly pageCount: number;
  /** Rows across all pages (after filtering / tree flattening). */
  readonly rowCount: number;
  readonly canPreviousPage: boolean;
  readonly canNextPage: boolean;
};

export type PaginationApi = {
  setPageIndex(pageIndex: number): void;
  /** Keeps the first visible row on screen where possible. */
  setPageSize(pageSize: number): void;
  nextPage(): void;
  previousPage(): void;
  getPageCount(): number;
  getPaginationState(): PaginationState;
  /** Manual mode only: the total number of rows the server holds. */
  setRowCount(rowCount: number): void;
};

export type PaginationOptions = {
  readonly initial?: Partial<PaginationModel>;
  /**
   * The app (or server) supplies the current page of rows. Core stores the model and derives
   * `pageCount` from `rowCount` instead of slicing.
   */
  readonly manual?: boolean;
  /** Total rows in manual mode. */
  readonly rowCount?: number;
};

export type PaginationRangeItem = number | "ellipsis";

export type PaginationRangeOptions = {
  /** Number of sibling pages shown on each side of the current page. Defaults to `1`. */
  readonly siblingCount?: number;
  /** Number of boundary pages pinned at the start and end. Defaults to `1`. */
  readonly boundaryCount?: number;
};

export type PaginationSnapshot = {
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
  /** 0-based inclusive start index for client-side slicing (`0` when empty). */
  readonly startIndex: number;
  /** 0-based exclusive end index for client-side slicing (`0` when empty). */
  readonly endIndex: number;
  readonly canPrev: boolean;
  readonly canNext: boolean;
  readonly pageRange: readonly PaginationRangeItem[];
};

export const PAGINATION_MODULE_NAME = "pagination";

const DEFAULT_PAGE_SIZE = 25;
const MAX_RANGE_COUNT = 100;

function positiveInt(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 1
    ? Math.floor(value)
    : fallback;
}

function nonNegativeInt(value: number | undefined, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : fallback;
}

/**
 * Computes a compact 1-based page list with `"ellipsis"` markers between gaps.
 * A single skipped page is rendered directly instead of an ellipsis.
 */
export function getPaginationRange(
  page: number,
  totalPages: number,
  options: PaginationRangeOptions = {},
): readonly PaginationRangeItem[] {
  const count = positiveInt(totalPages, 1);
  const current = Math.min(Math.max(1, nonNegativeInt(page, 1)), count);
  const siblings = Math.min(nonNegativeInt(options.siblingCount, 1), MAX_RANGE_COUNT);
  const boundaries = Math.min(nonNegativeInt(options.boundaryCount, 1), MAX_RANGE_COUNT);

  const totalSlots = boundaries * 2 + siblings * 2 + 3;

  if (count <= totalSlots) {
    return Array.from({ length: count }, (_, i) => i + 1);
  }

  const leftSibling = Math.max(current - siblings, boundaries + 1);
  const rightSibling = Math.min(current + siblings, count - boundaries);
  const showLeftEllipsis = leftSibling > boundaries + 2;
  const showRightEllipsis = rightSibling < count - boundaries - 1;
  const items: PaginationRangeItem[] = [];

  for (let i = 1; i <= boundaries; i += 1) {
    items.push(i);
  }

  if (showLeftEllipsis) {
    items.push("ellipsis");
  } else {
    for (let i = boundaries + 1; i < leftSibling; i += 1) {
      items.push(i);
    }
  }

  const rangeStart = showLeftEllipsis ? leftSibling : Math.max(leftSibling, boundaries + 1);
  const rangeEnd = showRightEllipsis ? rightSibling : Math.min(rightSibling, count - boundaries);

  for (let i = rangeStart; i <= rangeEnd; i += 1) {
    items.push(i);
  }

  if (showRightEllipsis) {
    items.push("ellipsis");
  } else {
    for (let i = rightSibling + 1; i <= count - boundaries; i += 1) {
      items.push(i);
    }
  }

  for (let i = count - boundaries + 1; i <= count; i += 1) {
    items.push(i);
  }

  return items;
}

/** Pure derived pagination state with safe clamping for 1-based page APIs. */
export function computePaginationSnapshot(
  rawPage: number,
  rawPageSize: number,
  rawTotalItems: number,
  options: PaginationRangeOptions = {},
): PaginationSnapshot {
  const totalItems = nonNegativeInt(rawTotalItems, 0);
  const pageSize = positiveInt(rawPageSize, DEFAULT_PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(Math.max(1, nonNegativeInt(rawPage, 1)), totalPages);
  const startIndex = totalItems === 0 ? 0 : (page - 1) * pageSize;
  const endIndex = totalItems === 0 ? 0 : Math.min(startIndex + pageSize, totalItems);

  return Object.freeze({
    page,
    pageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    canPrev: page > 1,
    canNext: page < totalPages,
    pageRange: getPaginationRange(page, totalPages, options),
  });
}

/**
 * Pagination as the last stage of the pipeline: it slices the filtered, sorted, flattened order.
 * `pageIndex` is a view parameter (a number), not identity. A range whose endpoints leave the
 * page loses them through the normal view-update clamping (it collapses to the active cell).
 */
export function createPaginationModule<TRow, TRowId, TColumnId>(
  options: PaginationOptions = {},
): GridModule<TRow, TRowId, TColumnId, PaginationApi, PaginationState> {
  return {
    name: PAGINATION_MODULE_NAME,
    init(kernel) {
      let pageIndex = nonNegativeInt(options.initial?.pageIndex, 0);
      let pageSize = positiveInt(options.initial?.pageSize, DEFAULT_PAGE_SIZE);
      let rowCount = options.manual ? nonNegativeInt(options.rowCount, 0) : 0;
      let version = 0;
      let state = compute();
      const listeners = new Set<() => void>();

      function pageCountFor(total: number): number {
        return Math.max(1, Math.ceil(total / pageSize));
      }

      function compute(): PaginationState {
        const pageCount = pageCountFor(rowCount);

        return Object.freeze({
          pageIndex,
          pageSize,
          pageCount,
          rowCount,
          canPreviousPage: pageIndex > 0,
          canNextPage: pageIndex < pageCount - 1,
        });
      }

      function publish(): void {
        state = compute();

        for (const listener of [...listeners]) {
          listener();
        }
      }

      function change(next: { pageIndex?: number; pageSize?: number }): void {
        const nextSize = next.pageSize ?? pageSize;
        const nextCount = Math.max(1, Math.ceil(rowCount / nextSize));
        const nextIndex = Math.min(Math.max(0, next.pageIndex ?? pageIndex), nextCount - 1);

        if (nextSize === pageSize && nextIndex === pageIndex) {
          return;
        }

        pageSize = nextSize;
        pageIndex = nextIndex;
        version += 1;
        publish();
        kernel.invalidateView();
      }

      const api: PaginationApi = {
        setPageIndex: (index) => change({ pageIndex: nonNegativeInt(index, pageIndex) }),
        setPageSize(size) {
          const next = positiveInt(size, pageSize);

          change({ pageSize: next, pageIndex: Math.floor((pageIndex * pageSize) / next) });
        },
        nextPage: () => change({ pageIndex: pageIndex + 1 }),
        previousPage: () => change({ pageIndex: pageIndex - 1 }),
        getPageCount: () => state.pageCount,
        getPaginationState: () => state,
        setRowCount(next) {
          rowCount = nonNegativeInt(next, rowCount);
          pageIndex = Math.min(pageIndex, pageCountFor(rowCount) - 1);
          publish();
        },
      };

      return {
        api,
        getState: () => state,
        subscribe(listener) {
          listeners.add(listener);

          return () => listeners.delete(listener);
        },
        deriveView: {
          stage: "paginate",
          version: () => version,
          readsColumns: () => new Set(),
          apply(ids) {
            if (options.manual) {
              return ids;
            }

            const changedCount = rowCount !== ids.length;

            rowCount = ids.length;

            const pageCount = pageCountFor(rowCount);
            const clamped = Math.min(pageIndex, pageCount - 1);
            const clampedChanged = clamped !== pageIndex;

            pageIndex = clamped;

            if (changedCount || clampedChanged) {
              // Counts changed because rows were filtered or replaced: refresh listeners, but do
              // not invalidate (this run already used the clamped page).
              publish();
            }

            const start = pageIndex * pageSize;

            return ids.slice(start, start + pageSize);
          },
        },
      };
    },
  };
}
