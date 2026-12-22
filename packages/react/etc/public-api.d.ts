import type { ButtonHTMLAttributes } from 'react';
import type { CellAlignment } from '@zealakit/datagrid/cell-alignment';
import type { CellAlignmentEntry } from '@zealakit/datagrid/cell-alignment';
import type { CellHorizontalAlign } from '@zealakit/datagrid/cell-alignment';
import type { CellVerticalAlign } from '@zealakit/datagrid/cell-alignment';
import type { ChangeEvent } from 'react';
import type { ClipboardEventHandler } from 'react';
import type { ComponentType } from 'react';
import { computePaginationSnapshot } from '@zealakit/datagrid/row-model';
import type { CSSProperties } from 'react';
import { ElementType } from 'react';
import { ForwardRefExoticComponent } from 'react';
import { getPaginationRange } from '@zealakit/datagrid/row-model';
import { HTMLAttributes } from 'react';
import type { KeyboardEvent as KeyboardEvent_2 } from 'react';
import type { KeyboardEventHandler } from 'react';
import type { LiHTMLAttributes } from 'react';
import type { MouseEvent as MouseEvent_2 } from 'react';
import type { MouseEventHandler } from 'react';
import type { PaginationRangeItem } from '@zealakit/datagrid/row-model';
import type { PaginationRangeOptions } from '@zealakit/datagrid/row-model';
import type { PaginationSnapshot } from '@zealakit/datagrid/row-model';
import type { PointerEvent as PointerEvent_2 } from 'react';
import type { PointerEventHandler } from 'react';
import type { ReactElement } from 'react';
import { ReactNode } from 'react';
import { RefAttributes } from 'react';
import type { RefObject } from 'react';
import type { SelectHTMLAttributes } from 'react';

/** `filterValue` is `[min, max]` (inclusive; `null` leaves a side open). Numbers and dates. */
export declare function between(cellValue: unknown, filterValue: unknown): boolean;

export declare type CellActivationMode = "single-click" | "double-click";

/**
 * Column layout: visibility, order, pinning and multi-level headers, keyed by column ID. Your
 * column definitions are never mutated or reordered; range, clipboard, history and keyboard follow
 * the visible order. Hidden columns still sort, filter and aggregate.
 */
export declare function columnLayout<TRow = unknown, TRowId = unknown, TColumnId = string>(options?: DataGridColumnLayoutOptions<TColumnId>): DataGridModule<TRow, TRowId, TColumnId, DataGridColumnLayoutApi<TColumnId>, DataGridColumnViewState<TColumnId>>;

/** Builds a comparator from a key function. */
export declare function compareBy<T>(key: (item: T) => unknown, compare?: (a: unknown, b: unknown) => number): (a: T, b: T) => number;

export declare function compareDate(a: unknown, b: unknown): number;

export declare function compareNumber(a: unknown, b: unknown): number;

/** Natural text order via `Intl.Collator` (numeric, so "item 2" < "item 10"). */
export declare function compareText(a: unknown, b: unknown, locale?: string): number;

export { computePaginationSnapshot }

/**
 * Creates one adapter-owned grid instance. The implementation is the framework-free runtime shared by
 * every adapter; this wrapper only keeps the React package's declaration self-contained.
 */
export declare function createDataGrid<TRow, TRowId, TColumnId>(options: DataGridOptions<TRow, TRowId, TColumnId>): DataGridInstance<TRow, TRowId, TColumnId>;

/** Browsers cap element sizes near 33.5 M px; stay well below it. */
export declare const DATA_GRID_DEFAULT_MAX_SCROLL_SIZE = 10000000;

/**
 * Ready-to-use DataGrid. It either manages one instance from `rows`/`columns`
 * or renders an application-owned instance supplied through `instance`; it
 * never does both.
 */
export declare function DataGrid<TRow, TRowId>(props: DataGridProps<TRow, TRowId> | DataGridExternalProps<TRow, TRowId>): ReactElement;

/**
 * The existing adapter-owned grid instance type, re-exported from the
 * component module so the public `DataGrid` name remains both a value and a
 * type.
 */
export declare type DataGrid<TRow, TRowId, TColumnId = string> = DataGridInstance<TRow, TRowId, TColumnId>;

export declare type DataGridAccessorColumnDef<TRow, TKey extends keyof TRow & string, TColumnId extends string = string, TType extends DataGridColumnType | undefined = undefined> = DataGridColumnBase<TRow, TRow[TKey], TColumnId> & {
    readonly accessorKey: TKey;
    readonly getValue?: never;
    readonly type?: TType;
} & DataGridColumnTypeCompatibility<TRow[TKey], TType>;

export declare type DataGridAccessorColumnVariants<TRow, TKey extends keyof TRow & string, TColumnId extends string> = {
    [TType in DataGridColumnType]: DataGridAccessorColumnDef<TRow, TKey, TColumnId, TType>;
}[DataGridColumnType] | DataGridAccessorColumnDef<TRow, TKey, TColumnId, undefined>;

export declare type DataGridAggregateFn<TRow = unknown> = (values: readonly unknown[], rows: readonly TRow[]) => unknown;

export declare type DataGridAggregateName = "sum" | "avg" | "min" | "max" | "count" | "countDistinct";

export declare type DataGridAnnouncementEvent<TRowId = unknown, TColumnId = unknown> = {
    readonly type: "active-cell";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly previousCell: DataGridCellAddress<TRowId, TColumnId> | null;
} | {
    readonly type: "range";
    readonly range: DataGridResolvedRange<TRowId, TColumnId> | null;
    readonly previousRange: DataGridResolvedRange<TRowId, TColumnId> | null;
} | {
    readonly type: "edit-start";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly type: "edit-end";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly type: "edit-validation-failed";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly error: unknown;
} | {
    readonly type: "clipboard";
    readonly operation: "copy" | "cut" | "paste";
    readonly status: "success" | "failure";
    readonly reason?: DataGridClipboardFailureReason;
    readonly rows?: number;
    readonly columns?: number;
    readonly changes?: number;
} | {
    readonly type: "clear";
    readonly status: "success" | "failure" | "unchanged";
    readonly cells?: number;
    readonly reason?: string;
} | {
    readonly type: "history";
    readonly action: "undo" | "redo";
};

export declare type DataGridAnnouncementFormatter<TRowId = unknown, TColumnId = unknown> = (event: DataGridAnnouncementEvent<TRowId, TColumnId>) => string | null | undefined;

export declare type DataGridAnnouncementsOptions<TRowId = unknown, TColumnId = unknown> = {
    readonly enabled?: boolean;
    readonly politeness?: "polite" | "assertive";
    /** Collapse rapid range updates (for example pointer drags) before announcing. */
    readonly rangeDelayMs?: number;
    readonly format?: DataGridAnnouncementFormatter<TRowId, TColumnId>;
};

export declare type DataGridAnnouncementsResult = {
    /** Speak a message of the application's own through the same page-wide region. */
    readonly announce: (message: string) => void;
};

/**
 * Measurement context for optional auto-fit hooks. `grid` is typed structurally
 * so this module can stay independent of the `DataGrid` instance type (avoids a
 * types-layer import cycle). Callers still pass the real adapter instance.
 */
export declare type DataGridAutoFitMeasurementContext<TRow, TRowId, TColumnId> = {
    readonly grid: {
        readonly rows: readonly TRow[];
        readonly columns: readonly {
            readonly id: TColumnId;
        }[];
        getColumnSize(columnId: TColumnId): DataGridColumnSize | null;
        getRowSize(rowId: TRowId): DataGridRowSize | null;
        setColumnWidth(columnId: TColumnId, width: number): DataGridSetColumnWidthResult<TColumnId>;
        setRowHeight(rowId: TRowId, height: number): DataGridSetRowHeightResult<TRowId>;
    };
    /** Mounted header/cell elements for the target column or row. */
    readonly elements: readonly HTMLElement[];
};

export declare type DataGridAutoFitOptions<TRow, TRowId, TColumnId> = {
    /**
     * Optional full-data measurement hook. Return a content size in pixels, or
     * undefined to let the adapter measure mounted DOM content.
     */
    readonly measureColumn?: (context: DataGridAutoFitMeasurementContext<TRow, TRowId, TColumnId> & {
        readonly columnId: TColumnId;
    }) => number | undefined;
    /** Optional full-data height measurement hook for rows. */
    readonly measureRow?: (context: DataGridAutoFitMeasurementContext<TRow, TRowId, TColumnId> & {
        readonly rowId: TRowId;
    }) => number | undefined;
};

export declare type DataGridAutoScroll = {
    /**
     * Starts scrolling while the pointer is near or past an edge. `onScroll` runs after every frame
     * that moved the container, with the last pointer position clamped into the container, so the
     * caller can hit-test again and keep a drag extending.
     */
    start(point: DataGridAutoScrollPoint, onScroll?: (point: DataGridAutoScrollPoint) => void): void;
    update(point: DataGridAutoScrollPoint): void;
    stop(): void;
};

export declare type DataGridAutoScrollOptions = {
    readonly scrollElementRef: RefObject<HTMLElement | null>;
    /** Width of the hot zone inside each edge, in px. Defaults to 40. */
    readonly edgeSize?: number;
    /** Fastest scroll speed in px per frame. Defaults to 24. */
    readonly maxSpeed?: number;
    /** Which axes scroll. Defaults to `"both"`. */
    readonly axis?: "vertical" | "horizontal" | "both";
};

export declare type DataGridAutoScrollPoint = {
    readonly x: number;
    readonly y: number;
};

export declare type DataGridBeginEditOptions = {
    readonly initialDraftValue?: DataGridCellValue;
};

export declare type DataGridBoundaryEdge = "top" | "bottom" | "left" | "right" | "escape";

export declare type DataGridBuiltinFilterName = "includesText" | "equals" | "notEquals" | "inSet" | "between" | "isEmpty" | "isNotEmpty" | "startsWith" | "regex" | "expression";

export declare type DataGridCancelResult<TRowId, TColumnId> = {
    readonly status: "cancelled";
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly status: "invalid-session";
    readonly sessionId: DataGridEditingSessionId;
} | {
    readonly status: "commit-in-progress";
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
};

export declare type DataGridCapabilities = {
    readonly editable?: boolean;
    readonly selectable?: boolean;
    readonly rangeSelectable?: boolean;
    readonly clipboard?: {
        readonly copy?: boolean;
        readonly cut?: boolean;
        readonly paste?: boolean;
    };
};

/**
 * Adapter-owned cell identity. It intentionally mirrors the Core shape so the
 * public declaration does not import the private Core package.
 */
export declare type DataGridCellAddress<TRowId, TColumnId> = {
    readonly rowId: TRowId;
    readonly columnId: TColumnId;
};

export declare type DataGridCellChange<TRow, TRowId, TColumnId> = {
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly row: TRow;
    readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
    readonly previousValue: DataGridCellValue;
    readonly value: DataGridCellValue;
};

export declare type DataGridCellChangeCommitHandler<TRow, TRowId, TColumnId> = (changes: readonly DataGridCellChange<TRow, TRowId, TColumnId>[], context: DataGridOperationContext) => void | Promise<void>;

export declare type DataGridCellChangeError<TRowId, TColumnId> = {
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly error: unknown;
};

export declare type DataGridCellChangeValidator<TRow, TRowId, TColumnId> = (change: DataGridCellChange<TRow, TRowId, TColumnId>, context: DataGridOperationContext) => DataGridEditValidationResult | Promise<DataGridEditValidationResult>;

/**
 * Safe cell attributes. Grid-managed identity, focus, and selection props are
 * intentionally omitted; they always win over custom props.
 */
export declare type DataGridCellCustomProps = Omit<HTMLAttributes<HTMLTableCellElement>, "children" | "role" | "tabIndex" | "aria-selected" | "aria-readonly" | "aria-colindex" | "id" | "dangerouslySetInnerHTML"> & {
    readonly [key: `data-${string}`]: string | number | boolean | undefined;
};

export declare type DataGridCellEditabilityContext<TRow, TRowId, TColumnId> = {
    readonly row: TRow;
    readonly rowId: TRowId;
    readonly columnId: TColumnId;
};

export declare type DataGridCellEditabilityResolver<TRow, TRowId, TColumnId> = (context: DataGridCellEditabilityContext<TRow, TRowId, TColumnId>) => boolean;

