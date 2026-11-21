import { useDataGridCapabilities } from "../state/hooks.js";
import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridColumnHeaderOptions,
  DataGridColumnHeaderProps,
  DataGridContainerOptions,
  DataGridContainerProps,
  DataGridContainerResult,
  DataGridRowOptions,
  DataGridRowProps,
} from "../types/index.js";

function toAriaCount(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

function toAriaIndex(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : undefined;
}

function useHasActiveCell<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): boolean {
  const subscribe = useCallback((listener: () => void) => grid.subscribe(listener), [grid]);
  const getSnapshot = useCallback(() => grid.getState().activeCell !== null, [grid]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Composable ARIA props for a generic grid container. The app still supplies
 * its accessible name and any descriptions.
 *
 * Focus strategy: before a cell is active, the container is the single tab stop;
 * Arrow/Enter/F2 enters the first cell and Tab moves on to the headers. Once a
 * cell is active the container is a programmatic fallback (`tabIndex=-1`) and
 * the active cell owns the tab stop.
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
  const hasActiveCell = useHasActiveCell(grid);
  const readOnly = !useDataGridCapabilities(grid).editable;
  const isTree = grid.getModule("tree") !== undefined || grid.getModule("grouping") !== undefined;
  const navigationOrder = internal.store.getNavigationOrder();
  const hasCells = navigationOrder.rowIds.length > 0 && navigationOrder.columnIds.length > 0;
  const gridProps = useMemo<DataGridContainerProps>(
    () => ({
      role: isTree ? "treegrid" : "grid",
      ref: registerContainer,
      tabIndex: hasActiveCell || !hasCells ? -1 : 0,
      "aria-multiselectable": true,
      ...(readOnly ? { "aria-readonly": true as const } : {}),
      ...(rowCount !== undefined ? { "aria-rowcount": rowCount } : {}),
      ...(columnCount !== undefined ? { "aria-colcount": columnCount } : {}),
    }),
    [hasActiveCell, hasCells, isTree, readOnly, registerContainer, rowCount, columnCount],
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
