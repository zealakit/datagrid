import { createCellAddress } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { GridColumn } from "../view/index.js";
import type { CellChange } from "./types.js";

/** Builds one frozen change for the application batch callback (`commitCellChanges`). */
export function createCellChange<TRow, TRowId, TColumnId>(
  cell: CellAddress<TRowId, TColumnId>,
  row: TRow,
  column: GridColumn<TRow, TColumnId>,
  previousValue: unknown,
  value: unknown,
): CellChange<TRow, TRowId, TColumnId> {
  return Object.freeze({
    cell: createCellAddress(cell.rowId, cell.columnId),
    row,
    column,
    previousValue,
    value,
  });
}
