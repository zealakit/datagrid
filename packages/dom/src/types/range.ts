import type { DataGridCellAddress } from "./editing.js";

export type DataGridRange<TRowId, TColumnId> = {
  readonly anchor: DataGridCellAddress<TRowId, TColumnId>;
  readonly focus: DataGridCellAddress<TRowId, TColumnId>;
};

export type DataGridRangeDirection = "forward" | "backward" | "none";

export type DataGridResolvedRange<TRowId, TColumnId> = {
  readonly anchor: DataGridCellAddress<TRowId, TColumnId>;
  readonly focus: DataGridCellAddress<TRowId, TColumnId>;
  readonly rowStart: TRowId;
  readonly rowEnd: TRowId;
  readonly columnStart: TColumnId;
  readonly columnEnd: TColumnId;
  readonly rowDirection: DataGridRangeDirection;
  readonly columnDirection: DataGridRangeDirection;
};

export type DataGridRangeChangeResult<TRowId, TColumnId> =
  | {
      readonly status: "set";
      readonly range: DataGridResolvedRange<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly range: DataGridResolvedRange<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-cell";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | { readonly status: "disabled" };

export type DataGridExtendRangeResult<TRowId, TColumnId> =
  | DataGridRangeChangeResult<TRowId, TColumnId>
  | { readonly status: "no-anchor" };

export type DataGridCollapseRangeResult<TRowId, TColumnId> =
  | {
      readonly status: "collapsed";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | { readonly status: "no-range" }
  | { readonly status: "disabled" };

export type DataGridClearRangeResult =
  | { readonly status: "cleared" }
  | { readonly status: "no-range" }
  | { readonly status: "disabled" };