export declare type DataGridCellProps = {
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

export declare type DataGridCellRenderContext<TRow, TValue> = {
    readonly row: TRow;
    /** Zero-based visual row position. */
    readonly rowIndex: number;
    readonly column: DataGridResolvedColumn<TRow, TValue, string>;
    readonly columnId: string;
    readonly value: TValue;
    readonly active: boolean;
    readonly selected: boolean;
    readonly editing: boolean;
    readonly editable: boolean;
};

export declare type DataGridCellResult = DataGridCellState & {
    /** True for a server-side placeholder row (its block is not loaded). */
    readonly loading: boolean;
    readonly cellProps: DataGridCellProps;
};

export declare type DataGridCellState = {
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

export declare type DataGridCellValue = unknown;

export declare type DataGridClearCellsResult<TRowId, TColumnId> = {
    readonly status: "cleared";
    readonly cells: number;
} | {
    readonly status: "unchanged";
} | {
    readonly status: "failed";
    readonly reason: "no-selection" | "not-configured" | "editing-active" | "in-progress" | "too-large" | "commit-failed" | "not-editable";
    readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
    readonly error?: unknown;
};

export declare type DataGridClearRangeResult = {
    readonly status: "cleared";
} | {
    readonly status: "no-range";
} | {
    readonly status: "disabled";
};

/**
 * Optional per-column conversion between values and TSV text. Serialization is
 * used for copy/cut text; parsing is used for pasted text before validation.
 */
export declare type DataGridClipboardCodec = {
    readonly serialize?: (value: DataGridCellValue) => string;
    readonly parse?: (text: string) => DataGridCellValue;
    /** Overrides the grid's `formulaGuard` for this column's copied text. */
    readonly formulaGuard?: DataGridFormulaGuard;
};

export declare type DataGridClipboardFailureReason = "no-selection" | "no-data" | "no-target" | "invalid-target" | "not-configured" | "editing-active" | "in-progress" | "stale" | "commit-failed" | "validation-failed" | "duplicate" | "invalid-plan" | "unavailable" | "parse-failed" | "too-large" | "disabled" | "not-editable" | "codec-failed";

export declare type DataGridClipboardFeatures = {
    readonly copy?: boolean;
    readonly cut?: boolean;
    readonly paste?: boolean;
    /** Guards copied text against spreadsheet formula injection. Defaults to `prefix-quote`. */
    readonly formulaGuard?: DataGridFormulaGuard;
};

export declare type DataGridClipboardOperationResult<TRowId, TColumnId> = {
    readonly operation: "copy";
    readonly status: "copied";
    readonly rows: number;
    readonly columns: number;
} | {
    readonly operation: "cut";
    readonly status: "cut";
    readonly rows: number;
    readonly columns: number;
    readonly changes: number;
} | {
    readonly operation: "paste";
    readonly status: "pasted";
    readonly rows: number;
    readonly columns: number;
    readonly changes: number;
    /** Rows/columns dropped by `pasteOverflow: "clip"`; absent when everything fit. */
    readonly clipped?: {
        readonly rows: number;
        readonly columns: number;
    };
} | {
    readonly operation: "copy" | "cut" | "paste";
    readonly status: "failed";
    readonly reason: DataGridClipboardFailureReason;
    readonly errors?: readonly DataGridCellChangeError<TRowId, TColumnId>[];
    readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
    readonly error?: unknown;
};

export declare type DataGridClipboardOptions<TRowId, TColumnId> = {
    /**
     * What to do when pasted data does not fit below/right of the target. `"reject"` (default for
     * hooks and Base) fails with `invalid-target`; `"clip"` pastes the part that fits.
     */
    readonly pasteOverflow?: "reject" | "clip";
    /**
     * Formats written on copy/cut and read on paste. `"text"` (TSV) is always written; `"html"` also
     * writes a `<table>` and reads one on paste (Excel, Google Sheets, LibreOffice). The typed cache of
     * our own copies always wins. Defaults to `["text"]` for hooks and Base, `["text", "html"]` in Prebuilt.
     */
    readonly formats?: readonly ("text" | "html")[];
    /**
     * `"tile"` repeats a pasted block over a larger selected range that is a whole multiple of it.
     * Defaults to `"none"` for hooks and Base, `"tile"` in Prebuilt.
     */
    readonly pasteFill?: "none" | "tile";
    readonly onResult?: (result: DataGridClipboardOperationResult<TRowId, TColumnId>) => void;
};

export declare type DataGridClipboardProps = {
    readonly onCopy: ClipboardEventHandler<HTMLElement>;
    readonly onCut: ClipboardEventHandler<HTMLElement>;
    readonly onPaste: ClipboardEventHandler<HTMLElement>;
};

export declare type DataGridClipboardResult = {
    readonly clipboardProps: DataGridClipboardProps;
};

export declare type DataGridCollapseRangeResult<TRowId, TColumnId> = {
    readonly status: "collapsed";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly status: "no-range";
} | {
    readonly status: "disabled";
};

export declare type DataGridColumn<TRow, TRowId, TColumnId> = {
    readonly id: TColumnId;
    readonly getValue: (row: TRow) => DataGridCellValue;
    /**
     * Optional React editor component mounted only in the active editing cell.
     * This is the preferred column editor property.
     */
    readonly component?: DataGridEditorComponent<TRow, TRowId, TColumnId>;
    /** Minimum width in pixels for this column. */
    readonly minWidth?: number;
    /** Maximum width in pixels for this column. */
    readonly maxWidth?: number;
    /** Optional typed clipboard conversion for this column. */
    readonly clipboardCodec?: DataGridClipboardCodec;
    /** Sorting options; read only when the sorting module is installed. */
    readonly sort?: DataGridColumnSortOptions<TRow>;
    /** Filtering options; read only when the filtering module is installed. */
    readonly filter?: DataGridColumnFilterOptions<TRow>;
    /** Allow hiding this column through the column layout module. Defaults to `true`. */
    readonly hideable?: boolean;
    /** Allow moving this column through the column layout module. Defaults to `true`. */
    readonly reorderable?: boolean;
    /** Share of the remaining width; needs `grid.setContainerWidth` (Prebuilt measures it). */
    readonly flex?: number;
    /** Aggregate shown on group headers and the footer (needs the grouping module). */
    readonly aggregate?: DataGridAggregateName | DataGridAggregateFn<TRow>;
    /** Grouping options (needs the grouping module). */
    readonly group?: DataGridColumnGroupOptions<TRow>;
    /** Default horizontal alignment for cells in this column. */
    readonly align?: CellHorizontalAlign;
    /** Default vertical alignment for cells in this column. */
    readonly verticalAlign?: CellVerticalAlign;
};

export declare type DataGridColumnBase<TRow, TValue, TColumnId extends string = string> = {
    readonly id: TColumnId;
    readonly header?: ReactNode | ((context: DataGridColumnHeaderContext<TRow, TValue>) => ReactNode);
    /**
     * Defaults to "select" when options is present, otherwise "text".
     * `"date"` expects an ISO `YYYY-MM-DD` string; use a custom editor for Date
     * objects.
     */
    readonly type?: DataGridColumnType;
    /** Initial width in pixels; enable `features.columnResizing` to resize it. */
    readonly width?: number;
    readonly minWidth?: number;
    readonly maxWidth?: number;
    readonly editable?: boolean | ((context: DataGridColumnEditableContext<TRow>) => boolean);
    readonly formatValue?: (value: TValue, row: TRow) => ReactNode;
    readonly cell?: (context: DataGridCellRenderContext<TRow, TValue>) => ReactNode;
    /** Safe attributes merged onto the cell; internal identity/ARIA wins. */
    readonly cellProps?: DataGridCellCustomProps | ((context: DataGridCellRenderContext<TRow, TValue>) => DataGridCellCustomProps);
    /** Safe attributes merged onto the column header cell. */
    readonly headerProps?: DataGridHeaderCustomProps | ((context: DataGridColumnHeaderContext<TRow, TValue>) => DataGridHeaderCustomProps);
    /**
     * A typed Simple editor, or an existing Advanced editor whose row ID is
     * unknown. Custom editors take precedence over the built-in type editor.
     */
    readonly editor?: DataGridColumnEditorComponent<TRow, TValue> | DataGridEditorComponent<TRow, unknown, string>;
    /** Runs after the built-in type validation for editable columns. */
    readonly validate?: DataGridColumnValidator<TRow, TValue>;
    readonly options?: readonly DataGridSelectOption<TValue>[];
    /** Optional TSV conversion override; built-in types provide defaults. */
    readonly clipboardCodec?: DataGridClipboardCodec;
    /** Sorting (needs `features.sorting`). Defaults to sortable. */
    readonly sortable?: boolean;
    readonly sortComparator?: (a: TValue, b: TValue, rowA: TRow, rowB: TRow) => number;
    /** Value to sort by; defaults to the column value. */
    readonly sortValue?: (row: TRow) => unknown;
    /** Where empty values go regardless of direction. Defaults to `"last"`. */
    readonly sortUndefined?: "first" | "last";
    /** First click sorts descending. */
    readonly sortDescFirst?: boolean;
    /** Filtering (needs `features.filtering`): a built-in name or `(cell, filterValue, row)`. */
    readonly filterFn?: DataGridBuiltinFilterName | DataGridFilterFn<TRow>;
    /** Value to filter on; defaults to the column value. */
    readonly filterValue?: (row: TRow) => unknown;
    /** Include the column in the quick filter. Defaults to `true`. */
    readonly globalFilter?: boolean;
    /** Share of the remaining width; the grid measures its container to resolve it. */
    readonly flex?: number;
    /** Allow hiding this column through the column layout. Defaults to `true`. */
    readonly hideable?: boolean;
    /** Allow moving this column through the column layout. Defaults to `true`. */
    readonly reorderable?: boolean;
    /** Aggregate shown on group headers and the footer (needs `features.grouping`). */
    readonly aggregate?: DataGridAggregateName | DataGridAggregateFn<TRow>;
    /** Value that defines the group (for example a month bucket); defaults to the column value. */
    readonly groupValue?: (row: TRow) => unknown;
    /** Application-owned metadata; the grid never reads it. */
    readonly meta?: unknown;
};

export declare type DataGridColumnCommandStatus = "updated" | "unchanged" | "unknown-column" | "not-hideable" | "not-reorderable" | "last-visible";

/** Convenience alias for a computed-value column definition. */
export declare type DataGridColumnDef<TRow, TColumnId extends string = string> = DataGridValueColumnDef<TRow, TColumnId>;

export declare type DataGridColumnDragProps = {
    readonly "data-column-drag-id": string;
    readonly onPointerDown: (event: PointerEvent_2<HTMLElement>) => void;
    /** Swallows the click that ends a drag so it does not also sort or select. */
    readonly onClickCapture: (event: {
        stopPropagation(): void;
        preventDefault(): void;
    }) => void;
    /** Ctrl/Cmd+Shift+ArrowLeft/ArrowRight moves the column one slot. */
    readonly onKeyDown: (event: {
        readonly key: string;
        readonly ctrlKey: boolean;
        readonly metaKey: boolean;
        readonly shiftKey: boolean;
        preventDefault(): void;
    }) => void;
};

export declare type DataGridColumnDragState<TColumnId> = {
    readonly columnId: TColumnId;
    readonly overColumnId: TColumnId | null;
    readonly position: "before" | "after";
};

export declare type DataGridColumnEditableContext<TRow> = {
    readonly row: TRow;
    readonly columnId: string;
};

export declare type DataGridColumnEditorComponent<TRow, TValue> = ComponentType<DataGridColumnEditorProps<TRow, TValue>>;

/**
 * Typed editor props for the Simple API. The runtime contract is the existing
 * DataGridEditorProps contract; only the draft/initial/setValue value type is
 * narrowed. Row IDs are unknown here because reusable columns are independent
 * of an instance's getRowId.
 */
export declare type DataGridColumnEditorProps<TRow, TValue> = Omit<DataGridEditorProps<TRow, unknown, string>, "value" | "initialValue" | "setValue"> & {
    readonly value: TValue;
    readonly initialValue: TValue;
    readonly setValue: (value: TValue) => void;
};

export declare type DataGridColumnFacet = {
    readonly value: unknown;
    readonly count: number;
};

export declare type DataGridColumnFilter<TColumnId, TValue = unknown> = {
    readonly columnId: TColumnId;
    readonly value: TValue;
};

export declare type DataGridColumnFilterOptions<TRow> = {
    /** A built-in filter name or a custom function. Defaults to `"includesText"`. */
    readonly fn?: DataGridBuiltinFilterName | DataGridFilterFn<TRow>;
    /** Value to filter on; defaults to `getValue`. */
    readonly value?: (row: TRow) => unknown;
    /** Include the column in the quick filter. Defaults to `true`. */
    readonly global?: boolean;
};

/** A header group; children are column IDs or nested groups. */
export declare type DataGridColumnGroup<TColumnId> = {
    readonly id: string;
    readonly children: readonly (TColumnId | DataGridColumnGroup<TColumnId>)[];
};

export declare type DataGridColumnGroupOptions<TRow> = {
    /** Value that defines the group (for example a month bucket); defaults to `getValue`. */
    readonly value?: (row: TRow) => unknown;
};

export declare type DataGridColumnHeaderContext<TRow, TValue> = {
    readonly column: DataGridResolvedColumn<TRow, TValue, string>;
    /**
     * One-based data-column position. This excludes a visual row-header gutter,
     * if one is rendered.
     */
    readonly columnIndex: number;
};

export declare type DataGridColumnHeaderOptions = {
    /**
     * One-based column position in the full grid.
     */
    readonly columnIndex?: number;
};

export declare type DataGridColumnHeaderProps = {
    readonly role: "columnheader";
    readonly "aria-colindex"?: number;
};

export declare type DataGridColumnHeaderResult<TRow, TRowId, TColumnId> = DataGridColumnHeaderState<TColumnId> & {
    readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
    readonly headerProps: DataGridHeaderProps;
};

export declare type DataGridColumnHeaderState<TColumnId = unknown> = {
    readonly columnId: TColumnId;
    readonly label: string | null;
    readonly selected: boolean;
};

export declare type DataGridColumnLayoutApi<TColumnId> = {
    getColumnView(): DataGridColumnViewState<TColumnId>;
    /** Replaces the layout (controlled mode). Unknown IDs are ignored. */
    setColumnView(view: Partial<DataGridColumnViewState<TColumnId>>): void;
    /** Displayed column IDs: left pinned, centre, right pinned. */
    getDisplayedColumnIds(): readonly TColumnId[];
    setColumnHidden(columnId: TColumnId, hidden: boolean): DataGridColumnCommandStatus;
    toggleColumn(columnId: TColumnId): DataGridColumnCommandStatus;
    showAllColumns(): DataGridColumnCommandStatus;
    /** `toIndex` is a position among displayed columns, clamped to the column's pin group. */
    moveColumn(columnId: TColumnId, target: DataGridColumnMoveTarget<TColumnId>): DataGridColumnCommandStatus;
    setColumnOrder(order: readonly TColumnId[]): DataGridColumnCommandStatus;
    pinColumn(columnId: TColumnId, side: "left" | "right" | null): DataGridColumnCommandStatus;
    /** Header rows for the current layout. */
    getHeaderRows(): readonly DataGridHeaderRow<TColumnId>[];
};

export declare type DataGridColumnLayoutFeatures = {
    readonly initial?: Partial<DataGridColumnViewState<string>>;
    readonly groups?: readonly DataGridColumnGroup<string>[];
    /** Drag headers (or Ctrl/Cmd+Shift+Arrow) to reorder. Defaults to `true`. */
    readonly reorder?: boolean;
    /** Apply sticky offsets to pinned columns. Defaults to `true`. */
    readonly pinnedStyles?: boolean;
    /** Content of a group header cell. Defaults to the group ID. */
    readonly groupHeader?: (groupId: string) => ReactNode;
};

export declare type DataGridColumnLayoutOptions<TColumnId> = {
    readonly initial?: Partial<DataGridColumnViewState<TColumnId>>;
    readonly groups?: readonly DataGridColumnGroup<TColumnId>[];
    /** Called after every layout change, for persistence or controlled state. */
    readonly onChange?: (view: DataGridColumnViewState<TColumnId>) => void;
};

export declare type DataGridColumnLayoutResult<TColumnId> = {
    readonly view: DataGridColumnViewState<TColumnId>;
    /** Displayed column IDs: left pinned, centre, right pinned. */
    readonly displayedColumnIds: readonly TColumnId[];
    readonly headerRows: readonly DataGridHeaderRow<TColumnId>[];
    readonly setColumnView: DataGridColumnLayoutApi<TColumnId>["setColumnView"];
    readonly setColumnHidden: DataGridColumnLayoutApi<TColumnId>["setColumnHidden"];
    readonly toggleColumn: DataGridColumnLayoutApi<TColumnId>["toggleColumn"];
    readonly showAllColumns: DataGridColumnLayoutApi<TColumnId>["showAllColumns"];
    readonly moveColumn: DataGridColumnLayoutApi<TColumnId>["moveColumn"];
    readonly setColumnOrder: DataGridColumnLayoutApi<TColumnId>["setColumnOrder"];
    readonly pinColumn: DataGridColumnLayoutApi<TColumnId>["pinColumn"];
};

export declare type DataGridColumnMoveTarget<TColumnId> = number | {
    readonly before: TColumnId;
} | {
    readonly after: TColumnId;
};

export declare type DataGridColumnResizeResult = DataGridColumnSizeResult & {
    readonly handleProps: DataGridResizeHandleProps;
};

export declare type DataGridColumnResizeSession<TColumnId> = {
    readonly id: DataGridResizeSessionId;
    readonly axis: "column";
    readonly columnId: TColumnId;
    readonly startSize: number;
    readonly size: number;
    readonly minSize: number;
    readonly maxSize: number;
};

export declare type DataGridColumnResizeStartResult<TRowId, TColumnId> = {
    readonly status: "started";
    readonly session: DataGridColumnResizeSession<TColumnId>;
} | {
    readonly status: "resize-active";
    readonly session: DataGridResizeSession<TRowId, TColumnId>;
} | {
    readonly status: "invalid-column";
    readonly columnId: TColumnId;
};

/**
 * Column array accepted by `<DataGrid>`. The mapped accessor union preserves
 * each accessor column's value type. Row identity is intentionally not a
 * column generic: reusable columns are independent of an instance's getRowId.
 */
export declare type DataGridColumns<TRow, TColumnId extends string = string> = readonly ({
    [TKey in keyof TRow & string]: DataGridAccessorColumnVariants<TRow, TKey, TColumnId>;
}[keyof TRow & string] | DataGridValueColumnDef<TRow, TColumnId>)[];

export declare type DataGridColumnSize = {
    readonly width: number;
    readonly minWidth: number;
    readonly maxWidth: number;
};

export declare type DataGridColumnSizeResult = DataGridColumnSize & {
    readonly resizing: boolean;
};

export declare type DataGridColumnSortOptions<TRow> = {
    /** Defaults to `true` when the sorting module is installed. */
    readonly sortable?: boolean;
    readonly comparator?: (a: unknown, b: unknown, rowA: TRow, rowB: TRow) => number;
    /** Value to sort by; defaults to `getValue`. */
    readonly value?: (row: TRow) => unknown;
    /** Where empty values go regardless of direction. Defaults to `"last"`. */
    readonly undefined?: "first" | "last";
    /** First click sorts descending. */
    readonly descFirst?: boolean;
};

/**
 * Display/editor category for a Simple column. `date` uses an ISO
 * `YYYY-MM-DD` string by default; use `formatValue` and a custom editor for
 * Date objects.
 */
export declare type DataGridColumnType = "text" | "number" | "select" | "date" | "boolean" | "custom";

export declare type DataGridColumnTypeCompatibility<TValue, TType extends DataGridColumnType | undefined> = TType extends undefined ? unknown : TType extends "select" | "custom" ? unknown : Exclude<TValue, null | undefined> extends DataGridColumnTypeValue<Exclude<TType, undefined>> ? unknown : {
    readonly __incompatibleColumnType: TType;
};

export declare type DataGridColumnTypeValue<TType extends DataGridColumnType> = TType extends "text" | "date" ? string : TType extends "number" ? number : TType extends "boolean" ? boolean : unknown;

export declare type DataGridColumnValidationContext<TRow, TValue> = {
    readonly row: TRow;
    readonly columnId: string;
    /** The current draft, or null for an empty built-in value. */
    readonly value: TValue | null;
    readonly previousValue: unknown;
};

export declare type DataGridColumnValidationResult = boolean | string | DataGridEditValidationResult;

export declare type DataGridColumnValidator<TRow, TValue> = (context: DataGridColumnValidationContext<TRow, TValue>) => DataGridColumnValidationResult | Promise<DataGridColumnValidationResult>;

/** Column layout state, keyed by column ID and independent of the column definitions. */
export declare type DataGridColumnViewState<TColumnId> = {
    /** Full order including hidden columns. */
    readonly order: readonly TColumnId[];
    readonly hidden: ReadonlySet<TColumnId>;
    readonly pinned: {
        readonly left: readonly TColumnId[];
        readonly right: readonly TColumnId[];
    };
};

export declare type DataGridColumnVisibilityItem<TColumnId> = {
    readonly id: TColumnId;
    readonly visible: boolean;
    /** `false` when the column definition sets `hideable: false`. */
    readonly hideable: boolean;
};

export declare type DataGridCommitHandler<TRow, TRowId, TColumnId> = (context: DataGridEditContext<TRow, TRowId, TColumnId>) => void | Promise<void>;

export declare type DataGridCommitResult<TRowId, TColumnId> = {
    readonly status: "committed";
    readonly change: DataGridEditChange<TRowId, TColumnId>;
} | {
    readonly status: "unchanged";
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly status: "validation-failed";
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly error: unknown;
} | {
    readonly status: "commit-failed";
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly error: unknown;
} | {
    readonly status: "invalid-session";
    readonly sessionId: DataGridEditingSessionId;
} | {
    readonly status: "superseded";
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly status: "commit-in-progress";
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly sessionStatus: "validating" | "committing";
} | {
    readonly status: "not-editable";
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
};

export declare type DataGridContainerOptions = {
    /**
     * Total grid rows when known, including header rows. Omit if unknown.
     */
    readonly rowCount?: number;
    /**
     * Total grid columns when known. Omit if unknown.
     */
    readonly columnCount?: number;
};

export declare type DataGridContainerProps = {
    /** `"treegrid"` when the tree module is installed. */
    readonly role: "grid" | "treegrid";
    readonly ref: (element: HTMLElement | null) => void;
    /**
     * `0` only when the grid has no active cell yet, so keyboard users can tab
     * into the grid. Once a cell is active the container is a programmatic
     * fallback with `tabIndex=-1` and the active cell owns the tab stop.
     */
    readonly tabIndex: 0 | -1;
    readonly "aria-rowcount"?: number;
    readonly "aria-colcount"?: number;
    readonly "aria-multiselectable": true;
    readonly "aria-readonly"?: true;
};

export declare type DataGridContainerResult = {
    readonly gridProps: DataGridContainerProps;
};

/**
 * A menu action is presentation-agnostic. The adapter owns invocation and
 * availability metadata; consumers own rendering and styling.
 */
export declare type DataGridContextMenuAction<TRow, TRowId, TColumnId> = {
    readonly id: string;
    readonly label: string;
    readonly group?: string;
    readonly order?: number;
    readonly disabled?: boolean;
    readonly hidden?: boolean;
    readonly shortcut?: string;
    readonly onSelect: (context: DataGridContextMenuActionContext<TRow, TRowId, TColumnId>) => void | Promise<void>;
};

export declare type DataGridContextMenuActionContext<TRow, TRowId, TColumnId> = {
    readonly grid: DataGridInstance<TRow, TRowId, TColumnId>;
    readonly state: DataGridContextMenuState<TRowId, TColumnId>;
    readonly close: (options?: DataGridContextMenuCloseOptions) => void;
};

export declare type DataGridContextMenuActionResult = {
    readonly status: "success";
    readonly actionId: string;
} | {
    readonly status: "failed";
    readonly actionId: string;
    readonly error: unknown;
} | {
    readonly status: "unavailable";
    readonly actionId: string;
    readonly reason: "closed" | "disabled" | "unknown" | "busy";
};

export declare type DataGridContextMenuCloseOptions = {
    readonly restoreFocus?: boolean;
};

/**
 * Opt-in Prebuilt context-menu composition. The adapter keeps positioning,
 * focus, keyboard, outside-click, capability checks, and built-in actions; the
 * application keeps the visual menu UI through `render`.
 */
export declare type DataGridContextMenuConfig<TRow, TRowId, TColumnId> = Pick<DataGridContextMenuOptions<TRow, TRowId, TColumnId>, "enabled" | "actions" | "labels" | "shouldOpen" | "onOpen" | "onClose" | "onResult"> & {
    /** Accessible name for the menu surface. Defaults to "Cell actions". */
    readonly label?: string;
    readonly render: (props: DataGridContextMenuRenderProps<TRow, TRowId, TColumnId>) => ReactNode;
};

export declare type DataGridContextMenuItemProps = {
    readonly role: "menuitem";
    readonly disabled: boolean;
    readonly tabIndex: -1;
    readonly onClick: () => void;
};

export declare type DataGridContextMenuOptions<TRow, TRowId, TColumnId> = {
    readonly enabled?: boolean;
    /**
     * Replaces the built-in action labels (the hook ships English defaults; Prebuilt passes its
     * localized messages here).
     */
    readonly labels?: Partial<Record<"copy" | "paste" | "cut" | "clear" | "select-all", string>>;
    /**
     * Additional actions. Built-in IDs are reserved; duplicate custom IDs are
     * ignored deterministically. The array is reactive: add or remove actions by
     * changing it.
     */
    readonly actions?: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[];
    /** Return false to leave a target's native context menu untouched. */
    readonly shouldOpen?: (context: {
        readonly event: MouseEvent_2<HTMLElement>;
        readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }) => boolean;
    readonly onOpen?: (state: DataGridContextMenuState<TRowId, TColumnId>) => void;
    readonly onClose?: (state: DataGridContextMenuState<TRowId, TColumnId>) => void;
    readonly onResult?: (result: DataGridContextMenuActionResult) => void;
};

export declare type DataGridContextMenuProps = {
    readonly onContextMenu: MouseEventHandler<HTMLElement>;
    /** Opens the menu for the focused cell with Shift+F10 or the ContextMenu key. */
    readonly onKeyDown?: KeyboardEventHandler<HTMLElement>;
};

export declare type DataGridContextMenuRenderProps<TRow, TRowId, TColumnId> = {
    readonly state: DataGridContextMenuState<TRowId, TColumnId>;
    readonly items: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[];
    readonly close: (options?: DataGridContextMenuCloseOptions) => void;
    readonly execute: (actionId: string) => Promise<DataGridContextMenuActionResult>;
    readonly getItemProps: (action: DataGridContextMenuAction<TRow, TRowId, TColumnId>) => DataGridContextMenuItemProps;
};

export declare type DataGridContextMenuResult<TRow, TRowId, TColumnId> = {
    readonly state: DataGridContextMenuState<TRowId, TColumnId> | null;
    readonly actions: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[];
    readonly contextMenuProps: DataGridContextMenuProps;
    readonly close: (options?: DataGridContextMenuCloseOptions) => void;
    readonly execute: (actionId: string) => Promise<DataGridContextMenuActionResult>;
};

export declare type DataGridContextMenuState<TRowId, TColumnId> = {
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly clientX: number;
    readonly clientY: number;
};

/**
 * Result of copying the current selection through the adapter command API.
 * The payload is TSV text so applications can write it to the system clipboard
 * from a toolbar or context menu.
 */
export declare type DataGridCopySelectionResult<TRowId, TColumnId> = {
    readonly status: "copied";
    readonly text: string;
    readonly rows: number;
    readonly columns: number;
} | {
    readonly status: "no-selection";
} | {
    readonly status: "disabled";
}
/** The selection exceeds the copy limit (100 000 cells); `cells` is its size. */
| {
    readonly status: "too-large";
    readonly cells: number;
} | {
    readonly status: "failed";
    readonly reason: "codec-failed";
    readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
    readonly error: unknown;
};

export declare type DataGridCornerHeaderResult = {
    readonly selected: boolean;
    readonly headerProps: DataGridHeaderProps;
};

export declare type DataGridCsvChunkOptions<TColumnId = string> = DataGridCsvExportOptions<TColumnId> & {
    /** Rows per yielded chunk. Defaults to 1000. */
    readonly chunkSize?: number;
};

export declare type DataGridCsvExportOptions<TColumnId = string> = DataGridExportOptions<TColumnId> & {
    readonly delimiter?: "," | ";" | "\t" | "|";
    /** Prefix a UTF-8 BOM so Excel opens the file as UTF-8. Defaults to `false`. */
    readonly bom?: boolean;
    /** Defaults to `"prefix-quote"`. */
    readonly formulaGuard?: "off" | "prefix-quote" | "strip";
};

export declare type DataGridCsvImportOptions<TRowId, TColumnId> = {
    readonly delimiter?: "," | ";" | "\t" | "|" | "auto";
    /** Skip the first record. Defaults to `false`. */
    readonly hasHeader?: boolean;
    /** Where the first cell lands. Defaults to the active/selected cell. */
    readonly target?: {
        readonly rowId: TRowId;
        readonly columnId: TColumnId;
    };
};

export declare type DataGridCutSelectionResult<TRowId, TColumnId> = {
    readonly status: "cut";
    readonly text: string;
    readonly rows: number;
    readonly columns: number;
    readonly changes: number;
} | {
    readonly status: "unchanged";
    readonly text: string;
    readonly rows: number;
    readonly columns: number;
    readonly changes: 0;
} | {
    readonly status: "failed";
    readonly reason: DataGridClipboardFailureReason;
    /** Present when a cut plan was created before the clear failed. */
    readonly text?: string;
    readonly rows?: number;
    readonly columns?: number;
    readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
    readonly error?: unknown;
};

/** Everything the grid asks of the application: rows for a window, sorted and filtered by the server. */
export declare type DataGridDataSource<TRow, TColumnId> = {
    getRows(request: DataGridDataSourceRequest<TColumnId>): Promise<DataGridDataSourceResponse<TRow>>;
};

/** One block request. `end` is exclusive. Aborts when the model changes or the grid is disposed. */
export declare type DataGridDataSourceRequest<TColumnId> = {
    readonly start: number;
    readonly end: number;
    readonly sorting: DataGridSortingModel<TColumnId>;
    readonly filters: DataGridFilterModel<TColumnId>;
    /** Pass it to `fetch` to cancel stale requests. */
    readonly signal: AbortSignal;
};

export declare type DataGridDataSourceResponse<TRow> = {
    readonly rows: readonly TRow[];
    /** The total when known; `"unknown"` (or omitted) keeps an infinite result going. */
    readonly rowCount?: number | "unknown";
};

export declare type DataGridEditChange<TRowId, TColumnId> = {
    readonly type: "edit-committed";
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly previousValue: DataGridCellValue;
    readonly value: DataGridCellValue;
};

export declare type DataGridEditContext<TRow, TRowId, TColumnId> = {
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly row: TRow;
    readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
    readonly previousValue: DataGridCellValue;
    readonly value: DataGridCellValue;
    /**
     * Aborts when the draft is superseded, the session ends or the grid is disposed. Pass it to
     * `fetch` to cancel network validation.
     */
    readonly signal: AbortSignal;
};

/**
 * What happens to the active edit session when the user clicks outside the
 * editor. `"none"` leaves the session untouched; commit/cancel are explicit
 * policies. Scroll and unmount never dismiss a session.
 */
export declare type DataGridEditDismissAction = "none" | "commit" | "cancel";

export declare type DataGridEditDismissOptions = {
    readonly outsideClick?: DataGridEditDismissAction;
    readonly cellClick?: DataGridEditDismissAction;
    /**
     * Return true for app-owned portals/controls that must not dismiss the
     * session. The adapter already exempts elements marked with
     * `data-datagrid-editor`; page-level form controls are not exempt.
     */
    readonly isExempt?: (target: Element) => boolean;
};

export declare type DataGridEditError = {
    readonly phase: "validation" | "commit";
    readonly cause: unknown;
};

/**
 * Opt-in Prebuilt editing interaction policy. Business validation and writing
 * remain application-owned; these settings only decide when editing starts and
 * how an active session is dismissed.
 */
export declare type DataGridEditingBehavior = {
    readonly startOnDoubleClick?: boolean;
    readonly dismiss?: DataGridEditDismissOptions;
};

export declare type DataGridEditingSession<TRowId, TColumnId> = {
    readonly id: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly initialValue: DataGridCellValue;
    readonly draftValue: DataGridCellValue;
    readonly revision: number;
    readonly status: DataGridEditingStatus;
    readonly error: DataGridEditError | null;
};

export declare type DataGridEditingSessionId = string & {
    readonly __brand: "EditingSessionId";
};

export declare type DataGridEditingStatus = "editing" | "validating" | "committing";

export declare type DataGridEditInteractionHandlers = {
    readonly onDoubleClick: MouseEventHandler<HTMLElement>;
};

/**
 * Mounts the column editor only for the currently edited cell. Render this
 * inside each cell (or in an application-controlled overlay); non-editing cells
 * render nothing.
 */
export declare function DataGridEditor<TRow, TRowId, TColumnId>(props: DataGridEditorSlotProps<TRow, TRowId, TColumnId>): ReactElement | null;

export declare type DataGridEditorA11y = {
    /**
     * Spread onto the editor's primary input.
     */
    readonly editorProps: {
        readonly "aria-invalid": boolean;
        readonly "aria-busy"?: true;
        readonly "aria-describedby"?: string;
    };
    /**
     * Spread onto the editor-owned validation/error message element. Null when
     * there is no error to announce.
     */
    readonly errorProps: {
        readonly id: string;
        readonly role: "alert";
    } | null;
};

/**
 * An editor component of the adapter's framework. React function and class components satisfy this
 * shape; each adapter renders it with its own mechanism.
 */
export declare type DataGridEditorComponent<TRow, TRowId, TColumnId> = ((props: DataGridEditorProps<TRow, TRowId, TColumnId>) => unknown) | (new (props: DataGridEditorProps<TRow, TRowId, TColumnId>) => unknown);

export declare type DataGridEditorKeyboardOptions = {
    readonly commit: () => void | Promise<void>;
    readonly cancel: () => void;
    /** Ctrl/Cmd+Enter writes the draft to the whole range; defaults to `commit`. */
    readonly commitToRange?: () => void | Promise<void>;
    /** Runs before the shared Enter/Escape/Tab policy; call preventDefault to opt out. */
    readonly onKeyDown?: KeyboardEventHandler<HTMLElement>;
};

/**
 * Props supplied to a custom React editor. The adapter never renders a
 * built-in editor; the application provides one per column.
 */
export declare type DataGridEditorProps<TRow, TRowId, TColumnId> = {
    /** Current draft value, owned by the Core editing session. */
    readonly value: DataGridCellValue;
    /** Value at the start of the session; useful for reset UI. */
    readonly initialValue: DataGridCellValue;
    readonly session: DataGridEditingSession<TRowId, TColumnId>;
    readonly row: TRow;
    readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
    readonly error: DataGridEditError | null;
    readonly a11y: DataGridEditorA11y;
    /**
     * Sends a draft update to the Core session. Editors may keep temporary local
     * input state, but this is the single source of truth for the draft.
     */
    readonly setValue: (value: DataGridCellValue) => void;
    /**
     * Commits through the Core lifecycle. Resolves with the discriminated result
     * after the attempt; validation errors are also available through
     * `error`/`session`.
     */
    readonly commit: () => Promise<DataGridCommitResult<TRowId, TColumnId> | undefined>;
    /**
     * Ctrl/Cmd+Enter: ends the session and writes the draft to every cell of the range the edit
     * started in, as one validated write and one history operation. Falls back to the single cell
     * when there was no range.
     */
    readonly commitToRange?: () => Promise<unknown>;
    /**
     * Cancels the Core session. Resolves with the discriminated result when a
     * session was active.
     */
    readonly cancel: () => DataGridCancelResult<TRowId, TColumnId> | undefined;
    /**
     * Registers the element that should receive browser focus. Editors should
     * call this for their primary input on mount and when focus moves into an
     * internally managed popover. Passing `null` is a no-op; the adapter focuses the
     * element when it is supplied and does not retain a stale target.
     */
    readonly registerFocusTarget: (element: HTMLElement | null) => void;
};

export declare type DataGridEditorSlotProps<TRow, TRowId, TColumnId> = {
    readonly grid: DataGridInstance<TRow, TRowId, TColumnId>;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
};

export declare type DataGridEditValidationResult = {
    readonly valid: true;
} | {
    readonly valid: false;
    readonly error: unknown;
};

/**
 * Attributes shared by all component primitives. `as` controls the rendered
 * element; the adapter never hardcodes visual styling.
 */
/**
 * `dangerouslySetInnerHTML` is intentionally not accepted by any grid component: cell values are
 * untrusted data and are always rendered as text.
 */
export declare type DataGridElementProps = Omit<HTMLAttributes<HTMLElement>, "children" | "dangerouslySetInnerHTML"> & {
    readonly [key: `data-${string}`]: string | number | boolean | undefined;
    readonly as?: ElementType;
};

export declare type DataGridEmbeddedOptions = {
    readonly enabled?: boolean;
    readonly preventScrollOnFocus?: boolean;
    readonly allowPassiveFocusFallback?: boolean;
    readonly stopKeyPropagation?: boolean;
    readonly tabBehavior?: "exit" | "navigate";
    readonly commitOnBlurOutside?: boolean;
    readonly clearSelectionOnBlurOutside?: boolean;
    readonly autoVirtualize?: boolean;
    readonly maxHeight?: number | string;
    readonly ignoreKey?: (event: KeyboardEvent) => boolean;
    readonly onBoundaryExit?: (edge: DataGridBoundaryEdge, event: KeyboardEvent) => void;
};

export declare type DataGridErrorInfo = {
    readonly code: string;
    readonly details: Readonly<Record<string, unknown>>;
};

export declare type DataGridExportFeatures = {
    /** Download name. Defaults to `"export.csv"`. */
    readonly filename?: string;
    readonly delimiter?: "," | ";" | "\t" | "|";
    readonly scope?: "all" | "visible" | "selection";
};

export declare type DataGridExportMatrix<TRowId, TColumnId> = {
    readonly columnIds: readonly TColumnId[];
    readonly rowIds: readonly TRowId[];
    readonly headers: readonly string[];
    /** Typed values as displayed (accessor results), for SheetJS/ExcelJS. */
    readonly rows: readonly (readonly unknown[])[];
    readonly columnWidths: readonly number[];
};

export declare type DataGridExportOptions<TColumnId = string> = {
    /**
     * `"all"`: every displayed row and every column (hidden ones too); `"visible"`: every displayed row,
     * displayed columns only; `"selection"`: the selected range or cell. Rows are the grid's current rows
     * (filtered/sorted/paged); group and placeholder rows are skipped.
     */
    readonly scope?: DataGridExportScope;
    readonly columns?: readonly TColumnId[];
    /** Header text per column (the grid has no labels of its own). Defaults to `String(id)`. */
    readonly getHeader?: (columnId: TColumnId) => string;
    /** Include the header row in CSV output. Defaults to `true`. */
    readonly headers?: boolean;
};

export declare type DataGridExportScope = "all" | "visible" | "selection";

export declare type DataGridExtendRangeResult<TRowId, TColumnId> = DataGridRangeChangeResult<TRowId, TColumnId> | {
    readonly status: "no-anchor";
};

/**
 * Presentation-only configuration for the external-instance Prebuilt grid.
 * Capability-backed behavior (selection, editing, clipboard, history) is fixed
 * when the supplied instance is created.
 */
export declare type DataGridExternalFeatures = Pick<DataGridFeatures, "columnResizing" | "rowResizing" | "rowHeaders" | "filtering" | "pagination" | "grouping" | "columns" | "rowSelection" | "rowDetail" | "pinnedRows" | "rowOperations" | "fillHandle" | "virtualization" | "export">;

export declare type DataGridExternalInstanceProps<TRow, TRowId> = {
    /** The application-owned instance rendered by this component. */
    readonly instance: DataGridInstance<TRow, TRowId, string>;
};

/**
 * External-instance Prebuilt props. The supplied instance owns rows, columns,
 * capabilities, editing, history, and disposal; Prebuilt Components only render
 * its current view and presentation features.
 */
export declare type DataGridExternalProps<TRow, TRowId> = Omit<HTMLAttributes<HTMLTableElement>, "children" | "dangerouslySetInnerHTML" | "role" | "tabIndex" | "aria-rowcount" | "aria-colcount" | "aria-multiselectable" | "aria-readonly" | "contextMenu"> & DataGridExternalInstanceProps<TRow, TRowId> & {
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
    readonly onGridReady?: (grid: DataGridInstance<TRow, TRowId, string>) => void;
    readonly emptyState?: ReactNode;
    readonly messages?: Partial<DataGridMessages>;
    readonly onCellChange?: never;
    readonly onCellsChange?: never;
    readonly defaultActiveCell?: never;
};

/**
 * Simple feature configuration. Capability-backed features (selection,
 * editing, clipboard, history) are fixed when the grid instance is created.
 * Changing them after mount recreates the managed instance only after an active
 * edit commits or cancels; the pending edit is never cancelled implicitly.
 * Resizing and row headers are presentation-level and update without
 * recreation.
 */
export declare type DataGridFeatures = {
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
    readonly pinnedRows?: {
        readonly top?: readonly unknown[];
        readonly bottom?: readonly unknown[];
    };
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

export declare type DataGridFillApplyResult<TRowId, TColumnId> = DataGridWriteResult<TRowId, TColumnId> | {
    readonly status: "stale" | "duplicate" | "invalid-plan";
};

export declare type DataGridFillDirection = "down" | "up" | "right" | "left";

export declare type DataGridFillHandleFeatures = {
    /** `"series"` (default) continues numbers, dates and trailing-number text. */
    readonly mode?: "copy" | "series";
    /** Called with every fill result (a failed fill never changes data). */
    onResult?(result: DataGridFillApplyResult<never, never> | DataGridFillPlanResult<never, never>): void;
};

export declare type DataGridFillHandleProps = {
    readonly "data-fill-handle": "";
    readonly onPointerDown: (event: PointerEvent_2<HTMLElement>) => void;
};

export declare type DataGridFillMode = "copy" | "series";

export declare type DataGridFillOptions = {
    /** `"series"` (default) continues numbers, dates and trailing-number text; otherwise copies. */
    readonly mode?: DataGridFillMode;
    readonly maxCells?: number;
};

/** A planned fill. Pass it to `applyFill`; it goes stale when the data changes first. */
export declare type DataGridFillPlan<TRowId, TColumnId> = {
    readonly type: "fill";
    readonly direction: DataGridFillDirection;
    readonly mode: DataGridFillMode;
    readonly source: DataGridRange<TRowId, TColumnId>;
    readonly target: DataGridRange<TRowId, TColumnId>;
    /** Number of cells that will change. */
    readonly cells: number;
};

export declare type DataGridFillPlanResult<TRowId, TColumnId> = {
    readonly status: "ready";
    readonly plan: DataGridFillPlan<TRowId, TColumnId>;
} | {
    readonly status: "invalid-range" | "invalid-direction" | "nothing-to-fill" | "no-selection" | "not-configured" | "editing-active" | "disabled";
} | {
    readonly status: "too-large";
    readonly cells: number;
} | {
    readonly status: "not-editable";
    readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
};

export declare type DataGridFillPreview<TRowId, TColumnId> = {
    readonly source: DataGridRange<TRowId, TColumnId>;
    /** The whole range the fill would produce (source included); draw the outline from this. */
    readonly target: DataGridRange<TRowId, TColumnId>;
    readonly direction: DataGridFillDirection;
};

export declare type DataGridFilterExpression<TColumnId = unknown> = {
    readonly op: "and" | "or";
    readonly args: readonly DataGridFilterExpression<TColumnId>[];
} | {
    readonly op: "not";
    readonly arg: DataGridFilterExpression<TColumnId>;
} | {
    readonly columnId: TColumnId;
    readonly fn?: Exclude<DataGridBuiltinFilterName, "expression"> | DataGridFilterFn;
    readonly value?: unknown;
};

export declare type DataGridFilterFn<TRow = unknown> = (cellValue: unknown, filterValue: unknown, row: TRow) => boolean;

export declare type DataGridFilteringApi<TColumnId> = {
    setFilters(model: DataGridFilterModel<TColumnId>): void;
    /** `undefined`, `null` or `""` removes the column's filter. */
    setColumnFilter(columnId: TColumnId, value: unknown): void;
    setGlobalFilter(value: unknown): void;
    clearFilters(): void;
    getFilters(): DataGridFilterModel<TColumnId>;
    /** Rows that pass the filters (before paging). */
    getFilteredRowCount(): number;
    getSourceRowCount(): number;
    /** Unique values and counts over rows passing every filter except this column's own. */
    getColumnFacets(columnId: TColumnId, options?: {
        readonly limit?: number;
    }): readonly DataGridColumnFacet[];
};

export declare type DataGridFilteringFeatures = {
    /** Render a quick filter input above the grid. Defaults to `true`. */
    readonly quickFilter?: boolean;
    /** Render a filter input in each column header. Defaults to `true`. */
    readonly columnFilters?: boolean;
    /** Accessible label for the quick filter input. Defaults to "Filter rows". */
    readonly quickFilterLabel?: string;
    /** Accessible label for a column filter input. Defaults to `Filter <header text>`. */
    readonly columnFilterLabel?: (columnLabel: string) => string;
};

export declare type DataGridFilteringOptions<TColumnId> = {
    readonly initial?: DataGridFilterModel<TColumnId>;
    /** The app (or server) filters; the grid only stores the model and reports changes. */
    readonly manual?: boolean;
};

export declare type DataGridFilterInputProps = {
    readonly value: string;
    readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
    readonly "aria-controls"?: string;
};

export declare type DataGridFilterModel<TColumnId> = {
    readonly columns: readonly DataGridColumnFilter<TColumnId>[];
    /** Quick filter applied across every column that has not opted out. */
    readonly global?: unknown;
};

export declare type DataGridFiltersResult<TColumnId> = {
    readonly filters: DataGridFilterModel<TColumnId>;
    readonly setFilters: DataGridFilteringApi<TColumnId>["setFilters"];
    readonly setColumnFilter: DataGridFilteringApi<TColumnId>["setColumnFilter"];
    readonly setGlobalFilter: DataGridFilteringApi<TColumnId>["setGlobalFilter"];
    readonly clearFilters: DataGridFilteringApi<TColumnId>["clearFilters"];
    readonly getColumnFacets: DataGridFilteringApi<TColumnId>["getColumnFacets"];
    readonly filteredRowCount: number;
    readonly sourceRowCount: number;
};

/**
 * Why the adapter wants a cell focused. Applications can use this to choose a
 * scroll policy without coupling the adapter to a virtualization library.
 */
export declare type DataGridFocusReason = "navigation" | "restore";

/**
 * Spreadsheet formula-injection guard for copied text: `off`, `prefix-quote` (prefix `'` to text
 * starting with `=`, `+`, `-`, `@`, tab or CR) or `strip`. Numbers are never guarded and typed
 * values are untouched, so internal copy and paste keep them.
 */
export declare type DataGridFormulaGuard = "off" | "prefix-quote" | "strip";

export declare type DataGridFrozenCellLayout<TRowId, TColumnId> = {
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

export declare type DataGridFrozenColumnEdge = "start" | "end";

/**
 * Column pin target: a visible column index (`0`, `1`, …) or a column id
 * (`"code"`, `"actions"`). Numbers are always treated as visible indices.
 */
export declare type DataGridFrozenColumnRef = string | number;

export declare type DataGridFrozenHeaderCellLayout<TColumnId> = {
    readonly columnId: TColumnId;
    readonly frozen: boolean;
    readonly frozenColumnEdge?: DataGridFrozenColumnEdge;
    readonly left?: number;
    readonly right?: number;
    readonly top: 0;
    readonly zIndex: number;
    readonly style: CSSProperties;
};

/**
 * Composable sticky-position helpers. The application supplies the scroll
 * container, table/div structure, backgrounds, and visual styling.
 */
export declare type DataGridFrozenLayout<TRowId, TColumnId> = {
    readonly frozenRows: number;
    readonly frozenColumns: number;
    readonly frozenEndColumns: number;
    readonly getRowLayout: (rowId: TRowId) => DataGridFrozenRowLayout<TRowId> | undefined;
    readonly getCellLayout: (cell: DataGridCellAddress<TRowId, TColumnId>) => DataGridFrozenCellLayout<TRowId, TColumnId> | undefined;
    readonly getHeaderCellLayout: (columnId: TColumnId) => DataGridFrozenHeaderCellLayout<TColumnId>;
    readonly getRowHeaderLayout: (rowId: TRowId) => DataGridFrozenRowHeaderLayout<TRowId>;
    readonly getRowStyle: (rowId: TRowId) => CSSProperties | undefined;
    readonly getCellStyle: (cell: DataGridCellAddress<TRowId, TColumnId>) => CSSProperties | undefined;
    readonly getHeaderRowStyle: () => CSSProperties;
    readonly getHeaderCellStyle: (columnId: TColumnId) => CSSProperties;
    readonly getColumnHeaderStyle: (columnId: TColumnId) => CSSProperties | undefined;
    readonly getRowHeaderStyle: (rowId: TRowId) => CSSProperties;
    readonly getCornerStyle: () => CSSProperties;
};

export declare type DataGridFrozenLayoutOptions = {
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

export declare type DataGridFrozenRegion = "frozen-row" | "frozen-column" | "intersection";

export declare type DataGridFrozenRowHeaderLayout<TRowId> = {
    readonly rowId: TRowId;
    readonly frozenRow: boolean;
    readonly top?: number;
    readonly left: 0;
    readonly zIndex: number;
    readonly style: CSSProperties;
};

export declare type DataGridFrozenRowLayout<TRowId> = {
    readonly rowId: TRowId;
    readonly top: number;
    readonly zIndex: number;
    readonly style: CSSProperties;
};

export declare type DataGridGroupingApi<TRowId, TColumnId> = {
    setGrouping(columns: readonly TColumnId[]): void;
    toggleGroupExpanded(groupRowId: DataGridGroupRowId): void;
    setGroupExpanded(groupRowId: DataGridGroupRowId, expanded: boolean): void;
    expandAll(): void;
    collapseAll(): void;
    isExpanded(groupRowId: DataGridGroupRowId): boolean;
    getGrouping(): readonly TColumnId[];
    getRowKind(rowId: TRowId | DataGridGroupRowId): DataGridRowKind;
    /** Direct children (groups, then data rows) of a group, in display order. */
    getGroupChildren(groupRowId: DataGridGroupRowId): readonly (TRowId | DataGridGroupRowId)[];
    /** Layout facts for a displayed row, or `undefined` when it is not displayed. */
    getRowInfo(rowId: TRowId | DataGridGroupRowId): DataGridGroupRowInfo<TRowId> | undefined;
    /** A column's aggregate over a group (or the footer), computed lazily and cached. */
    getAggregate(groupRowId: DataGridGroupRowId, columnId: TColumnId): unknown;
    getGroupingState(): DataGridGroupingState;
};

export declare type DataGridGroupingFeatures = {
    /** Grouped columns in nesting order. */
    readonly columns: readonly string[];
    /** `true` / `"all"` expands every group; the default is collapsed. */
    readonly defaultExpanded?: boolean | "all";
    /** Add a totals row; `label` fills its first column. */
    readonly footer?: boolean | {
        readonly label?: unknown;
    };
    /** Accessible label of the expand/collapse button. Defaults to "Expand group" / "Collapse group". */
    readonly toggleLabel?: (expanded: boolean) => string;
    /** Text of a group header cell. Defaults to the group key. Counts are app-owned. */
    readonly groupLabel?: (group: {
        readonly key: unknown;
        readonly columnId: string;
        readonly count: number;
    }) => ReactNode;
};

export declare type DataGridGroupingOptions<TColumnId> = {
    /** Nesting order of the grouped columns. */
    readonly initial?: readonly TColumnId[];
    /** `true` / `"all"` expands every group; the default is collapsed. */
    readonly defaultExpanded?: boolean | "all";
    /** Add a totals row at the end of the (filtered) rows; `label` fills its first column. */
    readonly footer?: boolean | {
        readonly label?: unknown;
    };
};

export declare type DataGridGroupingResult<TRowId, TColumnId> = {
    readonly grouping: readonly TColumnId[];
    readonly expanded: DataGridGroupingState["expanded"];
    readonly setGrouping: DataGridGroupingApi<TRowId, TColumnId>["setGrouping"];
    readonly toggleGroupExpanded: DataGridGroupingApi<TRowId, TColumnId>["toggleGroupExpanded"];
    readonly setGroupExpanded: DataGridGroupingApi<TRowId, TColumnId>["setGroupExpanded"];
    readonly expandAll: DataGridGroupingApi<TRowId, TColumnId>["expandAll"];
    readonly collapseAll: DataGridGroupingApi<TRowId, TColumnId>["collapseAll"];
    readonly isExpanded: DataGridGroupingApi<TRowId, TColumnId>["isExpanded"];
    readonly getRowKind: DataGridGroupingApi<TRowId, TColumnId>["getRowKind"];
    readonly getRowInfo: DataGridGroupingApi<TRowId, TColumnId>["getRowInfo"];
    readonly getGroupChildren: DataGridGroupingApi<TRowId, TColumnId>["getGroupChildren"];
};

export declare type DataGridGroupingState = {
    readonly grouping: readonly unknown[];
    readonly expanded: ReadonlySet<DataGridGroupRowId> | "all";
    readonly footer: boolean;
};

export declare type DataGridGroupRowAttributes = {
    readonly "aria-level": number;
    /** Present only on group rows (data rows and the footer do not expand). */
    readonly "aria-expanded"?: boolean;
    readonly "aria-setsize": number;
    readonly "aria-posinset": number;
    readonly "data-row-kind": "data" | "group" | "footer";
    readonly "data-tree-depth": number;
};

/**
 * Identity of a group header or footer row. Equal paths give the identical (interned) object, so
 * it works as a `Map`/`Set` key. With the grouping module, `rowId`s you receive from the view,
 * selection and cell callbacks can be `DataGridGroupRowId`s.
 */
export declare type DataGridGroupRowId = {
    readonly kind: "group" | "footer";
    readonly path: readonly unknown[];
};

export declare type DataGridGroupRowInfo<TRowId> = {
    readonly kind: DataGridRowKind;
    /** Zero-based nesting depth (top-level groups are 0; data rows sit below their last group). */
    readonly depth: number;
    readonly parentId: TRowId | DataGridGroupRowId | null;
    readonly canExpand: boolean;
    readonly expanded: boolean;
    readonly setSize: number;
    readonly posInSet: number;
    /** Group key (group rows only). */
    readonly key?: unknown;
    /** Column the group was made from (group rows only). */
    readonly columnId?: unknown;
    /** Data rows below the group (group and footer rows). */
    readonly count?: number;
};

export declare type DataGridHeaderCell<TColumnId> = {
    /** Column ID, group ID, or `null` for the empty cell above an ungrouped column. */
    readonly id: TColumnId | string | null;
    readonly kind: "group" | "column" | "empty";
    /** One-based start position among the displayed columns (`aria-colindex`). */
    readonly colStart: number;
    readonly colSpan: number;
    /** Zero-based header row. */
    readonly depth: number;
    /** Displayed column IDs the cell covers (select a group's span with these). */
    readonly columnIds: readonly TColumnId[];
};

export declare type DataGridHeaderConfig = {
    readonly showRowHeaders: boolean;
    readonly showColumnHeaders: boolean;
    readonly showCornerHeader: boolean;
    readonly rowHeaderWidth: number;
    readonly columnHeaderHeight: number;
};

/**
 * Header attributes only. Header event handlers, roles, indices, and resize
 * hooks are grid-managed; put custom interactions in header content instead.
 */
export declare type DataGridHeaderCustomProps = {
    readonly className?: string;
    readonly style?: CSSProperties;
    readonly title?: string;
    readonly id?: string;
    readonly "aria-label"?: string;
    readonly "aria-describedby"?: string;
    readonly [key: `data-${string}`]: string | number | boolean | undefined;
};

export declare type DataGridHeaderOptions = {
    readonly showRowHeaders?: boolean;
    readonly showColumnHeaders?: boolean;
    readonly showCornerHeader?: boolean;
    readonly rowHeaderWidth?: number;
    readonly columnHeaderHeight?: number;
};

export declare type DataGridHeaderProps = {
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

export declare type DataGridHeaderRow<TColumnId> = {
    readonly cells: readonly DataGridHeaderCell<TColumnId>[];
};

export declare type DataGridHistoryCellChange<TRowId, TColumnId> = {
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly previousValue: DataGridCellValue;
    readonly value: DataGridCellValue;
};

export declare type DataGridHistoryConflict<TRowId, TColumnId> = {
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly expectedValue: DataGridCellValue;
    readonly actualValue: DataGridCellValue;
};

export declare type DataGridHistoryFeatures = {
    readonly limit?: number;
};

export declare type DataGridHistoryOperation<TRowId, TColumnId> = {
    readonly id: number;
    readonly type: DataGridHistoryOperationType;
    /** Set for labelled transactions. */
    readonly label?: string;
    readonly changes: readonly DataGridHistoryCellChange<TRowId, TColumnId>[];
};

export declare type DataGridHistoryOperationType = "edit" | "paste" | "cut" | "clear" | "transaction" | "fill" | "replace";

export declare type DataGridHistoryOptions = {
    readonly enabled?: boolean;
    readonly limit?: number;
    /**
     * Record the committed target value when the application has not yet
     * reflected the change in the store (for example, an immutable React state
     * update that applies after the commit callback). Defaults to false.
     */
    readonly recordCommittedValues?: boolean;
};

/**
 * Result of a programmatic undo/redo. Mirrors the Core outcome without
 * exposing Core types; failures are explicit and never reported as success.
 */
export declare type DataGridHistoryResult<TRowId, TColumnId> = {
    readonly status: "undone" | "redone";
    readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
} | {
    readonly status: "empty";
} | {
    readonly status: "disabled";
} | {
    readonly status: "editing-active";
} | {
    readonly status: "in-progress";
} | {
    readonly status: "not-configured";
} | {
    readonly status: "conflict";
    readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
    readonly conflicts: readonly DataGridHistoryConflict<TRowId, TColumnId>[];
} | {
    readonly status: "invalid-cell";
    readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly status: "commit-failed";
    readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
    readonly error: unknown;
} | {
    readonly status: "not-editable";
    readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
    readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
};

export declare type DataGridHistoryState = {
    readonly enabled: boolean;
    readonly limit: number;
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    readonly undoDepth: number;
    readonly redoDepth: number;
};

/**
 * The React-facing grid instance. It owns one private Core store and exposes
 * only the actions needed by adapters/applications.
 */
export declare type DataGridInstance<TRow, TRowId, TColumnId> = {
    readonly rows: readonly TRow[];
    /** Present when the grid was created with a `dataSource` (server-side rows). */
    readonly server?: DataGridServerApi<TRowId, TColumnId>;
    readonly columns: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
    getState(): DataGridState<TRowId, TColumnId>;
    getCapabilities(): DataGridResolvedCapabilities;
    /**
     * Incremental row update: replace (`upsert` with an existing ID), append (new ID), `remove`, and
     * optionally reorder. Replacing rows without changing IDs or order is O(replaced rows).
     */
    patchRows(patch: DataGridRowPatch<TRow, TRowId>): DataGridUpdateViewResult;
    /** Looks up a module registered through `DataGridOptions.modules`. */
    getModule<TApi = unknown, TState = unknown>(name: string): DataGridModuleHandle<TApi, TState> | undefined;
    /**
     * Replaces the interaction capabilities without recreating the instance. Selection, history and
     * sizing survive. Disabling `editable` cancels an active edit; disabling `rangeSelectable`
     * collapses the range. Throws during a notification pass.
     */
    setCapabilities(next: DataGridCapabilities | undefined): {
        readonly status: "updated" | "unchanged";
    };
    /** Swaps (or removes with `null`) the per-cell editability resolver. */
    setCellEditabilityResolver(resolver: DataGridCellEditabilityResolver<TRow, TRowId, TColumnId> | null): {
        readonly status: "updated" | "unchanged";
    };
    getCellActivationMode(): CellActivationMode;
    isCellEditable(cell: DataGridCellAddress<TRowId, TColumnId>): boolean;
    subscribe(listener: () => void): () => void;
    subscribeCell(cell: DataGridCellAddress<TRowId, TColumnId>, listener: () => void): () => void;
    /**
     * Replaces rows and/or columns atomically without recreating the instance.
     * Cells are versioned only when their effective values change; headers are
     * notified when labels/order change.
     */
    updateView(update: DataGridViewUpdate<TRow, TRowId, TColumnId>): DataGridUpdateViewResult;
    getView(): DataGridView<TRow, TRowId, TColumnId>;
    /**
     * Notifies only when the view snapshot changes (rows/columns/version), not for
     * selection, editing, or draft updates.
     */
    subscribeView(listener: () => void): () => void;
    selectCell(cell: DataGridCellAddress<TRowId, TColumnId> | null): void;
    beginEdit(cell: DataGridCellAddress<TRowId, TColumnId>, options?: DataGridBeginEditOptions): DataGridStartEditingResult<TRowId, TColumnId>;
    updateDraft(sessionId: DataGridEditingSessionId, value: DataGridCellValue): DataGridUpdateDraftResult<TRowId, TColumnId>;
    commitEdit(sessionId: DataGridEditingSessionId): Promise<DataGridCommitResult<TRowId, TColumnId>>;
    cancelEdit(sessionId: DataGridEditingSessionId): DataGridCancelResult<TRowId, TColumnId>;
    getRange(): DataGridResolvedRange<TRowId, TColumnId> | null;
    setRange(anchor: DataGridCellAddress<TRowId, TColumnId>, focus: DataGridCellAddress<TRowId, TColumnId>): DataGridRangeChangeResult<TRowId, TColumnId>;
    extendRange(focus: DataGridCellAddress<TRowId, TColumnId>): DataGridExtendRangeResult<TRowId, TColumnId>;
    replaceRange(range: DataGridRange<TRowId, TColumnId>): DataGridRangeChangeResult<TRowId, TColumnId>;
    collapseRange(): DataGridCollapseRangeResult<TRowId, TColumnId>;
    clearRange(): DataGridClearRangeResult;
    isCellInRange(cell: DataGridCellAddress<TRowId, TColumnId>): boolean;
    /**
     * Clears both undo and redo stacks. Use after an external data refresh when
     * older operations are no longer safe to apply.
     */
    clearHistory(): void;
    /**
     * Applies the most recent history operation through the application batch
     * callback. Results are explicit; conflicts and blocked operations are never
     * reported as success.
     */
    undo(): Promise<DataGridHistoryResult<TRowId, TColumnId>>;
    redo(): Promise<DataGridHistoryResult<TRowId, TColumnId>>;
    /**
     * Serializes the current selection (range, or selected/active cell) as TSV.
     * The adapter never touches the system clipboard; write `text` yourself.
     */
    copySelection(): DataGridCopySelectionResult<TRowId, TColumnId>;
    /**
     * Copies the current selection as TSV and clears the source through the
     * application batch callback. The text is returned even when clearing fails so
     * a caller can keep the system clipboard payload.
     */
    cutSelection(): Promise<DataGridCutSelectionResult<TRowId, TColumnId>>;
    /**
     * Parses TSV text, plans the paste at `target` (default: active/selected
     * cell), validates through `validateCellChange`, and applies it as one batch.
     */
    pasteText(text: string, target?: DataGridCellAddress<TRowId, TColumnId>): Promise<DataGridPasteTextResult<TRowId, TColumnId>>;
    /**
     * Clears the selected cells to `null` through `commitCellChanges`. Clearing is
     * one history operation and is not validated.
     */
    clearSelectedCells(): Promise<DataGridClearCellsResult<TRowId, TColumnId>>;
    /**
     * Applies queued `tx.set` writes as one grouped write: validated like paste, one history
     * operation (`"transaction"`), one `commitCellChanges` call.
     */
    transaction(run: (tx: DataGridTransactionContext<TRowId, TColumnId>) => void | Promise<void>, options?: DataGridTransactionOptions): Promise<DataGridWriteResult<TRowId, TColumnId>>;
    /**
     * Plans a fill from `source` to `target` (the whole resulting range, extending the source along
     * one axis on one side).
     */
    planFill(source: DataGridRange<TRowId, TColumnId>, target: DataGridRange<TRowId, TColumnId>, options?: DataGridFillOptions): DataGridFillPlanResult<TRowId, TColumnId>;
    applyFill(plan: DataGridFillPlan<TRowId, TColumnId>): Promise<DataGridFillApplyResult<TRowId, TColumnId>>;
    /** Ctrl+D / Ctrl+R: copies the first row/column of the selection over the rest of it. */
    fillSelection(direction: "down" | "right", options?: DataGridFillOptions): Promise<DataGridFillApplyResult<TRowId, TColumnId> | DataGridFillPlanResult<TRowId, TColumnId>>;
    /** Commits the current edit draft to every cell of the range (Ctrl+Enter). */
    commitEditToRange(sessionId: DataGridEditingSessionId): Promise<DataGridWriteResult<TRowId, TColumnId> | {
        readonly status: "invalid-session" | "no-range";
    }>;
    /** The last validation error of a failed paste/fill/replace on this cell (cleared on its next write). */
    getCellError(cell: DataGridCellAddress<TRowId, TColumnId>): unknown;
    getHeaderConfig(): DataGridHeaderConfig;
    getRowHeaderLabel(rowId: TRowId): string | null;
    getColumnHeaderLabel(columnId: TColumnId): string | null;
    selectRow(rowId: TRowId): DataGridRangeChangeResult<TRowId, TColumnId>;
    selectRows(anchorRowId: TRowId, focusRowId: TRowId): DataGridRangeChangeResult<TRowId, TColumnId>;
    selectColumn(columnId: TColumnId): DataGridRangeChangeResult<TRowId, TColumnId>;
    selectColumns(anchorColumnId: TColumnId, focusColumnId: TColumnId): DataGridRangeChangeResult<TRowId, TColumnId>;
    selectAll(): DataGridRangeChangeResult<TRowId, TColumnId>;
    isRowSelected(rowId: TRowId): boolean;
    isColumnSelected(columnId: TColumnId): boolean;
    isAllSelected(): boolean;
    subscribeRowSelection(rowId: TRowId, listener: () => void): () => void;
    subscribeColumnSelection(columnId: TColumnId, listener: () => void): () => void;
    getSizingState(): DataGridSizingState<TRowId, TColumnId>;
    getColumnWidth(columnId: TColumnId): number | null;
    getRowHeight(rowId: TRowId): number | null;
    getColumnSize(columnId: TColumnId): DataGridColumnSize | null;
    getRowSize(rowId: TRowId): DataGridRowSize | null;
    startColumnResize(columnId: TColumnId): DataGridColumnResizeStartResult<TRowId, TColumnId>;
    updateColumnResize(sessionId: DataGridResizeSessionId, width: number): DataGridResizeUpdateResult<TRowId, TColumnId>;
    commitColumnResize(sessionId: DataGridResizeSessionId): DataGridResizeCommitResult<TRowId, TColumnId>;
    cancelColumnResize(sessionId: DataGridResizeSessionId): DataGridResizeCancelResult<TRowId, TColumnId>;
    startRowResize(rowId: TRowId): DataGridRowResizeStartResult<TRowId, TColumnId>;
    updateRowResize(sessionId: DataGridResizeSessionId, height: number): DataGridResizeUpdateResult<TRowId, TColumnId>;
    commitRowResize(sessionId: DataGridResizeSessionId): DataGridResizeCommitResult<TRowId, TColumnId>;
    cancelRowResize(sessionId: DataGridResizeSessionId): DataGridResizeCancelResult<TRowId, TColumnId>;
    /**
     * Supplies the measured grid-body width so columns with `flex` fill it; a user width makes a
     * column fixed again until `resetColumnWidth`. `null` disables flex layout.
     */
    setContainerWidth(width: number | null): {
        readonly status: "updated" | "unchanged";
    };
    setColumnWidth(columnId: TColumnId, width: number): DataGridSetColumnWidthResult<TColumnId>;
    setRowHeight(rowId: TRowId, height: number): DataGridSetRowHeightResult<TRowId>;
    resetColumnWidth(columnId: TColumnId): DataGridResetDimensionResult<TColumnId>;
    resetRowHeight(rowId: TRowId): DataGridResetDimensionResult<TRowId>;
    subscribeSizing(listener: () => void): () => void;
    subscribeColumnSize(columnId: TColumnId, listener: () => void): () => void;
    subscribeRowSize(rowId: TRowId, listener: () => void): () => void;
    getCellAlignment(cell: DataGridCellAddress<TRowId, TColumnId>): CellAlignment | undefined;
    setCellAlignment(cell: DataGridCellAddress<TRowId, TColumnId>, alignment: CellAlignment | undefined): void;
    setCellsAlignment(entries: readonly CellAlignmentEntry<TRowId, TColumnId>[]): void;
    clearCellAlignment(cell: DataGridCellAddress<TRowId, TColumnId>): void;
    clearAllCellAlignments(): void;
    readonly embedded: ResolvedDataGridEmbeddedOptions | null;
    dispose(): void;
};

/**
 * Key binding overrides. A listed intent is bound to exactly the given chords (`null` or an empty
 * list disables it); unlisted intents keep their defaults.
 */
export declare type DataGridKeyboardBindings = Partial<Record<DataGridKeyboardIntentName | DataGridKeyboardOptInIntentName, readonly DataGridKeyChord[] | null>>;

export declare type DataGridKeyboardHandler = (event: KeyboardEvent_2<HTMLElement>) => void;

export declare type DataGridKeyboardIgnoreReason = "composing" | "editor-owned" | "modifier" | "unsupported";

export declare type DataGridKeyboardIntentName = "move-up" | "move-down" | "move-left" | "move-right" | "extend-up" | "extend-down" | "extend-left" | "extend-right" | "edge-up" | "edge-down" | "edge-left" | "edge-right" | "extend-edge-up" | "extend-edge-down" | "extend-edge-left" | "extend-edge-right" | "page-up" | "page-down" | "extend-page-up" | "extend-page-down" | "home" | "end" | "extend-home" | "extend-end" | "grid-start" | "grid-end" | "extend-grid-start" | "extend-grid-end" | "clear" | "select-row" | "select-column" | "select-all";

export declare type DataGridKeyboardNavigation<TRowId, TColumnId> = {
    readonly status: "moved";
    readonly from: DataGridCellAddress<TRowId, TColumnId>;
    readonly to: DataGridCellAddress<TRowId, TColumnId>;
    readonly direction: DataGridNavigationDirection;
} | {
    readonly status: "clamped";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly direction: DataGridNavigationDirection;
} | {
    readonly status: "unavailable";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly direction: DataGridNavigationDirection;
};

export declare type DataGridKeyboardNoopReason = "no-active-cell" | "editing-active" | "no-active-session" | "invalid-cell" | "commit-in-progress" | "read-only" | "selection-disabled" | "range-disabled";

/** Intents that stay unbound until you bind them, so browser shortcuts keep working. */
export declare type DataGridKeyboardOptInIntentName = "fill-down" | "fill-right";

export declare type DataGridKeyboardOptions<TRowId, TColumnId> = {
    /** Overrides for the default key bindings. */
    readonly bindings?: DataGridKeyboardBindings;
    /**
     * Rows moved by PageUp/PageDown. Defaults to 10 when omitted or invalid.
     * A virtualized grid can pass its viewport row count.
     */
    readonly pageRowCount?: number;
    /**
     * `"navigate"` (default) keeps Tab/Shift+Tab as grid navigation (the documented tradeoff).
     * `"exit"` leaves them to the browser while not editing, so focus moves out of the grid (the
     * WAI-ARIA data-grid default); the roving tabIndex makes the active cell the only tab stop.
     */
    readonly tabBehavior?: "navigate" | "exit";
    /**
     * Text direction used to swap ArrowLeft/ArrowRight before Core sees them. `"auto"` (default)
     * reads the computed `direction` of the focused container; Home/End stay logical.
     */
    readonly direction?: "ltr" | "rtl" | "auto";
    /** Where Enter moves after committing an edit (Shift+Enter reverses). Defaults to `"down"`. */
    readonly enterDirection?: "down" | "right" | "none";
    /**
     * Called once per keyboard action, after Core resolves it. Use it for status
     * bars and diagnostics; `ignored`/`noop` outcomes are reported too.
     */
    readonly onResult?: (result: DataGridKeyboardResult<TRowId, TColumnId>) => void;
    /**
     * Convenience callback for a commit blocked by validation, failure, or an
     * in-progress commit. Never called for successful navigation.
     */
    readonly onCommitBlocked?: (result: DataGridCommitResult<TRowId, TColumnId>) => void;
    /** When true, stops propagation of keyboard events consumed by the grid. */
    readonly stopPropagation?: boolean;
    /** Return true to let host containers handle the key event untouched. */
    readonly ignoreKey?: (event: KeyboardEvent) => boolean;
    /** Called when navigation hits a boundary edge or Escape is pressed outside editing. */
    readonly onBoundaryExit?: (edge: DataGridBoundaryEdge, event: KeyboardEvent) => void;
};

/**
 * Adapter-owned keyboard outcome. Successful commands are distinct from
 * `noop`/`ignored`, and a blocked commit never appears as navigation.
 */
export declare type DataGridKeyboardResult<TRowId, TColumnId> = {
    /** Delete/Backspace was pressed; the adapter started `clearSelectedCells`. */
    readonly status: "clear-requested";
} | {
    /** An opt-in fill binding was pressed; the adapter started `fillSelection`. */
    readonly status: "fill-requested";
    readonly direction: "down" | "right";
} | {
    readonly status: "selection-changed";
    readonly scope: "row" | "column" | "all";
    readonly range: DataGridResolvedRange<TRowId, TColumnId> | null;
} | {
    readonly status: "ignored";
    readonly reason: DataGridKeyboardIgnoreReason;
} | {
    readonly status: "noop";
    readonly reason: DataGridKeyboardNoopReason;
} | {
    readonly status: "navigated";
    readonly navigation: DataGridKeyboardNavigation<TRowId, TColumnId>;
} | {
    readonly status: "range-extended";
    readonly range: DataGridResolvedRange<TRowId, TColumnId> | null;
    readonly navigation: DataGridKeyboardNavigation<TRowId, TColumnId>;
} | {
    readonly status: "edit-started";
    readonly session: DataGridEditingSession<TRowId, TColumnId>;
    readonly initialCharacter: string | null;
} | {
    readonly status: "edit-cancelled";
    readonly sessionId: DataGridEditingSessionId;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly status: "commit-completed";
    readonly commit: DataGridCommitResult<TRowId, TColumnId>;
    readonly navigation: DataGridKeyboardNavigation<TRowId, TColumnId>;
} | {
    readonly status: "commit-blocked";
    readonly commit: DataGridCommitResult<TRowId, TColumnId>;
};

export declare type DataGridKeyChord = {
    readonly key: string;
    readonly shift?: boolean;
    /** Ctrl or Cmd. */
    readonly mod?: boolean;
};

export declare type DataGridLayoutIssue = {
    readonly path: string;
    readonly message: string;
};

export declare type DataGridLayoutJson = string | number | boolean | null | readonly DataGridLayoutJson[] | {
    readonly [key: string]: DataGridLayoutJson;
};

export declare type DataGridLayoutOptions = {
    /** Sections to read/apply. Defaults to everything except `rowHeights`. */
    readonly include?: readonly DataGridLayoutSection[];
    /** Turns an ID into its stored text. Defaults to `String`. */
    readonly serializeId?: (id: unknown) => string;
    /**
     * Maps stored row text back to a row ID (rows are only known by the displayed IDs otherwise, so
     * collapsed tree children need this). Return `undefined` to drop the entry.
     */
    readonly parseRowId?: (text: string) => unknown;
};

export declare type DataGridLayoutSection = "columns" | "widths" | "rowHeights" | "sorting" | "filters" | "grouping" | "expanded" | "pagination";

/** JSON-safe, version-tagged snapshot of the user's layout. IDs are serialized (`String` by default). */
export declare type DataGridLayoutState = {
    readonly version: 1;
    readonly columnView?: {
        readonly order: readonly string[];
        readonly hidden: readonly string[];
        readonly pinned: {
            readonly left: readonly string[];
            readonly right: readonly string[];
        };
    };
    readonly columnWidths?: Readonly<Record<string, number>>;
    readonly rowHeights?: Readonly<Record<string, number>>;
    readonly sorting?: readonly {
        readonly columnId: string;
        readonly direction: "asc" | "desc";
    }[];
    readonly filters?: {
        readonly columns: readonly {
            readonly columnId: string;
            readonly value: DataGridLayoutJson;
        }[];
        readonly global?: DataGridLayoutJson;
    };
    readonly grouping?: readonly string[];
    /** Expanded tree rows, or `"all"`. */
    readonly expanded?: readonly string[] | "all";
    readonly pagination?: {
        readonly pageSize: number;
    };
};

export declare type DataGridLayoutStateHookOptions = DataGridLayoutOptions & {
    /** Called (debounced) with the new snapshot whenever the layout changed, for localStorage or a server. */
    readonly onChange?: (state: DataGridLayoutState) => void;
    /** Quiet period before `onChange`. Core notifies synchronously; the debounce lives here. Defaults to 250. */
    readonly debounceMs?: number;
};

export declare type DataGridLoadingState = {
    /** Blocks in flight (`loading`) or failed (`error`); loaded blocks are absent. */
    readonly blocks: ReadonlyMap<number, "loading" | "error">;
    /** The most recent block error, cleared once the failed block loads. */
    readonly error?: unknown;
};

/**
 * Every user-facing string that Prebuilt Components render. Hooks & Functions and Base
 * Components never ship strings; Prebuilt resolves this tree (English defaults) and any
 * `messages` override you pass. Functions receive the dynamic part (a column label, a page).
 */
export declare type DataGridMessages = {
    /** Empty states. */
    readonly noRows: string;
    readonly noColumns: string;
    /** Row selection, detail, groups, reorder. */
    readonly selectRow: string;
    readonly selectAllRows: string;
    readonly expandRow: string;
    readonly collapseRow: string;
    readonly expandGroup: string;
    readonly collapseGroup: string;
    readonly dragToReorder: string;
    /** Pager. */
    readonly previousPage: string;
    readonly nextPage: string;
    readonly pageStatus: (pageNumber: number, pageCount: number) => string;
    /** Filtering. */
    readonly filterRows: string;
    readonly filterColumn: (columnLabel: string) => string;
    /** Header and handles. */
    readonly selectEntireGrid: string;
    readonly resizeColumn: (columnLabel: string) => string;
    readonly resizeRow: (rowLabel: string) => string;
    /** Editors. */
    readonly editCell: (columnLabel: string) => string;
    readonly yes: string;
    readonly no: string;
    /** Context menu surface and built-in actions. */
    readonly cellActions: string;
    readonly copy: string;
    readonly paste: string;
    readonly cut: string;
    readonly clearContents: string;
    readonly selectAll: string;
    readonly exportCsv: string;
    /** Built-in validation errors. */
    readonly enterText: string;
    readonly enterNumber: string;
    readonly enterDate: string;
    readonly selectOption: string;
    readonly selectBoolean: string;
    readonly invalidValue: string;
    readonly unknownColumn: (columnId: string) => string;
};

/** English defaults. Keep every Prebuilt string here so apps that override all of them tree-shake the rest. */
export declare const dataGridMessagesEn: DataGridMessages;

/** Vietnamese pack. */
export declare const dataGridMessagesVi: DataGridMessages;

/** Simplified Chinese pack. */
export declare const dataGridMessagesZhCN: DataGridMessages;

/**
 * A feature module composed at creation: `createDataGrid({ modules: [...] })`. Each module is a
 * separate factory export, so unused modules tree-shake away. Names must be unique.
 */
export declare type DataGridModule<TRow, TRowId, TColumnId, TApi = unknown, TState = unknown> = {
    readonly name: string;
    readonly init: (kernel: DataGridModuleKernel<TRow, TRowId, TColumnId>) => DataGridModuleInstance<TApi, TState>;
};

export declare type DataGridModuleCommitResult = {
    readonly status: "committed";
} | {
    readonly status: "in-progress";
} | {
    readonly status: "not-configured";
} | {
    readonly status: "commit-failed";
    readonly error: unknown;
};

export declare type DataGridModuleHandle<TApi = unknown, TState = unknown> = {
    readonly api: TApi;
    getState(): TState | undefined;
    subscribe(listener: () => void): () => void;
};

export declare type DataGridModuleInstance<TApi, TState> = {
    /** Public API, read through `grid.getModule(name)` or `useDataGridModule`. */
    readonly api: TApi;
    /** Stable snapshot; return the same reference until the state changes. */
    readonly getState?: () => TState;
    readonly subscribe?: (listener: () => void) => () => void;
    /** Called after `updateView` changed rows and/or columns. */
    readonly onViewChange?: (change: {
        readonly rowsChanged: boolean;
        readonly columnsChanged: boolean;
    }) => void;
    readonly onDispose?: () => void;
};

/**
 * The only primitives a module can use. Writes go through the application's `commitCellChanges`
 * under the grid's write lock; raw store internals are never exposed.
 */
export declare type DataGridModuleKernel<TRow, TRowId, TColumnId> = {
    getState(): DataGridState<TRowId, TColumnId>;
    getView(): DataGridView<TRow, TRowId, TColumnId>;
    getCapabilities(): DataGridResolvedCapabilities;
    isCellEditable(cell: DataGridCellAddress<TRowId, TColumnId>): boolean;
    /** Notifies subscribers of exactly these cells (no data change). */
    notifyCells(cells: readonly DataGridCellAddress<TRowId, TColumnId>[]): void;
    /** Marks cells as data-changed after the application data changed, and notifies them. */
    touchDataCells(cells: readonly DataGridCellAddress<TRowId, TColumnId>[]): void;
    commitCellChanges(changes: readonly DataGridCellChange<TRow, TRowId, TColumnId>[]): Promise<DataGridModuleCommitResult>;
};

export declare type DataGridNavigationDirection = "edge-up" | "edge-down" | "edge-left" | "edge-right" | "up" | "down" | "left" | "right" | "next" | "previous" | "home" | "end" | "first" | "last" | "page-up" | "page-down";

/** Passed to paste validators and batch commit handlers so apps can cancel in-flight work. */
export declare type DataGridOperationContext = {
    /**
     * Aborts on dispose; for paste validation it also aborts when the data changed under the pending
     * paste.
     */
    readonly signal: AbortSignal;
};

export declare type DataGridOptions<TRow, TRowId, TColumnId> = {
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
     * Guards copied text against spreadsheet formula injection. Defaults to `prefix-quote`.
     */
    readonly formulaGuard?: DataGridFormulaGuard;
    readonly validateCellChanges?: (changes: readonly DataGridCellChange<TRow, TRowId, TColumnId>[], context: DataGridOperationContext) => readonly DataGridCellChangeError<TRowId, TColumnId>[] | Promise<readonly DataGridCellChangeError<TRowId, TColumnId>[]>;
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
    /** Lightweight embedded preset to prevent focus hijacking, scroll trapping, and key leakage. */
    readonly embedded?: boolean | DataGridEmbeddedOptions;
};

export declare type DataGridPaginationApi = {
    setPageIndex(pageIndex: number): void;
    /** Keeps the first visible row on screen where possible. */
    setPageSize(pageSize: number): void;
    nextPage(): void;
    previousPage(): void;
    getPageCount(): number;
    getPaginationState(): DataGridPaginationState;
    /** Manual mode only: the total number of rows on the server. */
    setRowCount(rowCount: number): void;
};

export declare type DataGridPaginationFeatures = {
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

export declare type DataGridPaginationModel = {
    readonly pageIndex: number;
    readonly pageSize: number;
};

export declare type DataGridPaginationOptions = {
    readonly initial?: Partial<DataGridPaginationModel>;
    /** The app (or server) supplies the page of rows; the grid stores the model only. */
    readonly manual?: boolean;
    /** Total rows in manual mode. */
    readonly rowCount?: number;
};

export declare type DataGridPaginationResult = DataGridPaginationState & {
    readonly setPageIndex: DataGridPaginationApi["setPageIndex"];
    readonly setPageSize: DataGridPaginationApi["setPageSize"];
    readonly nextPage: DataGridPaginationApi["nextPage"];
    readonly previousPage: DataGridPaginationApi["previousPage"];
    readonly setRowCount: DataGridPaginationApi["setRowCount"];
};

export declare type DataGridPaginationState = DataGridPaginationModel & {
    /** At least 1, even for an empty grid. */
    readonly pageCount: number;
    /** Rows across all pages (after filtering and tree flattening). */
    readonly rowCount: number;
    readonly canPreviousPage: boolean;
    readonly canNextPage: boolean;
};

export declare type DataGridPasteTextResult<TRowId, TColumnId> = {
    readonly status: "pasted";
    readonly rows: number;
    readonly columns: number;
    readonly changes: number;
} | {
    readonly status: "unchanged";
    readonly rows: number;
    readonly columns: number;
    readonly changes: 0;
} | {
    readonly status: "failed";
    readonly reason: DataGridClipboardFailureReason;
    readonly errors?: readonly DataGridCellChangeError<TRowId, TColumnId>[];
    readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
    readonly error?: unknown;
};

export declare type DataGridPendingWrite<TRowId, TColumnId> = {
    readonly id: number;
    readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
};

export declare type DataGridPinnedOffsets<TColumnId> = {
    readonly left: ReadonlyMap<TColumnId, number>;
    readonly right: ReadonlyMap<TColumnId, number>;
    readonly leftWidth: number;
    readonly rightWidth: number;
    /** Logical aliases: columns pinned to the start / end of the row (left / right in LTR). */
    readonly start: ReadonlyMap<TColumnId, number>;
    readonly end: ReadonlyMap<TColumnId, number>;
    /** Sticky style for a pinned column's cells and header (empty for unpinned columns). */
    readonly getStyle: (columnId: TColumnId) => CSSProperties | undefined;
};

export declare type DataGridPinnedOffsetsOptions = {
    /**
     * `"rtl"` swaps the physical sticky sides (start-pinned columns stick to the right) while
     * `left`/`right` keep meaning "start"/"end" of the displayed order. Defaults to `"ltr"`.
     */
    readonly direction?: "ltr" | "rtl";
};

export declare type DataGridPinnedRowOffsets<TRowId> = {
    readonly top: ReadonlyMap<TRowId, number>;
    readonly bottom: ReadonlyMap<TRowId, number>;
    /** Sticky style for a pinned row's cells (undefined for body rows). */
    readonly getStyle: (rowId: TRowId) => CSSProperties | undefined;
};

/** Identity of a row that has not loaded yet (the only identity a placeholder has is its position). */
export declare type DataGridPlaceholderRowId = {
    readonly kind: "placeholder";
    readonly index: number;
};

export declare type DataGridPrintModel<TColumnId> = {
    /** Header rows, outermost group first; the last row is the column labels. */
    readonly headerRows: readonly (readonly {
        readonly label: string;
        readonly colSpan: number;
    }[])[];
    readonly columnIds: readonly TColumnId[];
    readonly rows: readonly (readonly string[])[];
};

export declare type DataGridProps<TRow, TRowId> = Omit<HTMLAttributes<HTMLTableElement>, "children" | "dangerouslySetInnerHTML" | "role" | "tabIndex" | "aria-rowcount" | "aria-colcount" | "aria-multiselectable" | "aria-readonly" | "contextMenu"> & {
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
    readonly onCellChange?: (change: DataGridCellChange<TRow, TRowId, string>) => void | Promise<void>;
    /** Atomic batch writer used by cut/paste/clear/undo/redo. */
    readonly onCellsChange?: (changes: readonly DataGridCellChange<TRow, TRowId, string>[]) => void | Promise<void>;
    /**
     * Exposes the underlying adapter-owned instance. It is the same type and
     * behavior used by the Advanced API; no separate Simple instance exists.
     */
    readonly onGridReady?: (grid: DataGridInstance<TRow, TRowId, string>) => void;
    /**
     * Initial active/selected cell. `"first"` selects the first rendered cell.
     * Selection is applied once; later selection is Core-owned and uncontrolled.
     */
    readonly defaultActiveCell?: DataGridCellAddress<TRowId, string> | "first" | null;
    readonly emptyState?: ReactNode;
    /** Text for every Prebuilt string (English defaults; see `dataGridMessagesVi` / `dataGridMessagesZhCN`). */
    readonly messages?: Partial<DataGridMessages>;
};

export declare type DataGridRange<TRowId, TColumnId> = {
    readonly anchor: DataGridCellAddress<TRowId, TColumnId>;
    readonly focus: DataGridCellAddress<TRowId, TColumnId>;
};

export declare type DataGridRangeChangeResult<TRowId, TColumnId> = {
    readonly status: "set";
    readonly range: DataGridResolvedRange<TRowId, TColumnId>;
} | {
    readonly status: "unchanged";
    readonly range: DataGridResolvedRange<TRowId, TColumnId>;
} | {
    readonly status: "invalid-cell";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly status: "disabled";
};

export declare type DataGridRangeDirection = "forward" | "backward" | "none";

export declare type DataGridRangeEdges = {
    readonly top: boolean;
    readonly right: boolean;
    readonly bottom: boolean;
    readonly left: boolean;
};

export declare type DataGridRangeSelectionOptions = {
    /**
     * Touch and pen: a tap selects the cell; pressing and holding this long (default 500 ms) starts a
     * range, which then extends as the pointer drags. Moving first leaves the gesture to native
     * panning. `0` disables the long-press range.
     */
    readonly longPressMs?: number;
    /** Scrolls the container while a drag is held near or past its edge (see `useDataGridAutoScroll`). */
    readonly autoScroll?: DataGridAutoScroll;
};

export declare type DataGridRangeSelectionProps = {
    readonly onPointerDown: PointerEventHandler<HTMLElement>;
    readonly onDoubleClick: MouseEventHandler<HTMLElement>;
};

export declare type DataGridRangeSelectionResult = {
    readonly selectionProps: DataGridRangeSelectionProps;
};

export declare type DataGridReplaceResult<TRowId, TColumnId> = {
    readonly status: "replaced" | "no-match" | "failed";
    /** Number of cells written. */
    readonly replaced: number;
    /** Matches left alone: not editable, or the column codec rejected the new text. */
    readonly skipped: readonly DataGridCellAddress<TRowId, TColumnId>[];
    /** The grouped write's own status when it did not commit. */
    readonly writeStatus?: string;
};

export declare type DataGridResetDimensionResult<TId> = {
    readonly status: "reset";
    readonly id: TId;
    readonly size: number;
} | {
    readonly status: "unchanged";
    readonly id: TId;
    readonly size: number;
} | {
    readonly status: "invalid-dimension";
    readonly id: TId;
};

export declare type DataGridResizeCancelResult<TRowId, TColumnId> = {
    readonly status: "cancelled";
    readonly session: DataGridResizeSession<TRowId, TColumnId>;
} | {
    readonly status: "invalid-session";
    readonly sessionId: DataGridResizeSessionId;
};

export declare type DataGridResizeCommitResult<TRowId, TColumnId> = {
    readonly status: "committed";
    readonly session: DataGridResizeSession<TRowId, TColumnId>;
    readonly size: number;
} | {
    readonly status: "unchanged";
    readonly session: DataGridResizeSession<TRowId, TColumnId>;
    readonly size: number;
} | {
    readonly status: "invalid-session";
    readonly sessionId: DataGridResizeSessionId;
};

export declare type DataGridResizeHandleProps = {
    readonly role: "separator";
    /**
     * Resize handles are pointer-focusable and keyboard-operable when focused, but
     * are not page tab stops. Header keyboard resizing provides tab-free access.
     */
    readonly tabIndex: -1;
    readonly "aria-orientation": "vertical" | "horizontal";
    readonly "aria-valuenow": number;
    readonly "aria-valuemin": number;
    readonly "aria-valuemax": number;
    readonly "data-data-grid-resize-handle": "column" | "row";
    readonly "data-resizing"?: "true";
    readonly onPointerDown: PointerEventHandler<HTMLElement>;
    readonly onKeyDown: KeyboardEventHandler<HTMLElement>;
    readonly onDoubleClick: MouseEventHandler<HTMLElement>;
};

export declare type DataGridResizeSession<TRowId, TColumnId> = DataGridColumnResizeSession<TColumnId> | DataGridRowResizeSession<TRowId>;

export declare type DataGridResizeSessionId = string & {
    readonly __brand: "ResizeSessionId";
};

export declare type DataGridResizeUpdateResult<TRowId, TColumnId> = {
    readonly status: "updated";
    readonly session: DataGridResizeSession<TRowId, TColumnId>;
} | {
    readonly status: "unchanged";
    readonly session: DataGridResizeSession<TRowId, TColumnId>;
} | {
    readonly status: "invalid-size";
    readonly session: DataGridResizeSession<TRowId, TColumnId>;
} | {
    readonly status: "invalid-session";
    readonly sessionId: DataGridResizeSessionId;
};

export declare type DataGridResolvedCapabilities = {
    readonly editable: boolean;
    readonly selectable: boolean;
    readonly rangeSelectable: boolean;
    readonly clipboard: {
        readonly copy: boolean;
        readonly cut: boolean;
        readonly paste: boolean;
    };
};

/**
 * The normalized column view passed to renderers and header render functions.
 * Input columns may use `accessorKey`; resolved columns always expose a getter.
 */
export declare type DataGridResolvedColumn<TRow, TValue, TColumnId extends string = string> = DataGridColumnBase<TRow, TValue, TColumnId> & {
    readonly getValue: (row: TRow) => TValue;
};

export declare type DataGridResolvedRange<TRowId, TColumnId> = {
    readonly anchor: DataGridCellAddress<TRowId, TColumnId>;
    readonly focus: DataGridCellAddress<TRowId, TColumnId>;
    readonly rowStart: TRowId;
    readonly rowEnd: TRowId;
    readonly columnStart: TColumnId;
    readonly columnEnd: TColumnId;
    readonly rowDirection: DataGridRangeDirection;
    readonly columnDirection: DataGridRangeDirection;
};

export declare type DataGridRowCheckboxProps = {
    readonly type: "checkbox";
    readonly checked: boolean;
    readonly "aria-checked": boolean;
    readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
    /** Shift+click checks the range from the last toggled row (in displayed order). */
    readonly onClick: (event: MouseEvent_2<HTMLInputElement>) => void;
};

export declare type DataGridRowCommandResult = {
    readonly status: "committed";
} | {
    readonly status: "not-configured";
} | {
    readonly status: "in-progress";
} | {
    readonly status: "empty";
} | {
    readonly status: "unknown-row";
} | {
    readonly status: "invalid-target";
} | {
    readonly status: "reorder-blocked-by-sort";
} | {
    readonly status: "commit-failed";
    readonly error: unknown;
};

export declare type DataGridRowContext<TRow, TRowId> = {
    readonly row: TRow;
    readonly rowId: TRowId;
    /** Zero-based row position in the current view. */
    readonly rowIndex: number;
};

export declare type DataGridRowCustomProps = Omit<HTMLAttributes<HTMLTableRowElement>, "children" | "role" | "aria-rowindex" | "dangerouslySetInnerHTML"> & {
    readonly [key: `data-${string}`]: string | number | boolean | undefined;
};

export declare type DataGridRowDetailFeatures = {
    render(row: never, rowId: unknown): ReactNode;
    canExpand?(row: never): boolean;
    readonly initialExpanded?: Iterable<unknown>;
    /** Accessible label of the expand button. Defaults to "Expand row" / "Collapse row". */
    readonly toggleLabel?: (expanded: boolean) => string;
};

export declare type DataGridRowDetailResult = {
    readonly expanded: boolean;
    readonly canExpand: boolean;
    readonly toggle: () => void;
    /** Spread on the expand button. */
    readonly buttonProps: {
        readonly "aria-expanded": boolean;
        readonly "aria-controls": string;
        readonly onClick: () => void;
    };
    /** Spread on the detail panel element. */
    readonly panelProps: {
        readonly id: string;
    };
};

export declare type DataGridRowDragHandleProps = {
    readonly "data-row-drag-id": string;
    readonly onPointerDown: (event: PointerEvent_2<HTMLElement>) => void;
    /** Alt+Shift+ArrowUp/ArrowDown moves the row one slot. */
    readonly onKeyDown: (event: KeyboardEvent_2<HTMLElement>) => void;
};

export declare type DataGridRowDragState<TRowId> = {
    readonly rowId: TRowId;
    readonly overRowId: TRowId | null;
    readonly position: "before" | "after";
};

export declare type DataGridRowHeaderContext<TRow, TRowId> = {
    readonly row: TRow;
    readonly rowId: TRowId;
    /** Zero-based row position in the current view. */
    readonly rowIndex: number;
    readonly label: string | null;
    readonly selected: boolean;
};

export declare type DataGridRowHeaderResult<TRow, TRowId> = DataGridRowHeaderState<TRowId> & {
    readonly row: TRow;
    readonly headerProps: DataGridHeaderProps;
};

export declare type DataGridRowHeaderState<TRowId = unknown> = {
    readonly rowId: TRowId;
    readonly label: string | null;
    readonly selected: boolean;
};

export declare type DataGridRowHistoryResult = {
    readonly status: "undone" | "redone";
} | {
    readonly status: "empty" | "not-configured" | "in-progress";
} | {
    readonly status: "conflict";
} | {
    readonly status: "commit-failed";
    readonly error: unknown;
};

export declare type DataGridRowKind = "data" | "group" | "footer";

/** Row pipeline behavior when sorting/filtering modules are installed. */
export declare type DataGridRowModelOptions = {
    /** What happens to the active cell when its row is filtered out. Defaults to `"clamp"`. */
    readonly selectionOnHide?: "clamp" | "clear";
    /** Keep the row being edited in place until the edit ends. Defaults to `true`. */
    readonly deferReorderWhileEditing?: boolean;
};

/** What `commitRowChanges` is asked to apply. The grid never mutates rows. */
export declare type DataGridRowOp<TRow, TRowId> = {
    readonly type: "insert";
    readonly rows: readonly TRow[];
    readonly placement: DataGridRowPlacement<TRowId>;
} | {
    readonly type: "delete";
    readonly ids: readonly TRowId[];
} | {
    readonly type: "move";
    readonly ids: readonly TRowId[];
    readonly placement: DataGridRowPlacement<TRowId>;
};

export declare type DataGridRowOperationsFeatures = {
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

export declare type DataGridRowOptions = {
    /**
     * One-based row position in the full grid, including header rows.
     */
    readonly rowIndex?: number;
};

/**
 * Partial view replacement. Omitted dimensions keep their current value.
 * Duplicate row/column IDs throw before any view state changes.
 */
export declare type DataGridRowPatch<TRow, TRowId> = {
    /** Rows to replace (same ID) or append (new ID). */
    readonly upsert?: readonly TRow[];
    /** IDs to remove. */
    readonly remove?: readonly TRowId[];
    /** Final order of the remaining row IDs; must list each exactly once. */
    readonly order?: readonly TRowId[];
};

export declare type DataGridRowPlacement<TRowId> = "start" | "end" | {
    readonly before: TRowId;
} | {
    readonly after: TRowId;
};

export declare type DataGridRowProps = {
    readonly role: "row";
    readonly "aria-rowindex"?: number;
};

export declare type DataGridRowResizeResult = DataGridRowSizeResult & {
    readonly handleProps: DataGridResizeHandleProps;
};

export declare type DataGridRowResizeSession<TRowId> = {
    readonly id: DataGridResizeSessionId;
    readonly axis: "row";
    readonly rowId: TRowId;
    readonly startSize: number;
    readonly size: number;
    readonly minSize: number;
    readonly maxSize: number;
};

export declare type DataGridRowResizeStartResult<TRowId, TColumnId> = {
    readonly status: "started";
    readonly session: DataGridRowResizeSession<TRowId>;
} | {
    readonly status: "resize-active";
    readonly session: DataGridResizeSession<TRowId, TColumnId>;
} | {
    readonly status: "invalid-row";
    readonly rowId: TRowId;
};

export declare type DataGridRowsApi<TRow, TRowId> = {
    getRowSelection(): DataGridRowSelectionState<TRowId>;
    setRowSelection(selection: DataGridRowSelectionState<TRowId>): void;
    isRowChecked(rowId: TRowId): boolean;
    toggleRow(rowId: TRowId): "updated" | "unchanged" | "not-selectable";
    selectRows(rowIds: readonly TRowId[]): "updated" | "unchanged";
    selectRowRange(anchorRowId: TRowId, focusRowId: TRowId): "updated" | "unchanged" | "unknown-row";
    selectAllRows(options?: {
        readonly scope?: "all" | "filtered" | "page";
    }): "updated" | "unchanged";
    clearRowSelection(): "updated" | "unchanged";
    getRowSelectionSummary(): DataGridRowSelectionSummary;
    subscribeRowChecked(rowId: TRowId, listener: () => void): () => void;
    getCheckedRowIds(): readonly TRowId[];
    isDetailExpanded(rowId: TRowId): boolean;
    canExpandDetail(rowId: TRowId): boolean;
    toggleDetail(rowId: TRowId): "updated" | "unchanged" | "not-expandable";
    setDetailExpanded(rowId: TRowId, expanded: boolean): "updated" | "unchanged" | "not-expandable";
    getDetailPanelId(rowId: TRowId): string;
    setRowDetailHeight(rowId: TRowId, height: number | null): void;
    getRowDetailHeight(rowId: TRowId): number | null;
    setPinnedRows(pinned: {
        readonly top?: readonly TRowId[];
        readonly bottom?: readonly TRowId[];
    }): void;
    pinRow(rowId: TRowId, side: "top" | "bottom" | null): "updated" | "unchanged" | "unknown-row";
    insertRows(options?: {
        readonly rows?: readonly TRow[];
        readonly count?: number;
        readonly placement?: DataGridRowPlacement<TRowId>;
    }): Promise<DataGridRowCommandResult>;
    deleteRows(ids: readonly TRowId[] | "selected"): Promise<DataGridRowCommandResult>;
    duplicateRows(ids: readonly TRowId[] | "selected"): Promise<DataGridRowCommandResult>;
    moveRows(ids: readonly TRowId[], placement: DataGridRowPlacement<TRowId>): Promise<DataGridRowCommandResult>;
    undoRows(): Promise<DataGridRowHistoryResult>;
    redoRows(): Promise<DataGridRowHistoryResult>;
    clearRowHistory(): void;
};

export declare type DataGridRowSelectionFeatures = {
    readonly mode?: "single" | "multiple";
    isRowSelectable?(row: never): boolean;
    /** Accessible label of a row checkbox. Defaults to "Select row". */
    readonly rowLabel?: string | ((rowId: unknown) => string);
    /** Accessible label of the header checkbox. Defaults to "Select all rows". */
    readonly selectAllLabel?: string;
    /** Called after every change with the checked IDs (exclude mode expands to the source IDs). */
    onChange?(selection: DataGridRowSelectionState<unknown>): void;
};

/** Checked-row selection, separate from the cell range. `exclude` means "all except". */
export declare type DataGridRowSelectionState<TRowId> = {
    readonly mode: "include";
    readonly ids: ReadonlySet<TRowId>;
} | {
    readonly mode: "exclude";
    readonly ids: ReadonlySet<TRowId>;
};

export declare type DataGridRowSelectionSummary = {
    readonly checked: number;
    readonly total: number;
};

export declare type DataGridRowSize = {
    readonly height: number;
    readonly minHeight: number;
    readonly maxHeight: number;
};

export declare type DataGridRowSizeResult = DataGridRowSize & {
    readonly resizing: boolean;
};

export declare type DataGridRowsOptions<TRow, TRowId> = {
    readonly selection?: {
        readonly mode?: "single" | "multiple";
        readonly isRowSelectable?: (row: TRow) => boolean;
        readonly initial?: DataGridRowSelectionState<TRowId>;
        readonly onChange?: (selection: DataGridRowSelectionState<TRowId>) => void;
    };
    readonly detail?: {
        readonly canExpand?: (row: TRow) => boolean;
        readonly initialExpanded?: Iterable<TRowId>;
        readonly onChange?: (expanded: ReadonlySet<TRowId>) => void;
    };
    readonly pinnedRows?: {
        readonly top?: readonly TRowId[];
        readonly bottom?: readonly TRowId[];
    };
    /** Applies row operations to your data. Required for insert, delete, duplicate and move. */
    readonly commitRowChanges?: (ops: readonly DataGridRowOp<TRow, TRowId>[]) => void | Promise<void>;
    /** Creates an empty row for `insertRows({ count })`. */
    readonly createRow?: () => TRow;
    /** Copies a row for `duplicateRows`; the copy needs a new ID. */
    readonly cloneRow?: (row: TRow) => TRow;
    /** Allow `moveRows` while a sort is active. */
    readonly allowReorderWhileSorted?: boolean;
    /** Row-operation undo depth (default 100; `0` disables). */
    readonly historyLimit?: number;
};

export declare type DataGridRowsResult<TRow, TRowId> = DataGridRowsState<TRowId> & {
    readonly summary: DataGridRowSelectionSummary;
    readonly toggleRow: DataGridRowsApi<TRow, TRowId>["toggleRow"];
    readonly selectRows: DataGridRowsApi<TRow, TRowId>["selectRows"];
    readonly selectRowRange: DataGridRowsApi<TRow, TRowId>["selectRowRange"];
    readonly selectAllRows: DataGridRowsApi<TRow, TRowId>["selectAllRows"];
    readonly clearRowSelection: DataGridRowsApi<TRow, TRowId>["clearRowSelection"];
    readonly pinRow: DataGridRowsApi<TRow, TRowId>["pinRow"];
    readonly insertRows: DataGridRowsApi<TRow, TRowId>["insertRows"];
    readonly deleteRows: DataGridRowsApi<TRow, TRowId>["deleteRows"];
    readonly duplicateRows: DataGridRowsApi<TRow, TRowId>["duplicateRows"];
    readonly moveRows: DataGridRowsApi<TRow, TRowId>["moveRows"];
    readonly undoRows: DataGridRowsApi<TRow, TRowId>["undoRows"];
    readonly redoRows: DataGridRowsApi<TRow, TRowId>["redoRows"];
};

export declare type DataGridRowsState<TRowId> = {
    readonly selection: DataGridRowSelectionState<TRowId>;
    readonly expanded: ReadonlySet<TRowId>;
    readonly pinned: {
        readonly top: readonly TRowId[];
        readonly bottom: readonly TRowId[];
    };
    readonly rowHistory: {
        readonly canUndo: boolean;
        readonly canRedo: boolean;
        readonly undoDepth: number;
        readonly redoDepth: number;
    };
};

export declare type DataGridScrollToCell<TRowId, TColumnId> = (context: DataGridScrollToCellContext<TRowId, TColumnId>) => void | Promise<void>;

export declare type DataGridScrollToCellContext<TRowId, TColumnId> = {
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly reason: DataGridFocusReason;
};

export declare type DataGridSearchApi<TRowId, TColumnId> = {
    /** An empty query clears the search. */
    setQuery(query: string, options?: DataGridSearchOptions<TColumnId>): void;
    clearSearch(): void;
    /** Moves the active cell to the next match (wrapping) and focuses it. */
    next(): DataGridCellAddress<TRowId, TColumnId> | null;
    previous(): DataGridCellAddress<TRowId, TColumnId> | null;
    getMatches(): readonly DataGridCellAddress<TRowId, TColumnId>[];
    isMatch(cell: DataGridCellAddress<TRowId, TColumnId>): boolean;
    isCurrent(cell: DataGridCellAddress<TRowId, TColumnId>): boolean;
    getSearchState(): DataGridSearchState;
    /** Replaces the query in the current match: one history operation, typed through the column codec. */
    replaceCurrent(replacement: string): Promise<DataGridReplaceResult<TRowId, TColumnId>>;
    /** Replaces in every editable match as one grouped write. Not bound to any shortcut. */
    replaceAll(replacement: string): Promise<DataGridReplaceResult<TRowId, TColumnId>>;
};

export declare type DataGridSearchOptions<TColumnId> = {
    /** Restrict the search to these columns. Defaults to every column. */
    readonly columns?: readonly TColumnId[];
    readonly matchCase?: boolean;
    /** Match only cells whose whole text equals the query. */
    readonly wholeCell?: boolean;
    /** Stop collecting after this many matches (default 10 000). */
    readonly maxMatches?: number;
};

export declare type DataGridSearchResult<TRowId, TColumnId> = DataGridSearchState & {
    readonly setQuery: (query: string, options?: DataGridSearchOptions<TColumnId>) => void;
    readonly clear: () => void;
    /** Moves to the next match and focuses it (virtualized grids use `scrollToCell`). */
    readonly next: () => DataGridCellAddress<TRowId, TColumnId> | null;
    readonly previous: () => DataGridCellAddress<TRowId, TColumnId> | null;
    /** Replaces in the current match (one history operation). */
    readonly replaceCurrent: DataGridSearchApi<TRowId, TColumnId>["replaceCurrent"];
    /** Replaces in every editable match as one grouped write. */
    readonly replaceAll: DataGridSearchApi<TRowId, TColumnId>["replaceAll"];
};

export declare type DataGridSearchState = {
    readonly query: string;
    readonly matchCount: number;
    /** Index of the current match, or -1. */
    readonly currentIndex: number;
    readonly truncated: boolean;
};

export declare type DataGridSelectAllCheckboxProps = {
    readonly type: "checkbox";
    readonly checked: boolean;
    readonly indeterminate: boolean;
    readonly "aria-checked": boolean | "mixed";
    readonly onChange: () => void;
};

export declare type DataGridSelectionMode = false | "cell" | "range";

export declare type DataGridSelectionState<TRowId, TColumnId> = {
    readonly activeCell: DataGridCellAddress<TRowId, TColumnId> | null;
    readonly selectedCell: DataGridCellAddress<TRowId, TColumnId> | null;
    readonly range: DataGridRange<TRowId, TColumnId> | null;
};

/**
 * A select option may be the value itself or a labelled option object. The
 * object form is required for non-string values that need a human-readable
 * label.
 */
export declare type DataGridSelectOption<TValue> = TValue | {
    readonly value: TValue;
    readonly label: ReactNode;
    readonly disabled?: boolean;
};

export declare type DataGridServerApi<TRowId, TColumnId> = {
    /** Requests every block overlapping `[start, end)` that is not loaded, loading or failed. */
    ensureRange(start: number, end: number): void;
    getLoadingState(): DataGridLoadingState;
    subscribeLoading(listener: () => void): () => void;
    retryBlock(blockIndex: number): void;
    /** `purge` drops every block (placeholders again); otherwise loaded blocks refetch in place. */
    refresh(options?: {
        readonly purge?: boolean;
    }): void;
    /** Known total, the finalized length, or `"unknown"` while an infinite result still grows. */
    getRowCount(): number | "unknown";
    /** True for the ID of a row that has not loaded. */
    isPlaceholder(rowId: unknown): boolean;
    /** Writes sent to the server and not yet settled (for "saving…" indicators). */
    getPendingWrites(): readonly DataGridPendingWrite<TRowId, TColumnId>[];
    subscribePendingWrites(listener: () => void): () => void;
};

/** Options of `createDataGrid` that switch the grid to server-side rows. */
export declare type DataGridServerOptions<TRow, TRowId, TColumnId> = {
    /**
     * Rows come from here in blocks. Install `sorting({ manual: true })` and `filtering({ manual: true })`
     * so their models are sent in each request. `rows` is ignored.
     */
    readonly dataSource: DataGridDataSource<TRow, TColumnId>;
    /** Known total, or `"unknown"` for infinite mode (default). */
    readonly rowCount?: number | "unknown";
    /** Rows per request. Defaults to 100. */
    readonly blockSize?: number;
    /** Loaded blocks kept before the least recently used ones are dropped. Defaults to 50. */
    readonly maxBlocksInCache?: number;
    /**
     * `"optimistic"` shows written values at once (a per-cell overlay) while the server call is in
     * flight; a rejected write drops the overlay and calls `onWriteError`. Defaults to `"confirmed"`.
     */
    readonly writes?: "optimistic" | "confirmed";
    readonly onWriteError?: (error: DataGridWriteError<TRowId, TColumnId>) => void;
    /**
     * Builds the updated row after a confirmed write so the cache can be patched without a refetch.
     * Without it the affected blocks are refetched.
     */
    readonly applyCellChange?: (row: TRow, columnId: TColumnId, value: DataGridCellValue) => TRow;
};

export declare type DataGridSetColumnWidthResult<TColumnId> = {
    readonly status: "set";
    readonly columnId: TColumnId;
    readonly width: number;
} | {
    readonly status: "unchanged";
    readonly columnId: TColumnId;
    readonly width: number;
} | {
    readonly status: "invalid-column";
    readonly columnId: TColumnId;
} | {
    readonly status: "invalid-size";
    readonly columnId: TColumnId;
    readonly size: number;
};

export declare type DataGridSetLayoutResult = {
    readonly status: "applied" | "unchanged";
    /** Entries that referenced unknown columns/rows or missing modules (`section:id`). */
    readonly dropped: readonly string[];
    readonly issues: readonly DataGridLayoutIssue[];
} | {
    readonly status: "invalid";
    readonly issues: readonly DataGridLayoutIssue[];
};

export declare type DataGridSetRowHeightResult<TRowId> = {
    readonly status: "set";
    readonly rowId: TRowId;
    readonly height: number;
} | {
    readonly status: "unchanged";
    readonly rowId: TRowId;
    readonly height: number;
} | {
    readonly status: "invalid-row";
    readonly rowId: TRowId;
} | {
    readonly status: "invalid-size";
    readonly rowId: TRowId;
    readonly size: number;
};

export declare type DataGridSizingOptions<TRow, TRowId, TColumnId> = {
    readonly defaultColumnWidth?: number;
    readonly defaultRowHeight?: number;
    readonly columnWidths?: ReadonlyMap<TColumnId, number>;
    readonly rowHeights?: ReadonlyMap<TRowId, number>;
    readonly minimumColumnWidth?: number;
    readonly maximumColumnWidth?: number;
    readonly minimumRowHeight?: number;
    readonly maximumRowHeight?: number;
    readonly rowSizing?: (row: TRow, index: number) => {
        readonly minHeight?: number;
        readonly maxHeight?: number;
    };
    readonly onColumnWidthsChange?: (widths: ReadonlyMap<TColumnId, number>) => void;
    readonly onRowHeightsChange?: (heights: ReadonlyMap<TRowId, number>) => void;
    /** Optional measurement hooks for virtualized/custom content. */
    readonly autoFit?: DataGridAutoFitOptions<TRow, TRowId, TColumnId>;
};

export declare type DataGridSizingState<TRowId, TColumnId> = {
    readonly defaultColumnWidth: number;
    readonly defaultRowHeight: number;
    readonly columnWidths: ReadonlyMap<TColumnId, number>;
    readonly rowHeights: ReadonlyMap<TRowId, number>;
    readonly resize: DataGridResizeSession<TRowId, TColumnId> | null;
    readonly version: number;
};

export declare type DataGridSortDirection = "asc" | "desc";

export declare type DataGridSortHeaderProps = {
    readonly "aria-sort": "ascending" | "descending" | "none";
    readonly "data-sort"?: DataGridSortDirection;
    /** 1-based priority, present only when several columns are sorted. */
    readonly "data-sort-index"?: number;
    readonly tabIndex: 0;
    readonly onClick: (event: MouseEvent_2<HTMLElement>) => void;
    readonly onKeyDown: (event: KeyboardEvent_2<HTMLElement>) => void;
};

export declare type DataGridSortingApi<TColumnId> = {
    setSorting(model: DataGridSortingModel<TColumnId>): void;
    /**
     * Cycles a column `asc → desc → none` (or `desc → asc → none` with `sort.descFirst`). With
     * `multi` the other sort keys are kept; otherwise the column replaces the whole model.
     */
    toggleSort(columnId: TColumnId, options?: {
        readonly multi?: boolean;
    }): void;
    clearSorting(): void;
    getSorting(): DataGridSortingModel<TColumnId>;
};

export declare type DataGridSortingFeatures = {
    /** Allow Shift+click multi-column sort. Defaults to `true`. */
    readonly multi?: boolean;
    readonly initial?: DataGridSortingModel<string>;
    readonly locale?: string;
};

/** Multi-column sort in priority order (first item is the primary key). */
export declare type DataGridSortingModel<TColumnId> = readonly DataGridSortItem<TColumnId>[];

export declare type DataGridSortingOptions<TColumnId> = {
    readonly initial?: DataGridSortingModel<TColumnId>;
    /** Locale for text comparison (`Intl.Collator`). Defaults to the runtime locale. */
    readonly locale?: string;
    /** The app (or server) orders rows; the grid only stores the model and reports changes. */
    readonly manual?: boolean;
};

export declare type DataGridSortingResult<TColumnId> = {
    readonly sorting: DataGridSortingModel<TColumnId>;
    readonly setSorting: DataGridSortingApi<TColumnId>["setSorting"];
    readonly toggleSort: DataGridSortingApi<TColumnId>["toggleSort"];
    readonly clearSorting: DataGridSortingApi<TColumnId>["clearSorting"];
};

export declare type DataGridSortItem<TColumnId> = {
    readonly columnId: TColumnId;
    readonly direction: DataGridSortDirection;
};

export declare type DataGridStartEditingResult<TRowId, TColumnId> = {
    readonly status: "started";
    readonly session: DataGridEditingSession<TRowId, TColumnId>;
} | {
    readonly status: "session-active";
    readonly session: DataGridEditingSession<TRowId, TColumnId>;
} | {
    readonly status: "invalid-cell";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly status: "not-editable";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
};

export declare type DataGridState<TRowId, TColumnId> = DataGridSelectionState<TRowId, TColumnId> & {
    readonly editing: DataGridEditingSession<TRowId, TColumnId> | null;
    readonly version: number;
};

export declare type DataGridTransactionContext<TRowId, TColumnId> = {
    /** Queues a write; the last write to a cell wins. Nothing is applied until the callback ends. */
    set(cell: DataGridCellAddress<TRowId, TColumnId>, value: unknown): void;
};

export declare type DataGridTransactionOptions = {
    /** Stored on the history operation. */
    readonly label?: string;
};

export declare type DataGridTreeApi<TRowId> = {
    toggleExpanded(rowId: TRowId): void;
    setExpanded(rowId: TRowId, expanded: boolean): void;
    expandAll(): void;
    collapseAll(): void;
    isExpanded(rowId: TRowId): boolean;
    /** Layout facts for a displayed row, or `undefined` when it is not displayed. */
    getRowInfo(rowId: TRowId): DataGridTreeRowInfo<TRowId> | undefined;
    getParentId(rowId: TRowId): TRowId | null;
    getTreeState(): DataGridTreeState<TRowId>;
};

export declare type DataGridTreeFeatures = {
    /** Parent pointer of a row (`null`/`undefined` for roots). */
    readonly getParentId: (row: never) => unknown;
    readonly defaultExpanded?: "all" | readonly unknown[];
    readonly filterMode?: "keep-ancestors" | "leaf-only";
    /** Accessible label of the expand/collapse button. Defaults to "Expand row" / "Collapse row". */
    readonly toggleLabel?: (expanded: boolean) => string;
};

export declare type DataGridTreeFilterMode = "keep-ancestors" | "leaf-only";

export declare type DataGridTreeOptions<TRow, TRowId> = {
    /** Parent pointer of a row (`null`/`undefined` for roots) over a flat row list. */
    readonly getParentId: (row: TRow) => TRowId | null | undefined;
    /** `"all"`, specific row IDs, or nothing (default). */
    readonly defaultExpanded?: "all" | readonly TRowId[];
    /** `"keep-ancestors"` (default) also shows ancestors of filter matches; `"leaf-only"` does not. */
    readonly filterMode?: DataGridTreeFilterMode;
};

export declare type DataGridTreeResult<TRowId> = {
    readonly expanded: DataGridTreeState<TRowId>["expanded"];
    readonly toggleExpanded: DataGridTreeApi<TRowId>["toggleExpanded"];
    readonly setExpanded: DataGridTreeApi<TRowId>["setExpanded"];
    readonly expandAll: DataGridTreeApi<TRowId>["expandAll"];
    readonly collapseAll: DataGridTreeApi<TRowId>["collapseAll"];
    readonly isExpanded: DataGridTreeApi<TRowId>["isExpanded"];
    readonly getRowInfo: DataGridTreeApi<TRowId>["getRowInfo"];
};

export declare type DataGridTreeRowAttributes = {
    readonly "aria-level": number;
    /** Present only for rows that can expand. */
    readonly "aria-expanded"?: boolean;
    readonly "aria-setsize": number;
    readonly "aria-posinset": number;
    readonly "data-tree-depth": number;
};

export declare type DataGridTreeRowInfo<TRowId> = {
    /** Zero-based nesting depth (roots are 0). */
    readonly depth: number;
    readonly parentId: TRowId | null;
    readonly canExpand: boolean;
    readonly expanded: boolean;
    /** Visible siblings including this row (`aria-setsize`). */
    readonly setSize: number;
    /** One-based position among visible siblings (`aria-posinset`). */
    readonly posInSet: number;
};

export declare type DataGridTreeState<TRowId> = {
    readonly expanded: ReadonlySet<TRowId> | "all";
    readonly filterMode: DataGridTreeFilterMode;
};

export declare type DataGridUpdateDraftResult<TRowId, TColumnId> = {
    readonly status: "updated";
    readonly session: DataGridEditingSession<TRowId, TColumnId>;
} | {
    readonly status: "unchanged";
    readonly session: DataGridEditingSession<TRowId, TColumnId>;
} | {
    readonly status: "invalid-session";
    readonly sessionId: DataGridEditingSessionId;
} | {
    readonly status: "commit-in-progress";
    readonly session: DataGridEditingSession<TRowId, TColumnId>;
} | {
    readonly status: "not-editable";
    readonly session: DataGridEditingSession<TRowId, TColumnId>;
};

export declare type DataGridUpdateViewResult = {
    readonly status: "updated" | "unchanged";
    readonly selection: "preserved" | "clamped" | "cleared";
    readonly editing: "preserved" | "cancelled";
    readonly version: number;
};

export declare type DataGridValidator<TRow, TRowId, TColumnId> = (context: DataGridEditContext<TRow, TRowId, TColumnId>) => DataGridEditValidationResult | Promise<DataGridEditValidationResult>;

/**
 * A computed-value column. The renderer value is unknown: without an accessor
 * key there is no row-type-independent inference point for TValue. Prefer an
 * accessor column when typed renderer values matter.
 */
export declare type DataGridValueColumnDef<TRow, TColumnId extends string = string> = DataGridColumnBase<TRow, unknown, TColumnId> & {
    readonly getValue: (row: TRow) => unknown;
    readonly accessorKey?: never;
};

/**
 * Stable snapshot of the current view. `columns` are adapter-owned definitions
 * (including editor components) and `version` is the store version at the last
 * view update.
 */
export declare type DataGridView<TRow, TRowId, TColumnId> = {
    readonly rows: readonly TRow[];
    readonly columns: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
    readonly rowIds: readonly TRowId[];
    readonly columnIds: readonly TColumnId[];
    readonly version: number;
};

export declare type DataGridViewUpdate<TRow, TRowId, TColumnId> = {
    readonly rows?: readonly TRow[];
    readonly columns?: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
};

export declare type DataGridVirtualItem<TId> = {
    readonly index: number;
    readonly id: TId;
    /** Offset to position the item at inside the scroll content (already scroll-scaled). */
    readonly start: number;
    readonly size: number;
};

export declare type DataGridVirtualizationFeatures = {
    /** Extra rows rendered beyond the viewport on each side. Defaults to 5. */
    readonly overscan?: number;
    /** CSS height of the scroll viewport (number = px). Defaults to 480. */
    readonly height?: number | string;
};

/**
 * Optional virtualization integration. The adapter never measures rows,
 * columns, or the scroll container. It asks the application to make an
 * unmounted target available and waits for that target to register.
 */
export declare type DataGridVirtualizationOptions<TRowId, TColumnId> = {
    readonly scrollToCell?: DataGridScrollToCell<TRowId, TColumnId>;
    /**
     * Maximum time to wait for an unmounted target to register before giving up.
     * Defaults to 1000ms. The active cell state is never rolled back on timeout.
     */
    readonly focusTimeoutMs?: number;
};

export declare type DataGridVirtualizer<TRowId, TColumnId> = {
    readonly rowItems: readonly DataGridVirtualItem<TRowId>[];
    readonly columnItems: readonly DataGridVirtualItem<TColumnId>[];
    /** Height of the scroll content (capped at `maxScrollSize`). */
    readonly totalHeight: number;
    readonly totalWidth: number;
    /** Virtual-to-DOM scroll factor; `1` unless the content exceeds `maxScrollSize`. */
    readonly rowScale: number;
    readonly columnScale: number;
    /** Scrolls so the cell is inside the viewport (minimal movement); a no-op for unknown IDs. */
    scrollToCell(cell: DataGridCellAddress<TRowId, TColumnId>): void;
    /** Reports a measured row height into Core sizing (rounded; unchanged heights are ignored). */
    measureRow(rowId: TRowId, height: number): void;
    /** A stable callback ref per row that measures it with a `ResizeObserver` when available. */
    measureRowRef(rowId: TRowId): (element: HTMLElement | null) => void;
};

export declare type DataGridVirtualizerOptions<TRowId, TColumnId> = {
    readonly scrollElementRef: RefObject<HTMLElement | null>;
    /** `"rows"` windows rows only (all columns are returned); `"both"` also windows columns. */
    readonly axis?: "rows" | "both";
    /** Extra rows rendered beyond the viewport on each side. Defaults to 5. */
    readonly overscan?: number;
    /** Extra columns rendered beyond the viewport on each side. Defaults to 2. */
    readonly columnOverscan?: number;
    /** Row IDs that are always rendered (for example pinned rows), merged in index order. */
    readonly keepRowIds?: readonly TRowId[];
    readonly keepColumnIds?: readonly TColumnId[];
    /**
     * Largest scroll-content size in px. Content taller/wider than this scrolls through a scale
     * factor instead of a native 1:1 offset. Defaults to 10,000,000.
     */
    readonly maxScrollSize?: number;
    /** Viewport used until the scroll element has a measured size (SSR, jsdom). */
    readonly initialViewport?: {
        readonly height: number;
        readonly width: number;
    };
};

export declare type DataGridWriteError<TRowId, TColumnId> = {
    readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
    readonly error: unknown;
};

/** Result of a grouped write (transaction, fill, replace, range edit). */
export declare type DataGridWriteResult<TRowId, TColumnId> = {
    readonly status: "committed";
    readonly cells: number;
} | {
    readonly status: "unchanged";
} | {
    readonly status: "validation-failed";
    readonly errors: readonly DataGridCellChangeError<TRowId, TColumnId>[];
} | {
    readonly status: "commit-failed";
    readonly error: unknown;
} | {
    readonly status: "not-editable";
    readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
} | {
    readonly status: "invalid-cell";
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
} | {
    readonly status: "aborted";
    readonly error: unknown;
} | {
    readonly status: "in-progress";
} | {
    readonly status: "not-configured";
} | {
    readonly status: "editing-active";
} | {
    readonly status: "disabled";
} | {
    readonly status: "too-large";
    readonly cells: number;
};

/**
 * Starts a browser download of `text`. The Blob URL is revoked right after the click. Writing to disk
 * stays with the browser; nothing is uploaded.
 */
export declare function downloadText(filename: string, text: string, type?: string): void;

export declare function equals(cellValue: unknown, filterValue: unknown): boolean;

/** RFC 4180 CSV of the grid's rows. Formula-looking text is guarded (`prefix-quote`) by default. */
export declare function exportDataGridCsv<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridCsvExportOptions<TColumnId>): string;

/**
 * CSV in chunks (header first) for grids too large to join in memory. With a server `dataSource` each
 * chunk waits for its blocks, so an export streams the whole result block by block.
 */
export declare function exportDataGridCsvChunks<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridCsvChunkOptions<TColumnId>): AsyncGenerator<string, void, undefined>;

/** Filtering module with column filters, a quick filter, expressions and facets. */
export declare function filtering<TRow = unknown, TRowId = unknown, TColumnId = string>(options?: DataGridFilteringOptions<TColumnId>): DataGridModule<TRow, TRowId, TColumnId, DataGridFilteringApi<TColumnId>, DataGridFilterModel<TColumnId>>;

/**
 * Flattens nested rows (`getSubRows`) into the flat list the tree module reads. Parents come
 * before their children; `parentIds` maps each row ID to its parent ID (`null` for roots), so
 * `tree({ getParentId })` can look it up. Cycles are cut.
 */
export declare function flattenSubRows<TRow, TRowId>(roots: readonly TRow[], getSubRows: (row: TRow) => readonly TRow[] | undefined, getRowId: (row: TRow, index: number) => TRowId): {
    readonly rows: TRow[];
    readonly parentIds: ReadonlyMap<TRowId, TRowId | null>;
};

/**
 * Creates a grid whose rows and columns follow a TanStack Table (TanStack owns sort/filter/group/paginate;
 * the grid adds editing, range, clipboard, history and focus). Call `sync()` after every table state
 * change, for example from an effect on the table's row model.
 */
export declare function fromTanStackTable<TData extends object>(table: TanStackTableLike<TData>, options?: TanStackGridOptions<TData>): TanStackGridBinding<TData>;

/**
 * Pointer-based column reorder for a header (no HTML5 drag and drop, which is unreliable on
 * touch), plus the keyboard move. Temporary window listeners exist only during a drag and are
 * removed on pointer up, cancel or window blur. `onMove` receives the command status for an
 * app-owned announcement.
 */
export declare function getDataGridColumnDragProps<TColumnId = string>(grid: DataGridInstance<any, any, any>, columnId: TColumnId, options?: {
    readonly onMove?: (status: DataGridColumnCommandStatus) => void;
}): DataGridColumnDragProps;

/**
 * ARIA props for a column header. Column indices are one-based and should only
 * be supplied when the application knows the full column order.
 */
export declare function getDataGridColumnHeaderProps(options?: DataGridColumnHeaderOptions): DataGridColumnHeaderProps;

/** Converts a one-based visual column position into A, B, ..., AA, ... */
export declare function getDataGridColumnLabel(columnIndex: number): string;

/**
 * The export matrix for apps that write XLSX themselves (SheetJS, ExcelJS): headers, typed values as
 * displayed, and column widths. Nothing is serialized and no XLSX code ships with the grid.
 */
export declare function getDataGridExportMatrix<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridExportOptions<TColumnId>): DataGridExportMatrix<TRowId, TColumnId>;

/**
 * Props for the small square an app renders at the bottom-right cell of the selection. A pointer
 * drag over cells (they must carry `data-row-id` / `data-column-id`, as Prebuilt cells do) extends
 * the selection along one axis; releasing plans and applies a fill. Listeners are temporary and
 * removed on up/cancel/blur. Auto-scroll is app-owned.
 */
export declare function getDataGridFillHandleProps(grid: DataGridInstance<any, any, any>, options?: DataGridFillOptions & {
    readonly onResult?: (result: DataGridFillApplyResult<unknown, unknown> | DataGridFillPlanResult<unknown, unknown>) => void;
}): DataGridFillHandleProps;

/**
 * `value` / `onChange` (and optionally `aria-controls`) for a text input that filters a column.
 * The label stays app-owned. Read at render time; pair with `useDataGridFilters`.
 */
export declare function getDataGridFilterInputProps<TColumnId = string>(grid: DataGridInstance<any, any, any>, columnId: TColumnId, options?: {
    readonly controls?: string;
}): DataGridFilterInputProps;

/**
 * ARIA attributes (`treegrid` pattern) for a displayed row of a grouped grid, from the visible
 * hierarchy, plus a `toggle` command for group rows. `undefined` when the row is not displayed.
 */
export declare function getDataGridGroupRowProps<TRowId = unknown>(grid: DataGridInstance<any, any, any>, rowId: TRowId | DataGridGroupRowId): {
    readonly rowProps: DataGridGroupRowAttributes;
    readonly toggle: () => void;
    readonly info: NonNullable<ReturnType<DataGridGroupingApi<TRowId, unknown>["getRowInfo"]>>;
} | undefined;

/** A JSON-safe snapshot of the layout the installed modules and sizing currently hold. */
export declare function getDataGridLayoutState<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridLayoutOptions): DataGridLayoutState;

/** Header rows (with column-group spans when the column layout module has groups) and display text. */
export declare function getDataGridPrintModel<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridExportOptions<TColumnId>): DataGridPrintModel<TColumnId>;

/**
 * Props for a row checkbox from the current state (call `useDataGridRowChecked` or
 * `useDataGridRowCheckbox` to re-render on change). Labels stay app-owned.
 */
export declare function getDataGridRowCheckboxProps<TRowId = unknown>(grid: DataGridInstance<any, any, any>, rowId: TRowId): DataGridRowCheckboxProps;

/**
 * Pointer drag (temporary window listeners, removed on up/cancel/blur) and Alt+Shift+Arrow keys
 * for a row handle. Put `data-row-drag-id` on the drop targets (the handle props do). The result
 * of `moveRows` goes to `onResult`; moves while sorting are reported as `reorder-blocked-by-sort`.
 */
export declare function getDataGridRowDragHandleProps<TRowId = unknown>(grid: DataGridInstance<any, any, any>, rowId: TRowId, options?: {
    readonly onResult?: (result: DataGridRowCommandResult) => void;
}): DataGridRowDragHandleProps;

/**
 * ARIA props for a row. `rowIndex` is one-based and should only be supplied
 * when the application knows the row's position in the full grid.
 */
export declare function getDataGridRowProps(options?: DataGridRowOptions): DataGridRowProps;

/**
 * Props for a column header that sorts: `aria-sort`, click (Shift for multi-sort) and Enter/Space.
 * Labels stay app-owned. Read at render time, so call `useDataGridSorting` in the same component
 * (or a parent) to re-render when the model changes.
 */
export declare function getDataGridSortHeaderProps<TColumnId = string>(grid: DataGridInstance<any, any, any>, columnId: TColumnId): DataGridSortHeaderProps;

/**
 * ARIA attributes for a tree row (`treegrid` pattern), computed from the visible hierarchy, plus
 * a `toggle` command. Returns `undefined` for a row that is not displayed.
 */
export declare function getDataGridTreeRowProps<TRowId = unknown>(grid: DataGridInstance<any, any, any>, rowId: TRowId): {
    readonly rowProps: DataGridTreeRowAttributes;
    readonly toggle: () => void;
} | undefined;

export { getPaginationRange }

export declare const Grid: <TRow, TRowId, TColumnId>(props: GridProps<TRow, TRowId, TColumnId> & RefAttributes<HTMLElement>) => ReactElement;

export declare const GridBody: ForwardRefExoticComponent<Omit<HTMLAttributes<HTMLElement>, "children" | "dangerouslySetInnerHTML"> & {
readonly [key: `data-${string}`]: string | number | boolean | undefined;
readonly as?: ElementType;
} & {
readonly children?: ReactNode;
} & RefAttributes<HTMLElement>>;

export declare type GridBodyProps = DataGridElementProps & {
    readonly children?: ReactNode;
};

export declare const GridCell: <TRow = unknown, TRowId = unknown, TColumnId = unknown>(props: GridCellProps<TRow, TRowId, TColumnId> & RefAttributes<HTMLElement>) => ReactElement;

/**
 * Additional attributes merged onto a `GridCell` after its internal cell props.
 * Essential identity/focus/selection props are ignored by the merge, so custom
 * attributes cannot replace grid behavior.
 */
export declare type GridCellCustomProps = Omit<DataGridElementProps, "as" | "role" | "tabIndex" | "aria-selected" | "aria-readonly" | "aria-colindex" | "id">;

export declare type GridCellProps<TRow = unknown, TRowId = unknown, TColumnId = unknown> = DataGridElementProps & {
    readonly columnId: TColumnId;
    /**
     * Optional when the cell is nested in a `GridRow`; required for a standalone
     * cell.
     */
    readonly rowId?: TRowId;
    readonly columnIndex?: number;
    readonly colSpan?: number;
    readonly rowSpan?: number;
    readonly headers?: string;
    /**
     * Additional attributes composed with the internal cell props. A function
     * receives the resolved cell state for conditional attributes.
     */
    readonly customProps?: GridCellCustomProps | ((state: GridCellRenderState<TRow, TRowId, TColumnId>) => GridCellCustomProps | undefined);
    readonly children?: ReactNode | ((state: GridCellRenderState<TRow, TRowId, TColumnId>) => ReactNode);
};

export declare type GridCellRenderState<TRow, TRowId, TColumnId> = {
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    readonly rowId: TRowId;
    readonly columnId: TColumnId;
    readonly row: TRow;
    readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
    readonly value: DataGridCellValue;
    readonly active: boolean;
    readonly selected: boolean;
    readonly editing: boolean;
    readonly editable: boolean;
    readonly cellProps: DataGridCellProps;
};

export declare const GridColumnHeader: <TRow = unknown, TRowId = unknown, TColumnId = unknown>(props: GridColumnHeaderProps<TRow, TRowId, TColumnId> & RefAttributes<HTMLElement>) => ReactElement;

export declare type GridColumnHeaderProps<TRow = unknown, TRowId = unknown, TColumnId = unknown> = DataGridElementProps & {
    readonly columnId: TColumnId;
    readonly columnIndex?: number;
    readonly scope?: "col" | "row" | "colgroup" | "rowgroup";
    readonly abbr?: string;
    readonly children?: ReactNode | ((state: GridColumnHeaderRenderState<TRow, TRowId, TColumnId>) => ReactNode);
};

export declare type GridColumnHeaderRenderState<TRow, TRowId, TColumnId> = {
    readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
    readonly columnId: TColumnId;
    readonly columnIndex?: number;
    readonly columnHeaderProps: DataGridColumnHeaderProps;
    readonly width: number;
    readonly resizing: boolean;
};

export declare const GridColumnResizeHandle: <TColumnId = unknown>(props: GridColumnResizeHandleProps<TColumnId> & RefAttributes<HTMLElement>) => ReactElement;

export declare type GridColumnResizeHandleProps<TColumnId = unknown> = DataGridElementProps & {
    readonly columnId?: TColumnId;
    readonly children?: ReactNode;
};

export declare const GridCornerHeader: ForwardRefExoticComponent<Omit<HTMLAttributes<HTMLElement>, "children" | "dangerouslySetInnerHTML"> & {
readonly [key: `data-${string}`]: string | number | boolean | undefined;
readonly as?: ElementType;
} & {
readonly children?: ReactNode;
} & RefAttributes<HTMLElement>>;

export declare type GridCornerHeaderProps = DataGridElementProps & {
    readonly children?: ReactNode;
};

/**
 * Mounts the active column editor for the nearest `GridCell`, or an explicit
 * cell when used in an application-controlled overlay.
 */
export declare function GridEditor<TRowId = unknown, TColumnId = unknown>(props: GridEditorProps<TRowId, TColumnId>): ReactElement | null;

export declare type GridEditorProps<TRowId = unknown, TColumnId = unknown> = {
    /**
     * Optional outside a `GridCell`. Inside a cell, the nearest cell identity is
     * used automatically.
     */
    readonly cell?: DataGridCellAddress<TRowId, TColumnId>;
};

export declare const GridHeader: ForwardRefExoticComponent<Omit<HTMLAttributes<HTMLElement>, "children" | "dangerouslySetInnerHTML"> & {
readonly [key: `data-${string}`]: string | number | boolean | undefined;
readonly as?: ElementType;
} & {
readonly children?: ReactNode;
} & RefAttributes<HTMLElement>>;

export declare type GridHeaderProps = DataGridElementProps & {
    readonly children?: ReactNode;
};

export declare const GridHeaderRow: ForwardRefExoticComponent<Omit<HTMLAttributes<HTMLElement>, "children" | "dangerouslySetInnerHTML"> & {
readonly [key: `data-${string}`]: string | number | boolean | undefined;
readonly as?: ElementType;
} & {
readonly rowIndex?: number;
readonly children?: ReactNode;
} & RefAttributes<HTMLElement>>;

export declare type GridHeaderRowProps = DataGridElementProps & {
    readonly rowIndex?: number;
    readonly children?: ReactNode;
};

export declare type GridInstanceProps<TRow, TRowId, TColumnId> = {
    /** The grid instance rendered by this root component. */
    readonly instance: DataGridInstance<TRow, TRowId, TColumnId>;
};

export declare type GridProps<TRow, TRowId, TColumnId> = DataGridElementProps & GridInstanceProps<TRow, TRowId, TColumnId> & {
    readonly rowCount?: number;
    readonly columnCount?: number;
    readonly pasteOverflow?: "reject" | "clip";
    /** Clipboard formats; see `DataGridClipboardOptions.formats`. */
    readonly clipboardFormats?: readonly ("text" | "html")[];
    /** See `DataGridClipboardOptions.pasteFill`. */
    readonly pasteFill?: "none" | "tile";
    /** Scrolls the container during a range drag (create with `useDataGridAutoScroll`). */
    readonly autoScroll?: DataGridAutoScroll;
    /** Touch/pen long-press duration that starts a range (default 500 ms, `0` disables). */
    readonly longPressMs?: number;
    readonly onClipboardResult?: (result: DataGridClipboardOperationResult<TRowId, TColumnId>) => void;
    readonly keyboardOptions?: DataGridKeyboardOptions<TRowId, TColumnId>;
    readonly children?: ReactNode;
};

export declare const GridRow: <TRow = unknown, TRowId = unknown>(props: GridRowProps<TRow, TRowId> & RefAttributes<HTMLElement>) => ReactElement;

export declare const GridRowHeader: <TRow = unknown, TRowId = unknown>(props: GridRowHeaderProps<TRow, TRowId> & RefAttributes<HTMLElement>) => ReactElement;

export declare type GridRowHeaderProps<TRow = unknown, TRowId = unknown> = DataGridElementProps & {
    readonly rowId?: TRowId;
    readonly scope?: "row";
    readonly children?: ReactNode | ((state: GridRowHeaderRenderState<TRow, TRowId>) => ReactNode);
};

export declare type GridRowHeaderRenderState<TRow, TRowId> = {
    readonly row: TRow;
    readonly rowId: TRowId;
    readonly label: string | null;
    readonly selected: boolean;
    readonly headerProps: DataGridHeaderProps;
};

export declare type GridRowProps<TRow = unknown, TRowId = unknown> = DataGridElementProps & {
    readonly rowId: TRowId;
    readonly rowIndex?: number;
    readonly children?: ReactNode | ((state: GridRowRenderState<TRow, TRowId>) => ReactNode);
};

export declare type GridRowRenderState<TRow, TRowId> = {
    readonly row: TRow;
    readonly rowId: TRowId;
    readonly rowIndex?: number;
    readonly rowProps: DataGridRowProps;
    readonly height: number;
    readonly resizing: boolean;
};

export declare const GridRowResizeHandle: ForwardRefExoticComponent<Omit<HTMLAttributes<HTMLElement>, "children" | "dangerouslySetInnerHTML"> & {
readonly [key: `data-${string}`]: string | number | boolean | undefined;
readonly as?: ElementType;
} & {
readonly children?: ReactNode;
} & RefAttributes<HTMLElement>>;

export declare type GridRowResizeHandleProps = DataGridElementProps & {
    readonly children?: ReactNode;
};

export declare const GridSelectableColumnHeader: <TRow = unknown, TRowId = unknown, TColumnId = unknown>(props: GridSelectableColumnHeaderProps<TRow, TRowId, TColumnId> & RefAttributes<HTMLElement>) => ReactElement;

export declare type GridSelectableColumnHeaderProps<TRow = unknown, TRowId = unknown, TColumnId = unknown> = GridColumnHeaderProps<TRow, TRowId, TColumnId>;

/**
 * Grouping, aggregation and a footer. Group headers and the footer are synthetic rows: they are
 * never editable, are skipped by paste and cut, and show the group key or a lazily computed
 * aggregate (`column.aggregate`). With grouping, `rowId`s from the view can be
 * `DataGridGroupRowId`s. It cannot be combined with `tree()`.
 */
export declare function grouping<TRow = unknown, TRowId = unknown, TColumnId = string>(options?: DataGridGroupingOptions<TColumnId>): DataGridModule<TRow, TRowId, TColumnId, DataGridGroupingApi<TRowId, TColumnId>, DataGridGroupingState>;

/**
 * Parses CSV and pastes it through the grid's normal paste planning, so editability, validation,
 * `commitCellChanges` and history all apply (one history operation).
 */
export declare function importDataGridCsv<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, text: string, options?: DataGridCsvImportOptions<TRowId, TColumnId>): Promise<DataGridPasteTextResult<TRowId, TColumnId>>;

/** Case- and diacritic-insensitive "contains". */
export declare function includesText(cellValue: unknown, filterValue: unknown): boolean;

/** `filterValue` is a `Set` or array of accepted values. */
export declare function inSet(cellValue: unknown, filterValue: unknown): boolean;

/** Narrows a thrown value to a grid error carrying a stable `DG####` code and `details`. */
export declare function isDataGridError(error: unknown): error is Error & DataGridErrorInfo;

/** True when the command was valid but had nothing to do. */
export declare function isDataGridNoop<TResult extends WithStatus>(result: TResult): boolean;

/** True when the command did what was asked (it changed something or advanced state). */
export declare function isDataGridSuccess<TResult extends WithStatus>(result: TResult): boolean;

export declare function isEmpty(cellValue: unknown): boolean;

export declare function isNotEmpty(cellValue: unknown): boolean;

export declare function notEquals(cellValue: unknown, filterValue: unknown): boolean;

export declare const Pagination: {
    Root: ForwardRefExoticComponent<HTMLAttributes<HTMLElement> & {
    readonly value: PaginationController;
    } & RefAttributes<HTMLElement>>;
    First: ForwardRefExoticComponent<Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
    readonly disabled?: boolean;
    } & RefAttributes<HTMLButtonElement>>;
    Prev: ForwardRefExoticComponent<Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
    readonly disabled?: boolean;
    } & RefAttributes<HTMLButtonElement>>;
    Next: ForwardRefExoticComponent<Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
    readonly disabled?: boolean;
    } & RefAttributes<HTMLButtonElement>>;
    Last: ForwardRefExoticComponent<Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
    readonly disabled?: boolean;
    } & RefAttributes<HTMLButtonElement>>;
    List: ForwardRefExoticComponent<PaginationListProps & RefAttributes<HTMLUListElement>>;
    Item: ForwardRefExoticComponent<Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
    /** 1-based page number represented by this button. */
    readonly page: number;
    readonly disabled?: boolean;
    } & RefAttributes<HTMLButtonElement>>;
    Ellipsis: ForwardRefExoticComponent<PaginationEllipsisProps & RefAttributes<HTMLLIElement>>;
    PageSize: ForwardRefExoticComponent<Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value"> & {
    readonly options?: readonly number[];
    readonly onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
    } & RefAttributes<HTMLSelectElement>>;
    Summary: ForwardRefExoticComponent<Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
    readonly children?: (snapshot: PaginationController) => ReactNode;
    } & RefAttributes<HTMLSpanElement>>;
};

