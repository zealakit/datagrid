import type { DataGridMessages } from "./messages/types.js";
import type { HTMLAttributes, ReactNode } from "react";
import type { DataGridPaginationResult } from "../../row-model/hooks.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridCellChange,
  DataGridContextMenuConfig,
  DataGridEditingBehavior,
  DataGridColumnGroup,
  DataGridColumnViewState,
  DataGridFillApplyResult,
  DataGridFillPlanResult,
  DataGridRowCommandResult,
  DataGridRowOp,
  DataGridRowSelectionState,
  DataGridFormulaGuard,
  DataGridSortingModel,
  DataGridFrozenLayoutOptions,
} from "../../types/index.js";
import type {
  DataGridColumns,
  DataGridRowContext,
  DataGridRowCustomProps,
  DataGridRowHeaderContext,
} from "./columns/column-types.js";

export type DataGridSelectionMode = false | "cell" | "range";

export type DataGridClipboardFeatures = {
  readonly copy?: boolean;
  readonly cut?: boolean;
  readonly paste?: boolean;
  /** Guards copied text against spreadsheet formula injection. Defaults to `prefix-quote`. */
  readonly formulaGuard?: DataGridFormulaGuard;
};

export type DataGridHistoryFeatures = {
  readonly limit?: number;
};

/**
 * Simple feature configuration. Capability-backed features (selection,
 * editing, clipboard, history) are fixed when the grid instance is created.
 * Changing them after mount recreates the managed instance only after an active
 * edit commits or cancels; the pending edit is never cancelled implicitly.
 * Resizing and row headers are presentation-level and update without
 * recreation.
 */
export type DataGridFeatures = {
  /** Defaults to "cell". `"range"` opts into pointer/Shift+Arrow ranges. */
  readonly selection?: DataGridSelectionMode;
  /** Defaults to enabled when a writer and editable columns exist. */
  readonly editing?: boolean;
  /** Defaults to disabled. Cut/paste additionally require a batch writer. */
  readonly clipboard?: boolean | DataGridClipboardFeatures;
  /** Defaults to disabled. Requires `onCellsChange` for undo/redo writes. */
  readonly history?: boolean | DataGridHistoryFeatures;
  /** Defaults to disabled. Uses the existing sizing/resize-handle APIs. */
  readonly columnResizing?: boolean;
  /** Defaults to disabled. Row resizing implies row headers. */
  readonly rowResizing?: boolean;
  /** Defaults to false unless `rowResizing` is enabled. */
  readonly rowHeaders?: boolean;
  /**
   * Click (Shift for multi) or Enter/Space on a header to sort. Rows are never mutated; the
   * displayed order is derived. Fixed when the instance is created.
   */
  readonly sorting?: boolean | DataGridSortingFeatures;
  /** Quick filter and/or per-column filter inputs. Fixed when the instance is created. */
  readonly filtering?: boolean | DataGridFilteringFeatures;
  /**
   * Tree data over a flat list with parent pointers (use `flattenSubRows` for nested data). Rows
   * are ordinary data rows; the container becomes a `treegrid`. Fixed when the instance is created.
   */
  readonly tree?: DataGridTreeFeatures;
  /** Page the displayed rows and render a pager. Fixed when the instance is created. */
  readonly pagination?: boolean | DataGridPaginationFeatures;
  /**
   * Group rows by columns with aggregates (`column.aggregate`) and an optional footer. Group
   * headers and the footer are never editable. Fixed when the instance is created; not combinable
   * with `tree`.
   */
  readonly grouping?: DataGridGroupingFeatures;
  /**
   * Column visibility, order, pinning and multi-level headers (`columnLayout`). Hidden columns are
   * not rendered, headers drag to reorder, pinned columns stick. Fixed when the instance is created;
   * use the `columnView` props for controlled layouts.
   */
  readonly columns?: boolean | DataGridColumnLayoutFeatures;
  /**
   * Checkbox column for checked-row selection (`true` is `"multiple"`), separate from the cell
   * range. Shift+click checks a range; the header checkbox selects all (O(1) exclude mode).
   */
  readonly rowSelection?: boolean | "single" | "multiple" | DataGridRowSelectionFeatures;
  /** Master-detail: an expand button per row and an app-rendered detail panel below it. */
  readonly rowDetail?: DataGridRowDetailFeatures;
  /** Rows pinned to the top/bottom (sticky, outside sort and filter). */
  readonly pinnedRows?: { readonly top?: readonly unknown[]; readonly bottom?: readonly unknown[] };
  /** Insert, delete, duplicate and reorder rows through your `commitRowChanges`. */
  readonly rowOperations?: DataGridRowOperationsFeatures;
  /**
   * A fill handle on the bottom-right cell of the selection: drag to fill down/up/right/left (needs
   * `selection: "range"`, editing and a batch writer). One history operation per fill.
   */
  readonly fillHandle?: boolean | DataGridFillHandleFeatures;
  /**
   * Built-in row virtualization (windowed rows, spacer rows, Fenwick-indexed offsets, scroll-to-cell
   * focus). Automatic above 1000 rows; pass `false` to render every row. The grid is wrapped in a
   * scroll viewport of `height` (default 480px). Presentation only: no data or selection changes.
   */
  readonly virtualization?: boolean | DataGridVirtualizationFeatures;
  /**
   * Adds "Export CSV" to the context menu (needs `contextMenu`). Exports the displayed rows and
   * columns with the column headers as the first row, formula-guarded by default.
   */
  readonly export?: boolean | DataGridExportFeatures;
};

