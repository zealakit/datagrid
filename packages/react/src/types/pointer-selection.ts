import type { KeyboardEvent, MouseEventHandler, PointerEventHandler } from "react";
import type { DataGridCellAddress } from "./editing.js";
import type { DataGrid } from "./data-grid.js";

export type DataGridEditorSlotProps<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
};

export type DataGridKeyboardHandler = (event: KeyboardEvent<HTMLElement>) => void;

export type DataGridRangeSelectionProps = {
  readonly onPointerDown: PointerEventHandler<HTMLElement>;
  readonly onDoubleClick: MouseEventHandler<HTMLElement>;
};

export type DataGridRangeSelectionResult = {
  readonly selectionProps: DataGridRangeSelectionProps;
};
