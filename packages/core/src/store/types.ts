import type { CellAddress, CellValue } from "../foundation/index.js";
import type { CellRange, GridColumn } from "../view/index.js";

/**
 * Identifies one editing session within a grid instance.
 */
export type EditingSessionId = string & {
  readonly __brand: "EditingSessionId";
};

export type EditingStatus = "editing" | "validating" | "committing";

export type EditError = {
  readonly phase: "validation" | "commit";
  readonly cause: unknown;
};

/**
 * Immutable snapshot of the single active editing session.
 */
export type EditingSession<TRowId, TColumnId> = {
  readonly id: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly initialValue: CellValue;
  readonly draftValue: CellValue;
  readonly revision: number;
  readonly status: EditingStatus;
  readonly error: EditError | null;
};

/**
 * The selection state exposed to adapters. `selectedCell` remains the
 * single-cell selection/focus cell; `range` describes a multi-cell selection
 * when present.
 */
export type GridSelectionState<TRowId, TColumnId> = {
  readonly activeCell: CellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: CellAddress<TRowId, TColumnId> | null;
  readonly range: CellRange<TRowId, TColumnId> | null;
};

/**
 * Immutable snapshot for one grid instance.
 */
export type GridState<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly GridColumn<TRow, TColumnId>[];
  readonly activeCell: CellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: CellAddress<TRowId, TColumnId> | null;
  readonly range: CellRange<TRowId, TColumnId> | null;
  readonly editing: EditingSession<TRowId, TColumnId> | null;
  readonly version: number;
};

export type GridStateListener<TRow, TRowId, TColumnId> = (
  state: GridState<TRow, TRowId, TColumnId>,
) => void;

export type GridCellListener = () => void;

export type GridRangeListener = () => void;