export type DataGridExportFeatures = {
  /** Download name. Defaults to `"export.csv"`. */
  readonly filename?: string;
  readonly delimiter?: "," | ";" | "\t" | "|";
  readonly scope?: "all" | "visible" | "selection";
};

export type DataGridVirtualizationFeatures = {
  /** Extra rows rendered beyond the viewport on each side. Defaults to 5. */
  readonly overscan?: number;
  /** CSS height of the scroll viewport (number = px). Defaults to 480. */
  readonly height?: number | string;
};

export type DataGridFillHandleFeatures = {
  /** `"series"` (default) continues numbers, dates and trailing-number text. */
  readonly mode?: "copy" | "series";
  /** Called with every fill result (a failed fill never changes data). */
  onResult?(
    result: DataGridFillApplyResult<never, never> | DataGridFillPlanResult<never, never>,
  ): void;
};

export type DataGridRowSelectionFeatures = {
  readonly mode?: "single" | "multiple";
  isRowSelectable?(row: never): boolean;
  /** Accessible label of a row checkbox. Defaults to "Select row". */
  readonly rowLabel?: string | ((rowId: unknown) => string);
  /** Accessible label of the header checkbox. Defaults to "Select all rows". */
  readonly selectAllLabel?: string;
  /** Called after every change with the checked IDs (exclude mode expands to the source IDs). */
  onChange?(selection: DataGridRowSelectionState<unknown>): void;
};

export type DataGridRowDetailFeatures = {
  render(row: never, rowId: unknown): ReactNode;
  canExpand?(row: never): boolean;
  readonly initialExpanded?: Iterable<unknown>;
  /** Accessible label of the expand button. Defaults to "Expand row" / "Collapse row". */
  readonly toggleLabel?: (expanded: boolean) => string;
};

export type DataGridRowOperationsFeatures = {
  commitRowChanges?(ops: readonly DataGridRowOp<never, never>[]): void | Promise<void>;
  createRow?(): never;
  cloneRow?(row: never): never;
  /** Show a drag handle (and Alt+Shift+Arrow) on each row. Requires `commitRowChanges`. */
  readonly reorder?: boolean;
  /** Accessible label of the drag handle. Defaults to "Drag to reorder". */
  readonly dragLabel?: string;
  readonly allowReorderWhileSorted?: boolean;
  /** Called with every command result from the drag handle. */
  onResult?(result: DataGridRowCommandResult): void;
};

export type DataGridColumnLayoutFeatures = {
  readonly initial?: Partial<DataGridColumnViewState<string>>;
  readonly groups?: readonly DataGridColumnGroup<string>[];
  /** Drag headers (or Ctrl/Cmd+Shift+Arrow) to reorder. Defaults to `true`. */
  readonly reorder?: boolean;
  /** Apply sticky offsets to pinned columns. Defaults to `true`. */
  readonly pinnedStyles?: boolean;
  /** Content of a group header cell. Defaults to the group ID. */
  readonly groupHeader?: (groupId: string) => ReactNode;
};

