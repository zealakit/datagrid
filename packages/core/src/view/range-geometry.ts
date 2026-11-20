import { cellAddressesEqual, sameIdentifier } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { CellRange, GridNavigationOrder, RangeDirection, ResolvedCellRange } from "./types.js";

/** Bit flags describing one cell relative to a range; compared as integers on the hot path. */
export const RANGE_IN = 1;
export const RANGE_ANCHOR = 2;
export const RANGE_EDGE_TOP = 4;
export const RANGE_EDGE_RIGHT = 8;
export const RANGE_EDGE_BOTTOM = 16;
export const RANGE_EDGE_LEFT = 32;

/** Integer rectangle of a resolved range plus its anchor, in one order's index space. */
export type RangeBounds = {
  readonly r0: number;
  readonly r1: number;
  readonly c0: number;
  readonly c1: number;
  readonly ar: number;
  readonly ac: number;
};

/** Flags for the cell at integer position (`row`, `column`) relative to `bounds`. */
export function rangeFlagsAt(row: number, column: number, bounds: RangeBounds | null): number {
  if (
    bounds === null ||
    row < bounds.r0 ||
    row > bounds.r1 ||
    column < bounds.c0 ||
    column > bounds.c1
  ) {
    return 0;
  }

  let flags = RANGE_IN;

  if (row === bounds.ar && column === bounds.ac) {
    flags |= RANGE_ANCHOR;
  }

  if (row === bounds.r0) {
    flags |= RANGE_EDGE_TOP;
  }

  if (column === bounds.c1) {
    flags |= RANGE_EDGE_RIGHT;
  }

  if (row === bounds.r1) {
    flags |= RANGE_EDGE_BOTTOM;
  }

  if (column === bounds.c0) {
    flags |= RANGE_EDGE_LEFT;
  }

  return flags;
}

export type RangeGeometrySource<TRowId, TColumnId> = {
  rowOrderIndex: Map<TRowId, number>;
  columnOrderIndex: Map<TColumnId, number>;
  navigationOrder: GridNavigationOrder<TRowId, TColumnId>;
};

