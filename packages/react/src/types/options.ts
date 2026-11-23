import type { CSSProperties } from "react";
import type {
  DataGridCellAddress,
  DataGridCellChange,
  DataGridCellChangeError,
  DataGridFormulaGuard,
  DataGridOperationContext,
  DataGridCellChangeCommitHandler,
  DataGridCellChangeValidator,
  DataGridCommitHandler,
  DataGridColumn,
  DataGridValidator,
  DataGridVirtualizationOptions,
} from "./editing.js";
import type { DataGridModule } from "./modules.js";
import type { DataGridServerOptions } from "./server.js";
import type { DataGridRowModelOptions } from "./row-model.js";
import type { DataGridHeaderOptions } from "./headers.js";
import type { DataGridHistoryOptions } from "./history.js";
import type { DataGridSizingOptions } from "./sizing.js";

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
  /** Required unless `dataSource` is set (see `DataGridServerOptions`). */
  readonly rows?: readonly TRow[];
  readonly dataSource?: DataGridServerOptions<TRow, TRowId, TColumnId>["dataSource"];
  readonly rowCount?: DataGridServerOptions<TRow, TRowId, TColumnId>["rowCount"];
  readonly blockSize?: number;
  readonly maxBlocksInCache?: number;
  readonly writes?: DataGridServerOptions<TRow, TRowId, TColumnId>["writes"];
  readonly onWriteError?: DataGridServerOptions<TRow, TRowId, TColumnId>["onWriteError"];
  readonly applyCellChange?: DataGridServerOptions<TRow, TRowId, TColumnId>["applyCellChange"];
  readonly columns: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
  readonly getRowId: (row: TRow, index: number) => TRowId;
  readonly validateEdit?: DataGridValidator<TRow, TRowId, TColumnId>;
  readonly commitEdit?: DataGridCommitHandler<TRow, TRowId, TColumnId>;
  /**
   * Validates each proposed paste change. Cut clearing is not validated.
   */
  readonly validateCellChange?: DataGridCellChangeValidator<TRow, TRowId, TColumnId>;
  /**
   * Validates a whole paste at once and returns one error per invalid cell. It replaces
   * `validateCellChange` when both are set.
   */
  /**
   * Guards copied text against spreadsheet formula injection. Defaults to `off` for hooks and Base
   * Components; the Prebuilt `DataGrid` defaults to `prefix-quote`.
   */
  readonly formulaGuard?: DataGridFormulaGuard;
  readonly validateCellChanges?: (
    changes: readonly DataGridCellChange<TRow, TRowId, TColumnId>[],
    context: DataGridOperationContext,
  ) =>
    | readonly DataGridCellChangeError<TRowId, TColumnId>[]
    | Promise<readonly DataGridCellChangeError<TRowId, TColumnId>[]>;
  /** Per-cell paste validations that run at once (default 16); errors stay in input order. */
  readonly pasteValidationConcurrency?: number;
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
  /** Feature modules composed at creation, in order. See `DataGridModule`. */
  /** Row pipeline behavior when sorting/filtering modules are installed. */
  readonly rowModel?: DataGridRowModelOptions;
  readonly modules?: readonly DataGridModule<TRow, TRowId, TColumnId, unknown, unknown>[];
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
export type DataGridRowPatch<TRow, TRowId> = {
  /** Rows to replace (same ID) or append (new ID). */
  readonly upsert?: readonly TRow[];
  /** IDs to remove. */
  readonly remove?: readonly TRowId[];
  /** Final order of the remaining row IDs; must list each exactly once. */
  readonly order?: readonly TRowId[];
};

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

/**
 * Column pin target: a visible column index (`0`, `1`, …) or a column id
 * (`"code"`, `"actions"`). Numbers are always treated as visible indices.
 */
export type DataGridFrozenColumnRef = string | number;

export type DataGridFrozenLayoutOptions = {
  /** Number of leading data rows kept in view while scrolling vertically. */
  readonly frozenRows?: number;
  /**
   * Columns to keep visible while scrolling horizontally.
   * Pass visible indices and/or column ids — e.g. `[0, 1]`, `["code", "name"]`,
   * or both ends with `["code", "actions"]`.
   */
  readonly frozenColumns?: readonly DataGridFrozenColumnRef[];
  /**
   * Width reserved for an application-rendered row header/gutter. Defaults to
   * the grid header config; pass 0 when no row header is rendered.
   */
  readonly rowHeaderWidth?: number;
  /**
   * Height reserved for the application-rendered column header. Defaults to the
   * grid header config; pass 0 when column headers are hidden.
   */
  readonly columnHeaderHeight?: number;
};

export type DataGridFrozenRegion = "frozen-row" | "frozen-column" | "intersection";

export type DataGridFrozenColumnEdge = "start" | "end";

export type DataGridFrozenCellLayout<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly region: DataGridFrozenRegion;
  readonly frozenRow: boolean;
  readonly frozenColumn: boolean;
  readonly frozenColumnEdge?: DataGridFrozenColumnEdge;
  readonly top?: number;
  readonly left?: number;
  readonly right?: number;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

export type DataGridFrozenRowLayout<TRowId> = {
  readonly rowId: TRowId;
  readonly top: number;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

export type DataGridFrozenHeaderCellLayout<TColumnId> = {
  readonly columnId: TColumnId;
  readonly frozen: boolean;
  readonly frozenColumnEdge?: DataGridFrozenColumnEdge;
  readonly left?: number;
  readonly right?: number;
  readonly top: 0;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

export type DataGridFrozenRowHeaderLayout<TRowId> = {
  readonly rowId: TRowId;
  readonly frozenRow: boolean;
  readonly top?: number;
  readonly left: 0;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

/**
 * Composable sticky-position helpers. The application supplies the scroll
 * container, table/div structure, backgrounds, and visual styling.
 */
export type DataGridFrozenLayout<TRowId, TColumnId> = {
  readonly frozenRows: number;
  readonly frozenColumns: number;
  readonly frozenEndColumns: number;
  readonly getRowLayout: (rowId: TRowId) => DataGridFrozenRowLayout<TRowId> | undefined;
  readonly getCellLayout: (
    cell: DataGridCellAddress<TRowId, TColumnId>,
  ) => DataGridFrozenCellLayout<TRowId, TColumnId> | undefined;
  readonly getHeaderCellLayout: (columnId: TColumnId) => DataGridFrozenHeaderCellLayout<TColumnId>;
  readonly getRowHeaderLayout: (rowId: TRowId) => DataGridFrozenRowHeaderLayout<TRowId>;
  readonly getRowStyle: (rowId: TRowId) => CSSProperties | undefined;
  readonly getCellStyle: (
    cell: DataGridCellAddress<TRowId, TColumnId>,
  ) => CSSProperties | undefined;
  readonly getHeaderRowStyle: () => CSSProperties;
  readonly getHeaderCellStyle: (columnId: TColumnId) => CSSProperties;
  readonly getColumnHeaderStyle: (columnId: TColumnId) => CSSProperties | undefined;
  readonly getRowHeaderStyle: (rowId: TRowId) => CSSProperties;
  readonly getCornerStyle: () => CSSProperties;
};
