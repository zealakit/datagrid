import type {
  DataGridAggregateFn,
  DataGridAggregateName,
  DataGridBuiltinFilterName,
  DataGridFilterFn,
} from "../../../types/index.js";
import type { ComponentType, CSSProperties, HTMLAttributes, ReactNode } from "react";
import type {
  DataGridClipboardCodec,
  DataGridEditValidationResult,
  DataGridEditorComponent,
  DataGridEditorProps,
} from "../../../types/index.js";

/**
 * Display/editor category for a Simple column. `date` uses an ISO
 * `YYYY-MM-DD` string by default; use `formatValue` and a custom editor for
 * Date objects.
 */
export type DataGridColumnType = "text" | "number" | "select" | "date" | "boolean" | "custom";

/**
 * A select option may be the value itself or a labelled option object. The
 * object form is required for non-string values that need a human-readable
 * label.
 */
export type DataGridSelectOption<TValue> =
  | TValue
  | {
      readonly value: TValue;
      readonly label: ReactNode;
      readonly disabled?: boolean;
    };

/**
 * The normalized column view passed to renderers and header render functions.
 * Input columns may use `accessorKey`; resolved columns always expose a getter.
 */
export type DataGridResolvedColumn<
  TRow,
  TValue,
  TColumnId extends string = string,
> = DataGridColumnBase<TRow, TValue, TColumnId> & {
  readonly getValue: (row: TRow) => TValue;
};

export type DataGridColumnHeaderContext<TRow, TValue> = {
  readonly column: DataGridResolvedColumn<TRow, TValue, string>;
  /**
   * One-based data-column position. This excludes a visual row-header gutter,
   * if one is rendered.
   */
  readonly columnIndex: number;
};

