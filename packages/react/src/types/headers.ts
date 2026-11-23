import type { KeyboardEventHandler, PointerEventHandler } from "react";
import type {
  DataGridColumn,
  DataGridColumnHeaderState,
  DataGridRowHeaderState,
} from "@zealakit/datagrid-dom/types/index";

export type DataGridHeaderProps = {
  readonly role: "rowheader" | "columnheader";
  readonly "aria-selected": boolean;
  /**
   * Only the first header in each axis is a tab stop; the rest are reachable
   * with arrow keys while staying out of the page tab order.
   */
  readonly tabIndex: 0 | -1;
  readonly "data-data-grid-row-header"?: "";
  readonly "data-data-grid-column-header"?: "";
  readonly "data-data-grid-row-index"?: number;
  readonly "data-data-grid-column-index"?: number;
  readonly "data-data-grid-corner-header"?: "";
  readonly onPointerDown: PointerEventHandler<HTMLElement>;
  readonly onKeyDown: KeyboardEventHandler<HTMLElement>;
};

export type DataGridRowHeaderResult<TRow, TRowId> = DataGridRowHeaderState<TRowId> & {
  readonly row: TRow;
  readonly headerProps: DataGridHeaderProps;
};

export type DataGridColumnHeaderResult<TRow, TRowId, TColumnId> =
  DataGridColumnHeaderState<TColumnId> & {
    readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
    readonly headerProps: DataGridHeaderProps;
  };

export type DataGridCornerHeaderResult = {
  readonly selected: boolean;
  readonly headerProps: DataGridHeaderProps;
};
