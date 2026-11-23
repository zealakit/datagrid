import type { KeyboardEvent, MouseEventHandler, PointerEventHandler } from "react";
import type { DataGridCellAddress } from "@zealakit/datagrid-dom/types/index";
import type { DataGrid } from "@zealakit/datagrid-dom/types/index";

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
