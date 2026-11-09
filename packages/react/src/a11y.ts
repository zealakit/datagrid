import { useCallback, useMemo, useRef } from "react";
import { getInternal } from "./internal";
import type {
  DataGrid,
  DataGridColumnHeaderOptions,
  DataGridColumnHeaderProps,
  DataGridContainerOptions,
  DataGridContainerProps,
  DataGridContainerResult,
  DataGridRowOptions,
  DataGridRowProps,
} from "./types";

function toAriaCount(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

function toAriaIndex(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : undefined;
}

/**
 * Composable ARIA props for a generic grid container. The app still supplies
 * its accessible name and any descriptions. The container is programmatically
 * focusable as a fallback when a focused cell unmounts, but is not a page tab
 * stop; the active cell remains the roving tab stop.
 */
export function useDataGridContainer<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridContainerOptions = {},
): DataGridContainerResult {
  const internal = getInternal(grid);
  const cleanupRef = useRef<(() => void) | null>(null);
  const registerContainer = useCallback(
    (element: HTMLElement | null) => {
      cleanupRef.current?.();
      cleanupRef.current = null;

      if (element) {
        cleanupRef.current = internal.focus.registerContainer(element);
      }
    },
    [internal],
  );
  const rowCount = toAriaCount(options.rowCount);
  const columnCount = toAriaCount(options.columnCount);
  const gridProps = useMemo<DataGridContainerProps>(
    () => ({
      role: "grid",
      ref: registerContainer,
      tabIndex: -1,
      "aria-multiselectable": true,
      ...(rowCount !== undefined ? { "aria-rowcount": rowCount } : {}),
      ...(columnCount !== undefined ? { "aria-colcount": columnCount } : {}),
    }),
    [registerContainer, rowCount, columnCount],
  );

  return useMemo(() => ({ gridProps }), [gridProps]);
}

/**
 * ARIA props for a row. `rowIndex` is one-based and should only be supplied
 * when the application knows the row's position in the full grid.
 */
export function getDataGridRowProps(options: DataGridRowOptions = {}): DataGridRowProps {
  const rowIndex = toAriaIndex(options.rowIndex);

  return {
    role: "row",
    ...(rowIndex !== undefined ? { "aria-rowindex": rowIndex } : {}),
  };
}

/**
 * ARIA props for a column header. Column indices are one-based and should only
 * be supplied when the application knows the full column order.
 */
export function getDataGridColumnHeaderProps(
  options: DataGridColumnHeaderOptions = {},
): DataGridColumnHeaderProps {
  const columnIndex = toAriaIndex(options.columnIndex);

  return {
    role: "columnheader",
    ...(columnIndex !== undefined ? { "aria-colindex": columnIndex } : {}),
  };
}
