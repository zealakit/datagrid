import { forwardRef, useContext } from "react";
import type { ForwardedRef, ReactElement, RefAttributes } from "react";
import { useDataGridColumnResize, useDataGridRowResize } from "../../sizing/sizing.js";
import type { GridColumnResizeHandleProps, GridRowResizeHandleProps } from "./component-types.js";
import {
  GridColumnHeaderContext,
  GridRowContext,
  RESIZE_HANDLE_MANAGED_KEYS,
  elementType,
  useGridContext,
} from "./grid-context.js";
import { composeEventHandlers, mergeManagedProps } from "./props.js";

/** Headless column resize handle. Render it inside a `GridColumnHeader`. */
function GridColumnResizeHandleInner<TColumnId = unknown>(
  props: GridColumnResizeHandleProps<TColumnId>,
  ref: ForwardedRef<HTMLElement>,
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
  const elementProps = mergeManagedProps(
    { ...handleProps, style: { touchAction: "none", ...(style ?? {}) } },
    rest,
    RESIZE_HANDLE_MANAGED_KEYS,
  );

  return (
    <Component
      ref={ref}
      {...elementProps}
      onPointerDown={composeEventHandlers(onPointerDown, handleProps.onPointerDown)}
      onKeyDown={composeEventHandlers(onKeyDown, handleProps.onKeyDown)}
      onDoubleClick={composeEventHandlers(onDoubleClick, handleProps.onDoubleClick)}
    />
  );
}

export const GridColumnResizeHandle = forwardRef(GridColumnResizeHandleInner) as <
  TColumnId = unknown,
>(
  props: GridColumnResizeHandleProps<TColumnId> & RefAttributes<HTMLElement>,
) => ReactElement;

/** Headless row resize handle. Render it inside a `GridRow`. */
function GridRowResizeHandleInner(
  props: GridRowResizeHandleProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const { as, onPointerDown, onKeyDown, onDoubleClick, style, ...rest } = props;
  const context = useGridContext<unknown, unknown, unknown>();
  const rowContext = useContext(GridRowContext);

  if (!rowContext) {
    throw new Error("GridRowResizeHandle must be rendered inside a GridRow.");
  }

  const { handleProps } = useDataGridRowResize(context.grid, rowContext.rowId);
  const Component = elementType(as, "div");
  const elementProps = mergeManagedProps(
    { ...handleProps, style: { touchAction: "none", ...(style ?? {}) } },
    rest,
    RESIZE_HANDLE_MANAGED_KEYS,
  );

  return (
    <Component
      ref={ref}
      {...elementProps}
      onPointerDown={composeEventHandlers(onPointerDown, handleProps.onPointerDown)}
      onKeyDown={composeEventHandlers(onKeyDown, handleProps.onKeyDown)}
      onDoubleClick={composeEventHandlers(onDoubleClick, handleProps.onDoubleClick)}
    />
  );
}

export const GridRowResizeHandle = forwardRef<HTMLElement, GridRowResizeHandleProps>(
  GridRowResizeHandleInner,
);
