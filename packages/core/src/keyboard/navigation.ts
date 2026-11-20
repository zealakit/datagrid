import { createCellAddress } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { KeyboardNavigation, KeyboardStore, NavigationDirection } from "./types.js";

export const DEFAULT_KEYBOARD_PAGE_ROW_COUNT = 10;

export function resolveKeyboardPageRowCount(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 1
    ? Math.floor(value)
    : DEFAULT_KEYBOARD_PAGE_ROW_COUNT;
}

export function getNavigationTarget<TRowId, TColumnId>(
  store: KeyboardStore<TRowId, TColumnId>,
  from: CellAddress<TRowId, TColumnId>,
  direction: NavigationDirection,
  pageRowCount: number,
): KeyboardNavigation<TRowId, TColumnId> {
  const order = store.getNavigationOrder();
  const rowIndex = order.getRowIndex(from.rowId);
  const columnIndex = order.getColumnIndex(from.columnId);

  if (rowIndex === -1 || columnIndex === -1) {
    return { status: "unavailable", cell: from, direction };
  }

  const lastRowIndex = order.rowIds.length - 1;
  const lastColumnIndex = order.columnIds.length - 1;
  let nextRowIndex = rowIndex;
  let nextColumnIndex = columnIndex;

  switch (direction) {
    case "edge-up":
      nextRowIndex = 0;
      break;
    case "edge-down":
      nextRowIndex = lastRowIndex;
      break;
    case "edge-left":
      nextColumnIndex = 0;
      break;
    case "edge-right":
      nextColumnIndex = lastColumnIndex;
      break;
    case "up":
      nextRowIndex -= 1;
      break;
    case "down":
      nextRowIndex += 1;
      break;
    case "left":
      nextColumnIndex -= 1;
      break;
    case "right":
      nextColumnIndex += 1;
      break;
    case "next":
      nextColumnIndex += 1;
      break;
    case "previous":
      nextColumnIndex -= 1;
      break;
    case "home":
      nextColumnIndex = 0;
      break;
    case "end":
      nextColumnIndex = lastColumnIndex;
      break;
    case "first":
      nextRowIndex = 0;
      nextColumnIndex = 0;
      break;
    case "last":
      nextRowIndex = lastRowIndex;
      nextColumnIndex = lastColumnIndex;
      break;
    case "page-up":
      nextRowIndex = Math.max(0, rowIndex - pageRowCount);
      break;
    case "page-down":
      nextRowIndex = Math.min(lastRowIndex, rowIndex + pageRowCount);
      break;
  }

  if (
    nextRowIndex < 0 ||
    nextRowIndex > lastRowIndex ||
    nextColumnIndex < 0 ||
    nextColumnIndex > lastColumnIndex
  ) {
    return { status: "clamped", cell: from, direction };
  }

  if (nextRowIndex === rowIndex && nextColumnIndex === columnIndex) {
    return { status: "clamped", cell: from, direction };
  }

  return {
    status: "moved",
    from,
    to: createCellAddress(
      order.rowIds[nextRowIndex] as TRowId,
      order.columnIds[nextColumnIndex] as TColumnId,
    ),
    direction,
  };
}
