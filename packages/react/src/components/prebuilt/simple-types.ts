import type { ComponentType, CSSProperties, HTMLAttributes, ReactNode } from "react";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridCellChange,
  DataGridClipboardCodec,
  DataGridEditValidationResult,
  DataGridEditorComponent,
  DataGridEditorProps,
} from "../../types";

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
  "children" | "role" | "aria-rowindex"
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
  /** Application-owned metadata; the grid never reads it. */
  readonly meta?: unknown;
};

type DataGridColumnTypeValue<TType extends DataGridColumnType> = TType extends "text" | "date"
  ? string
  : TType extends "number"
    ? number
    : TType extends "boolean"
      ? boolean
      : unknown;

type DataGridColumnTypeCompatibility<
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

type DataGridAccessorColumnVariants<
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

export type DataGridSelectionMode = false | "cell" | "range";

export type DataGridClipboardFeatures = {
  readonly copy?: boolean;
  readonly cut?: boolean;
  readonly paste?: boolean;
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
};

export type DataGridProps<TRow, TRowId> = Omit<
  HTMLAttributes<HTMLTableElement>,
  | "children"
  | "role"
  | "tabIndex"
  | "aria-rowcount"
  | "aria-colcount"
  | "aria-multiselectable"
  | "aria-readonly"
> & {
  /** Not allowed in managed mode; use the external-instance variant instead. */
  readonly grid?: never;
  /** Not allowed in managed mode; use the external-instance variant instead. */
  readonly instance?: never;
  readonly rows: readonly TRow[];
  readonly columns: DataGridColumns<TRow>;
  readonly getRowId: (row: TRow, index: number) => TRowId;
  /** Declarative capability and presentation feature configuration. */
  readonly features?: DataGridFeatures;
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
};

/**
 * Presentation-only configuration for the external-instance Prebuilt grid.
 * Capability-backed behavior (selection, editing, clipboard, history) is fixed
 * when the supplied instance is created.
 */
export type DataGridExternalFeatures = Pick<
  DataGridFeatures,
  "columnResizing" | "rowResizing" | "rowHeaders"
>;

type DataGridExternalInstanceProps<TRow, TRowId> =
  | {
      /** The application-owned instance rendered by this component. */
      readonly instance: DataGrid<TRow, TRowId, string>;
      /** @deprecated Use `instance`. */
      readonly grid?: never;
    }
  | {
      /** @deprecated Use `instance`. */
      readonly grid: DataGrid<TRow, TRowId, string>;
      readonly instance?: never;
    };

/**
 * External-instance Prebuilt props. The supplied instance owns rows, columns,
 * capabilities, editing, history, and disposal; Prebuilt Components only render
 * its current view and presentation features.
 */
export type DataGridExternalProps<TRow, TRowId> = Omit<
  HTMLAttributes<HTMLTableElement>,
  | "children"
  | "role"
  | "tabIndex"
  | "aria-rowcount"
  | "aria-colcount"
  | "aria-multiselectable"
  | "aria-readonly"
> &
  DataGridExternalInstanceProps<TRow, TRowId> & {
    readonly rows?: never;
    readonly columns?: never;
    readonly getRowId?: never;
    /** Only presentation features are read in external mode. */
    readonly features?: DataGridExternalFeatures;
    /** Safe attributes for each data row. Internal role/index/height wins. */
    readonly rowProps?: (context: DataGridRowContext<TRow, TRowId>) => DataGridRowCustomProps;
    /** Custom visible content for a row header; the element stays grid-managed. */
    readonly getRowHeader?: (context: DataGridRowHeaderContext<TRow, TRowId>) => ReactNode;
    /** Called once with the external instance after it is mounted. */
    readonly onGridReady?: (grid: DataGrid<TRow, TRowId, string>) => void;
    readonly emptyState?: ReactNode;
    readonly onCellChange?: never;
    readonly onCellsChange?: never;
    readonly defaultActiveCell?: never;
  };