/** Pagination as the last pipeline stage: slices the filtered, sorted, flattened rows. */
export declare function pagination<TRow = unknown, TRowId = unknown, TColumnId = string>(options?: DataGridPaginationOptions): DataGridModule<TRow, TRowId, TColumnId, DataGridPaginationApi, DataGridPaginationState>;

export declare type PaginationController = PaginationSnapshot & {
    readonly setPage: (page: number) => void;
    readonly setPageSize: (pageSize: number) => void;
    readonly nextPage: () => void;
    readonly prevPage: () => void;
    readonly firstPage: () => void;
    readonly lastPage: () => void;
};

/** Decorative gap marker inside `<Pagination.List>`. */
export declare const PaginationEllipsis: ForwardRefExoticComponent<PaginationEllipsisProps & RefAttributes<HTMLLIElement>>;

export declare type PaginationEllipsisProps = LiHTMLAttributes<HTMLLIElement>;

export declare const PaginationFirst: ForwardRefExoticComponent<Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
readonly disabled?: boolean;
} & RefAttributes<HTMLButtonElement>>;

/** Single page button exposing `aria-current="page"`, `data-active`, and `data-disabled`. */
export declare const PaginationItem: ForwardRefExoticComponent<Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
/** 1-based page number represented by this button. */
readonly page: number;
readonly disabled?: boolean;
} & RefAttributes<HTMLButtonElement>>;

