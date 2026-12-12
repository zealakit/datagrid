import type { CellHorizontalAlign, CellVerticalAlign } from "../cell-alignment/index.js";
import type { CellAddress, CellValue } from "../foundation/index.js";

/**
 * A column available to the grid.
 *
 * `id` is the stable column identity used by cell addresses. `getValue` is
 * read-only access used to initialize an editing draft; the core never writes
 * through it.
 */
export type GridColumn<TRow, TColumnId> = {
  readonly id: TColumnId;
  readonly getValue: (row: TRow) => unknown;
  /** Minimum width in pixels for this column. */
  readonly minWidth?: number;
  /** Maximum width in pixels for this column. */
  readonly maxWidth?: number;
  /** Optional typed clipboard conversion for this column. */
  readonly clipboardCodec?: ClipboardCodec;
  /** Sorting options; read only when a sorting module is installed. */
  readonly sort?: ColumnSortOptions<TRow>;
  /** Filtering options; read only when a filtering module is installed. */
  readonly filter?: ColumnFilterOptions<TRow>;
  /** Aggregate shown on group headers and the footer; read only when a grouping module is installed. */
  readonly aggregate?: string | ((values: readonly unknown[], rows: readonly TRow[]) => unknown);
  /** Allow hiding this column through the columns module. Defaults to `true`. */
  readonly hideable?: boolean;
  /** Allow moving this column through the columns module. Defaults to `true`. */
  readonly reorderable?: boolean;
  /** Share of the remaining width (needs a container width; see `setContainerWidth`). */
  readonly flex?: number;
  /**
   * Custom fill series: the source values in fill order (always continuing forward), the index of
   * the cell being filled (0 = first), and the direction. Read by `planFill` in `"series"` mode.
   */
  fillSeries?(
    sourceValues: readonly unknown[],
    index: number,
    context: { readonly columnId: TColumnId; readonly direction: "down" | "up" | "right" | "left" },
  ): unknown;
  /** Grouping options; read only when a grouping module is installed. */
  readonly group?: { readonly value?: (row: TRow) => unknown };
  /** Default horizontal alignment for cells in this column. */
  readonly align?: CellHorizontalAlign;
  /** Default vertical alignment for cells in this column. */
  readonly verticalAlign?: CellVerticalAlign;
};

/** Per-column sorting options (all optional). */
export type ColumnSortOptions<TRow> = {
  /** Defaults to `true` when sorting is installed. */
  readonly sortable?: boolean;
  /** Returns a negative, zero or positive number like `Array.prototype.sort`. */
  readonly comparator?: (a: unknown, b: unknown, rowA: TRow, rowB: TRow) => number;
  /** Value to sort by; defaults to `getValue`. */
  readonly value?: (row: TRow) => unknown;
  /** Where `null` / `undefined` go regardless of direction. Defaults to `"last"`. */
  readonly undefined?: "first" | "last";
  /** First click sorts descending instead of ascending. */
  readonly descFirst?: boolean;
};

/** Per-column filtering options (all optional). */
export type ColumnFilterOptions<TRow> = {
  /** A built-in filter name or a custom `(cellValue, filterValue, row) => boolean`. */
  readonly fn?: string | ((cellValue: unknown, filterValue: unknown, row: TRow) => boolean);
  /** Value to filter on; defaults to `getValue`. */
  readonly value?: (row: TRow) => unknown;
  /** Include the column in the quick (global) filter. Defaults to `true`. */
  readonly global?: boolean;
};

/**
 * Optional per-column conversion between application values and TSV text.
 * Serialization affects copy/cut text only; the typed internal clipboard cache
 * keeps the original value. Parsing applies to external text (or internal cells
 * without serialized text) before validation and commit.
 */
export type ClipboardCodec = {
  readonly serialize?: (value: CellValue) => string;
  readonly parse?: (text: string) => CellValue;
  /** Overrides the grid's formula guard for this column's copied text. */
  readonly formulaGuard?: "off" | "prefix-quote" | "strip";
};

