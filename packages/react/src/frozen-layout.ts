import { useMemo } from "react";
import type { CSSProperties } from "react";
import { useDataGridView } from "./hooks/hooks";
import { useDataGridHeaderConfig } from "./headers";
import { useDataGridSizing } from "./sizing";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridFrozenCellLayout,
  DataGridFrozenHeaderCellLayout,
  DataGridFrozenLayout,
  DataGridFrozenLayoutOptions,
  DataGridFrozenRowHeaderLayout,
  DataGridFrozenRowLayout,
} from "./types";

const FROZEN_ROW_Z_INDEX = 2;
const FROZEN_COLUMN_Z_INDEX = 3;
const FROZEN_INTERSECTION_Z_INDEX = 4;
const ROW_HEADER_Z_INDEX = 5;
const HEADER_ROW_Z_INDEX = 6;
const FROZEN_HEADER_CELL_Z_INDEX = 7;
const CORNER_Z_INDEX = 8;

function clampCount(value: number | undefined, length: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(Math.max(Math.floor(value), 0), length)
    : 0;
}

/**
 * Computes composable sticky positioning and layout metadata for frozen leading
 * rows/columns, column headers, and a row-header gutter. The application owns
 * the scroll container, markup, backgrounds, and all visual styling; this hook
 * only reads the current view, sizing, and header configuration.
 */
export function useDataGridFrozenLayout<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridFrozenLayoutOptions = {},
): DataGridFrozenLayout<TRowId, TColumnId> {
  const view = useDataGridView(grid);
  const sizing = useDataGridSizing(grid);
  const headerConfig = useDataGridHeaderConfig(grid);
  const sizingVersion = sizing.version;
  const defaultHeaderHeight = headerConfig.showColumnHeaders ? headerConfig.columnHeaderHeight : 0;
  const defaultRowHeaderWidth = headerConfig.showRowHeaders ? headerConfig.rowHeaderWidth : 0;
  const headerHeight = options.columnHeaderHeight ?? defaultHeaderHeight;
  const rowHeaderWidth = options.rowHeaderWidth ?? defaultRowHeaderWidth;
  const requestedRows = options.frozenRows;
  const requestedColumns = options.frozenColumns;

  return useMemo(() => {
    void sizingVersion;
    const frozenRows = clampCount(requestedRows, view.rows.length);
    const frozenColumns = clampCount(requestedColumns, view.columns.length);
    const rowOffsets = new Map<TRowId, number>();
    const columnOffsets = new Map<TColumnId, number>();
    let top = headerHeight;

    for (let index = 0; index < frozenRows; index += 1) {
      const rowId = view.rowIds[index];

      if (rowId === undefined) {
        break;
      }

      rowOffsets.set(rowId, top);
      top += grid.getRowSize(rowId)?.height ?? 0;
    }

    let left = rowHeaderWidth;

    for (let index = 0; index < frozenColumns; index += 1) {
      const columnId = view.columns[index]?.id;

      if (columnId === undefined) {
        break;
      }

      columnOffsets.set(columnId, left);
      left += grid.getColumnSize(columnId)?.width ?? 0;
    }

    const headerRowStyle: CSSProperties = Object.freeze({
      position: "sticky",
      top: 0,
      zIndex: HEADER_ROW_Z_INDEX,
    });
    const cornerStyle: CSSProperties = Object.freeze({
      position: "sticky",
      top: 0,
      left: 0,
      zIndex: CORNER_Z_INDEX,
    });

    const getRowLayout = (rowId: TRowId): DataGridFrozenRowLayout<TRowId> | undefined => {
      const rowTop = rowOffsets.get(rowId);

      if (rowTop === undefined) {
        return undefined;
      }

      const style: CSSProperties = {
        position: "sticky",
        top: rowTop,
        zIndex: FROZEN_ROW_Z_INDEX,
      };

      return {
        rowId,
        top: rowTop,
        zIndex: FROZEN_ROW_Z_INDEX,
        style,
      };
    };

    const getCellLayout = (
      cell: DataGridCellAddress<TRowId, TColumnId>,
    ): DataGridFrozenCellLayout<TRowId, TColumnId> | undefined => {
      const rowTop = rowOffsets.get(cell.rowId);
      const columnLeft = columnOffsets.get(cell.columnId);

      if (rowTop === undefined && columnLeft === undefined) {
        return undefined;
      }

      const frozenRow = rowTop !== undefined;
      const frozenColumn = columnLeft !== undefined;
      const zIndex = frozenRow
        ? frozenColumn
          ? FROZEN_INTERSECTION_Z_INDEX
          : FROZEN_ROW_Z_INDEX
        : FROZEN_COLUMN_Z_INDEX;
      const style: CSSProperties = {
        position: "sticky",
        ...(frozenRow ? { top: rowTop } : {}),
        ...(frozenColumn ? { left: columnLeft } : {}),
        zIndex,
      };

      return {
        cell,
        region: frozenRow ? (frozenColumn ? "intersection" : "frozen-row") : "frozen-column",
        frozenRow,
        frozenColumn,
        ...(frozenRow ? { top: rowTop } : {}),
        ...(frozenColumn ? { left: columnLeft } : {}),
        zIndex,
        style,
      };
    };

    const getHeaderCellLayout = (
      columnId: TColumnId,
    ): DataGridFrozenHeaderCellLayout<TColumnId> => {
      const columnLeft = columnOffsets.get(columnId);
      const frozen = columnLeft !== undefined;
      const zIndex = frozen ? FROZEN_HEADER_CELL_Z_INDEX : HEADER_ROW_Z_INDEX;
      const style: CSSProperties = {
        position: "sticky",
        top: 0,
        ...(frozen ? { left: columnLeft } : {}),
        zIndex,
      };

      return {
        columnId,
        frozen,
        ...(frozen ? { left: columnLeft } : {}),
        top: 0,
        zIndex,
        style,
      };
    };

    const getRowHeaderLayout = (rowId: TRowId): DataGridFrozenRowHeaderLayout<TRowId> => {
      const rowTop = rowOffsets.get(rowId);
      const frozenRow = rowTop !== undefined;
      const zIndex = frozenRow ? FROZEN_INTERSECTION_Z_INDEX : ROW_HEADER_Z_INDEX;
      const style: CSSProperties = {
        position: "sticky",
        left: 0,
        ...(frozenRow ? { top: rowTop } : {}),
        zIndex,
      };

      return {
        rowId,
        frozenRow,
        ...(frozenRow ? { top: rowTop } : {}),
        left: 0,
        zIndex,
        style,
      };
    };

    return {
      frozenRows,
      frozenColumns,
      getRowLayout,
      getCellLayout,
      getHeaderCellLayout,
      getRowHeaderLayout,
      getRowStyle(rowId) {
        return getRowLayout(rowId)?.style;
      },
      getCellStyle(cell) {
        return getCellLayout(cell)?.style;
      },
      getHeaderRowStyle() {
        return headerRowStyle;
      },
      getHeaderCellStyle(columnId) {
        return getHeaderCellLayout(columnId).style;
      },
      getColumnHeaderStyle(columnId) {
        const layout = getHeaderCellLayout(columnId);

        return layout.frozen ? layout.style : undefined;
      },
      getRowHeaderStyle(rowId) {
        return getRowHeaderLayout(rowId).style;
      },
      getCornerStyle() {
        return cornerStyle;
      },
    };
  }, [grid, headerHeight, requestedColumns, requestedRows, rowHeaderWidth, sizingVersion, view]);
}
