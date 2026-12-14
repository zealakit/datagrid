import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { RefObject } from "react";
import { useIsomorphicLayoutEffect } from "../shared/use-isomorphic-layout-effect.js";
import { getInternal } from "../shared/internal.js";
import { createSizeIndex } from "./size-index.js";
import type { SizeIndex } from "./size-index.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridSizingState,
  DataGridView,
} from "../types/index.js";

/** Browsers cap element sizes near 33.5 M px; stay well below it. */
export const DATA_GRID_DEFAULT_MAX_SCROLL_SIZE = 10_000_000;
const FALLBACK_VIEWPORT = { height: 600, width: 1000 } as const;

export type DataGridVirtualItem<TId> = {
  readonly index: number;
  readonly id: TId;
  /** Offset to position the item at inside the scroll content (already scroll-scaled). */
  readonly start: number;
  readonly size: number;
};

export type DataGridVirtualizerOptions<TRowId, TColumnId> = {
  readonly scrollElementRef: RefObject<HTMLElement | null>;
  /** `"rows"` windows rows only (all columns are returned); `"both"` also windows columns. */
  readonly axis?: "rows" | "both";
  /** Extra rows rendered beyond the viewport on each side. Defaults to 5. */
  readonly overscan?: number;
  /** Extra columns rendered beyond the viewport on each side. Defaults to 2. */
  readonly columnOverscan?: number;
  /** Row IDs that are always rendered (for example pinned rows), merged in index order. */
  readonly keepRowIds?: readonly TRowId[];
  readonly keepColumnIds?: readonly TColumnId[];
  /**
   * Largest scroll-content size in px. Content taller/wider than this scrolls through a scale
   * factor instead of a native 1:1 offset. Defaults to 10,000,000.
   */
  readonly maxScrollSize?: number;
  /** Viewport used until the scroll element has a measured size (SSR, jsdom). */
  readonly initialViewport?: { readonly height: number; readonly width: number };
};

export type DataGridVirtualizer<TRowId, TColumnId> = {
  readonly rowItems: readonly DataGridVirtualItem<TRowId>[];
  readonly columnItems: readonly DataGridVirtualItem<TColumnId>[];
  /** Height of the scroll content (capped at `maxScrollSize`). */
  readonly totalHeight: number;
  readonly totalWidth: number;
  /** Virtual-to-DOM scroll factor; `1` unless the content exceeds `maxScrollSize`. */
  readonly rowScale: number;
  readonly columnScale: number;
  /** Scrolls so the cell is inside the viewport (minimal movement); a no-op for unknown IDs. */
  scrollToCell(cell: DataGridCellAddress<TRowId, TColumnId>): void;
  /** Reports a measured row height into Core sizing (rounded; unchanged heights are ignored). */
  measureRow(rowId: TRowId, height: number): void;
  /** A stable callback ref per row that measures it with a `ResizeObserver` when available. */
  measureRowRef(rowId: TRowId): (element: HTMLElement | null) => void;
};

type Axis<TId> = {
  ids: readonly TId[];
  positions: Map<TId, number>;
  index: SizeIndex;
  applied: ReadonlyMap<TId, number>;
  fallback: number;
};

function buildAxis<TId>(
  ids: readonly TId[],
  overrides: ReadonlyMap<TId, number>,
  fallback: number,
): Axis<TId> {
  const positions = new Map<TId, number>();

  for (let position = 0; position < ids.length; position += 1) {
    positions.set(ids[position] as TId, position);
  }

  return {
    ids,
    positions,
    index: createSizeIndex(
      ids.length,
      (position) => overrides.get(ids[position] as TId) ?? fallback,
    ),
    applied: new Map(overrides),
    fallback,
  };
}

/** Applies changed overrides to the Fenwick tree; returns the lowest changed position (or -1). */
function syncAxis<TId>(
  axis: Axis<TId>,
  overrides: ReadonlyMap<TId, number>,
  fallback: number,
): { axis: Axis<TId>; lowest: number } {
  if (fallback !== axis.fallback) {
    return { axis: buildAxis(axis.ids, overrides, fallback), lowest: 0 };
  }

  let lowest = -1;
  const touch = (id: TId, size: number): void => {
    const position = axis.positions.get(id);

    if (position !== undefined && axis.index.setSize(position, size) !== 0) {
      lowest = lowest === -1 ? position : Math.min(lowest, position);
    }
  };

  for (const [id, size] of overrides) {
    touch(id, size);
  }

  for (const id of axis.applied.keys()) {
    if (!overrides.has(id)) {
      touch(id, fallback);
    }
  }

  if (lowest !== -1 || axis.applied.size !== overrides.size) {
    axis.applied = overrides;
  }

  return { axis, lowest };
}

