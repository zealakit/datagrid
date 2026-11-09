import { createContext, useCallback, useContext, useMemo } from "react";
import type { ElementType, ReactElement, ReactNode } from "react";
import { DataGridEditor } from "./data-grid-editor";
import { useDataGridContainer, getDataGridColumnHeaderProps, getDataGridRowProps } from "./a11y";
import { useDataGridClipboard } from "./clipboard";
import { useDataGridCell } from "./hooks";
import { useDataGridKeyboard } from "./keyboard";
import { useDataGridRangeSelection } from "./range-selection";
import { getInternal } from "./internal";
import type { DataGrid, DataGridCellAddress, DataGridCellProps, DataGridColumn } from "./types";
import type {
  GridBodyProps,
  GridCellProps,
  GridCellRenderState,
  GridColumnHeaderProps,
  GridColumnHeaderRenderState,
  GridEditorProps,
  GridHeaderProps,
  GridHeaderRowProps,
  GridProps,
  GridRowProps,
  GridRowRenderState,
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
    children,
    onKeyDown,
    onPointerDown,
    onCopy,
    onCut,
    onPaste,
    ...rest
  } = props;
  const internal = getInternal(grid);
  const { gridProps } = useDataGridContainer(grid, {
    ...(rowCount !== undefined ? { rowCount } : {}),
    ...(columnCount !== undefined ? { columnCount } : {}),
  });
  const onGridKeyDown = useDataGridKeyboard(grid);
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
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onCopy={handleCopy}
        onCut={handleCut}
        onPaste={handlePaste}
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
  const renderState: GridRowRenderState<TRow, TRowId> = {
    row,
    rowId,
    ...(rowIndex !== undefined ? { rowIndex } : {}),
    rowProps,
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
  const renderState: GridColumnHeaderRenderState<TRow, TRowId, TColumnId> = {
    column,
    columnId,
    ...(columnIndex !== undefined ? { columnIndex } : {}),
    columnHeaderProps,
  };

  return (
    <Component {...columnHeaderProps} {...rest}>
      {isRenderFunction<GridColumnHeaderRenderState<TRow, TRowId, TColumnId>>(children)
        ? children(renderState)
        : children}
    </Component>
  );
}

/** Data cell. Defaults to a `gridcell` div; use `as="td"` for tables. */
export function GridCell<TRow = unknown, TRowId = unknown, TColumnId = unknown>(
  props: GridCellProps<TRow, TRowId, TColumnId>,
): ReactElement {
  const { as, columnId, rowId: explicitRowId, columnIndex, children, ...rest } = props;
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
  const { active, selected, editing, cellProps } = useDataGridCell(context.grid, cell);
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
    cellProps: elementProps,
  };

  return (
    <GridCellContext.Provider value={cell as DataGridCellAddress<unknown, unknown>}>
      <Component {...elementProps} {...rest}>
        {isRenderFunction<GridCellRenderState<TRow, TRowId, TColumnId>>(children)
          ? children(renderState)
          : children}
      </Component>
    </GridCellContext.Provider>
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
