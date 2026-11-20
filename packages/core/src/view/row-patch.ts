import { GridError, sameIdentifier } from "../foundation/index.js";

export type RowPatch<TRow, TRowId> = {
  /** Rows to replace (same ID) or append (new ID). */
  readonly upsert?: readonly TRow[];
  /** IDs to remove. */
  readonly remove?: readonly TRowId[];
  /** Final order of the resulting row IDs; must list every remaining row exactly once. */
  readonly order?: readonly TRowId[];
};

/**
 * Applies a row patch to the current rows and returns the next array. Replacing existing rows keeps
 * the order and costs one array copy; the result feeds `updateView`, whose fast path then touches
 * only the replaced rows.
 */
export function applyRowPatch<TRow, TRowId>(
  rows: readonly TRow[],
  indexOf: (rowId: TRowId) => number | undefined,
  patch: RowPatch<TRow, TRowId>,
  getRowId: (row: TRow, index: number) => TRowId,
): TRow[] {
  let next = rows.slice();

  if (patch.upsert) {
    for (const row of patch.upsert) {
      const rowId = getRowId(row, next.length);
      const index = indexOf(rowId);

      if (
        index !== undefined &&
        index < next.length &&
        sameIdentifier(getRowId(next[index] as TRow, index), rowId)
      ) {
        next[index] = row;
      } else {
        next.push(row);
      }
    }
  }

  if (patch.remove && patch.remove.length > 0) {
    const removed = new Set(patch.remove);

    next = next.filter((row, index) => !removed.has(getRowId(row, index)));
  }

  if (patch.order) {
    const byId = new Map<TRowId, TRow>();

    next.forEach((row, index) => {
      byId.set(getRowId(row, index), row);
    });

    if (patch.order.length !== byId.size || new Set(patch.order).size !== byId.size) {
      throw new GridError("DG0012", "Row order must list every remaining row exactly once.");
    }

    next = patch.order.map((rowId) => {
      const row = byId.get(rowId);

      if (row === undefined) {
        throw new GridError("DG0012", "Row order lists an unknown row.", { details: { rowId } });
      }

      return row;
    });
  }

  return next;
}
