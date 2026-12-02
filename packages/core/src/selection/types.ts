import type { CellAddress } from "../foundation/index.js";
import type { ResolvedCellRange } from "../view/index.js";

export type RangeChangeResult<TRowId, TColumnId> =
  | {
      readonly status: "set";
      readonly range: ResolvedCellRange<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly range: ResolvedCellRange<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-cell";
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | { readonly status: "disabled" };

export type ExtendRangeResult<TRowId, TColumnId> =
  | RangeChangeResult<TRowId, TColumnId>
  | { readonly status: "no-anchor" };

export type CollapseRangeResult<TRowId, TColumnId> =
  | {
      readonly status: "collapsed";
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | { readonly status: "no-range" }
  | { readonly status: "disabled" };

export type ClearRangeResult =
  | { readonly status: "cleared" }
  | { readonly status: "no-range" }
  | { readonly status: "disabled" };