function scaleFor(total: number, viewport: number, maxScrollSize: number): number {
  if (total <= maxScrollSize) {
    return 1;
  }

  return Math.max(1, (total - viewport) / Math.max(1, maxScrollSize - viewport));
}

type Range = { readonly start: number; readonly end: number };

type Windows = {
  readonly rows: Range;
  readonly columns: Range;
  readonly scrollTop: number;
  readonly scrollLeft: number;
  readonly version: number;
};

function windowOf<TId>(
  axis: Axis<TId>,
  virtualScroll: number,
  viewport: number,
  overscan: number,
): Range {
  if (axis.ids.length === 0) {
    return { start: 0, end: -1 };
  }

  const first = axis.index.indexAt(virtualScroll);
  const last = axis.index.indexAt(virtualScroll + viewport);

  return {
    start: Math.max(0, first - overscan),
    end: Math.min(axis.ids.length - 1, last + overscan),
  };
}

function itemsOf<TId>(
  axis: Axis<TId>,
  range: Range,
  keep: readonly TId[] | undefined,
  shift: number,
): readonly DataGridVirtualItem<TId>[] {
  const positions = new Set<number>();

  for (let position = range.start; position <= range.end; position += 1) {
    positions.add(position);
  }

  for (const id of keep ?? []) {
    const position = axis.positions.get(id);

    if (position !== undefined) {
      positions.add(position);
    }
  }

  return [...positions]
    .sort((a, b) => a - b)
    .map((position) => ({
      index: position,
      id: axis.ids[position] as TId,
      start: axis.index.offsetOf(position) - shift,
      size: axis.index.sizeAt(position),
    }));
}

/**
 * Built-in, dependency-free virtualizer over Core sizing. It windows rows (and optionally
 * columns) from the scroll element's offsets, keeps one Fenwick prefix-sum index per axis (so a
 * single resize costs O(log n)), keeps the scroll position stable when a row above the viewport
 * changes size, and registers itself as the grid's `scrollToCell` handler so pending focus,
 * the timeout and latest-request-wins keep working. Unmounting a windowed cell never commits or
 * cancels an edit; the Core session survives and the remounted editor restores focus.
 */
