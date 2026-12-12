import { getEmbeddedContainerStyle } from "@zealakit/datagrid-dom/grid/embedded-preset";
import { useDataGridCapabilities } from "../../state/hooks.js";
import { forwardRef, useCallback, useEffect, useMemo, useRef } from "react";
import type {
  CSSProperties,
  FocusEvent as ReactFocusEvent,
  ForwardedRef,
  ReactElement,
  RefAttributes,
} from "react";
import { getDataGridRowProps, useDataGridContainer } from "../../a11y/a11y.js";
import { useDataGridClipboard } from "../../clipboard/clipboard.js";
import { getInternal } from "../../shared/internal.js";
import { useDataGridKeyboard } from "../../keyboard/keyboard.js";
import { useDataGridRangeSelection } from "../../selection/range-selection.js";
import type { DataGridColumn } from "../../types/index.js";
import type {
  GridBodyProps,
  GridHeaderProps,
  GridHeaderRowProps,
  GridProps,
} from "./component-types.js";
import {
  GRID_ROOT_MANAGED_KEYS,
  GridContext,
  ROW_MANAGED_KEYS,
  elementType,
  type GridContextValue,
} from "./grid-context.js";
import { mergeManagedProps, mergeRefs, mergeStyles } from "./props.js";

/**
 * Root component. It owns the grid container registration, keyboard bridge,
 * pointer range selection, and browser clipboard events for its subtree.
 * The rendered element is consumer-controlled through `as`.
 *
 * Pass the grid through `instance`.
 */