export type DataGridGroupingFeatures = {
  /** Grouped columns in nesting order. */
  readonly columns: readonly string[];
  /** `true` / `"all"` expands every group; the default is collapsed. */
  readonly defaultExpanded?: boolean | "all";
  /** Add a totals row; `label` fills its first column. */
  readonly footer?: boolean | { readonly label?: unknown };
  /** Accessible label of the expand/collapse button. Defaults to "Expand group" / "Collapse group". */
  readonly toggleLabel?: (expanded: boolean) => string;
  /** Text of a group header cell. Defaults to the group key. Counts are app-owned. */
  readonly groupLabel?: (group: {
    readonly key: unknown;
    readonly columnId: string;
    readonly count: number;
  }) => ReactNode;
};

export type DataGridTreeFeatures = {
  /** Parent pointer of a row (`null`/`undefined` for roots). */
  readonly getParentId: (row: never) => unknown;
  readonly defaultExpanded?: "all" | readonly unknown[];
  readonly filterMode?: "keep-ancestors" | "leaf-only";
  /** Accessible label of the expand/collapse button. Defaults to "Expand row" / "Collapse row". */
  readonly toggleLabel?: (expanded: boolean) => string;
};

export type DataGridPaginationFeatures = {
  readonly pageSize?: number;
  readonly pageIndex?: number;
  /** The app supplies the page of rows (server paging); pass `rowCount` too. */
  readonly manual?: boolean;
  readonly rowCount?: number;
  /** Render the default pager. Defaults to `true`. */
  readonly pager?: boolean;
  /** Custom pager renderer overriding the default UI while reusing grid pagination state. */
  readonly renderPager?: (page: DataGridPaginationResult) => ReactNode;
  /** Pager labels (app-owned text). */
  readonly previousLabel?: string;
  readonly nextLabel?: string;
  readonly statusLabel?: (pageNumber: number, pageCount: number) => string;
};

export type DataGridSortingFeatures = {
  /** Allow Shift+click multi-column sort. Defaults to `true`. */
  readonly multi?: boolean;
  readonly initial?: DataGridSortingModel<string>;
  readonly locale?: string;
};

export type DataGridFilteringFeatures = {
  /** Render a quick filter input above the grid. Defaults to `true`. */
  readonly quickFilter?: boolean;
  /** Render a filter input in each column header. Defaults to `true`. */
  readonly columnFilters?: boolean;
  /** Accessible label for the quick filter input. Defaults to "Filter rows". */
  readonly quickFilterLabel?: string;
  /** Accessible label for a column filter input. Defaults to `Filter <header text>`. */
  readonly columnFilterLabel?: (columnLabel: string) => string;
};

export type DataGridProps<TRow, TRowId> = Omit<
  HTMLAttributes<HTMLTableElement>,
  | "children"
  | "dangerouslySetInnerHTML"
  | "role"
  | "tabIndex"
  | "aria-rowcount"
  | "aria-colcount"
  | "aria-multiselectable"
  | "aria-readonly"
  | "contextMenu"