/** Pure range resolution and membership over the current navigation order. */
export function createRangeGeometry<TRowId, TColumnId>(k: RangeGeometrySource<TRowId, TColumnId>) {
  function sameRange(
    left: CellRange<TRowId, TColumnId> | null,
    right: CellRange<TRowId, TColumnId> | null,
  ): boolean {
    if (left === null || right === null) {
      return left === right;
    }

    return (
      cellAddressesEqual(left.anchor, right.anchor) && cellAddressesEqual(left.focus, right.focus)
    );
  }

  function sameResolvedRange(
    left: ResolvedCellRange<TRowId, TColumnId> | null,
    right: ResolvedCellRange<TRowId, TColumnId> | null,
  ): boolean {
    if (left === right) {
      return true;
    }

    if (!left || !right) {
      return false;
    }

    return (
      cellAddressesEqual(left.anchor, right.anchor) &&
      cellAddressesEqual(left.focus, right.focus) &&
      sameIdentifier(left.rowStart, right.rowStart) &&
      sameIdentifier(left.rowEnd, right.rowEnd) &&
      sameIdentifier(left.columnStart, right.columnStart) &&
      sameIdentifier(left.columnEnd, right.columnEnd) &&
      left.rowDirection === right.rowDirection &&
      left.columnDirection === right.columnDirection
    );
  }

  function resolveRange(
    range: CellRange<TRowId, TColumnId> | null,
  ): ResolvedCellRange<TRowId, TColumnId> | null {
    if (!range) {
      return null;
    }

    const anchorRowIndex = k.rowOrderIndex.get(range.anchor.rowId);
    const anchorColumnIndex = k.columnOrderIndex.get(range.anchor.columnId);
    const focusRowIndex = k.rowOrderIndex.get(range.focus.rowId);
    const focusColumnIndex = k.columnOrderIndex.get(range.focus.columnId);

    if (
      anchorRowIndex === undefined ||
      anchorColumnIndex === undefined ||
      focusRowIndex === undefined ||
      focusColumnIndex === undefined
    ) {
      return null;
    }

    const rowStartIndex = Math.min(anchorRowIndex, focusRowIndex);
    const rowEndIndex = Math.max(anchorRowIndex, focusRowIndex);
    const columnStartIndex = Math.min(anchorColumnIndex, focusColumnIndex);
    const columnEndIndex = Math.max(anchorColumnIndex, focusColumnIndex);
    const rowDirection: RangeDirection =
      focusRowIndex > anchorRowIndex
        ? "forward"
        : focusRowIndex < anchorRowIndex
          ? "backward"
          : "none";
    const columnDirection: RangeDirection =
      focusColumnIndex > anchorColumnIndex
        ? "forward"
        : focusColumnIndex < anchorColumnIndex
          ? "backward"
          : "none";

    return Object.freeze({
      anchor: range.anchor,
      focus: range.focus,
      rowStart: k.navigationOrder.rowIds[rowStartIndex] as TRowId,
      rowEnd: k.navigationOrder.rowIds[rowEndIndex] as TRowId,
      columnStart: k.navigationOrder.columnIds[columnStartIndex] as TColumnId,
      columnEnd: k.navigationOrder.columnIds[columnEndIndex] as TColumnId,
      rowDirection,
      columnDirection,
    });
  }

  function isWithinRangeWithOrder(
    cell: CellAddress<TRowId, TColumnId>,
    range: ResolvedCellRange<TRowId, TColumnId> | null,
    rowIndexMap: Map<TRowId, number>,
    columnIndexMap: Map<TColumnId, number>,
  ): boolean {
    if (!range) {
      return false;
    }

    const rowIndex = rowIndexMap.get(cell.rowId);
    const columnIndex = columnIndexMap.get(cell.columnId);
    const rowStart = rowIndexMap.get(range.rowStart);
    const rowEnd = rowIndexMap.get(range.rowEnd);
    const columnStart = columnIndexMap.get(range.columnStart);
    const columnEnd = columnIndexMap.get(range.columnEnd);

    return (
      rowIndex !== undefined &&
      columnIndex !== undefined &&
      rowStart !== undefined &&
      rowEnd !== undefined &&
      columnStart !== undefined &&
      columnEnd !== undefined &&
      rowIndex >= rowStart &&
      rowIndex <= rowEnd &&
      columnIndex >= columnStart &&
      columnIndex <= columnEnd
    );
  }

  /**
   * Membership, anchor and perimeter edges of `cell` in `range`, resolved from integer bounds in
   * the given order maps (so a previous order can be diffed against the next one).
   */
  function rangeFlagsWithOrder(
    cell: CellAddress<TRowId, TColumnId>,
    range: ResolvedCellRange<TRowId, TColumnId> | null,
    rowIndexMap: Map<TRowId, number>,
    columnIndexMap: Map<TColumnId, number>,
  ): number {
    if (!range) {
      return 0;
    }

    const rowIndex = rowIndexMap.get(cell.rowId);
    const columnIndex = columnIndexMap.get(cell.columnId);
    const rowStart = rowIndexMap.get(range.rowStart);
    const rowEnd = rowIndexMap.get(range.rowEnd);
    const columnStart = columnIndexMap.get(range.columnStart);
    const columnEnd = columnIndexMap.get(range.columnEnd);

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      rowStart === undefined ||
      rowEnd === undefined ||
      columnStart === undefined ||
      columnEnd === undefined ||
      rowIndex < rowStart ||
      rowIndex > rowEnd ||
      columnIndex < columnStart ||
      columnIndex > columnEnd
    ) {
      return 0;
    }

    let flags = RANGE_IN;

    if (cellAddressesEqual(cell, range.anchor)) {
      flags |= RANGE_ANCHOR;
    }

    if (rowIndex === rowStart) {
      flags |= RANGE_EDGE_TOP;
    }

    if (columnIndex === columnEnd) {
      flags |= RANGE_EDGE_RIGHT;
    }

    if (rowIndex === rowEnd) {
      flags |= RANGE_EDGE_BOTTOM;
    }

    if (columnIndex === columnStart) {
      flags |= RANGE_EDGE_LEFT;
    }

    return flags;
  }

  /** Resolves a range to integer bounds once, so per-cell checks are pure integer compares. */
  function resolveRangeBounds(
    range: ResolvedCellRange<TRowId, TColumnId> | null,
    rowIndexMap: Map<TRowId, number>,
    columnIndexMap: Map<TColumnId, number>,
  ): RangeBounds | null {
    if (!range) {
      return null;
    }

    const r0 = rowIndexMap.get(range.rowStart);
    const r1 = rowIndexMap.get(range.rowEnd);
    const c0 = columnIndexMap.get(range.columnStart);
    const c1 = columnIndexMap.get(range.columnEnd);
    const ar = rowIndexMap.get(range.anchor.rowId);
    const ac = columnIndexMap.get(range.anchor.columnId);

    if (
      r0 === undefined ||
      r1 === undefined ||
      c0 === undefined ||
      c1 === undefined ||
      ar === undefined ||
      ac === undefined
    ) {
      return null;
    }

    return { r0, r1, c0, c1, ar, ac };
  }

  function isWithinRange(
    cell: CellAddress<TRowId, TColumnId>,
    range: ResolvedCellRange<TRowId, TColumnId> | null,
  ): boolean {
    return isWithinRangeWithOrder(cell, range, k.rowOrderIndex, k.columnOrderIndex);
  }

  function isFullRowInRange(
    range: ResolvedCellRange<TRowId, TColumnId> | null,
    rowId: TRowId,
  ): boolean {
    if (!range || k.navigationOrder.columnIds.length === 0) {
      return false;
    }

    const rowIndex = k.rowOrderIndex.get(rowId);
    const rowStart = k.rowOrderIndex.get(range.rowStart);
    const rowEnd = k.rowOrderIndex.get(range.rowEnd);
    const columnStart = k.columnOrderIndex.get(range.columnStart);
    const columnEnd = k.columnOrderIndex.get(range.columnEnd);

    return (
      rowIndex !== undefined &&
      rowStart !== undefined &&
      rowEnd !== undefined &&
      columnStart === 0 &&
      columnEnd === k.navigationOrder.columnIds.length - 1 &&
      rowIndex >= rowStart &&
      rowIndex <= rowEnd
    );
  }

  function isFullColumnInRange(
    range: ResolvedCellRange<TRowId, TColumnId> | null,
    columnId: TColumnId,
  ): boolean {
    if (!range || k.navigationOrder.rowIds.length === 0) {
      return false;
    }

    const columnIndex = k.columnOrderIndex.get(columnId);
    const columnStart = k.columnOrderIndex.get(range.columnStart);
    const columnEnd = k.columnOrderIndex.get(range.columnEnd);
    const rowStart = k.rowOrderIndex.get(range.rowStart);
    const rowEnd = k.rowOrderIndex.get(range.rowEnd);

    return (
      columnIndex !== undefined &&
      columnStart !== undefined &&
      columnEnd !== undefined &&
      rowStart === 0 &&
      rowEnd === k.navigationOrder.rowIds.length - 1 &&
      columnIndex >= columnStart &&
      columnIndex <= columnEnd
    );
  }

  function isAllInRange(range: ResolvedCellRange<TRowId, TColumnId> | null): boolean {
    if (!range) {
      return false;
    }

    const rowStart = k.rowOrderIndex.get(range.rowStart);
    const rowEnd = k.rowOrderIndex.get(range.rowEnd);
    const columnStart = k.columnOrderIndex.get(range.columnStart);
    const columnEnd = k.columnOrderIndex.get(range.columnEnd);

    return (
      rowStart === 0 &&
      rowEnd === k.navigationOrder.rowIds.length - 1 &&
      columnStart === 0 &&
      columnEnd === k.navigationOrder.columnIds.length - 1
    );
  }

  return {
    sameRange,
    sameResolvedRange,
    resolveRange,
    isWithinRangeWithOrder,
    rangeFlagsWithOrder,
    resolveRangeBounds,
    isWithinRange,
    isFullRowInRange,
    isFullColumnInRange,
    isAllInRange,
  };
}

export type RangeGeometryApi<TRowId, TColumnId> = ReturnType<
  typeof createRangeGeometry<TRowId, TColumnId>
>;
