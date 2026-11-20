import type { GridNavigationOrder } from "./types.js";

/** Maps each identifier to its position. Later duplicates win, but IDs are validated unique. */
export function createIndexMap<T>(ids: readonly T[]): Map<T, number> {
  const index = new Map<T, number>();

  ids.forEach((id, position) => {
    index.set(id, position);
  });

  return index;
}

/** Builds the frozen navigation order exposed to adapters and keyboard navigation. */
export function createNavigationOrder<TRowId, TColumnId>(
  rowIds: readonly TRowId[],
  columnIds: readonly TColumnId[],
  rowOrderIndex: Map<TRowId, number>,
  columnOrderIndex: Map<TColumnId, number>,
): GridNavigationOrder<TRowId, TColumnId> {
  return Object.freeze({
    rowIds,
    columnIds,
    getRowIndex: (rowId: TRowId) => rowOrderIndex.get(rowId) ?? -1,
    getColumnIndex: (columnId: TColumnId) => columnOrderIndex.get(columnId) ?? -1,
  });
}
