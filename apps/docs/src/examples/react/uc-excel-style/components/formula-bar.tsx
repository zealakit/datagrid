import { useDataGridSelection, useDataGridView } from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

function columnLetter(index: number): string {
  let label = "";
  let value = index + 1;

  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }

  return label;
}

type FormulaBarProps<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
};

/**
 * Excel-style formula bar for the docs demo. It formats the selected cell as
 * an A1-style address and shows the raw column value; it does not write data.
 */
export function FormulaBar<TRow, TRowId, TColumnId>({
  grid,
}: FormulaBarProps<TRow, TRowId, TColumnId>) {
  const selection = useDataGridSelection(grid);
  const view = useDataGridView(grid);
  const rowIndex = selection.activeCell
    ? view.rowIds.findIndex((rowId) => rowId === selection.activeCell?.rowId)
    : -1;
  const columnIndex = selection.activeCell
    ? view.columnIds.findIndex((columnId) => columnId === selection.activeCell?.columnId)
    : -1;
  const row = rowIndex >= 0 ? view.rows[rowIndex] : undefined;
  const column = columnIndex >= 0 ? view.columns[columnIndex] : undefined;
  const value = row && column ? column.getValue(row) : "";
  const address =
    rowIndex >= 0 && columnIndex >= 0 ? `${columnLetter(columnIndex)}${rowIndex + 1}` : "—";

  return (
    <div className="excel-formula-bar">
      <span className="excel-name-box" aria-label="Active cell address">
        {address}
      </span>
      <span className="excel-fx" aria-hidden="true">
        fx
      </span>
      <input
        className="excel-formula-input"
        value={value == null ? "" : String(value)}
        readOnly
        aria-label="Active cell value"
      />
    </div>
  );
}
