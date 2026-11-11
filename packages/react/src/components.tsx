import { createContext, useCallback, useContext, useMemo } from "react";
import type {
  ElementType,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
} from "react";
import { DataGridEditor } from "./data-grid-editor";
import { getDataGridColumnHeaderProps, getDataGridRowProps, useDataGridContainer } from "./a11y";
import { useDataGridClipboard } from "./clipboard";
import { useDataGridCell } from "./hooks";
import { useDataGridColumnHeader, useDataGridCornerHeader, useDataGridRowHeader } from "./headers";
import { useDataGridKeyboard } from "./keyboard";
import { useDataGridRangeSelection } from "./range-selection";
import {
  useDataGridColumnResize,
  useDataGridColumnSize,
  useDataGridRowResize,
  useDataGridRowSize,
} from "./sizing";
import { getInternal } from "./internal";
import type { DataGrid, DataGridCellAddress, DataGridCellProps, DataGridColumn } from "./types";
import type {
  DataGridElementProps,
  GridBodyProps,
  GridCellCustomProps,
  GridCellProps,
  GridCellRenderState,
  GridColumnHeaderProps,
  GridColumnHeaderRenderState,
  GridColumnResizeHandleProps,
  GridCornerHeaderProps,
  GridRowHeaderProps,
  GridRowHeaderRenderState,
  GridSelectableColumnHeaderProps,
  GridEditorProps,
  GridHeaderProps,
  GridHeaderRowProps,
  GridProps,
  GridRowProps,
  GridRowRenderState,
  GridRowResizeHandleProps,
} from "./component-types";

type GridContextValue<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
  readonly rowsById: ReadonlyMap<TRowId, TRow>;
  readonly columnsById: ReadonlyMap<TColumnId, DataGridColumn<TRow, TRowId, TColumnId>>;
};

const GridContext = createContext<GridContextValue<unknown, unknown, unknown> | null>(null);

const GridRowContext = createContext<{
  readonly row: unknown;
  readonly rowId: unknown;
  readonly rowIndex?: number;
} | null>(null);

const GridCellContext = createContext<DataGridCellAddress<unknown, unknown> | null>(null);

const GridColumnHeaderContext = createContext<unknown>(null);

function useGridContext<TRow, TRowId, TColumnId>(): GridContextValue<TRow, TRowId, TColumnId> {
  const context = useContext(GridContext);

  if (!context) {
    throw new Error("Data grid components must be rendered inside <Grid>.");
  }

  return context as unknown as GridContextValue<TRow, TRowId, TColumnId>;
}

function elementType(as: ElementType | undefined, fallback: ElementType): ElementType {
  return as ?? fallback;
}

function isRenderFunction<T>(
  children: ReactNode | ((state: T) => ReactNode) | undefined,
): children is (state: T) => ReactNode {
  return typeof children === "function";
}

/**
 * Root component. It owns the grid container registration, keyboard bridge,
 * pointer range selection, and browser clipboard events for its subtree.
 * The rendered element is consumer-controlled through `as`.
 */
