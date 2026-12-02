/**
 * Stable logical identity for a cell.
 *
 * A cell is identified by the row's stable ID and the column's stable ID,
 * never by the row or column position. IDs are intentionally generic so the
 * implementation can support primitives and object references without
 * serializing them into a composite string.
 */
export type CellAddress<TRowId, TColumnId> = {
  readonly rowId: TRowId;
  readonly columnId: TColumnId;
};

/**
 * Creates an immutable logical cell address.
 */
export function createCellAddress<TRowId, TColumnId>(
  rowId: TRowId,
  columnId: TColumnId,
): CellAddress<TRowId, TColumnId> {
  return Object.freeze({ rowId, columnId });
}

/**
 * SameValueZero equality matches `Map`/`Set` key comparison: `NaN` equals
 * `NaN`, and `-0` equals `0`. Object IDs are compared by reference.
 *
 * @internal
 */
function sameValueZero(left: unknown, right: unknown): boolean {
  return (
    left === right ||
    (typeof left === "number" &&
      typeof right === "number" &&
      Number.isNaN(left) &&
      Number.isNaN(right))
  );
}

/**
 * Compares two addresses, including `null` for "no cell".
 *
 * Address object identity is never significant; only the row and column ID
 * values are compared.
 */
export function cellAddressesEqual<TRowId, TColumnId>(
  left: CellAddress<TRowId, TColumnId> | null,
  right: CellAddress<TRowId, TColumnId> | null,
): boolean {
  if (left === right) {
    return true;
  }

  if (left === null || right === null) {
    return false;
  }

  return sameValueZero(left.rowId, right.rowId) && sameValueZero(left.columnId, right.columnId);
}
