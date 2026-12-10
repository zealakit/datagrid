import type { CellHorizontalAlign, CellVerticalAlign } from "@zealakit/datagrid/cell-alignment";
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

export type DataGridRangeEdges = {
  readonly top: boolean;
  readonly right: boolean;
  readonly bottom: boolean;
  readonly left: boolean;
};

export type DataGridCellState = {
  readonly active: boolean;
  /**
   * True when this cell is `selectedCell` or inside the current range.
   */
  readonly selected: boolean;
  /** True only when this is the single selected cell (not merely inside a range). */
  readonly isSelectedCell: boolean;
  /** True when this cell is inside the current range. */
  readonly inRange: boolean;
  /** True when this cell is the range anchor. */
  readonly isRangeAnchor: boolean;
  /** Sides of this cell on the range perimeter; `null` outside a range. */
  readonly rangeEdges: DataGridRangeEdges | null;
  readonly editing: boolean;
  /**
   * Authoritative editability for this cell in the current view. False for a
   * read-only grid, a non-editable cell, or an unknown cell.
   */
  readonly editable: boolean;
  /** True when the search module is installed and this cell matches the query. */
  readonly searchMatch: boolean;
  /** True for the current search match. */
  readonly searchCurrent: boolean;
  /** Resolved horizontal alignment (`cellOverride ?? columnDefault`). */
  readonly align?: CellHorizontalAlign;
  /** Resolved vertical alignment (`cellOverride ?? columnDefault`). */
  readonly verticalAlign?: CellVerticalAlign;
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
  /** State markers for CSS (also for `forced-colors`): active cell, selected cell, inside the range, editing. */
  readonly "data-active"?: "";
  readonly "data-selected"?: "";
  readonly "data-in-range"?: "";
  readonly "data-editing"?: "";
  /** Present on cells of a server-side row that has not loaded yet (skeleton styling). */
  readonly "data-loading"?: "";
  /** Space-separated perimeter sides (`top right bottom left`) for CSS-only range styling. */
  readonly "data-range-edge"?: string;
  /** `"left"` / `"right"` for a pinned column (needs the column layout module). */
  readonly "data-pinned"?: "left" | "right";
  /** Present on the last left-pinned / first right-pinned cell. */
  readonly "data-pinned-edge"?: "";
  /** Present on search matches (`"current"` on the active match). */
  readonly "data-search-match"?: "" | "current";
  /** Present on the range anchor cell. */
  readonly "data-range-anchor"?: "";
  readonly "data-align"?: CellHorizontalAlign;
  readonly "data-vertical-align"?: CellVerticalAlign;
  readonly tabIndex: number;
};

export type DataGridCellResult = DataGridCellState & {
  /** True for a server-side placeholder row (its block is not loaded). */
  readonly loading: boolean;
  readonly cellProps: DataGridCellProps;
};