export function Grid<TRow, TRowId, TColumnId>(
  props: GridProps<TRow, TRowId, TColumnId>,
): ReactElement {
  const {
    grid,
    as,
    rowCount,
    columnCount,
    onClipboardResult,
    keyboardOptions,
    children,
    onKeyDown,
    onPointerDown,
    onDoubleClick,
    onCopy,
    onCut,
    onPaste,
    ...rest
  } = props;
  const internal = getInternal(grid);
  const capabilities = grid.getCapabilities();
  const canUseKeyboard = capabilities.editable || capabilities.selectable;
  const canUsePointer = capabilities.selectable;
  const { gridProps } = useDataGridContainer(grid, {
    ...(rowCount !== undefined ? { rowCount } : {}),
    ...(columnCount !== undefined ? { columnCount } : {}),
  });
  const onGridKeyDown = useDataGridKeyboard(grid, keyboardOptions);
  const { selectionProps } = useDataGridRangeSelection(grid);
  const { clipboardProps } = useDataGridClipboard(
    grid,
    onClipboardResult ? { onResult: onClipboardResult } : undefined,
  );
  const contextValue = useMemo<GridContextValue<TRow, TRowId, TColumnId>>(
    () => ({
      grid,
      rowsById: internal.rowsById as ReadonlyMap<TRowId, TRow>,
      columnsById: internal.columnsById as ReadonlyMap<
        TColumnId,
        DataGridColumn<TRow, TRowId, TColumnId>
      >,
    }),
    [grid, internal],
  );
  const handleKeyDown = useCallback(
    (event: Parameters<NonNullable<typeof onKeyDown>>[0]) => {
      onKeyDown?.(event);

      if (!event.defaultPrevented) {
        onGridKeyDown(event);
      }
    },
    [onGridKeyDown, onKeyDown],
  );
  const handlePointerDown = useCallback(
    (event: Parameters<typeof selectionProps.onPointerDown>[0]) => {
      onPointerDown?.(event);

      if (!event.defaultPrevented) {
        selectionProps.onPointerDown(event);
      }
    },
    [onPointerDown, selectionProps],
  );
  const handleDoubleClick = useCallback(
    (event: Parameters<typeof selectionProps.onDoubleClick>[0]) => {
      onDoubleClick?.(event);

      if (!event.defaultPrevented) {
        selectionProps.onDoubleClick(event);
      }
    },
    [onDoubleClick, selectionProps],
  );
  const handleCopy = useCallback(
    (event: Parameters<typeof clipboardProps.onCopy>[0]) => {
      onCopy?.(event);

      if (!event.defaultPrevented) {
        clipboardProps.onCopy(event);
      }
    },
    [clipboardProps, onCopy],
  );
  const handleCut = useCallback(
    (event: Parameters<typeof clipboardProps.onCut>[0]) => {
      onCut?.(event);

      if (!event.defaultPrevented) {
        clipboardProps.onCut(event);
      }
    },
    [clipboardProps, onCut],
  );
  const handlePaste = useCallback(
    (event: Parameters<typeof clipboardProps.onPaste>[0]) => {
      onPaste?.(event);

      if (!event.defaultPrevented) {
        clipboardProps.onPaste(event);
      }
    },
    [clipboardProps, onPaste],
  );
  const Component = elementType(as, "div");

  return (
    <GridContext.Provider value={contextValue as GridContextValue<unknown, unknown, unknown>}>
      <Component
        {...gridProps}
        {...rest}
        onKeyDown={canUseKeyboard ? handleKeyDown : onKeyDown}
        onPointerDown={canUsePointer ? handlePointerDown : onPointerDown}
        onDoubleClick={canUsePointer ? handleDoubleClick : onDoubleClick}
        onCopy={capabilities.clipboard.copy ? handleCopy : onCopy}
        onCut={capabilities.clipboard.cut ? handleCut : onCut}
        onPaste={capabilities.clipboard.paste ? handlePaste : onPaste}
      >
        {children}
      </Component>
    </GridContext.Provider>
  );
}

/** Header row group. Defaults to a semantic `rowgroup` div; use `as="thead"` for tables. */
export function GridHeader(props: GridHeaderProps): ReactElement {
  const { as, children, ...rest } = props;
  const Component = elementType(as, "div");

  return (
    <Component role="rowgroup" {...rest}>
      {children}
    </Component>
  );
}

/** Header row. Defaults to a `row` div; use `as="tr"` for tables. */
export function GridHeaderRow(props: GridHeaderRowProps): ReactElement {
  const { as, rowIndex, children, ...rest } = props;
  const Component = elementType(as, "div");
  const rowProps = getDataGridRowProps(rowIndex !== undefined ? { rowIndex } : {});

  return (
    <Component {...rowProps} {...rest}>
      {children}
    </Component>
  );
}

/** Body row group. Defaults to a `rowgroup` div; use `as="tbody"` for tables. */
export function GridBody(props: GridBodyProps): ReactElement {
  const { as, children, ...rest } = props;
  const Component = elementType(as, "div");

  return (
    <Component role="rowgroup" {...rest}>
      {children}
    </Component>
  );
}