export type DataGridCellRenderContext<TRow, TValue> = {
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

export type DataGridColumnEditableContext<TRow> = {
  readonly row: TRow;
  readonly columnId: string;
};

/**
 * Typed editor props for the Simple API. The runtime contract is the existing
 * DataGridEditorProps contract; only the draft/initial/setValue value type is
 * narrowed. Row IDs are unknown here because reusable columns are independent
 * of an instance's getRowId.
 */
export type DataGridColumnEditorProps<TRow, TValue> = Omit<
  DataGridEditorProps<TRow, unknown, string>,
  "value" | "initialValue" | "setValue"
> & {
  readonly value: TValue;
  readonly initialValue: TValue;
  readonly setValue: (value: TValue) => void;
};

export type DataGridColumnEditorComponent<TRow, TValue> = ComponentType<
  DataGridColumnEditorProps<TRow, TValue>
>;

export type DataGridColumnValidationContext<TRow, TValue> = {
  readonly row: TRow;
  readonly columnId: string;
  /** The current draft, or null for an empty built-in value. */
  readonly value: TValue | null;
  readonly previousValue: unknown;
};

export type DataGridColumnValidationResult = boolean | string | DataGridEditValidationResult;

export type DataGridColumnValidator<TRow, TValue> = (
  context: DataGridColumnValidationContext<TRow, TValue>,
) => DataGridColumnValidationResult | Promise<DataGridColumnValidationResult>;

export type DataGridRowContext<TRow, TRowId> = {
  readonly row: TRow;
  readonly rowId: TRowId;
  /** Zero-based row position in the current view. */
  readonly rowIndex: number;
};

export type DataGridRowCustomProps = Omit<
  HTMLAttributes<HTMLTableRowElement>,
  "children" | "role" | "aria-rowindex" | "dangerouslySetInnerHTML"
> & {
  readonly [key: `data-${string}`]: string | number | boolean | undefined;
};

/**
 * Safe cell attributes. Grid-managed identity, focus, and selection props are
 * intentionally omitted; they always win over custom props.
 */
export type DataGridCellCustomProps = Omit<
  HTMLAttributes<HTMLTableCellElement>,
  | "children"
  | "role"
  | "tabIndex"
  | "aria-selected"
  | "aria-readonly"
  | "aria-colindex"
  | "id"
  | "dangerouslySetInnerHTML"
> & {
  readonly [key: `data-${string}`]: string | number | boolean | undefined;
};

/**
 * Header attributes only. Header event handlers, roles, indices, and resize
 * hooks are grid-managed; put custom interactions in header content instead.
 */
export type DataGridHeaderCustomProps = {
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly title?: string;
  readonly id?: string;
  readonly "aria-label"?: string;
  readonly "aria-describedby"?: string;
  readonly [key: `data-${string}`]: string | number | boolean | undefined;
};

export type DataGridRowHeaderContext<TRow, TRowId> = {
  readonly row: TRow;
  readonly rowId: TRowId;
  /** Zero-based row position in the current view. */
  readonly rowIndex: number;
  readonly label: string | null;
  readonly selected: boolean;
};

export type DataGridColumnBase<TRow, TValue, TColumnId extends string = string> = {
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
  readonly cellProps?:
    | DataGridCellCustomProps
    | ((context: DataGridCellRenderContext<TRow, TValue>) => DataGridCellCustomProps);
  /** Safe attributes merged onto the column header cell. */
  readonly headerProps?:
    | DataGridHeaderCustomProps
    | ((context: DataGridColumnHeaderContext<TRow, TValue>) => DataGridHeaderCustomProps);
  /**
   * A typed Simple editor, or an existing Advanced editor whose row ID is
   * unknown. Custom editors take precedence over the built-in type editor.
   */
  readonly editor?:
    | DataGridColumnEditorComponent<TRow, TValue>
    | DataGridEditorComponent<TRow, unknown, string>;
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

export type DataGridColumnTypeValue<TType extends DataGridColumnType> = TType extends
  | "text"
  | "date"
  ? string
  : TType extends "number"
    ? number
    : TType extends "boolean"
      ? boolean
      : unknown;

export type DataGridColumnTypeCompatibility<
  TValue,
  TType extends DataGridColumnType | undefined,
> = TType extends undefined
  ? unknown
  : TType extends "select" | "custom"
    ? unknown
    : Exclude<TValue, null | undefined> extends DataGridColumnTypeValue<Exclude<TType, undefined>>
      ? unknown
      : {
          readonly __incompatibleColumnType: TType;
        };

export type DataGridAccessorColumnDef<
  TRow,
  TKey extends keyof TRow & string,
  TColumnId extends string = string,
  TType extends DataGridColumnType | undefined = undefined,
> = DataGridColumnBase<TRow, TRow[TKey], TColumnId> & {
  readonly accessorKey: TKey;
  readonly getValue?: never;
  readonly type?: TType;
} & DataGridColumnTypeCompatibility<TRow[TKey], TType>;

export type DataGridAccessorColumnVariants<
  TRow,
  TKey extends keyof TRow & string,
  TColumnId extends string,
> =
  | {
      [TType in DataGridColumnType]: DataGridAccessorColumnDef<TRow, TKey, TColumnId, TType>;
    }[DataGridColumnType]
  | DataGridAccessorColumnDef<TRow, TKey, TColumnId, undefined>;

/**
 * A computed-value column. The renderer value is unknown: without an accessor
 * key there is no row-type-independent inference point for TValue. Prefer an
 * accessor column when typed renderer values matter.
 */
export type DataGridValueColumnDef<TRow, TColumnId extends string = string> = DataGridColumnBase<
  TRow,
  unknown,
  TColumnId
> & {
  readonly getValue: (row: TRow) => unknown;
  readonly accessorKey?: never;
};

/** Convenience alias for a computed-value column definition. */
export type DataGridColumnDef<TRow, TColumnId extends string = string> = DataGridValueColumnDef<
  TRow,
  TColumnId
>;

/**
 * Column array accepted by `<DataGrid>`. The mapped accessor union preserves
 * each accessor column's value type. Row identity is intentionally not a
 * column generic: reusable columns are independent of an instance's getRowId.
 */
export type DataGridColumns<TRow, TColumnId extends string = string> = readonly (
  | {
      [TKey in keyof TRow & string]: DataGridAccessorColumnVariants<TRow, TKey, TColumnId>;
    }[keyof TRow & string]
  | DataGridValueColumnDef<TRow, TColumnId>
)[];
