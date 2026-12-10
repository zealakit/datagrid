import { cellAddressesEqual } from "@zealakit/datagrid/foundation";
import type { InternalGrid } from "../shared/internal.js";
import type { DataGridCellAddress, DataGridCellState, DataGridRangeEdges } from "../types/index.js";

export type CellSnapshot = DataGridCellState & {
  readonly dataVersion: number;
  readonly pinned: "left" | "right" | undefined;
  readonly pinnedEdge: boolean;
};

function sameEdges(a: DataGridRangeEdges | null, b: DataGridRangeEdges | null): boolean {
  if (a === null || b === null) {
    return a === b;
  }

  return a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;
}

/** `top right bottom left` sides of a range perimeter for CSS-only styling, or `undefined`. */
export function formatEdges(edges: DataGridRangeEdges): string | undefined {
  const sides: string[] = [];

  if (edges.top) sides.push("top");
  if (edges.right) sides.push("right");
  if (edges.bottom) sides.push("bottom");
  if (edges.left) sides.push("left");

  return sides.length > 0 ? sides.join(" ") : undefined;
}

/**
 * Returns a reader for one cell's state. Every call returns the same object until something the cell
 * shows changed, so it is safe as a snapshot for `useSyncExternalStore`, Vue refs and Svelte
 * subscribers alike. Subscribe with `internal.store.subscribeCell(address, listener)`.
 */
export function createCellStateReader<TRow, TRowId, TColumnId>(
  internal: InternalGrid<TRow, TRowId, TColumnId>,
  address: DataGridCellAddress<TRowId, TColumnId>,
): () => CellSnapshot {
  let cached: CellSnapshot | null = null;

  return () => {
    const dataVersion = internal.store.getCellVersion(address);
    const state = internal.store.getState();
    const active = cellAddressesEqual(state.activeCell, address);
    const isSelectedCell = cellAddressesEqual(state.selectedCell, address);
    const rangeInfo = internal.store.getCellRangeInfo(address);
    const selected = isSelectedCell || rangeInfo.inRange;
    const editing = state.editing !== null && cellAddressesEqual(state.editing.cell, address);
    const editable = internal.store.isCellEditable(address);
    const search = internal.store.getModule("search")?.api as
      | { isMatch(cell: typeof address): boolean; isCurrent(cell: typeof address): boolean }
      | undefined;
    const layout = internal.store.getModule("columns")?.api as
      | {
          getColumnView(): {
            hidden: ReadonlySet<unknown>;
            pinned: { left: readonly unknown[]; right: readonly unknown[] };
          };
        }
      | undefined;
    let pinned: "left" | "right" | undefined;
    let pinnedEdge = false;

    if (layout) {
      const { hidden, pinned: groups } = layout.getColumnView();
      const left = groups.left.filter((id) => !hidden.has(id));
      const right = groups.right.filter((id) => !hidden.has(id));

      if (left.includes(address.columnId)) {
        pinned = "left";
        pinnedEdge = Object.is(left[left.length - 1], address.columnId);
      } else if (right.includes(address.columnId)) {
        pinned = "right";
        pinnedEdge = Object.is(right[0], address.columnId);
      }
    }

    const searchMatch = search ? search.isMatch(address) : false;
    const searchCurrent = search ? search.isCurrent(address) : false;
    const cellAlignment = internal.store.getCellAlignment(address);
    const column = internal.store.getColumn(address.columnId);
    const align = cellAlignment?.align ?? column?.align;
    const verticalAlign = cellAlignment?.verticalAlign ?? column?.verticalAlign;
    if (
      cached &&
      cached.dataVersion === dataVersion &&
      cached.active === active &&
      cached.selected === selected &&
      cached.isSelectedCell === isSelectedCell &&
      cached.inRange === rangeInfo.inRange &&
      cached.isRangeAnchor === rangeInfo.isAnchor &&
      sameEdges(cached.rangeEdges, rangeInfo.edges) &&
      cached.editing === editing &&
      cached.pinned === pinned &&
      cached.pinnedEdge === pinnedEdge &&
      cached.searchMatch === searchMatch &&
      cached.searchCurrent === searchCurrent &&
      cached.editable === editable &&
      cached.align === align &&
      cached.verticalAlign === verticalAlign
    ) {
      return cached;
    }

    const next = Object.freeze({
      active,
      selected,
      isSelectedCell,
      inRange: rangeInfo.inRange,
      isRangeAnchor: rangeInfo.isAnchor,
      rangeEdges: rangeInfo.edges,
      editing,
      editable,
      searchMatch,
      searchCurrent,
      pinned,
      pinnedEdge,
      dataVersion,
      ...(align === undefined ? {} : { align }),
      ...(verticalAlign === undefined ? {} : { verticalAlign }),
    });
    cached = next;

    return next;
  };
}

export type DataGridCellAttrs = Record<string, string | number | boolean | undefined>;

/**
 * Plain attributes for a cell element (Vue attribute naming: `tabindex`). Spread them with `v-bind`.
 * Roving tabindex: only the active cell is a tab stop.
 */
export function getDataGridCellAttrs(
  snapshot: CellSnapshot,
  extra?: {
    readonly id?: string;
    readonly loading?: boolean;
  },
): DataGridCellAttrs {
  const edges = snapshot.rangeEdges ? formatEdges(snapshot.rangeEdges) : undefined;

  return {
    ...(extra?.id ? { id: extra.id } : {}),
    "data-data-grid-cell": "",
    role: "gridcell",
    "aria-selected": snapshot.selected,
    ...(snapshot.editable ? {} : { "aria-readonly": true }),
    ...(snapshot.active ? { "data-active": "" } : {}),
    ...(snapshot.isSelectedCell ? { "data-selected": "" } : {}),
    ...(snapshot.inRange ? { "data-in-range": "" } : {}),
    ...(snapshot.editing ? { "data-editing": "" } : {}),
    ...(extra?.loading ? { "data-loading": "" } : {}),
    ...(edges ? { "data-range-edge": edges } : {}),
    ...(snapshot.isRangeAnchor ? { "data-range-anchor": "" } : {}),
    ...(snapshot.pinned
      ? {
          "data-pinned": snapshot.pinned,
          ...(snapshot.pinnedEdge ? { "data-pinned-edge": "" } : {}),
        }
      : {}),
    ...(snapshot.searchMatch
      ? { "data-search-match": snapshot.searchCurrent ? "current" : "" }
      : {}),
    ...(snapshot.align ? { "data-align": snapshot.align } : {}),
    ...(snapshot.verticalAlign ? { "data-vertical-align": snapshot.verticalAlign } : {}),
    tabindex: snapshot.active ? 0 : -1,
  };
}

export function getDataGridCellStyle(snapshot: CellSnapshot): {
  readonly textAlign?: CellSnapshot["align"];
  readonly verticalAlign?: CellSnapshot["verticalAlign"];
} {
  return {
    ...(snapshot.align === undefined ? {} : { textAlign: snapshot.align }),
    ...(snapshot.verticalAlign === undefined ? {} : { verticalAlign: snapshot.verticalAlign }),
  };
}
