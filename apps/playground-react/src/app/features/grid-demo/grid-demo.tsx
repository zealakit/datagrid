import { useCallback, useState } from "react";
import {
  DataGridEditor,
  createDataGrid,
  getDataGridColumnHeaderProps,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridClipboard,
  useDataGridContainer,
  useDataGridEditing,
  useDataGridHistory,
  useDataGridKeyboard,
  useDataGridRange,
  useDataGridRangeSelection,
  useDataGridSelection,
} from "@zealakit/data-grid-react";
import type {
  DataGrid,
  DataGridClipboardOperationResult,
  DataGridColumn,
} from "@zealakit/data-grid-react";
import { formatClipboardResult } from "./clipboard-status";
import { SelectEditor } from "./select-editor";
import { TextEditor } from "./text-editor";
import type { Person } from "./types";

const people: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
  { id: 3, name: "Linus", role: "Maintainer" },
];

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: TextEditor },
  { id: "role", getValue: (row) => row.role, component: SelectEditor },
];

const grid = createDataGrid<Person, number, string>({
  rows: people,
  columns,
  getRowId: (row) => row.id,
  cellActivationMode:
    new URLSearchParams(window.location.search).get("activation") === "double-click"
      ? "double-click"
      : "single-click",
  validateEdit: async (context) => {
    if (String(context.value ?? "").trim().length > 0) {
      return { valid: true };
    }

    // Demonstrate the asynchronous validation state before showing the error.
    await new Promise((resolve) => setTimeout(resolve, 120));

    return {
      valid: false,
      error: `${String(context.column.id)} is required`,
    };
  },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
  validateCellChange: (change) =>
    String(change.value ?? "").trim().length > 0
      ? { valid: true }
      : {
          valid: false,
          error: `${String(change.column.id)} is required`,
        },
  history: { limit: 50 },
  commitCellChanges: (changes) => {
    for (const change of changes) {
      (change.row as unknown as Record<string, unknown>)[String(change.column.id)] =
        change.value === null ? "" : change.value;
    }
  },
});

grid.selectCell({ rowId: people[0]?.id ?? 1, columnId: "name" });

function Cell({
  gridInstance,
  row,
  column,
  columnIndex,
}: {
  readonly gridInstance: DataGrid<Person, number, string>;
  readonly row: Person;
  readonly column: DataGridColumn<Person, number, string>;
  readonly columnIndex: number;
}) {
  const cell = { rowId: row.id, columnId: column.id };
  const { active, selected, editing, cellProps } = useDataGridCell(gridInstance, cell);
  const className = ["data-cell", active ? "is-active" : "", selected ? "is-selected" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <td
      {...cellProps}
      aria-colindex={columnIndex + 1}
      className={className}
      data-testid={`cell-${row.id}-${column.id}`}
    >
      {editing ? null : <span className="cell-value">{String(column.getValue(row))}</span>}
      {editing ? <DataGridEditor grid={gridInstance} cell={cell} /> : null}
    </td>
  );
}

const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.userAgent);
const clipboardModifier = isMac ? "⌘" : "Ctrl";

