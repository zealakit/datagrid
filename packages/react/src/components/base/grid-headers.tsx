import { forwardRef, useContext } from "react";
import type { ForwardedRef, ReactElement, RefAttributes } from "react";
import { getDataGridColumnHeaderProps } from "../../a11y/a11y.js";
import {
  useDataGridColumnHeader,
  useDataGridCornerHeader,
  useDataGridRowHeader,
} from "../../headers/headers.js";
import { useDataGridColumnSize } from "../../sizing/sizing.js";
import type {
  GridColumnHeaderProps,
  GridColumnHeaderRenderState,
  GridCornerHeaderProps,
  GridRowHeaderProps,
  GridRowHeaderRenderState,
  GridSelectableColumnHeaderProps,
} from "./component-types.js";
import {
  COLUMN_HEADER_MANAGED_KEYS,
  GridColumnHeaderContext,
  GridRowContext,
  elementType,
  isRenderFunction,
  useGridContext,
} from "./grid-context.js";
import { composeEventHandlers, mergeManagedProps } from "./props.js";

/** Column header cell. Defaults to a `columnheader` div; use `as="th"` for tables. */
function GridColumnHeaderInner<TRow = unknown, TRowId = unknown, TColumnId = unknown>(
  props: GridColumnHeaderProps<TRow, TRowId, TColumnId>,
  ref: ForwardedRef<HTMLElement>,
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
  const elementProps = mergeManagedProps(columnHeaderProps, rest, COLUMN_HEADER_MANAGED_KEYS);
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
      <Component ref={ref} {...elementProps}>
        {isRenderFunction<GridColumnHeaderRenderState<TRow, TRowId, TColumnId>>(children)
          ? children(renderState)
          : children}
      </Component>
    </GridColumnHeaderContext.Provider>
  );
}

export const GridColumnHeader = forwardRef(GridColumnHeaderInner) as <
  TRow = unknown,
  TRowId = unknown,
  TColumnId = unknown,
>(
  props: GridColumnHeaderProps<TRow, TRowId, TColumnId> & RefAttributes<HTMLElement>,
) => ReactElement;

/** Interactive spreadsheet column header bound to the shared selection engine. */
function GridSelectableColumnHeaderInner<TRow = unknown, TRowId = unknown, TColumnId = unknown>(
  props: GridSelectableColumnHeaderProps<TRow, TRowId, TColumnId>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const { columnId, onPointerDown, onKeyDown, ...rest } = props;
  const context = useGridContext<TRow, TRowId, TColumnId>();
  const { headerProps } = useDataGridColumnHeader(context.grid, columnId);
  const managedHeaderProps = {
    ...headerProps,
    onPointerDown: composeEventHandlers(onPointerDown, headerProps.onPointerDown),
    onKeyDown: composeEventHandlers(onKeyDown, headerProps.onKeyDown),
  };

  return (
    <GridColumnHeader<TRow, TRowId, TColumnId>
      ref={ref}
      columnId={columnId}
      {...rest}
      {...managedHeaderProps}
    />
  );
}

export const GridSelectableColumnHeader = forwardRef(GridSelectableColumnHeaderInner) as <
  TRow = unknown,
  TRowId = unknown,
  TColumnId = unknown,
>(
  props: GridSelectableColumnHeaderProps<TRow, TRowId, TColumnId> & RefAttributes<HTMLElement>,
) => ReactElement;

/** Interactive row header. Render it inside a `GridRow`. */
function GridRowHeaderInner<TRow = unknown, TRowId = unknown>(
  props: GridRowHeaderProps<TRow, TRowId>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const {
    as,
    rowId: explicitRowId,
    scope = "row",
    children,
    onPointerDown,
    onKeyDown,
    ...rest
  } = props;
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
  const elementProps = mergeManagedProps(
    {
      ...headerProps,
      ...(label !== null ? { "aria-label": label } : {}),
      onPointerDown: composeEventHandlers(onPointerDown, headerProps.onPointerDown),
      onKeyDown: composeEventHandlers(onKeyDown, headerProps.onKeyDown),
    },
    rest,
    ["role", "tabIndex", "aria-selected", "data-data-grid-row-header", "data-data-grid-row-index"],
  );

  return (
    <Component ref={ref} {...elementProps} scope={scope}>
      {isRenderFunction<GridRowHeaderRenderState<TRow, TRowId>>(children)
        ? children(state)
        : (children ?? label)}
    </Component>
  );
}

export const GridRowHeader = forwardRef(GridRowHeaderInner) as <TRow = unknown, TRowId = unknown>(
  props: GridRowHeaderProps<TRow, TRowId> & RefAttributes<HTMLElement>,
) => ReactElement;

/** Interactive corner header; selects the entire grid. */
function GridCornerHeaderInner(
  props: GridCornerHeaderProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const { as, children, onPointerDown, onKeyDown, ...rest } = props;
  const context = useGridContext<unknown, unknown, unknown>();
  const { headerProps } = useDataGridCornerHeader(context.grid);
  const Component = elementType(as, "th");
  const elementProps = mergeManagedProps(
    {
      ...headerProps,
      onPointerDown: composeEventHandlers(onPointerDown, headerProps.onPointerDown),
      onKeyDown: composeEventHandlers(onKeyDown, headerProps.onKeyDown),
    },
    rest,
    ["role", "tabIndex", "aria-selected", "data-data-grid-corner-header"],
  );

  return (
    <Component ref={ref} {...elementProps}>
      {children}
    </Component>
  );
}

export const GridCornerHeader = forwardRef<HTMLElement, GridCornerHeaderProps>(
  GridCornerHeaderInner,
);
