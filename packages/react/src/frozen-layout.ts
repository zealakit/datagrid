import { useMemo } from "react";
import type { CSSProperties } from "react";
import { useDataGridView } from "./hooks/hooks";
import { useDataGridHeaderConfig } from "./headers";
import { useDataGridSizing } from "./sizing";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridFrozenLayout,
  DataGridFrozenLayoutOptions,
} from "./types";

const FROZEN_ROW_Z_INDEX = 2;
const FROZEN_COLUMN_Z_INDEX = 3;
const FROZEN_INTERSECTION_Z_INDEX = 4;
const HEADER_ROW_Z_INDEX = 6;
const FROZEN_HEADER_CELL_Z_INDEX = 7;
const CORNER_Z_INDEX = 8;

function clampCount(value: number | undefined, length: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(Math.max(Math.floor(value), 0), length)
    : 0;
}

/**
 * Computes composable sticky positioning for frozen leading rows/columns and
 * the header row. The application owns the scroll container, markup, and
 * stacking context; this hook only reads current view/sizing state.
 */
export function useDataGridFrozenLayout<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridFrozenLayoutOptions = {},
): DataGridFrozenLayout<TRowId, TColumnId> {
  const view = useDataGridView(grid);
  const sizing = useDataGridSizing(grid);
  const headerConfig = useDataGridHeaderConfig(grid);
  const sizingVersion = sizing.version;

  return useMemo(() => {
    void sizingVersion;
    const frozenRows = clampCount(options.frozenRows, view.rows.length);
    const frozenColumns = clampCount(options.frozenColumns, view.columns.length);
    const headerOffset = headerConfig.showColumnHeaders ? headerConfig.columnHeaderHeight : 0;
    const rowHeaderOffset = headerConfig.showRowHeaders ? headerConfig.rowHeaderWidth : 0;
    const rowOffsets = new Map<TRowId, number>();
    const columnOffsets = new Map<TColumnId, number>();
    let top = headerOffset;

    for (let index = 0; index < frozenRows; index += 1) {
      const rowId = view.rowIds[index];

      if (rowId === undefined) {
        break;
      }

      rowOffsets.set(rowId, top);
      top += grid.getRowSize(rowId)?.height ?? 0;
    }

    let left = rowHeaderOffset;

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

    return {
      frozenRows,
      frozenColumns,
      getRowStyle(rowId: TRowId) {
        const rowTop = rowOffsets.get(rowId);

        return rowTop === undefined
          ? undefined
          : ({
              position: "sticky",
              top: rowTop,
              zIndex: FROZEN_ROW_Z_INDEX,
            } satisfies CSSProperties);
      },
      getCellStyle(cell: DataGridCellAddress<TRowId, TColumnId>) {
        const rowTop = rowOffsets.get(cell.rowId);
        const columnLeft = columnOffsets.get(cell.columnId);

        if (rowTop === undefined && columnLeft === undefined) {
          return undefined;
        }

        return {
          position: "sticky",
          ...(rowTop !== undefined ? { top: rowTop } : {}),
          ...(columnLeft !== undefined ? { left: columnLeft } : {}),
          zIndex:
            rowTop !== undefined && columnLeft !== undefined
              ? FROZEN_INTERSECTION_Z_INDEX
              : rowTop !== undefined
                ? FROZEN_ROW_Z_INDEX
                : FROZEN_COLUMN_Z_INDEX,
        } satisfies CSSProperties;
      },
      getHeaderRowStyle() {
        return headerRowStyle;
      },
      getColumnHeaderStyle(columnId: TColumnId) {
        const columnLeft = columnOffsets.get(columnId);

        if (columnLeft === undefined) {
          return undefined;
        }

        return {
          position: "sticky",
          top: 0,
          left: columnLeft,
          zIndex: FROZEN_HEADER_CELL_Z_INDEX,
        } satisfies CSSProperties;
      },
      getCornerStyle() {
        return cornerStyle;
      },
    };
  }, [grid, headerConfig, options.frozenColumns, options.frozenRows, sizingVersion, view]);
}
