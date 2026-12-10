import { getInternal } from "../../shared/internal.js";
import { forwardRef, useContext, useMemo } from "react";
import type { CSSProperties, ForwardedRef, ReactElement, RefAttributes } from "react";
import { getDataGridRowProps } from "../../a11y/a11y.js";
import { useDataGridCell } from "../../state/hooks.js";
import { useDataGridRowSize } from "../../sizing/sizing.js";
import type { DataGridCellAddress, DataGridCellProps } from "../../types/index.js";
import type {
  GridCellProps,
  GridCellRenderState,
  GridEditorProps,
  GridRowProps,
  GridRowRenderState,
} from "./component-types.js";
import { DataGridEditor } from "./data-grid-editor.js";
import {
  GridCellContext,
  GridRowContext,
  ROW_MANAGED_KEYS,
  elementType,
  isRenderFunction,
  useGridContext,
} from "./grid-context.js";
import { mergeManagedProps, mergeRefs, mergeStyles } from "./props.js";

/** Data row. Defaults to a `row` div; use `as="tr"` for tables. */
function GridRowInner<TRow = unknown, TRowId = unknown>(
  props: GridRowProps<TRow, TRowId>,
  ref: ForwardedRef<HTMLElement>,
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
  const rowContextValue = useMemo(
    () => ({ row, rowId, ...(rowIndex !== undefined ? { rowIndex } : {}) }),
    [row, rowId, rowIndex],
  );
  const elementProps = mergeManagedProps(rowProps, rest, ROW_MANAGED_KEYS);
  const renderState: GridRowRenderState<TRow, TRowId> = {
    row,
    rowId,
    ...(rowIndex !== undefined ? { rowIndex } : {}),
    rowProps,
    height: rowSize.height,
    resizing: rowSize.resizing,
  };

  return (
    <GridRowContext.Provider value={rowContextValue}>
      <Component ref={ref} {...elementProps}>
        {isRenderFunction<GridRowRenderState<TRow, TRowId>>(children)
          ? children(renderState)
          : children}
      </Component>
    </GridRowContext.Provider>
  );
}

export const GridRow = forwardRef(GridRowInner) as <TRow = unknown, TRowId = unknown>(
  props: GridRowProps<TRow, TRowId> & RefAttributes<HTMLElement>,
) => ReactElement;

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

/** Data cell. Defaults to a `gridcell` div; use `as="td"` for tables. */
function GridCellInner<TRow = unknown, TRowId = unknown, TColumnId = unknown>(
  props: GridCellProps<TRow, TRowId, TColumnId>,
  ref: ForwardedRef<HTMLElement>,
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
  const { active, selected, editing, editable, align, verticalAlign, cellProps } = useDataGridCell(
    context.grid,
    cell,
  );
  const Component = elementType(as, "div");
  const elementProps: DataGridCellProps & { readonly "aria-colindex"?: number } = {
    ...cellProps,
    ...(columnIndex !== undefined ? { "aria-colindex": columnIndex } : {}),
  };
  // Read through Core so synthetic rows (group headers, footers) show their own values.
  const value = getInternal(context.grid).store.getCellValue(cell) as ReturnType<
    typeof column.getValue
  >;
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
  const withCustomProps = mergeManagedProps(
    elementProps,
    resolvedCustomProps,
    GRID_CELL_ESSENTIAL_KEYS,
  );
  const mergedProps = mergeManagedProps(withCustomProps, rest, GRID_CELL_ESSENTIAL_KEYS);
  const alignStyle =
    align !== undefined || verticalAlign !== undefined
      ? {
          ...(align !== undefined ? { textAlign: align } : {}),
          ...(verticalAlign !== undefined ? { verticalAlign } : {}),
        }
      : undefined;
  const finalStyle = mergeStyles(alignStyle, mergedProps.style as CSSProperties | undefined);
  const mergedRef = useMemo(() => mergeRefs(ref, cellProps.ref), [cellProps.ref, ref]);

  return (
    <GridCellContext.Provider value={cell as DataGridCellAddress<unknown, unknown>}>
      <Component {...mergedProps} {...(finalStyle ? { style: finalStyle } : {})} ref={mergedRef}>
        {isRenderFunction<GridCellRenderState<TRow, TRowId, TColumnId>>(children)
          ? children(renderState)
          : children}
      </Component>
    </GridCellContext.Provider>
  );
}

export const GridCell = forwardRef(GridCellInner) as <
  TRow = unknown,
  TRowId = unknown,
  TColumnId = unknown,
>(
  props: GridCellProps<TRow, TRowId, TColumnId> & RefAttributes<HTMLElement>,
) => ReactElement;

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