/**
 * Interaction capabilities. Omitted fields default to enabled so existing
 * applications keep their current behavior.
 */
export type GridCapabilities = {
  readonly editable?: boolean;
  readonly selectable?: boolean;
  readonly rangeSelectable?: boolean;
  readonly clipboard?: {
    readonly copy?: boolean;
    readonly cut?: boolean;
    readonly paste?: boolean;
  };
};

export type ResolvedGridCapabilities = {
  readonly editable: boolean;
  readonly selectable: boolean;
  readonly rangeSelectable: boolean;
  readonly clipboard: {
    readonly copy: boolean;
    readonly cut: boolean;
    readonly paste: boolean;
  };
};

export type GridCellEditabilityContext<TRow, TRowId, TColumnId> = {
  readonly row: TRow;
  readonly rowId: TRowId;
  readonly columnId: TColumnId;
};

export type CellEditabilityResolver<TRow, TRowId, TColumnId> = (
  context: GridCellEditabilityContext<TRow, TRowId, TColumnId>,
) => boolean;

/**
 * Partial data view replacement. An omitted dimension keeps its current value.
 * The arrays are validated and committed atomically before any state is
 * mutated.
 */
export type DataViewUpdate<TRow, TColumnId> = {
  readonly rows?: readonly TRow[];
  readonly columns?: readonly GridColumn<TRow, TColumnId>[];
};

export type DataViewSelectionStatus = "preserved" | "clamped" | "cleared";

export type DataViewEditingStatus = "preserved" | "cancelled";

/**
 * Outcome of `updateView`.
 *
 * - `status`: `unchanged` means neither dimension array was provided as a
 *   different reference and no state was touched.
 * - `selection`: `clamped` means a removed active/selected/range endpoint was
 *   moved to the nearest surviving row/column (or the range was collapsed);
 *   `cleared` means no valid cell remains.
 * - `editing`: `cancelled` means the editing cell disappeared or its row/column
 *   object was replaced while an async validation/commit was in flight.
 */
export type DataViewUpdateResult = {
  readonly status: "updated" | "unchanged";
  readonly selection: DataViewSelectionStatus;
  readonly editing: DataViewEditingStatus;
  readonly version: number;
};

export type CellRange<TRowId, TColumnId> = {
  readonly anchor: CellAddress<TRowId, TColumnId>;
  readonly focus: CellAddress<TRowId, TColumnId>;
};

export type RangeDirection = "forward" | "backward" | "none";

/**
 * A range resolved against the current navigation order. Boundaries are stable
 * cell IDs; indexes are intentionally not exposed as persistent state.
 */
/** One cell's relation to the current range; `edges` marks the sides on the range perimeter. */
export type CellRangeInfo = {
  readonly inRange: boolean;
  readonly isAnchor: boolean;
  readonly edges: {
    readonly top: boolean;
    readonly right: boolean;
    readonly bottom: boolean;
    readonly left: boolean;
  } | null;
};

export type ResolvedCellRange<TRowId, TColumnId> = {
  readonly anchor: CellAddress<TRowId, TColumnId>;
  readonly focus: CellAddress<TRowId, TColumnId>;
  readonly rowStart: TRowId;
  readonly rowEnd: TRowId;
  readonly columnStart: TColumnId;
  readonly columnEnd: TColumnId;
  readonly rowDirection: RangeDirection;
  readonly columnDirection: RangeDirection;
};

/**
 * Stable navigation order derived from the current grid model. Keyboard
 * navigation treats this as the source of truth for row/column order.
 */
export type GridNavigationOrder<TRowId, TColumnId> = {
  readonly rowIds: readonly TRowId[];
  readonly columnIds: readonly TColumnId[];
  /**
   * O(1) position lookup in `rowIds`. Returns `-1` when the row is not in the
   * current navigation order.
   */
  readonly getRowIndex: (rowId: TRowId) => number;
  /**
   * O(1) position lookup in `columnIds`. Returns `-1` when the column is not in
   * the current navigation order.
   */
  readonly getColumnIndex: (columnId: TColumnId) => number;
};
