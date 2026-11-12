import type { CSSProperties } from "react";
import type {
  DataGridCellAddress,
  DataGridCellChangeCommitHandler,
  DataGridCellChangeValidator,
  DataGridCommitHandler,
  DataGridColumn,
  DataGridValidator,
  DataGridVirtualizationOptions,
} from "./editing";
import type { DataGridHeaderOptions } from "./headers";
import type { DataGridHistoryOptions } from "./history";
import type { DataGridSizingOptions } from "./sizing";

export type DataGridCapabilities = {
  readonly editable?: boolean;
  readonly selectable?: boolean;
  readonly rangeSelectable?: boolean;
  readonly clipboard?: {
    readonly copy?: boolean;
    readonly cut?: boolean;
    readonly paste?: boolean;
  };
};

export type DataGridResolvedCapabilities = {
  readonly editable: boolean;
  readonly selectable: boolean;
  readonly rangeSelectable: boolean;
  readonly clipboard: {
    readonly copy: boolean;
    readonly cut: boolean;
    readonly paste: boolean;
  };
};

export type DataGridCellEditabilityContext<TRow, TRowId, TColumnId> = {
  readonly row: TRow;
  readonly rowId: TRowId;
  readonly columnId: TColumnId;
};

export type DataGridCellEditabilityResolver<TRow, TRowId, TColumnId> = (
  context: DataGridCellEditabilityContext<TRow, TRowId, TColumnId>,
) => boolean;

export type CellActivationMode = "single-click" | "double-click";

export type DataGridOptions<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
  readonly getRowId: (row: TRow, index: number) => TRowId;
  readonly validateEdit?: DataGridValidator<TRow, TRowId, TColumnId>;
  readonly commitEdit?: DataGridCommitHandler<TRow, TRowId, TColumnId>;
  /**
   * Validates each proposed paste change. Cut clearing is not validated.
   */
  readonly validateCellChange?: DataGridCellChangeValidator<TRow, TRowId, TColumnId>;
  /**
   * Applies clipboard cut/paste changes to application-owned data. The
   * application is responsible for atomicity.
   */
  readonly commitCellChanges?: DataGridCellChangeCommitHandler<TRow, TRowId, TColumnId>;
  readonly history?: DataGridHistoryOptions;
  readonly virtualization?: DataGridVirtualizationOptions<TRowId, TColumnId>;
  readonly sizing?: DataGridSizingOptions<TRow, TRowId, TColumnId>;
  readonly headers?: DataGridHeaderOptions;
  /**
   * Interaction capabilities. All default to enabled. Capabilities are fixed for
   * the lifetime of the instance; per-cell editability is evaluated against the
   * current view.
   */
  readonly capabilities?: DataGridCapabilities;
  /**
   * Per-cell editability. Grid-level `editable: false` short-circuits this
   * callback. Thrown errors are treated as non-editable.
   */
  readonly isCellEditable?: DataGridCellEditabilityResolver<TRow, TRowId, TColumnId>;
  /**
   * Whether a cell becomes active on a single pointer click or on a native
   * double-click. Defaults to `"single-click"`. Keyboard activation is always
   * available regardless of this option.
   */
  readonly cellActivationMode?: CellActivationMode;
};

/**
 * Partial view replacement. Omitted dimensions keep their current value.
 * Duplicate row/column IDs throw before any view state changes.
 */
export type DataGridViewUpdate<TRow, TRowId, TColumnId> = {
  readonly rows?: readonly TRow[];
  readonly columns?: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
};

export type DataGridUpdateViewResult = {
  readonly status: "updated" | "unchanged";
  readonly selection: "preserved" | "clamped" | "cleared";
  readonly editing: "preserved" | "cancelled";
  readonly version: number;
};

/**
 * Stable snapshot of the current view. `columns` are adapter-owned definitions
 * (including editor components) and `version` is the store version at the last
 * view update.
 */
export type DataGridView<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
  readonly rowIds: readonly TRowId[];
  readonly columnIds: readonly TColumnId[];
  readonly version: number;
};

export type DataGridFrozenLayoutOptions = {
  /** Number of leading data rows kept in view while scrolling vertically. */
  readonly frozenRows?: number;
  /** Number of leading data columns kept in view while scrolling horizontally. */
  readonly frozenColumns?: number;
};

/**
 * Composable sticky-position helpers. The application supplies the scroll
 * container, table/div structure, and stacking context.
 */
export type DataGridFrozenLayout<TRowId, TColumnId> = {
  readonly frozenRows: number;
  readonly frozenColumns: number;
  readonly getRowStyle: (rowId: TRowId) => CSSProperties | undefined;
  readonly getCellStyle: (
    cell: DataGridCellAddress<TRowId, TColumnId>,
  ) => CSSProperties | undefined;
  readonly getHeaderRowStyle: () => CSSProperties;
  readonly getColumnHeaderStyle: (columnId: TColumnId) => CSSProperties | undefined;
  readonly getCornerStyle: () => CSSProperties;
};