export declare type PaginationItemProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
    /** 1-based page number represented by this button. */
    readonly page: number;
    readonly disabled?: boolean;
};

export declare const PaginationLast: ForwardRefExoticComponent<Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
readonly disabled?: boolean;
} & RefAttributes<HTMLButtonElement>>;

/** List container adding ArrowLeft/ArrowRight/Home/End focus navigation across page items. */
export declare const PaginationList: ForwardRefExoticComponent<PaginationListProps & RefAttributes<HTMLUListElement>>;

export declare type PaginationListProps = HTMLAttributes<HTMLUListElement>;

export declare type PaginationNavButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
    readonly disabled?: boolean;
};

export declare const PaginationNext: ForwardRefExoticComponent<Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
readonly disabled?: boolean;
} & RefAttributes<HTMLButtonElement>>;

/** Unstyled `<select>` wired to `ctx.pageSize` and `ctx.setPageSize`. */
export declare const PaginationPageSize: ForwardRefExoticComponent<Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value"> & {
readonly options?: readonly number[];
readonly onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
} & RefAttributes<HTMLSelectElement>>;

export declare type PaginationPageSizeProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange"> & {
    readonly options?: readonly number[];
    readonly onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
};

export declare const PaginationPrev: ForwardRefExoticComponent<Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
readonly disabled?: boolean;
} & RefAttributes<HTMLButtonElement>>;