/** Data row. Defaults to a `row` div; use `as="tr"` for tables. */
export function GridRow<TRow = unknown, TRowId = unknown>(
  props: GridRowProps<TRow, TRowId>,
): ReactElement {
  const { as, rowId, rowIndex, children, ...rest } = props;
  const context = useGridContext<TRow, TRowId, unknown>();
  const row = context.rowsById.get(rowId);

  if (row === undefined) {
    throw new Error(`GridRow received an unknown rowId: ${String(rowId)}.`);
  }

  const Component = elementType(as, "div");
  const rowProps = getDataGridRowProps(rowIndex !== undefined ? { rowIndex } : {});
  const rowSize = useDataGridRowSize(context.grid, rowId);
  const renderState: GridRowRenderState<TRow, TRowId> = {
    row,
    rowId,
    ...(rowIndex !== undefined ? { rowIndex } : {}),
    rowProps,
    height: rowSize.height,
    resizing: rowSize.resizing,
  };

  return (
    <GridRowContext.Provider
      value={{
        row,
        rowId,
        ...(rowIndex !== undefined ? { rowIndex } : {}),
      }}
    >
      <Component {...rowProps} {...rest}>
        {isRenderFunction<GridRowRenderState<TRow, TRowId>>(children)
          ? children(renderState)
          : children}
      </Component>
    </GridRowContext.Provider>
  );
}

/** Column header cell. Defaults to a `columnheader` div; use `as="th"` for tables. */
export function GridColumnHeader<TRow = unknown, TRowId = unknown, TColumnId = unknown>(
  props: GridColumnHeaderProps<TRow, TRowId, TColumnId>,
): ReactElement {
  const { as, columnId, columnIndex, children, ...rest } = props;
  const context = useGridContext<TRow, TRowId, TColumnId>();
  const column = context.columnsById.get(columnId);

  if (!column) {
    throw new Error(`GridColumnHeader received an unknown columnId: ${String(columnId)}.`);
  }

  const Component = elementType(as, "div");
  const columnHeaderProps = getDataGridColumnHeaderProps(
    columnIndex !== undefined ? { columnIndex } : {},
  );
  const columnSize = useDataGridColumnSize(context.grid, columnId);
  const renderState: GridColumnHeaderRenderState<TRow, TRowId, TColumnId> = {
    column,
    columnId,
    ...(columnIndex !== undefined ? { columnIndex } : {}),
    columnHeaderProps,
    width: columnSize.width,
    resizing: columnSize.resizing,
  };

  return (
    <GridColumnHeaderContext.Provider value={columnId}>
      <Component {...columnHeaderProps} {...rest}>
        {isRenderFunction<GridColumnHeaderRenderState<TRow, TRowId, TColumnId>>(children)
          ? children(renderState)
          : children}
      </Component>
    </GridColumnHeaderContext.Provider>
  );
}

const GRID_CELL_ESSENTIAL_KEYS = [
  "as",
  "role",
  "tabIndex",
  "aria-selected",
  "aria-readonly",
  "aria-colindex",
  "id",
  "data-data-grid-cell",
  "ref",
] as const;

function mergeGridCellProps(
  elementProps: DataGridCellProps & { readonly "aria-colindex"?: number },
  customProps: GridCellCustomProps | undefined,
  rest: DataGridElementProps,
): DataGridElementProps {
  if (!customProps) {
    return { ...elementProps, ...rest };
  }

  const safeCustom: Record<string, unknown> = { ...customProps };

  for (const key of GRID_CELL_ESSENTIAL_KEYS) {
    delete safeCustom[key];
  }

  const className = [safeCustom.className, rest.className]
    .filter((value): value is string => typeof value === "string" && value.length > 0)
    .join(" ");
  const style = {
    ...(typeof safeCustom.style === "object" && safeCustom.style !== null ? safeCustom.style : {}),
    ...(rest.style ?? {}),
  };

  return {
    ...elementProps,
    ...safeCustom,
    ...rest,
    ...(className ? { className } : {}),
    ...(Object.keys(style).length > 0 ? { style } : {}),
  } as DataGridElementProps;
}