export function useDataGridVirtualizer<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridVirtualizerOptions<TRowId, TColumnId>,
): DataGridVirtualizer<TRowId, TColumnId> {
  const { scrollElementRef } = options;
  const both = options.axis === "both";
  const overscan = options.overscan ?? 5;
  const columnOverscan = options.columnOverscan ?? 2;
  const maxScrollSize = options.maxScrollSize ?? DATA_GRID_DEFAULT_MAX_SCROLL_SIZE;
  const initial = options.initialViewport ?? FALLBACK_VIEWPORT;
  const view = useSyncExternalStore(grid.subscribeView, grid.getView, grid.getView) as DataGridView<
    TRow,
    TRowId,
    TColumnId
  >;
  const tuning = useRef({ both, overscan, columnOverscan, maxScrollSize, initial });

  tuning.current = { both, overscan, columnOverscan, maxScrollSize, initial };

  const model = useRef<{
    rows: Axis<TRowId>;
    columns: Axis<TColumnId>;
    viewport: { height: number; width: number } | null;
    version: number;
  } | null>(null);

  // Rebuild the indices when the displayed order changes (not for size changes).
  const sizing = grid.getSizingState() as DataGridSizingState<TRowId, TColumnId>;
  const orderKey = useRef<{ rowIds: readonly TRowId[]; columnIds: readonly TColumnId[] } | null>(
    null,
  );

  if (
    !model.current ||
    !orderKey.current ||
    orderKey.current.rowIds !== view.rowIds ||
    orderKey.current.columnIds !== view.columnIds
  ) {
    orderKey.current = { rowIds: view.rowIds, columnIds: view.columnIds };
    model.current = {
      rows: buildAxis(view.rowIds, sizing.rowHeights, sizing.defaultRowHeight),
      columns: buildAxis(view.columnIds, sizing.columnWidths, sizing.defaultColumnWidth),
      viewport: model.current?.viewport ?? null,
      version: (model.current?.version ?? 0) + 1,
    };
  }

  const [windowState, setWindowState] = useState<Windows>({
    rows: { start: 0, end: -1 },
    columns: { start: 0, end: -1 },
    scrollTop: 0,
    scrollLeft: 0,
    version: -1,
  });

  const computeWindows = useCallback(
    (scrollTop: number, scrollLeft: number, height: number, width: number): Windows => {
      const current = model.current as NonNullable<typeof model.current>;
      const t = tuning.current;
      const rowScale = scaleFor(current.rows.index.total(), height, t.maxScrollSize);
      const columnScale = scaleFor(current.columns.index.total(), width, t.maxScrollSize);

      return {
        rows: windowOf(current.rows, scrollTop * rowScale, height, t.overscan),
        columns: t.both
          ? windowOf(current.columns, scrollLeft * columnScale, width, t.columnOverscan)
          : { start: 0, end: current.columns.ids.length - 1 },
        scrollTop,
        scrollLeft,
        version: current.version,
      };
    },
    [],
  );

  const measure = useCallback(() => {
    const current = model.current as NonNullable<typeof model.current>;
    const element = scrollElementRef.current;
    const height = element?.clientHeight || tuning.current.initial.height;
    const width = element?.clientWidth || tuning.current.initial.width;
    const next = computeWindows(element?.scrollTop ?? 0, element?.scrollLeft ?? 0, height, width);
    const scaled =
      scaleFor(current.rows.index.total(), height, tuning.current.maxScrollSize) !== 1 ||
      scaleFor(current.columns.index.total(), width, tuning.current.maxScrollSize) !== 1;

    current.viewport = { height, width };

    setWindowState((previous) =>
      previous.version === next.version &&
      previous.rows.start === next.rows.start &&
      previous.rows.end === next.rows.end &&
      previous.columns.start === next.columns.start &&
      previous.columns.end === next.columns.end &&
      (!scaled ||
        (previous.scrollTop === next.scrollTop && previous.scrollLeft === next.scrollLeft))
        ? previous
        : next,
    );
  }, [computeWindows, scrollElementRef]);

  // Size changes: update the indices incrementally and keep the scroll anchored.
  useIsomorphicLayoutEffect(() => {
    const apply = (): void => {
      const current = model.current as NonNullable<typeof model.current>;
      const state = grid.getSizingState() as DataGridSizingState<TRowId, TColumnId>;
      const element = scrollElementRef.current;
      const scale = scaleFor(
        current.rows.index.total(),
        current.viewport?.height ?? tuning.current.initial.height,
        tuning.current.maxScrollSize,
      );
      const virtualScroll = (element?.scrollTop ?? 0) * scale;
      const anchor = current.rows.index.indexAt(virtualScroll);
      const within = virtualScroll - (anchor < 0 ? 0 : current.rows.index.offsetOf(anchor));
      const rows = syncAxis(current.rows, state.rowHeights, state.defaultRowHeight);
      const columns = syncAxis(current.columns, state.columnWidths, state.defaultColumnWidth);

      current.rows = rows.axis;
      current.columns = columns.axis;

      if (observers.current) {
        for (const rowId of observers.current.refs.keys()) {
          if (!rows.axis.positions.has(rowId) && !observers.current.elements.has(rowId)) {
            observers.current.refs.delete(rowId);
          }
        }
      }

      if (rows.lowest === -1 && columns.lowest === -1) {
        return;
      }

      current.version += 1;

      if (element && scale === 1 && anchor > 0 && rows.lowest !== -1 && rows.lowest < anchor) {
        element.scrollTop = current.rows.index.offsetOf(anchor) + within;
      }

      measure();
    };

    apply();

    return grid.subscribeSizing(apply);
  }, [grid, measure, scrollElementRef, view]);

  // Scroll + viewport size.
  useIsomorphicLayoutEffect(() => {
    const element = scrollElementRef.current;

    measure();

    if (!element) {
      return undefined;
    }

    element.addEventListener("scroll", measure, { passive: true });

    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => measure());

    observer?.observe(element);

    return () => {
      element.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [measure, scrollElementRef, view]);

  const scrollToCell = useCallback(
    (cell: DataGridCellAddress<TRowId, TColumnId>): void => {
      const current = model.current;
      const element = scrollElementRef.current;

      if (!current || !element) {
        return;
      }

      const viewport = current.viewport ?? tuning.current.initial;
      const place = <TId>(
        axis: Axis<TId>,
        id: TId,
        viewportSize: number,
        scrollOffset: number,
      ): number | null => {
        const position = axis.positions.get(id);

        if (position === undefined) {
          return null;
        }

        const scale = scaleFor(axis.index.total(), viewportSize, tuning.current.maxScrollSize);
        const virtualScroll = scrollOffset * scale;
        const start = axis.index.offsetOf(position);
        const end = start + axis.index.sizeAt(position);

        if (start < virtualScroll) {
          return start / scale;
        }

        return end > virtualScroll + viewportSize ? (end - viewportSize) / scale : scrollOffset;
      };
      const top = place(current.rows, cell.rowId, viewport.height, element.scrollTop);
      const left = tuning.current.both
        ? place(current.columns, cell.columnId, viewport.width, element.scrollLeft)
        : null;

      if (top !== null) {
        element.scrollTop = top;
      }

      if (left !== null) {
        element.scrollLeft = left;
      }

      measure();
    },
    [measure, scrollElementRef],
  );

  // Implement the grid's scroll handler while mounted.
  const internalScroll = useRef(scrollToCell);

  internalScroll.current = scrollToCell;

  useEffect(
    () =>
      getInternal(grid).focus.setScrollToCell((request) => {
        internalScroll.current(request.cell);
      }),
    [grid],
  );

  const measureRow = useCallback(
    (rowId: TRowId, height: number): void => {
      const rounded = Math.round(height);

      if (rounded > 0 && grid.getRowHeight(rowId) !== rounded) {
        grid.setRowHeight(rowId, rounded);
      }
    },
    [grid],
  );
  const observers = useRef<{
    observer: ResizeObserver | null;
    ids: Map<Element, TRowId>;
    elements: Map<TRowId, HTMLElement>;
    refs: Map<TRowId, (element: HTMLElement | null) => void>;
  } | null>(null);

  useEffect(
    () => () => {
      observers.current?.observer?.disconnect();
      observers.current = null;
    },
    [],
  );

  const measureRowRef = useCallback(
    (rowId: TRowId): ((element: HTMLElement | null) => void) => {
      const registry = observers.current ?? {
        observer:
          typeof ResizeObserver === "undefined"
            ? null
            : new ResizeObserver((entries) => {
                for (const entry of entries) {
                  const id = observers.current?.ids.get(entry.target);

                  if (id !== undefined) {
                    measureRow(id, entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height);
                  }
                }
              }),
        ids: new Map(),
        elements: new Map(),
        refs: new Map(),
      };

      observers.current = registry;
      const cached = registry.refs.get(rowId);

      if (cached) {
        return cached;
      }

      const ref = (element: HTMLElement | null): void => {
        const previous = registry.elements.get(rowId);

        if (previous && previous !== element) {
          registry.observer?.unobserve(previous);
          registry.ids.delete(previous);
          registry.elements.delete(rowId);
        }

        if (element) {
          registry.elements.set(rowId, element);
          registry.ids.set(element, rowId);
          registry.observer?.observe(element);
        } else {
          registry.elements.delete(rowId);
          registry.refs.delete(rowId);
        }
      };

      registry.refs.set(rowId, ref);

      return ref;
    },
    [measureRow],
  );

  const current = model.current;
  const rowScale = scaleFor(
    current.rows.index.total(),
    current.viewport?.height ?? initial.height,
    maxScrollSize,
  );
  const columnScale = scaleFor(
    current.columns.index.total(),
    current.viewport?.width ?? initial.width,
    maxScrollSize,
  );
  // Until the layout effect measures (first render, SSR, order change) derive the window inline.
  const active =
    windowState.version === current.version
      ? windowState
      : computeWindows(
          windowState.scrollTop,
          windowState.scrollLeft,
          current.viewport?.height ?? initial.height,
          current.viewport?.width ?? initial.width,
        );
  const rowShift = active.scrollTop * (rowScale - 1);
  const columnShift = active.scrollLeft * (columnScale - 1);

  // Server-side rows: ask for the blocks under the rendered window.
  const server = grid.server;

  useEffect(() => {
    if (server && active.rows.end >= active.rows.start) {
      server.ensureRange(active.rows.start, active.rows.end + 1);
    }
  }, [server, active.rows.start, active.rows.end]);

  // `active.version` changes whenever sizes or the order change; the axes mutate in place.
  /* oxlint-disable react-hooks/exhaustive-deps -- version drives invalidation */
  const rowItems = useMemo(
    () => itemsOf(current.rows, active.rows, options.keepRowIds, rowShift),
    [active.rows, active.version, options.keepRowIds, rowShift],
  );
  /* oxlint-enable react-hooks/exhaustive-deps */
  /* oxlint-disable react-hooks/exhaustive-deps -- version drives invalidation */
  const columnItems = useMemo(
    () => itemsOf(current.columns, active.columns, options.keepColumnIds, columnShift),
    [active.columns, active.version, options.keepColumnIds, columnShift],
  );
  /* oxlint-enable react-hooks/exhaustive-deps */

  return {
    rowItems,
    columnItems,
    totalHeight: Math.min(current.rows.index.total(), maxScrollSize),
    totalWidth: Math.min(current.columns.index.total(), maxScrollSize),
    rowScale,
    columnScale,
    scrollToCell,
    measureRow,
    measureRowRef,
  };
}