export { PaginationRangeItem }

export { PaginationRangeOptions }

/** Landmark wrapper providing pagination state/actions to compound children. */
export declare const PaginationRoot: ForwardRefExoticComponent<HTMLAttributes<HTMLElement> & {
readonly value: PaginationController;
} & RefAttributes<HTMLElement>>;

export declare type PaginationRootProps = HTMLAttributes<HTMLElement> & {
    readonly value: PaginationController;
};

export { PaginationSnapshot }

/** Range summary text (defaults to `"Showing X–Y of Z"`, or `"0 of 0"` when empty). */
export declare const PaginationSummary: ForwardRefExoticComponent<Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
readonly children?: (snapshot: PaginationController) => ReactNode;
} & RefAttributes<HTMLSpanElement>>;

export declare type PaginationSummaryProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
    readonly children?: (snapshot: PaginationController) => ReactNode;
};

/**
 * Prints the grid through a hidden iframe holding a plain, non-virtualized `<table>` (all rows of the
 * chosen scope). Add `@media print` rules through `styles` if you need them.
 */
export declare function printDataGrid<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridExportOptions<TColumnId> & {
    readonly title?: string;
    readonly styles?: string;
}): void;

/** `<table>` HTML for a print model; every value is escaped. */
export declare function printModelToHtml<TColumnId>(model: DataGridPrintModel<TColumnId>): string;