export function GridDemo() {
  const selection = useDataGridSelection(grid);
  const editing = useDataGridEditing(grid);
  const range = useDataGridRange(grid);
  const history = useDataGridHistory(grid);
  const onKeyDown = useDataGridKeyboard(grid);
  const { selectionProps } = useDataGridRangeSelection(grid);
  const [clipboardLabel, setClipboardLabel] = useState("none");
  const handleClipboardResult = useCallback(
    (result: DataGridClipboardOperationResult<number, string>) => {
      setClipboardLabel(formatClipboardResult(result));
    },
    [],
  );
  const { clipboardProps } = useDataGridClipboard(grid, {
    onResult: handleClipboardResult,
  });
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: people.length + 1,
    columnCount: columns.length,
  });
  const activeLabel = selection.activeCell
    ? `${selection.activeCell.rowId} / ${selection.activeCell.columnId}`
    : "none";
  const editingLabel = editing
    ? `${editing.cell.rowId} / ${editing.cell.columnId} (${editing.status})`
    : "none";
  const rangeLabel = range
    ? `${range.anchor.rowId}/${range.anchor.columnId} → ${range.focus.rowId}/${range.focus.columnId}`
    : "none";
  const historyLabel = `Undo ${history.undoDepth} / Redo ${history.redoDepth}`;

  return (
    <section className="demo" aria-labelledby="demo-heading">
      <div className="demo-heading">
        <div>
          <p className="eyebrow">Release candidate · Editable grid</p>
          <h2 id="demo-heading">Headless editing demo</h2>
        </div>
        <p className="hint">
          The application owns this table, its data, and its styles. The adapter provides state,
          keyboard behavior, editing, and focus integration.
        </p>
      </div>

      <div className="status" aria-live="polite">
        <span>
          Active: <strong data-testid="status-active">{activeLabel}</strong>
        </span>
        <span>
          Selected:{" "}
          <strong data-testid="status-selected">
            {selection.selectedCell
              ? `${selection.selectedCell.rowId} / ${selection.selectedCell.columnId}`
              : "none"}
          </strong>
        </span>
        <span>
          Editing: <strong data-testid="status-editing">{editingLabel}</strong>
        </span>
        <span>
          Range: <strong data-testid="status-range">{rangeLabel}</strong>
        </span>
        <span>
          Clipboard: <strong data-testid="status-clipboard">{clipboardLabel}</strong>
        </span>
        <span>
          History: <strong data-testid="status-history">{historyLabel}</strong>
        </span>
      </div>

      <div className="table-wrap">
        <table
          {...gridProps}
          {...selectionProps}
          {...clipboardProps}
          aria-label="People"
          aria-describedby="basic-grid-instructions"
          onKeyDown={onKeyDown}
        >
          <thead>
            <tr {...getDataGridRowProps({ rowIndex: 1 })}>
              <th {...getDataGridColumnHeaderProps({ columnIndex: 1 })} scope="col">
                Name
              </th>
              <th {...getDataGridColumnHeaderProps({ columnIndex: 2 })} scope="col">
                Role
              </th>
            </tr>
          </thead>
          <tbody>
            {people.map((row, rowIndex) => (
              <tr {...getDataGridRowProps({ rowIndex: rowIndex + 2 })} key={row.id}>
                {columns.map((column, columnIndex) => (
                  <Cell
                    key={String(column.id)}
                    gridInstance={grid}
                    row={row}
                    column={column}
                    columnIndex={columnIndex}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="shortcuts" id="basic-grid-instructions">
        <li>
          <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> navigate
        </li>
        <li>
          <kbd>Shift</kbd> + arrows extend the range; click or drag with the pointer to select
        </li>
        <li>
          <kbd>{clipboardModifier}</kbd> + <kbd>C</kbd>, <kbd>X</kbd>, <kbd>V</kbd> copy, cut, and
          paste TSV through the browser clipboard
          {isMac ? " (use ⌘, not Ctrl, on macOS)" : ""}
        </li>
        <li>
          <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Z</kbd> undo, <kbd>Ctrl</kbd>/<kbd>⌘</kbd> +{" "}
          <kbd>Shift</kbd> + <kbd>Z</kbd> or <kbd>Ctrl</kbd> + <kbd>Y</kbd> redo
        </li>
        <li>
          <kbd>Tab</kbd> / <kbd>Shift</kbd> + <kbd>Tab</kbd> commit and move
        </li>
        <li>
          <kbd>F2</kbd>, <kbd>Enter</kbd>, or type to edit
        </li>
        <li>
          <kbd>Enter</kbd> in the editor commits there; <kbd>Tab</kbd> commits and moves
        </li>
        <li>
          <kbd>Escape</kbd> cancels
        </li>
      </ul>

      <p className="hint">
        Try clearing a value before committing to see the async validation error. The role column
        uses a custom select editor; the name column uses a text editor. Copy a range, cut it, or
        paste TSV from another spreadsheet. The application applies every clipboard write through
        its own batch callback.
      </p>
    </section>
  );
}
