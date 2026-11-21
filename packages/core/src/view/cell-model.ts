import { createCellAddress } from "../foundation/index.js";
import type { CellEditabilityResolver, GridColumn, ResolvedGridCapabilities } from "./types.js";
import type { CellAddress } from "../foundation/index.js";
import { GridError } from "../foundation/index.js";

export type CellModelSource<TRow, TRowId, TColumnId> = {
  readonly rowsById: ReadonlyMap<TRowId, TRow>;
  readonly columnsById: ReadonlyMap<TColumnId, GridColumn<TRow, TColumnId>>;
  capabilities: ResolvedGridCapabilities;
  isSyntheticRow: (row: TRow) => boolean;
  editabilityResolver: CellEditabilityResolver<TRow, TRowId, TColumnId> | undefined;
};

/** Cell lookup and editability decisions over the current row/column model. */
export function createCellModel<TRow, TRowId, TColumnId>(
  k: CellModelSource<TRow, TRowId, TColumnId>,
) {
  const { rowsById, columnsById } = k;

  function assertCellExists(cell: CellAddress<TRowId, TColumnId>): void {
    if (!rowsById.has(cell.rowId) || !columnsById.has(cell.columnId)) {
      throw new GridError("DG0006", "Cell address does not exist in this grid.", {
        details: { rowId: cell.rowId, columnId: cell.columnId },
      });
    }
  }

  function getCellModel(cell: CellAddress<TRowId, TColumnId>): {
    row: TRow;
    column: GridColumn<TRow, TColumnId>;
  } | null {
    if (!rowsById.has(cell.rowId) || !columnsById.has(cell.columnId)) {
      return null;
    }

    return {
      row: rowsById.get(cell.rowId) as TRow,
      column: columnsById.get(cell.columnId) as GridColumn<TRow, TColumnId>,
    };
  }

  function canEditCellModel(rowId: TRowId, row: TRow, columnId: TColumnId): boolean {
    if (!k.capabilities.editable) {
      return false;
    }

    if (k.isSyntheticRow(row)) {
      return false;
    }

    const resolver = k.editabilityResolver;

    if (!resolver) {
      return true;
    }

    try {
      return resolver({ row, rowId, columnId });
    } catch {
      return false;
    }
  }

  function canEditCell(cell: CellAddress<TRowId, TColumnId>): boolean {
    const model = getCellModel(cell);

    return model ? canEditCellModel(cell.rowId, model.row, cell.columnId) : false;
  }

  function normalizeCell(
    cell: CellAddress<TRowId, TColumnId> | null,
  ): CellAddress<TRowId, TColumnId> | null {
    if (cell === null) {
      return null;
    }

    assertCellExists(cell);

    // Copy the address so later mutation of a caller-owned object cannot
    // silently mutate store state.
    return createCellAddress(cell.rowId, cell.columnId);
  }

  return { assertCellExists, getCellModel, canEditCellModel, canEditCell, normalizeCell };
}

export type CellModelApi<TRow, TRowId, TColumnId> = ReturnType<
  typeof createCellModel<TRow, TRowId, TColumnId>
>;