/**
 * Case-insensitive regular expression match. The pattern is length-capped and a pattern that fails
 * to compile matches nothing. Prefer non-regex filters for user-typed values.
 */
export declare function regex(cellValue: unknown, filterValue: unknown): boolean;

export declare type ResolvedDataGridEmbeddedOptions = {
    readonly enabled: true;
    readonly preventScrollOnFocus: boolean;
    readonly allowPassiveFocusFallback: boolean;
    readonly stopKeyPropagation: boolean;
    readonly tabBehavior: "exit" | "navigate";
    readonly commitOnBlurOutside: boolean;
    readonly clearSelectionOnBlurOutside: boolean;
    readonly autoVirtualize: boolean;
    readonly maxHeight?: number | string;
    readonly ignoreKey?: (event: KeyboardEvent) => boolean;
    readonly onBoundaryExit?: (edge: DataGridBoundaryEdge, event: KeyboardEvent) => void;
};

/**
 * Row features: checked-row selection (include/exclude), master-detail expansion, pinned rows and
 * row operations (insert, delete, duplicate, move) with their own conflict-checked undo. Your rows
 * are never mutated; `commitRowChanges` applies the operations.
 */
export declare function rows<TRow = unknown, TRowId = unknown, TColumnId = string>(options?: DataGridRowsOptions<TRow, TRowId>): DataGridModule<TRow, TRowId, TColumnId, DataGridRowsApi<TRow, TRowId>, DataGridRowsState<TRowId>>;