function GridInner<TRow, TRowId, TColumnId>(
  props: GridProps<TRow, TRowId, TColumnId>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const {
    instance,
    as,
    rowCount,
    columnCount,
    onClipboardResult,
    pasteOverflow,
    clipboardFormats,
    pasteFill,
    autoScroll,
    longPressMs,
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
  if (!instance) {
    throw new Error("Grid requires an `instance` prop.");
  }

  const grid = instance;

  const internal = getInternal(grid);
  const capabilities = useDataGridCapabilities(grid);
  const canUseKeyboard = capabilities.editable || capabilities.selectable;
  const canUsePointer = capabilities.selectable;
  const { gridProps } = useDataGridContainer(grid, {
    ...(rowCount !== undefined ? { rowCount } : {}),
    ...(columnCount !== undefined ? { columnCount } : {}),
  });
  const onGridKeyDown = useDataGridKeyboard(grid, keyboardOptions);
  const { selectionProps } = useDataGridRangeSelection(
    grid,
    autoScroll || longPressMs !== undefined
      ? {
          ...(autoScroll ? { autoScroll } : {}),
          ...(longPressMs !== undefined ? { longPressMs } : {}),
        }
      : undefined,
  );
  const { clipboardProps } = useDataGridClipboard(
    grid,
    onClipboardResult || pasteOverflow || clipboardFormats || pasteFill
      ? {
          ...(onClipboardResult ? { onResult: onClipboardResult } : {}),
          ...(pasteOverflow ? { pasteOverflow } : {}),
          ...(clipboardFormats ? { formats: clipboardFormats } : {}),
          ...(pasteFill ? { pasteFill } : {}),
        }
      : undefined,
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
  const rootElementRef = useRef<HTMLElement | null>(null);
  const outsideCommitInFlightRef = useRef(false);
  const handleOutsideInteraction = useCallback(() => {
    const embedded = grid.embedded;
    if (!embedded || outsideCommitInFlightRef.current) {
      return;
    }
    const editing = grid.getState().editing;
    if (editing !== null) {
      if (!embedded.commitOnBlurOutside) {
        return;
      }
      outsideCommitInFlightRef.current = true;
      void grid
        .commitEdit(editing.id)
        .then((res) => {
          if (res.status === "validation-failed" || res.status === "commit-failed") {
            grid.cancelEdit(editing.id);
          }
          if (embedded.clearSelectionOnBlurOutside && grid.getState().editing === null) {
            grid.selectCell(null);
            grid.clearRange();
          }
        })
        .catch(() => {})
        .finally(() => {
          outsideCommitInFlightRef.current = false;
        });
      return;
    }
    if (embedded.clearSelectionOnBlurOutside) {
      grid.selectCell(null);
      grid.clearRange();
    }
  }, [grid]);

  useEffect(() => {
    if (!grid.embedded) {
      return;
    }
    const onPointerDownOutside = (event: PointerEvent): void => {
      const root = rootElementRef.current;
      if (!root) {
        return;
      }
      if (event.target instanceof Node && root.contains(event.target)) {
        return;
      }
      handleOutsideInteraction();
    };
    document.addEventListener("pointerdown", onPointerDownOutside, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDownOutside, true);
    };
  }, [grid.embedded, handleOutsideInteraction]);

  const handleBlur = useCallback(
    (event: ReactFocusEvent<HTMLElement>) => {
      (rest as { onBlur?: (e: ReactFocusEvent<HTMLElement>) => void }).onBlur?.(event);
      if (!grid.embedded) {
        return;
      }
      const next = event.relatedTarget;
      if (next instanceof Node && event.currentTarget.contains(next)) {
        return;
      }
      handleOutsideInteraction();
    },
    [grid.embedded, handleOutsideInteraction, rest],
  );

  const mergedRef = useMemo(
    () =>
      mergeRefs(ref, gridProps.ref, (el: HTMLElement | null) => {
        rootElementRef.current = el;
      }),
    [gridProps.ref, ref],
  );
  const elementProps = mergeManagedProps(gridProps, rest, GRID_ROOT_MANAGED_KEYS);
  const embeddedStyle = grid.embedded ? getEmbeddedContainerStyle(grid.embedded) : undefined;
  const finalStyle = mergeStyles(embeddedStyle, elementProps.style as CSSProperties | undefined);
  const Component = elementType(as, "div");

  return (
    <GridContext.Provider value={contextValue as GridContextValue<unknown, unknown, unknown>}>
      <Component
        {...elementProps}
        {...(finalStyle ? { style: finalStyle } : {})}
        ref={mergedRef}
        onBlur={handleBlur}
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

export const Grid = forwardRef(GridInner) as <TRow, TRowId, TColumnId>(
  props: GridProps<TRow, TRowId, TColumnId> & RefAttributes<HTMLElement>,
) => ReactElement;

/** Header row group. Defaults to a semantic `rowgroup` div; use `as="thead"` for tables. */
function GridHeaderInner(props: GridHeaderProps, ref: ForwardedRef<HTMLElement>): ReactElement {
  const { as, children, ...rest } = props;
  const Component = elementType(as, "div");
  const elementProps = mergeManagedProps({ role: "rowgroup" }, rest, ["role"]);

  return (
    <Component ref={ref} {...elementProps}>
      {children}
    </Component>
  );
}

export const GridHeader = forwardRef<HTMLElement, GridHeaderProps>(GridHeaderInner);

/** Header row. Defaults to a `row` div; use `as="tr"` for tables. */
function GridHeaderRowInner(
  props: GridHeaderRowProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const { as, rowIndex, children, ...rest } = props;
  const Component = elementType(as, "div");
  const rowProps = getDataGridRowProps(rowIndex !== undefined ? { rowIndex } : {});
  const elementProps = mergeManagedProps(rowProps, rest, ROW_MANAGED_KEYS);

  return (
    <Component ref={ref} {...elementProps}>
      {children}
    </Component>
  );
}

export const GridHeaderRow = forwardRef<HTMLElement, GridHeaderRowProps>(GridHeaderRowInner);

/** Body row group. Defaults to a `rowgroup` div; use `as="tbody"` for tables. */
function GridBodyInner(props: GridBodyProps, ref: ForwardedRef<HTMLElement>): ReactElement {
  const { as, children, ...rest } = props;
  const Component = elementType(as, "div");
  const elementProps = mergeManagedProps({ role: "rowgroup" }, rest, ["role"]);

  return (
    <Component ref={ref} {...elementProps}>
      {children}
    </Component>
  );
}

export const GridBody = forwardRef<HTMLElement, GridBodyProps>(GridBodyInner);
