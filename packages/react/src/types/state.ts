import type { DataGridCellAddress, DataGridEditingSession } from "./editing.js";
import type { DataGridRange } from "./range.js";

export type DataGridSelectionState<TRowId, TColumnId> = {
  readonly activeCell: DataGridCellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: DataGridCellAddress<TRowId, TColumnId> | null;
  readonly range: DataGridRange<TRowId, TColumnId> | null;
};

export type DataGridState<TRowId, TColumnId> = DataGridSelectionState<TRowId, TColumnId> & {
  readonly editing: DataGridEditingSession<TRowId, TColumnId> | null;
  readonly version: number;
};

export type DataGridCellState = {
  readonly active: boolean;
  /**
   * True when this cell is `selectedCell` or inside the current range.
   */
  readonly selected: boolean;
  readonly editing: boolean;
  /**
   * Authoritative editability for this cell in the current view. False for a
   * read-only grid, a non-editable cell, or an unknown cell.
   */
  readonly editable: boolean;
};

export type DataGridCellProps = {
  readonly id: string;
  /**
   * Internal pointer-selection marker. Do not depend on its value.
   */
  readonly "data-data-grid-cell": "";
  readonly ref: (element: HTMLElement | null) => void;
  readonly role: "gridcell";
  readonly "aria-selected": boolean;
  readonly "aria-readonly"?: true;
  readonly tabIndex: number;
};

export type DataGridCellResult = DataGridCellState & {
  readonly cellProps: DataGridCellProps;
};
