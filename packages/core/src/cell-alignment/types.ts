import type { CellAddress } from "../foundation/identity.js";

export type CellHorizontalAlign = "left" | "center" | "right";
export type CellVerticalAlign = "top" | "middle" | "bottom";

export type CellAlignment = {
  readonly align?: CellHorizontalAlign | undefined;
  readonly verticalAlign?: CellVerticalAlign | undefined;
};

export type CellAlignmentEntry<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly alignment: CellAlignment;
};

export type CellAlignmentApi<TRowId, TColumnId> = {
  readonly getCellAlignment: (cell: CellAddress<TRowId, TColumnId>) => CellAlignment | undefined;
  readonly setCellAlignment: (
    cell: CellAddress<TRowId, TColumnId>,
    alignment: CellAlignment | undefined,
  ) => void;
  readonly setCellsAlignment: (entries: readonly CellAlignmentEntry<TRowId, TColumnId>[]) => void;
  readonly clearCellAlignment: (cell: CellAddress<TRowId, TColumnId>) => void;
  readonly clearAllCellAlignments: () => void;
};