> & {
  /** Not allowed in managed mode; use the external-instance variant instead. */
  readonly instance?: never;
  readonly rows: readonly TRow[];
  readonly columns: DataGridColumns<TRow>;
  readonly getRowId: (row: TRow, index: number) => TRowId;
  /** Declarative capability and presentation feature configuration. */
  readonly features?: DataGridFeatures;
  /** Opt-in double-click editing and explicit dismiss policies. */
  readonly editingBehavior?: DataGridEditingBehavior;
  /** Opt-in context menu; the application owns the rendered menu content. */
  readonly contextMenu?: DataGridContextMenuConfig<TRow, TRowId, string>;
  /** Opt-in sticky leading rows/columns, headers, and row-header gutter. */
  readonly frozenLayout?: DataGridFrozenLayoutOptions;
  /**
   * Convenience alias for `features.editing`. An explicit `features.editing`
   * value wins when both are provided.
   */
  readonly editable?: boolean;
  /**
   * Convenience alias for `features.clipboard`. An explicit `features.clipboard`
   * value wins when both are provided.
   */
  readonly clipboard?: boolean | DataGridClipboardFeatures;
  /**
   * Convenience alias for `features.history`. An explicit `features.history`
   * value wins when both are provided.
   */
  readonly history?: boolean | DataGridHistoryFeatures;
  /** Safe attributes for each data row. Internal role/index/height wins. */
  readonly rowProps?: (context: DataGridRowContext<TRow, TRowId>) => DataGridRowCustomProps;
  /**
   * Custom visible content for a row header. The row-header element, label
   * relationship, selection, and resize handle remain grid-managed.
   */
  readonly getRowHeader?: (context: DataGridRowHeaderContext<TRow, TRowId>) => ReactNode;
  /**
   * Writes one committed edit to application data. Editing is enabled when this
   * callback (or `onCellsChange`) and at least one editable column are present
   * when the managed instance is created; writer changes recreate it.
   */
  readonly onCellChange?: (
    change: DataGridCellChange<TRow, TRowId, string>,
  ) => void | Promise<void>;
  /** Atomic batch writer used by cut/paste/clear/undo/redo. */
  readonly onCellsChange?: (
    changes: readonly DataGridCellChange<TRow, TRowId, string>[],
  ) => void | Promise<void>;
  /**
   * Exposes the underlying adapter-owned instance. It is the same type and
   * behavior used by the Advanced API; no separate Simple instance exists.
   */
  readonly onGridReady?: (grid: DataGrid<TRow, TRowId, string>) => void;
  /**
   * Initial active/selected cell. `"first"` selects the first rendered cell.
   * Selection is applied once; later selection is Core-owned and uncontrolled.
   */
  readonly defaultActiveCell?: DataGridCellAddress<TRowId, string> | "first" | null;
  readonly emptyState?: ReactNode;
  /** Text for every Prebuilt string (English defaults; see `dataGridMessagesVi` / `dataGridMessagesZhCN`). */
  readonly messages?: Partial<DataGridMessages>;
};

/**
 * Presentation-only configuration for the external-instance Prebuilt grid.
 * Capability-backed behavior (selection, editing, clipboard, history) is fixed
 * when the supplied instance is created.
 */
export type DataGridExternalFeatures = Pick<
  DataGridFeatures,
  | "columnResizing"
  | "rowResizing"
  | "rowHeaders"
  | "filtering"
  | "pagination"
  | "grouping"
  | "columns"
  | "rowSelection"
  | "rowDetail"
  | "pinnedRows"
  | "rowOperations"
  | "fillHandle"
  | "virtualization"
  | "export"
>;

export type DataGridExternalInstanceProps<TRow, TRowId> = {
  /** The application-owned instance rendered by this component. */
  readonly instance: DataGrid<TRow, TRowId, string>;
};

/**
 * External-instance Prebuilt props. The supplied instance owns rows, columns,
 * capabilities, editing, history, and disposal; Prebuilt Components only render
 * its current view and presentation features.
 */
export type DataGridExternalProps<TRow, TRowId> = Omit<
  HTMLAttributes<HTMLTableElement>,
  | "children"
  | "dangerouslySetInnerHTML"
  | "role"
  | "tabIndex"
  | "aria-rowcount"
  | "aria-colcount"
  | "aria-multiselectable"
  | "aria-readonly"
  | "contextMenu"
> &
  DataGridExternalInstanceProps<TRow, TRowId> & {
    readonly rows?: never;
    readonly columns?: never;
    readonly getRowId?: never;
    /** Only presentation features are read in external mode. */
    readonly features?: DataGridExternalFeatures;
    /** Opt-in double-click editing and explicit dismiss policies. */
    readonly editingBehavior?: DataGridEditingBehavior;
    /** Opt-in context menu; the application owns the rendered menu content. */
    readonly contextMenu?: DataGridContextMenuConfig<TRow, TRowId, string>;
    /** Opt-in sticky leading rows/columns, headers, and row-header gutter. */
    readonly frozenLayout?: DataGridFrozenLayoutOptions;
    /** Safe attributes for each data row. Internal role/index/height wins. */
    readonly rowProps?: (context: DataGridRowContext<TRow, TRowId>) => DataGridRowCustomProps;
    /** Custom visible content for a row header; the element stays grid-managed. */
    readonly getRowHeader?: (context: DataGridRowHeaderContext<TRow, TRowId>) => ReactNode;
    /** Called once with the external instance after it is mounted. */
    readonly onGridReady?: (grid: DataGrid<TRow, TRowId, string>) => void;
    readonly emptyState?: ReactNode;
    readonly messages?: Partial<DataGridMessages>;
    readonly onCellChange?: never;
    readonly onCellsChange?: never;
    readonly defaultActiveCell?: never;
  };
