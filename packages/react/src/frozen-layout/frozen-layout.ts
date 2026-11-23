import { useMemo, useRef } from "react";
import type { CSSProperties } from "react";
import { useDataGridView } from "../state/hooks.js";
import { useDataGridHeaderConfig } from "../headers/headers.js";
import { useDataGridSizing } from "../sizing/sizing.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridFrozenCellLayout,
  DataGridFrozenColumnEdge,
  DataGridFrozenColumnRef,
  DataGridFrozenHeaderCellLayout,
  DataGridFrozenLayout,
  DataGridFrozenLayoutOptions,
  DataGridFrozenRowHeaderLayout,
  DataGridFrozenRowLayout,
} from "../types/index.js";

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

function frozenColumnsKey(refs: readonly DataGridFrozenColumnRef[] | undefined): string {
  if (!refs || refs.length === 0) {
    return "";
  }

  return refs.map((ref) => `${typeof ref}:${String(ref)}`).join("\0");
}

function resolveFrozenColumnIndex<TColumnId>(
  ref: DataGridFrozenColumnRef,
  columns: readonly { readonly id: TColumnId }[],
): number | undefined {
  if (typeof ref === "number") {
    return Number.isInteger(ref) && ref >= 0 && ref < columns.length ? ref : undefined;
  }

  const index = columns.findIndex((column) => Object.is(column.id, ref));
  return index >= 0 ? index : undefined;
}

function resolveFrozenColumnEdges<TColumnId>(
  refs: readonly DataGridFrozenColumnRef[] | undefined,
  columns: readonly { readonly id: TColumnId }[],
): { readonly startCount: number; readonly endCount: number } {
  if (!refs || refs.length === 0 || columns.length === 0) {
    return { startCount: 0, endCount: 0 };
  }

  const selected = new Set<number>();

  for (const ref of refs) {
    const index = resolveFrozenColumnIndex(ref, columns);

    if (index !== undefined) {
      selected.add(index);
    }
  }

  let startCount = 0;

  while (startCount < columns.length && selected.has(startCount)) {
    startCount += 1;
  }

  let endCount = 0;

  while (endCount < columns.length - startCount && selected.has(columns.length - 1 - endCount)) {
    endCount += 1;
  }

  return { startCount, endCount };
}

/**
 * Sticky layout helpers for pinned headers, rows, and columns (by id or index).
 * Pair with your own markup and CSS; Prebuilt `frozenLayout` uses the same helper.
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
  const requestedColumnsKey = frozenColumnsKey(requestedColumns);
  const requestedColumnsRef = useRef(requestedColumns);
  requestedColumnsRef.current = requestedColumns;

  return useMemo(() => {
    void sizingVersion;
    const frozenRows = clampCount(requestedRows, view.rows.length);
    const columnCount = view.columns.length;
    const { startCount: frozenColumns, endCount: frozenEndColumns } = resolveFrozenColumnEdges(
      requestedColumnsRef.current,
      view.columns,
    );
    const rowOffsets = new Map<TRowId, number>();
    const columnStartOffsets = new Map<TColumnId, number>();
    const columnEndOffsets = new Map<TColumnId, number>();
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

      columnStartOffsets.set(columnId, left);
      left += grid.getColumnSize(columnId)?.width ?? 0;
    }

    let right = 0;

    for (let index = 0; index < frozenEndColumns; index += 1) {
      const columnId = view.columns[columnCount - 1 - index]?.id;

      if (columnId === undefined) {
        break;
      }

      columnEndOffsets.set(columnId, right);
      right += grid.getColumnSize(columnId)?.width ?? 0;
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

    const getColumnEdge = (
      columnId: TColumnId,
    ):
      | {
          readonly edge: DataGridFrozenColumnEdge;
          readonly left?: number;
          readonly right?: number;
        }
      | undefined => {
      const columnLeft = columnStartOffsets.get(columnId);

      if (columnLeft !== undefined) {
        return { edge: "start", left: columnLeft };
      }

      const columnRight = columnEndOffsets.get(columnId);

      if (columnRight !== undefined) {
        return { edge: "end", right: columnRight };
      }

      return undefined;
    };

    const getCellLayout = (
      cell: DataGridCellAddress<TRowId, TColumnId>,
    ): DataGridFrozenCellLayout<TRowId, TColumnId> | undefined => {
      const rowTop = rowOffsets.get(cell.rowId);
      const columnEdge = getColumnEdge(cell.columnId);

      if (rowTop === undefined && columnEdge === undefined) {
        return undefined;
      }

      const frozenRow = rowTop !== undefined;
      const frozenColumn = columnEdge !== undefined;
      const zIndex = frozenRow
        ? frozenColumn
          ? FROZEN_INTERSECTION_Z_INDEX
          : FROZEN_ROW_Z_INDEX
        : FROZEN_COLUMN_Z_INDEX;
      const style: CSSProperties = {
        position: "sticky",
        ...(frozenRow ? { top: rowTop } : {}),
        ...(columnEdge?.left !== undefined ? { left: columnEdge.left } : {}),
        ...(columnEdge?.right !== undefined ? { right: columnEdge.right } : {}),
        zIndex,
      };

      return {
        cell,
        region: frozenRow ? (frozenColumn ? "intersection" : "frozen-row") : "frozen-column",
        frozenRow,
        frozenColumn,
        ...(columnEdge ? { frozenColumnEdge: columnEdge.edge } : {}),
        ...(frozenRow ? { top: rowTop } : {}),
        ...(columnEdge?.left !== undefined ? { left: columnEdge.left } : {}),
        ...(columnEdge?.right !== undefined ? { right: columnEdge.right } : {}),
        zIndex,
        style,
      };
    };

    const getHeaderCellLayout = (
      columnId: TColumnId,
    ): DataGridFrozenHeaderCellLayout<TColumnId> => {
      const columnEdge = getColumnEdge(columnId);
      const frozen = columnEdge !== undefined;
      const zIndex = frozen ? FROZEN_HEADER_CELL_Z_INDEX : HEADER_ROW_Z_INDEX;
      const style: CSSProperties = {
        position: "sticky",
        top: 0,
        ...(columnEdge?.left !== undefined ? { left: columnEdge.left } : {}),
        ...(columnEdge?.right !== undefined ? { right: columnEdge.right } : {}),
        zIndex,
      };

      return {
        columnId,
        frozen,
        ...(columnEdge ? { frozenColumnEdge: columnEdge.edge } : {}),
        ...(columnEdge?.left !== undefined ? { left: columnEdge.left } : {}),
        ...(columnEdge?.right !== undefined ? { right: columnEdge.right } : {}),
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
      frozenEndColumns,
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
    /* oxlint-disable-next-line react-hooks/exhaustive-deps -- requestedColumnsKey is the stable key of the requested columns */
  }, [grid, headerHeight, requestedColumnsKey, requestedRows, rowHeaderWidth, sizingVersion, view]);
}