/** Find-and-highlight search module (not filtering). */
export declare function search<TRow = unknown, TRowId = unknown, TColumnId = string>(): DataGridModule<TRow, TRowId, TColumnId, DataGridSearchApi<TRowId, TColumnId>, DataGridSearchState>;

/**
 * Applies a stored layout. The input is untrusted: it is validated first (never throws), unknown
 * columns/rows are dropped and reported, and only sections that differ from the current layout touch
 * the grid, so restoring what `getDataGridLayoutState` returned changes nothing and notifies nobody.
 * With `merge: false`, column widths absent from the stored state are reset.
 */
export declare function setDataGridLayoutState<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, input: unknown, options?: DataGridLayoutOptions & {
    readonly merge?: boolean;
}): DataGridSetLayoutResult;

/**
 * Sorting module: `createDataGrid({ modules: [sorting()] })`. Rows are never mutated; the grid
 * derives the displayed order from the source rows. Use `useDataGridSorting` for UI.
 */
export declare function sorting<TRow = unknown, TRowId = unknown, TColumnId = string>(options?: DataGridSortingOptions<TColumnId>): DataGridModule<TRow, TRowId, TColumnId, DataGridSortingApi<TColumnId>, DataGridSortingModel<TColumnId>>;

export declare function startsWith(cellValue: unknown, filterValue: unknown): boolean;