/** Data cell. Defaults to a `gridcell` div; use `as="td"` for tables. */
export function GridCell<TRow = unknown, TRowId = unknown, TColumnId = unknown>(
  props: GridCellProps<TRow, TRowId, TColumnId>,
): ReactElement {
  const { as, columnId, rowId: explicitRowId, columnIndex, customProps, children, ...rest } = props;
  const context = useGridContext<TRow, TRowId, TColumnId>();
  const rowContext = useContext(GridRowContext);
  const rowId = explicitRowId ?? (rowContext?.rowId as TRowId | undefined);
  const row = (
    explicitRowId !== undefined ? context.rowsById.get(explicitRowId) : rowContext?.row
  ) as TRow | undefined;

  if (rowId === undefined || row === undefined) {
    throw new Error("GridCell requires a rowId or a surrounding GridRow.");
  }

  const column = context.columnsById.get(columnId);

  if (!column) {
    throw new Error(`GridCell received an unknown columnId: ${String(columnId)}.`);
  }

  const cell = useMemo(() => ({ rowId, columnId }), [rowId, columnId]);
  const { active, selected, editing, editable, cellProps } = useDataGridCell(context.grid, cell);
  const Component = elementType(as, "div");
  const elementProps: DataGridCellProps & { readonly "aria-colindex"?: number } = {
    ...cellProps,
    ...(columnIndex !== undefined ? { "aria-colindex": columnIndex } : {}),
  };
  const value = column.getValue(row);
  const renderState: GridCellRenderState<TRow, TRowId, TColumnId> = {
    cell,
    rowId,
    columnId,
    row,
    column,
    value,
    active,
    selected,
    editing,
    editable,
    cellProps: elementProps,
  };
  const resolvedCustomProps =
    typeof customProps === "function" ? customProps(renderState) : customProps;

  return (
    <GridCellContext.Provider value={cell as DataGridCellAddress<unknown, unknown>}>
      <Component {...mergeGridCellProps(elementProps, resolvedCustomProps, rest)}>
        {isRenderFunction<GridCellRenderState<TRow, TRowId, TColumnId>>(children)
          ? children(renderState)
          : children}
      </Component>
    </GridCellContext.Provider>
  );
}

/** Interactive spreadsheet column header bound to the shared selection engine. */
export function GridSelectableColumnHeader<TRow = unknown, TRowId = unknown, TColumnId = unknown>(
  props: GridSelectableColumnHeaderProps<TRow, TRowId, TColumnId>,
): ReactElement {
  const { columnId } = props;
  const context = useGridContext<TRow, TRowId, TColumnId>();
  const { headerProps } = useDataGridColumnHeader(context.grid, columnId);

  return <GridColumnHeader<TRow, TRowId, TColumnId> {...props} {...headerProps} />;
}

/** Interactive row header. Render it inside a `GridRow`. */
export function GridRowHeader<TRow = unknown, TRowId = unknown>(
  props: GridRowHeaderProps<TRow, TRowId>,
): ReactElement {
  const { as, rowId: explicitRowId, scope = "row", children, ...rest } = props;
  const context = useGridContext<TRow, TRowId, unknown>();
  const rowContext = useContext(GridRowContext);
  const rowId = explicitRowId ?? (rowContext?.rowId as TRowId | undefined);

  if (rowId === undefined) {
    throw new Error("GridRowHeader requires a rowId or a surrounding GridRow.");
  }

  const { row, label, selected, headerProps } = useDataGridRowHeader(context.grid, rowId);
  const Component = elementType(as, "th");
  const state: GridRowHeaderRenderState<TRow, TRowId> = {
    row,
    rowId,
    label,
    selected,
    headerProps,
  };

  return (
    <Component
      {...headerProps}
      {...(label !== null ? { "aria-label": label } : {})}
      {...rest}
      scope={scope}
    >
      {isRenderFunction<GridRowHeaderRenderState<TRow, TRowId>>(children)
        ? children(state)
        : (children ?? label)}
    </Component>
  );
}

