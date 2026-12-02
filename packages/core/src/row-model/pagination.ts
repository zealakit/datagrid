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

export const PAGINATION_MODULE_NAME = "pagination";

const DEFAULT_PAGE_SIZE = 25;

function positiveInt(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 1
    ? Math.floor(value)
    : fallback;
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
      let pageIndex = Math.max(0, Math.floor(options.initial?.pageIndex ?? 0));
      let pageSize = positiveInt(options.initial?.pageSize, DEFAULT_PAGE_SIZE);
      let rowCount = options.manual ? Math.max(0, Math.floor(options.rowCount ?? 0)) : 0;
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
        setPageIndex: (index) => change({ pageIndex: Math.floor(index) }),
        setPageSize(size) {
          const next = positiveInt(size, pageSize);

          change({ pageSize: next, pageIndex: Math.floor((pageIndex * pageSize) / next) });
        },
        nextPage: () => change({ pageIndex: pageIndex + 1 }),
        previousPage: () => change({ pageIndex: pageIndex - 1 }),
        getPageCount: () => state.pageCount,
        getPaginationState: () => state,
        setRowCount(next) {
          rowCount = Math.max(0, Math.floor(next));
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
