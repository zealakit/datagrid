import type { DataGridAutoScroll } from "../../virtualization/auto-scroll.js";
import type { ElementType, HTMLAttributes, ReactNode } from "react";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridCellProps,
  DataGridCellValue,
  DataGridClipboardOperationResult,
  DataGridColumn,
  DataGridColumnHeaderProps,
  DataGridHeaderProps,
  DataGridKeyboardOptions,
  DataGridRowProps,
} from "../../types/index.js";

/**
 * Attributes shared by all component primitives. `as` controls the rendered
 * element; the adapter never hardcodes visual styling.
 */
/**
 * `dangerouslySetInnerHTML` is intentionally not accepted by any grid component: cell values are
 * untrusted data and are always rendered as text.
 */
export type DataGridElementProps = Omit<
  HTMLAttributes<HTMLElement>,
  "children" | "dangerouslySetInnerHTML"
> & {
  readonly [key: `data-${string}`]: string | number | boolean | undefined;
  readonly as?: ElementType;
};

export type GridInstanceProps<TRow, TRowId, TColumnId> = {
  /** The grid instance rendered by this root component. */
  readonly instance: DataGrid<TRow, TRowId, TColumnId>;
};

export type GridProps<TRow, TRowId, TColumnId> = DataGridElementProps &
  GridInstanceProps<TRow, TRowId, TColumnId> & {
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
    readonly onClipboardResult?: (
      result: DataGridClipboardOperationResult<TRowId, TColumnId>,
    ) => void;
    readonly keyboardOptions?: DataGridKeyboardOptions<TRowId, TColumnId>;
    readonly children?: ReactNode;
  };

export type GridHeaderProps = DataGridElementProps & {
  readonly children?: ReactNode;
};

export type GridHeaderRowProps = DataGridElementProps & {
  readonly rowIndex?: number;
  readonly children?: ReactNode;
};

export type GridBodyProps = DataGridElementProps & {
  readonly children?: ReactNode;
};

export type GridRowRenderState<TRow, TRowId> = {
  readonly row: TRow;
  readonly rowId: TRowId;
  readonly rowIndex?: number;
  readonly rowProps: DataGridRowProps;
  readonly height: number;
  readonly resizing: boolean;
};

export type GridRowProps<TRow = unknown, TRowId = unknown> = DataGridElementProps & {
  readonly rowId: TRowId;
  readonly rowIndex?: number;
  readonly children?: ReactNode | ((state: GridRowRenderState<TRow, TRowId>) => ReactNode);
};

export type GridColumnHeaderRenderState<TRow, TRowId, TColumnId> = {
  readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
  readonly columnId: TColumnId;
  readonly columnIndex?: number;
  readonly columnHeaderProps: DataGridColumnHeaderProps;
  readonly width: number;
  readonly resizing: boolean;
};

export type GridColumnHeaderProps<
  TRow = unknown,
  TRowId = unknown,
  TColumnId = unknown,
> = DataGridElementProps & {
  readonly columnId: TColumnId;
  readonly columnIndex?: number;
  readonly scope?: "col" | "row" | "colgroup" | "rowgroup";
  readonly abbr?: string;
  readonly children?:
    | ReactNode
    | ((state: GridColumnHeaderRenderState<TRow, TRowId, TColumnId>) => ReactNode);
};

export type GridCellRenderState<TRow, TRowId, TColumnId> = {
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

/**
 * Additional attributes merged onto a `GridCell` after its internal cell props.
 * Essential identity/focus/selection props are ignored by the merge, so custom
 * attributes cannot replace grid behavior.
 */
export type GridCellCustomProps = Omit<
  DataGridElementProps,
  "as" | "role" | "tabIndex" | "aria-selected" | "aria-readonly" | "aria-colindex" | "id"
>;

export type GridCellProps<
  TRow = unknown,
  TRowId = unknown,
  TColumnId = unknown,
> = DataGridElementProps & {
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
  readonly customProps?:
    | GridCellCustomProps
    | ((state: GridCellRenderState<TRow, TRowId, TColumnId>) => GridCellCustomProps | undefined);
  readonly children?:
    | ReactNode
    | ((state: GridCellRenderState<TRow, TRowId, TColumnId>) => ReactNode);
};

export type GridEditorProps<TRowId = unknown, TColumnId = unknown> = {
  /**
   * Optional outside a `GridCell`. Inside a cell, the nearest cell identity is
   * used automatically.
   */
  readonly cell?: DataGridCellAddress<TRowId, TColumnId>;
};

export type GridColumnResizeHandleProps<TColumnId = unknown> = DataGridElementProps & {
  readonly columnId?: TColumnId;
  readonly children?: ReactNode;
};

export type GridRowResizeHandleProps = DataGridElementProps & {
  readonly children?: ReactNode;
};

export type GridRowHeaderRenderState<TRow, TRowId> = {
  readonly row: TRow;
  readonly rowId: TRowId;
  readonly label: string | null;
  readonly selected: boolean;
  readonly headerProps: DataGridHeaderProps;
};

export type GridRowHeaderProps<TRow = unknown, TRowId = unknown> = DataGridElementProps & {
  readonly rowId?: TRowId;
  readonly scope?: "row";
  readonly children?: ReactNode | ((state: GridRowHeaderRenderState<TRow, TRowId>) => ReactNode);
};

export type GridCornerHeaderProps = DataGridElementProps & {
  readonly children?: ReactNode;
};

export type GridSelectableColumnHeaderProps<
  TRow = unknown,
  TRowId = unknown,
  TColumnId = unknown,
> = GridColumnHeaderProps<TRow, TRowId, TColumnId>;