/** Interactive corner header; selects the entire grid. */
export function GridCornerHeader(props: GridCornerHeaderProps): ReactElement {
  const { as, children, ...rest } = props;
  const context = useGridContext<unknown, unknown, unknown>();
  const { headerProps } = useDataGridCornerHeader(context.grid);
  const Component = elementType(as, "th");

  return (
    <Component {...headerProps} {...rest}>
      {children}
    </Component>
  );
}

/** Headless column resize handle. Render it inside a `GridColumnHeader`. */
export function GridColumnResizeHandle<TColumnId = unknown>(
  props: GridColumnResizeHandleProps<TColumnId>,
): ReactElement {
  const {
    as,
    columnId: explicitColumnId,
    onPointerDown,
    onKeyDown,
    onDoubleClick,
    style,
    ...rest
  } = props;
  const context = useGridContext<unknown, unknown, TColumnId>();
  const headerColumnId = useContext(GridColumnHeaderContext) as TColumnId | null;
  const columnId = explicitColumnId ?? headerColumnId;

  if (columnId === null || columnId === undefined) {
    throw new Error("GridColumnResizeHandle requires a columnId or a surrounding header.");
  }

  const { handleProps } = useDataGridColumnResize(context.grid, columnId);
  const Component = elementType(as, "div");

  return (
    <Component
      {...handleProps}
      {...rest}
      style={{ touchAction: "none", ...style }}
      onPointerDown={(event: ReactPointerEvent<HTMLElement>) => {
        onPointerDown?.(event);

        if (!event.defaultPrevented) {
          handleProps.onPointerDown(event);
        }
      }}
      onKeyDown={(event: ReactKeyboardEvent<HTMLElement>) => {
        onKeyDown?.(event);

        if (!event.defaultPrevented) {
          handleProps.onKeyDown(event);
        }
      }}
      onDoubleClick={(event: ReactMouseEvent<HTMLElement>) => {
        onDoubleClick?.(event);

        if (!event.defaultPrevented) {
          handleProps.onDoubleClick(event);
        }
      }}
    />
  );
}

/** Headless row resize handle. Render it inside a `GridRow`. */
export function GridRowResizeHandle(props: GridRowResizeHandleProps): ReactElement {
  const { as, onPointerDown, onKeyDown, onDoubleClick, style, ...rest } = props;
  const context = useGridContext<unknown, unknown, unknown>();
  const rowContext = useContext(GridRowContext);

  if (!rowContext) {
    throw new Error("GridRowResizeHandle must be rendered inside a GridRow.");
  }

  const { handleProps } = useDataGridRowResize(context.grid, rowContext.rowId);
  const Component = elementType(as, "div");

  return (
    <Component
      {...handleProps}
      {...rest}
      style={{ touchAction: "none", ...style }}
      onPointerDown={(event: ReactPointerEvent<HTMLElement>) => {
        onPointerDown?.(event);

        if (!event.defaultPrevented) {
          handleProps.onPointerDown(event);
        }
      }}
      onKeyDown={(event: ReactKeyboardEvent<HTMLElement>) => {
        onKeyDown?.(event);

        if (!event.defaultPrevented) {
          handleProps.onKeyDown(event);
        }
      }}
      onDoubleClick={(event: ReactMouseEvent<HTMLElement>) => {
        onDoubleClick?.(event);

        if (!event.defaultPrevented) {
          handleProps.onDoubleClick(event);
        }
      }}
    />
  );
}

/**
 * Mounts the active column editor for the nearest `GridCell`, or an explicit
 * cell when used in an application-controlled overlay.
 */
export function GridEditor<TRowId = unknown, TColumnId = unknown>(
  props: GridEditorProps<TRowId, TColumnId>,
): ReactElement | null {
  const context = useGridContext<unknown, TRowId, TColumnId>();
  const cellContext = useContext(GridCellContext);
  const cell = props.cell ?? (cellContext as DataGridCellAddress<TRowId, TColumnId> | null);

  if (!cell) {
    throw new Error("GridEditor requires a cell or a surrounding GridCell.");
  }

  return <DataGridEditor grid={context.grid} cell={cell} />;
}
