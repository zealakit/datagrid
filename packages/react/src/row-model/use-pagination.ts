import { computePaginationSnapshot, getPaginationRange } from "@zealakit/datagrid/row-model";
import type {
  PaginationRangeItem,
  PaginationRangeOptions,
  PaginationSnapshot,
} from "@zealakit/datagrid/row-model";
import { useCallback, useMemo, useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "../shared/use-isomorphic-layout-effect.js";
import type { DataGridPaginationResult } from "./hooks.js";

export { computePaginationSnapshot, getPaginationRange };
export type { PaginationRangeItem, PaginationRangeOptions, PaginationSnapshot };

export type UsePaginationOptions = PaginationRangeOptions & {
  /** Controlled 1-based page number. */
  readonly page?: number;
  /** Initial 1-based page number when uncontrolled. Defaults to `1`. */
  readonly defaultPage?: number;
  /** Controlled page size (items per page). */
  readonly pageSize?: number;
  /** Initial page size when uncontrolled. Defaults to `25`. */
  readonly defaultPageSize?: number;
  /** Total item count across all pages (client array length or server total). */
  readonly totalItems: number;
  /**
   * Behavior when `setPageSize` is called: `"first"` resets to page 1 (default),
   * `"preserve"` keeps the first visible item on screen.
   */
  readonly pageSizeReset?: "first" | "preserve";
  readonly onPageChange?: (page: number) => void;
  readonly onPageSizeChange?: (pageSize: number) => void;
};

export type PaginationController = PaginationSnapshot & {
  readonly setPage: (page: number) => void;
  readonly setPageSize: (pageSize: number) => void;
  readonly nextPage: () => void;
  readonly prevPage: () => void;
  readonly firstPage: () => void;
  readonly lastPage: () => void;
};

export type UsePaginationResult = PaginationController & {
  /** Client-side slice helper using the clamped `[startIndex, endIndex)` range. */
  readonly slice: <T>(items: readonly T[]) => readonly T[];
};

/** Adapts a 0-based `useDataGridPagination` result into a 1-based `PaginationController`. */
export function toPaginationController(
  gridPage: DataGridPaginationResult,
  options?: PaginationRangeOptions,
): PaginationController {
  const snapshot = computePaginationSnapshot(
    gridPage.pageIndex + 1,
    gridPage.pageSize,
    gridPage.rowCount,
    options,
  );

  return {
    ...snapshot,
    setPage: (page) => {
      if (Number.isFinite(page)) {
        gridPage.setPageIndex(Math.max(0, Math.floor(page) - 1));
      }
    },
    setPageSize: (size) => gridPage.setPageSize(size),
    nextPage: () => gridPage.nextPage(),
    prevPage: () => gridPage.previousPage(),
    firstPage: () => gridPage.setPageIndex(0),
    lastPage: () => gridPage.setPageIndex(Math.max(0, snapshot.totalPages - 1)),
  };
}

/**
 * Standalone headless pagination hook supporting controlled and uncontrolled
 * modes, client-side slicing, and server-side/async paging without CSS or
 * fetch assumptions.
 */
export function usePagination(options: UsePaginationOptions): UsePaginationResult {
  const {
    page: controlledPage,
    defaultPage = 1,
    pageSize: controlledPageSize,
    defaultPageSize = 25,
    totalItems,
    siblingCount = 1,
    boundaryCount = 1,
    pageSizeReset = "first",
    onPageChange,
    onPageSizeChange,
  } = options;

  const isPageControlled = controlledPage !== undefined;
  const isSizeControlled = controlledPageSize !== undefined;
  const [uncontrolledPage, setUncontrolledPage] = useState(defaultPage);
  const [uncontrolledSize, setUncontrolledSize] = useState(defaultPageSize);

  const rawPage = isPageControlled ? controlledPage : uncontrolledPage;
  const rawSize = isSizeControlled ? controlledPageSize : uncontrolledSize;

  const snapshot = useMemo(
    () =>
      computePaginationSnapshot(rawPage, rawSize, totalItems, {
        siblingCount,
        boundaryCount,
      }),
    [rawPage, rawSize, totalItems, siblingCount, boundaryCount],
  );

  const latestRef = useRef({
    snapshot,
    isPageControlled,
    isSizeControlled,
    pageSizeReset,
    siblingCount,
    boundaryCount,
    onPageChange,
    onPageSizeChange,
  });

  useIsomorphicLayoutEffect(() => {
    latestRef.current = {
      snapshot,
      isPageControlled,
      isSizeControlled,
      pageSizeReset,
      siblingCount,
      boundaryCount,
      onPageChange,
      onPageSizeChange,
    };
  });

  useIsomorphicLayoutEffect(() => {
    if (!isPageControlled && uncontrolledPage !== snapshot.page) {
      setUncontrolledPage(snapshot.page);
    }
  }, [isPageControlled, uncontrolledPage, snapshot.page]);

  const setPage = useCallback((next: number) => {
    const latest = latestRef.current;
    const { snapshot: cur, isPageControlled: ctrl, onPageChange: cb } = latest;
    const clamped = Math.min(
      Math.max(1, Number.isFinite(next) ? Math.floor(next) : cur.page),
      cur.totalPages,
    );

    if (clamped === cur.page) {
      return;
    }

    if (!ctrl) {
      latestRef.current = {
        ...latest,
        snapshot: computePaginationSnapshot(clamped, cur.pageSize, cur.totalItems, {
          siblingCount: latest.siblingCount,
          boundaryCount: latest.boundaryCount,
        }),
      };
      setUncontrolledPage(clamped);
    }

    cb?.(clamped);
  }, []);

  const setPageSize = useCallback((next: number) => {
    const latest = latestRef.current;
    const {
      snapshot: cur,
      isPageControlled: pageCtrl,
      isSizeControlled: sizeCtrl,
      pageSizeReset: resetMode,
      onPageChange: pageCb,
      onPageSizeChange: sizeCb,
    } = latest;
    const valid = Number.isFinite(next) && next >= 1 ? Math.floor(next) : cur.pageSize;

    if (valid === cur.pageSize) {
      return;
    }

    const nextTotalPages = Math.max(1, Math.ceil(cur.totalItems / valid));
    const nextPage =
      resetMode === "preserve"
        ? Math.min(Math.floor(cur.startIndex / valid) + 1, nextTotalPages)
        : 1;

    if (!sizeCtrl || !pageCtrl) {
      latestRef.current = {
        ...latest,
        snapshot: computePaginationSnapshot(
          pageCtrl ? cur.page : nextPage,
          sizeCtrl ? cur.pageSize : valid,
          cur.totalItems,
          {
            siblingCount: latest.siblingCount,
            boundaryCount: latest.boundaryCount,
          },
        ),
      };
    }

    if (!sizeCtrl) {
      setUncontrolledSize(valid);
    }

    sizeCb?.(valid);

    if (nextPage !== cur.page) {
      if (!pageCtrl) {
        setUncontrolledPage(nextPage);
      }

      pageCb?.(nextPage);
    }
  }, []);

  const nextPage = useCallback(() => setPage(latestRef.current.snapshot.page + 1), [setPage]);
  const prevPage = useCallback(() => setPage(latestRef.current.snapshot.page - 1), [setPage]);
  const firstPage = useCallback(() => setPage(1), [setPage]);
  const lastPage = useCallback(() => setPage(latestRef.current.snapshot.totalPages), [setPage]);
  const slice = useCallback(
    <T>(items: readonly T[]): readonly T[] => items.slice(snapshot.startIndex, snapshot.endIndex),
    [snapshot.startIndex, snapshot.endIndex],
  );

  return useMemo(
    () => ({
      ...snapshot,
      setPage,
      setPageSize,
      nextPage,
      prevPage,
      firstPage,
      lastPage,
      slice,
    }),
    [snapshot, setPage, setPageSize, nextPage, prevPage, firstPage, lastPage, slice],
  );
}