export declare type TanStackGridBinding<TData> = {
    readonly grid: DataGridInstance<TData, string, string>;
    /**
     * Pushes the table's current row model and visible columns into the grid (`updateView`). Call it
     * after every TanStack state change (sorting, filtering, grouping, paging, column visibility/order).
     */
    sync(): void;
    dispose(): void;
};

export declare type TanStackGridOptions<TData> = Omit<DataGridOptions<TData, string, string>, "rows" | "columns" | "getRowId" | "dataSource" | "modules" | "rowModel"> & {
    /** Reads a cell when a column has no `accessorFn`. Defaults to `original[columnId]`. */
    readonly getValue?: (original: TData, columnId: string) => DataGridCellValue;
    /** Column extras (editors, clipboard codecs) by column ID. */
    readonly columns?: Readonly<Record<string, Partial<DataGridColumn<TData, string, string>>>>;
};

/** The slice of a TanStack Table instance the interop reads. No `@tanstack/*` dependency is needed. */
export declare type TanStackTableLike<TData> = {
    getRowModel(): {
        readonly rows: readonly {
            readonly id: string;
            readonly original: TData;
        }[];
    };
    getVisibleLeafColumns(): readonly {
        readonly id: string;
        readonly accessorFn?: (original: TData, index: number) => unknown;
    }[];
};

/** Adapts a 0-based `useDataGridPagination` result into a 1-based `PaginationController`. */
export declare function toPaginationController(gridPage: DataGridPaginationResult, options?: PaginationRangeOptions): PaginationController;

/**
 * Tree data over a flat row list with parent pointers. Tree rows are ordinary data rows. Use
 * `flattenSubRows` first when your data is nested.
 */
export declare function tree<TRow = unknown, TRowId = unknown, TColumnId = string>(options: DataGridTreeOptions<TRow, TRowId>): DataGridModule<TRow, TRowId, TColumnId, DataGridTreeApi<TRowId>, DataGridTreeState<TRowId>>;

/** A column's aggregate over one group (or the footer); re-renders when it is invalidated. */
export declare function useDataGridAggregate<TColumnId = string>(grid: DataGridInstance<any, any, any>, groupRowId: DataGridGroupRowId, columnId: TColumnId): unknown;

/**
 * Announce grid activity to screen readers through the engine's page-wide live region. Render
 * nothing for it: every grid on the page shares that region.
 */
export declare function useDataGridAnnouncements<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridAnnouncementsOptions<TRowId, TColumnId>): DataGridAnnouncementsResult;

/**
 * Shared edge auto-scroll for drags (range, fill, reorder, header selection). It runs on
 * `requestAnimationFrame` and stops on `stop()`, pointer-up/cancel, window blur and unmount; the
 * window listeners exist only while it is running.
 */
export declare function useDataGridAutoScroll(options: DataGridAutoScrollOptions): DataGridAutoScroll;

export declare function useDataGridCell<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, cell: DataGridCellAddress<TRowId, TColumnId>): DataGridCellResult;

/** The last validation error of a failed paste/fill/replace on this cell, or `undefined`. */
export declare function useDataGridCellError<TRowId = unknown, TColumnId = unknown>(grid: DataGridInstance<any, any, any>, cell: DataGridCellAddress<TRowId, TColumnId>): unknown;

/**
 * Browser clipboard integration for a grid. React owns event wiring and
 * transient internal clipboard data; Core owns planning/serialization and
 * delegates all data writes to the application batch callback.
 */
export declare function useDataGridClipboard<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridClipboardOptions<TRowId, TColumnId>): DataGridClipboardResult;

/** The live drag (or `null`) for drawing a drop indicator. */
export declare function useDataGridColumnDragState<TColumnId = string>(grid: DataGridInstance<any, any, any>): DataGridColumnDragState<TColumnId> | null;

/** One column's filter value for wiring an input. */
export declare function useDataGridColumnFilter<TColumnId = string>(grid: DataGridInstance<any, any, any>, columnId: TColumnId): {
    readonly value: unknown;
    readonly setValue: (value: unknown) => void;
};

export declare function useDataGridColumnHeader<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, columnId: TColumnId): DataGridColumnHeaderResult<TRow, TRowId, TColumnId>;

/** Column IDs in display order, with the same identity guarantee as `useDataGridRowIds`. */
export declare function useDataGridColumnIds<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): readonly TColumnId[];

/** The column layout and its commands. Re-renders when it changes. */
export declare function useDataGridColumnLayout<TColumnId = string>(grid: DataGridInstance<any, any, any>): DataGridColumnLayoutResult<TColumnId>;

export declare function useDataGridColumnResize<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, columnId: TColumnId): DataGridColumnResizeResult;

export declare function useDataGridColumnSize<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, columnId: TColumnId): DataGridColumnSizeResult;

/** Everything needed for an app-owned "columns" menu: each column with its visibility. */
export declare function useDataGridColumnVisibility<TColumnId = string>(grid: DataGridInstance<any, any, any>): {
    readonly columns: readonly DataGridColumnVisibilityItem<TColumnId>[];
    readonly toggleColumn: (columnId: TColumnId) => DataGridColumnCommandStatus;
    readonly setColumnHidden: (columnId: TColumnId, hidden: boolean) => DataGridColumnCommandStatus;
    readonly showAllColumns: () => DataGridColumnCommandStatus;
};

/**
 * Composable ARIA props for a generic grid container. The app still supplies
 * its accessible name and any descriptions.
 *
 * Focus strategy: before a cell is active, the container is the single tab stop;
 * Arrow/Enter/F2 enters the first cell and Tab moves on to the headers. Once a
 * cell is active the container is a programmatic fallback (`tabIndex=-1`) and
 * the active cell owns the tab stop.
 */
export declare function useDataGridContainer<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridContainerOptions): DataGridContainerResult;

/** Reads the container's width and feeds `grid.setContainerWidth` so `flex` columns fill it. */
export declare function useDataGridContainerWidth(grid: DataGridInstance<any, any, any>, element: HTMLElement | null): void;

export declare function useDataGridContextMenu<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridContextMenuOptions<TRow, TRowId, TColumnId>): DataGridContextMenuResult<TRow, TRowId, TColumnId>;

export declare function useDataGridCornerHeader<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridCornerHeaderResult;

export declare function useDataGridEditing<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridEditingSession<TRowId, TColumnId> | null;

/**
 * Opt-in editing interaction policy for custom compositions and the Prebuilt
 * DataGrid. It only starts edits on double-click and dismisses an active session
 * according to explicit commit/cancel policies. It never commits on scroll or
 * unmount, and it never switches selection when a commit fails.
 */
export declare function useDataGridEditInteraction<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, behavior?: DataGridEditingBehavior): DataGridEditInteractionHandlers;

/**
 * Registers the editor's focus target for as long as it is mounted. This is the
 * same contract used by the built-in editor slot, including portal targets.
 */
export declare function useDataGridEditorFocusTarget<T extends HTMLElement>(ref: RefObject<T | null>, registerFocusTarget: (element: HTMLElement | null) => void): void;

/**
 * Shared editor keyboard policy: Tab stays with grid navigation, Enter commits,
 * Escape cancels, and IME composition is never claimed. A custom `onKeyDown`
 * runs first and can call `preventDefault()` to opt out for specific keys.
 * Inside `DataGridEditor`, Escape is left to the engine's layer order, so a
 * dropdown opened from the editor closes before the edit is cancelled.
 * It never commits on blur or unmount.
 */
export declare function useDataGridEditorKeyboard(options: DataGridEditorKeyboardOptions): KeyboardEventHandler<HTMLElement>;

/** Export helpers bound to one grid. */
export declare function useDataGridExport<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): {
    readonly toCsv: (options?: DataGridCsvExportOptions<TColumnId>) => string;
    readonly getMatrix: (options?: DataGridExportOptions<TColumnId>) => DataGridExportMatrix<TRowId, TColumnId>;
    readonly download: (filename: string, options?: DataGridCsvExportOptions<TColumnId>) => void;
    readonly print: (options?: DataGridExportOptions<TColumnId> & {
        readonly title?: string;
    }) => void;
};

/** The live fill drag target (or `null`) for drawing an outline. */
export declare function useDataGridFillPreview<TRowId = unknown, TColumnId = unknown>(grid: DataGridInstance<any, any, any>): DataGridFillPreview<TRowId, TColumnId> | null;

/** The filter model and commands, with row counts. Re-renders when the model changes. */
export declare function useDataGridFilters<TColumnId = string>(grid: DataGridInstance<any, any, any>): DataGridFiltersResult<TColumnId>;

/**
 * Sticky layout helpers for pinned headers, rows, and columns (by id or index).
 * Pair with your own markup and CSS; Prebuilt `frozenLayout` uses the same helper.
 */
export declare function useDataGridFrozenLayout<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridFrozenLayoutOptions): DataGridFrozenLayout<TRowId, TColumnId>;

/** The grouping model and commands. Re-renders when grouping or expansion changes. */
export declare function useDataGridGrouping<TRowId = unknown, TColumnId = string>(grid: DataGridInstance<any, any, any>): DataGridGroupingResult<TRowId, TColumnId>;

export declare function useDataGridHeaderConfig<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridHeaderConfig;

/** Header rows (group spans and depth) for multi-level headers. */
export declare function useDataGridHeaderRows<TColumnId = string>(grid: DataGridInstance<any, any, any>): readonly DataGridHeaderRow<TColumnId>[];

/**
 * Granular history availability. Execution lives on the `DataGrid` instance
 * (`grid.undo()` / `grid.redo()`) so toolbar commands and the keyboard bridge
 * share one path; this hook stays state-only.
 */
export declare function useDataGridHistory<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridHistoryState;

export declare function useDataGridKeyboard<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridKeyboardOptions<TRowId, TColumnId>): DataGridKeyboardHandler;

/**
 * Watches the layout (column view, widths, sort/filter/group models, tree expansion, page size) and
 * reports changes through `onChange`. It never writes by itself and reports nothing for a restore that
 * changed nothing. `setState` validates untrusted input before applying it.
 */
export declare function useDataGridLayoutState<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridLayoutStateHookOptions): {
    readonly getState: () => DataGridLayoutState;
    readonly setState: (input: unknown, applyOptions?: {
        readonly merge?: boolean;
    }) => DataGridSetLayoutResult;
};

/** Block loading/error state of a grid created with `dataSource` (always idle otherwise). */
export declare function useDataGridLoading<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridLoadingState;

/**
 * Reads a module registered through `createDataGrid({ modules })`. Returns `undefined` when no
 * module has that name. The state re-renders on the module's own `subscribe`.
 */
export declare function useDataGridModule<TApi = unknown, TState = unknown>(grid: DataGridInstance<any, any, any>, name: string): {
    readonly api: TApi;
    readonly state: TState | undefined;
} | undefined;

/** The page model, counts and navigation commands. */
export declare function useDataGridPagination(grid: DataGridInstance<any, any, any>): DataGridPaginationResult;

/** Writes sent to the server and not yet confirmed, for "saving…" indicators. */
export declare function useDataGridPendingWrites<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): readonly DataGridPendingWrite<TRowId, TColumnId>[];

/**
 * Sticky offsets for pinned columns from the current widths. Opt in by applying `getStyle` to
 * the cells; headless users can ignore it and lay out with the `data-pinned` attributes instead.
 */
export declare function useDataGridPinnedOffsets<TColumnId = string>(grid: DataGridInstance<any, any, any>, options?: DataGridPinnedOffsetsOptions): DataGridPinnedOffsets<TColumnId>;

/**
 * Sticky offsets for top/bottom pinned rows. Heights come from `grid.getRowHeight(id)` or
 * `defaultRowHeight`; `topOffset` is the header height pinned rows stack below.
 */
export declare function useDataGridPinnedRowOffsets<TRowId = unknown>(grid: DataGridInstance<any, any, any>, options: {
    readonly defaultRowHeight: number;
    readonly topOffset?: number;
}): DataGridPinnedRowOffsets<TRowId>;

export declare function useDataGridRange<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridResolvedRange<TRowId, TColumnId> | null;

/**
 * Pointer activation and range selection for a grid container.
 *
 * Attach `selectionProps` to the same element that hosts the keyboard bridge.
 * A window-level move/up listener exists only for the duration of a drag and is
 * always removed on pointer-up, pointer-cancel, a new interaction, or unmount.
 * Cells are resolved through the adapter's registered DOM element, never by
 * array position.
 *
 * In `double-click` mode an unmodified single click is intentionally inert;
 * native `dblclick` activates the cell. A pointer drag is still recognized when
 * the pointer moves into another cell, which keeps range selection usable
 * without a timer-based click detector. Shift+Click remains an immediate range
 * extension because it is an explicit modifier action.
 */
export declare function useDataGridRangeSelection<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options?: DataGridRangeSelectionOptions): DataGridRangeSelectionResult;

export declare function useDataGridResizeSession<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridResizeSession<TRowId, TColumnId> | null;

/** `getDataGridRowCheckboxProps` that re-renders only when this row's checked state changes. */
export declare function useDataGridRowCheckbox<TRowId = unknown>(grid: DataGridInstance<any, any, any>, rowId: TRowId): DataGridRowCheckboxProps;

/** Whether one row is checked. Only that row re-renders when it is toggled. */
export declare function useDataGridRowChecked<TRowId = unknown>(grid: DataGridInstance<any, any, any>, rowId: TRowId): boolean;

/** Master-detail state for one row. Rendering the panel is up to the application. */
export declare function useDataGridRowDetail<TRowId = unknown>(grid: DataGridInstance<any, any, any>, rowId: TRowId): DataGridRowDetailResult;

/** The live row drag (or `null`) for drawing a drop indicator. */
export declare function useDataGridRowDragState<TRowId = unknown>(grid: DataGridInstance<any, any, any>): DataGridRowDragState<TRowId> | null;

export declare function useDataGridRowHeader<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, rowId: TRowId): DataGridRowHeaderResult<TRow, TRowId>;

/**
 * Row IDs in display order. The array keeps its identity across data-only edits and row
 * replacement, so row lists re-render only when rows are added, removed or reordered.
 */
export declare function useDataGridRowIds<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): readonly TRowId[];

export declare function useDataGridRowResize<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, rowId: TRowId): DataGridRowResizeResult;

/** Row selection summary, pinned rows, expansion and the row commands. Re-renders on any change. */
export declare function useDataGridRows<TRow = unknown, TRowId = unknown>(grid: DataGridInstance<any, any, any>): DataGridRowsResult<TRow, TRowId>;

export declare function useDataGridRowSize<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, rowId: TRowId): DataGridRowSizeResult;

export declare function useDataGridSearch<TRowId = unknown, TColumnId = string>(grid: DataGridInstance<any, any, any>): DataGridSearchResult<TRowId, TColumnId>;

/** Select-all checkbox state: checked, indeterminate (`"mixed"`) or empty. */
export declare function useDataGridSelectAllCheckbox(grid: DataGridInstance<any, any, any>): DataGridSelectAllCheckboxProps;

export declare function useDataGridSelection<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridSelectionState<TRowId, TColumnId>;

export declare function useDataGridSizing<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridSizingState<TRowId, TColumnId>;

/** The sort model and commands. Re-renders when the model changes. */
export declare function useDataGridSorting<TColumnId = string>(grid: DataGridInstance<any, any, any>): DataGridSortingResult<TColumnId>;

export declare function useDataGridState<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridState<TRowId, TColumnId>;

/** Expand state and commands for tree data. Re-renders when nodes expand or collapse. */
export declare function useDataGridTree<TRowId = unknown>(grid: DataGridInstance<any, any, any>): DataGridTreeResult<TRowId>;

export declare function useDataGridView<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>): DataGridView<TRow, TRowId, TColumnId>;

/**
 * Built-in, dependency-free virtualizer over Core sizing. It windows rows (and optionally
 * columns) from the scroll element's offsets, keeps one Fenwick prefix-sum index per axis (so a
 * single resize costs O(log n)), keeps the scroll position stable when a row above the viewport
 * changes size, and registers itself as the grid's `scrollToCell` handler so pending focus,
 * the timeout and latest-request-wins keep working. Unmounting a windowed cell never commits or
 * cancels an edit; the Core session survives and the remounted editor restores focus.
 */
export declare function useDataGridVirtualizer<TRow, TRowId, TColumnId>(grid: DataGridInstance<TRow, TRowId, TColumnId>, options: DataGridVirtualizerOptions<TRowId, TColumnId>): DataGridVirtualizer<TRowId, TColumnId>;

/**
 * Standalone headless pagination hook supporting controlled and uncontrolled
 * modes, client-side slicing, and server-side/async paging without CSS or
 * fetch assumptions.
 */
export declare function usePagination(options: UsePaginationOptions): UsePaginationResult;

export declare type UsePaginationOptions = PaginationRangeOptions & {
    /** Controlled 1-based page number. */
    readonly page?: number;
    /** Initial 1-based page number when uncontrolled. Defaults to `1`. */
    readonly defaultPage?: number;
    /** Controlled page size (items per page). */
    readonly pageSize?: number;
    /** Initial page size when uncontrolled. Defaults to `25`. */
    readonly defaultPageSize?: number;
    /** Total item count across all pages (client array length or server total). */
    readonly totalItems: number;
    /**
     * Behavior when `setPageSize` is called: `"first"` resets to page 1 (default),
     * `"preserve"` keeps the first visible item on screen.
     */
    readonly pageSizeReset?: "first" | "preserve";
    readonly onPageChange?: (page: number) => void;
    readonly onPageSizeChange?: (pageSize: number) => void;
};

export declare type UsePaginationResult = PaginationController & {
    /** Client-side slice helper using the clamped `[startIndex, endIndex)` range. */
    readonly slice: <T>(items: readonly T[]) => readonly T[];
};

/**
 * Result vocabulary helpers. Every command result carries a string `status`:
 * `disabled` (a capability is off) · `not-configured` (a handler is missing) · `invalid-*` (unknown
 * ID/session/plan) · `in-progress` (write lock held) · `stale` (data changed) · `unchanged` (no-op).
 */
export declare type WithStatus = {
    readonly status: string;
};

export { }
