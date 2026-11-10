import { createDataGrid } from "@zealakit/data-grid-react";
import type { DataGrid, DataGridColumn } from "@zealakit/data-grid-react";
import { applyCellValue, COLUMN_ORDER, COLUMN_DEFINITIONS } from "./model";
import type { AdvancedColumnId, AdvancedColumnValidator, Employee } from "./model";
import { BooleanCellEditor, SelectCellEditor } from "./editors/choice-editors";
import {
  AntdNameEditor,
  MuiDepartmentEditor,
  ShadcnEmailEditor,
} from "./editors/ecosystem-editors";
import { MultiSelectCellEditor } from "./editors/multi-select-editor";
import { DateCellEditor, NumberCellEditor, TextCellEditor } from "./editors/text-editors";

export type AdvancedGrid = DataGrid<Employee, number, AdvancedColumnId>;

function editorFor(columnId: AdvancedColumnId) {
  if (columnId === "name") {
    return AntdNameEditor;
  }

  if (columnId === "email") {
    return ShadcnEmailEditor;
  }

  if (columnId === "department") {
    return MuiDepartmentEditor;
  }

  switch (COLUMN_DEFINITIONS[columnId].kind) {
    case "number":
      return NumberCellEditor;
    case "enum":
      return SelectCellEditor;
    case "multi-enum":
      return MultiSelectCellEditor;
    case "date":
      return DateCellEditor;
    case "boolean":
      return BooleanCellEditor;
    case "text":
    case "email":
      return TextCellEditor;
  }
}

/** One column per demo field; every column owns its editor component. */
export const ADVANCED_COLUMNS: readonly DataGridColumn<Employee, number, AdvancedColumnId>[] =
  COLUMN_ORDER.map((columnId) => {
    const definition = COLUMN_DEFINITIONS[columnId];

    return {
      id: columnId,
      getValue: (row) => row[columnId],
      component: editorFor(columnId),
      minWidth: definition.minWidth,
      maxWidth: definition.maxWidth,
    } satisfies DataGridColumn<Employee, number, AdvancedColumnId>;
  });

export const INITIAL_COLUMN_WIDTHS: ReadonlyMap<AdvancedColumnId, number> = new Map(
  COLUMN_ORDER.map((columnId) => [columnId, COLUMN_DEFINITIONS[columnId].width]),
);

export const GRID_HEADER_CONFIG = {
  showRowHeaders: true,
  showColumnHeaders: true,
  showCornerHeader: true,
  rowHeaderWidth: 54,
  columnHeaderHeight: 38,
} as const;

/**
 * Builds a grid over the current visible row order.
 *
 * Rows are fixed when an instance is created, so search/filter/sort changes
 * produce a new instance over the same row objects. Identity stays stable:
 * both instances use the same `{ rowId, columnId }` addresses.
 */
export function createAdvancedGrid(
  rows: readonly Employee[],
  previous: AdvancedGrid | undefined,
  columnWidths: ReadonlyMap<AdvancedColumnId, number>,
  validateValue: AdvancedColumnValidator,
  onColumnWidthsChange: (widths: ReadonlyMap<AdvancedColumnId, number>) => void,
): AdvancedGrid {
  const grid = createDataGrid<Employee, number, AdvancedColumnId>({
    rows,
    columns: ADVANCED_COLUMNS,
    getRowId: (row) => row.id,
    sizing: {
      defaultColumnWidth: 150,
      defaultRowHeight: 40,
      columnWidths,
      minimumColumnWidth: 70,
      maximumColumnWidth: 420,
      minimumRowHeight: 32,
      maximumRowHeight: 140,
      onColumnWidthsChange,
    },
    headers: GRID_HEADER_CONFIG,
    history: { enabled: true, limit: 100 },
    validateEdit: (context) => validateValue(context.column.id, context.value),
    validateCellChange: (change) => validateValue(change.column.id, change.value),
    commitEdit: (context) => {
      applyCellValue(context.row, context.column.id, context.value);
    },
    commitCellChanges: (changes) => {
      for (const change of changes) {
        applyCellValue(change.row, change.column.id, change.value);
      }
    },
  });

  restoreSelection(grid, rows, previous);
  return grid;
}

/**
 * Keeps the selected/active cell across a view change when its row is still
 * visible. The raw range is intentionally dropped: an endpoint may have been
 * filtered out, and resolving a partial range would invent a new selection.
 */
function restoreSelection(
  grid: AdvancedGrid,
  rows: readonly Employee[],
  previous: AdvancedGrid | undefined,
): void {
  const previousCell = previous?.getState().activeCell ?? null;
  const stillVisible = previousCell !== null && rows.some((row) => row.id === previousCell.rowId);
  const firstRow = rows[0];

  if (previousCell && stillVisible) {
    grid.selectCell(previousCell);
    return;
  }

  if (firstRow) {
    grid.selectCell({ rowId: firstRow.id, columnId: "name" });
  }
}
