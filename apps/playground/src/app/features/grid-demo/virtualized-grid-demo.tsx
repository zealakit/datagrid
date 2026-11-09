import { useCallback, useState, useSyncExternalStore } from "react";
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
  createDataGrid,
  useDataGridEditing,
  useDataGridHistory,
  useDataGridRange,
  useDataGridSelection,
} from "@zealamic/data-grid-react";
import type { DataGridClipboardOperationResult, DataGridColumn } from "@zealamic/data-grid-react";
import { formatClipboardResult } from "./clipboard-status";
import { TextEditor } from "./text-editor";
import type { Person } from "./types";
import { VIRTUAL_ROW_COUNT, virtualWindow, VIRTUAL_WINDOW_SIZE } from "./virtual-window";

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: TextEditor },
  { id: "role", getValue: (row) => row.role, component: TextEditor },
];

const grid = createDataGrid<Person, number, string>({
  rows: virtualWindow.rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit: (context) =>
    String(context.value ?? "").trim().length > 0
      ? { valid: true }
      : {
          valid: false,
          error: `${String(context.column.id)} is required`,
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
  virtualization: {
    scrollToCell: ({ cell }) => {
      virtualWindow.scrollToRow(cell.rowId);
    },
    focusTimeoutMs: 1000,
  },
});

grid.selectCell({ rowId: 1, columnId: "name" });

const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.userAgent);
const clipboardModifier = isMac ? "⌘" : "Ctrl";

export function VirtualizedGridDemo() {
  const start = useSyncExternalStore(
    virtualWindow.subscribe,
    virtualWindow.getStart,
    virtualWindow.getStart,
  );
  const selection = useDataGridSelection(grid);
  const editing = useDataGridEditing(grid);
  const range = useDataGridRange(grid);
  const history = useDataGridHistory(grid);
  const [clipboardLabel, setClipboardLabel] = useState("none");
  const handleClipboardResult = useCallback(
    (result: DataGridClipboardOperationResult<number, string>) => {
      setClipboardLabel(formatClipboardResult(result));
    },
    [],
  );
  const visibleRows = virtualWindow.rows.slice(start, start + VIRTUAL_WINDOW_SIZE);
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
  const canGoPrevious = start > 0;
  const canGoNext = start + VIRTUAL_WINDOW_SIZE < virtualWindow.rows.length;

  return (
    <section className="demo" aria-labelledby="virtual-demo-heading">
      <div className="demo-heading">
        <div>
          <p className="eyebrow">Release candidate · Virtualization</p>
          <h2 id="virtual-demo-heading">Windowed 500-row demo</h2>
        </div>
        <p className="hint">
          Only {VIRTUAL_WINDOW_SIZE} rows are mounted. Navigation to a cell outside the window asks
          the application-owned window store to render it; the adapter waits for registration before
          focusing.
        </p>
      </div>

      <div className="status" aria-live="polite">
        <span>
          Active: <strong data-testid="virtual-status-active">{activeLabel}</strong>
        </span>
        <span>
          Editing: <strong data-testid="virtual-status-editing">{editingLabel}</strong>
        </span>
        <span>
          Range: <strong data-testid="virtual-status-range">{rangeLabel}</strong>
        </span>
        <span>
          Clipboard: <strong data-testid="virtual-status-clipboard">{clipboardLabel}</strong>
        </span>
        <span>
          History: <strong data-testid="virtual-status-history">{historyLabel}</strong>
        </span>
        <span>
          Visible:{" "}
          <strong data-testid="virtual-window-range">
            {start + 1}–{start + visibleRows.length}
          </strong>{" "}
          of {VIRTUAL_ROW_COUNT}
        </span>
      </div>

      <div className="window-controls">
        <button
          type="button"
          data-testid="virtual-prev"
          disabled={!canGoPrevious}
          onClick={() => virtualWindow.moveBy(-VIRTUAL_WINDOW_SIZE)}
        >
          Previous window
        </button>
        <button
          type="button"
          data-testid="virtual-next"
          disabled={!canGoNext}
          onClick={() => virtualWindow.moveBy(VIRTUAL_WINDOW_SIZE)}
        >
          Next window
        </button>
        <span className="window-note">
          Moving this window unmounts rows. An active edit survives; return to restore its editor
          focus.
        </span>
      </div>

      <div className="table-wrap">
        <Grid
          grid={grid}
          as="table"
          rowCount={VIRTUAL_ROW_COUNT + 1}
          columnCount={columns.length}
          aria-label="Virtualized people"
          aria-describedby="virtual-grid-instructions"
          onClipboardResult={handleClipboardResult}
        >
          <GridHeader as="thead">
            <GridHeaderRow as="tr" rowIndex={1}>
              <GridColumnHeader<Person, number, string>
                as="th"
                columnId="name"
                columnIndex={1}
                scope="col"
              >
                Name
              </GridColumnHeader>
              <GridColumnHeader<Person, number, string>
                as="th"
                columnId="role"
                columnIndex={2}
                scope="col"
              >
                Role
              </GridColumnHeader>
            </GridHeaderRow>
          </GridHeader>
          <GridBody as="tbody">
            {visibleRows.map((row, rowIndex) => (
              <GridRow<Person, number>
                key={row.id}
                as="tr"
                rowId={row.id}
                rowIndex={start + rowIndex + 2}
              >
                {columns.map((column, columnIndex) => (
                  <GridCell<Person, number, string>
                    key={String(column.id)}
                    as="td"
                    columnId={column.id}
                    columnIndex={columnIndex + 1}
                    className="data-cell"
                    data-testid={`virtual-cell-${row.id}-${column.id}`}
                  >
                    {({ value, editing }) =>
                      editing ? <GridEditor /> : <span className="cell-value">{String(value)}</span>
                    }
                  </GridCell>
                ))}
              </GridRow>
            ))}
          </GridBody>
        </Grid>
      </div>

      <ul className="shortcuts" id="virtual-grid-instructions">
        <li>
          <kbd>↑</kbd> <kbd>↓</kbd> navigate; crossing the window requests a new window
        </li>
        <li>
          <kbd>Shift</kbd> + arrows extend the range; pointer drag selects mounted cells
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
          <kbd>F2</kbd> / <kbd>Enter</kbd> edit; <kbd>Tab</kbd> commits and moves
        </li>
        <li>
          <kbd>Escape</kbd> cancels
        </li>
      </ul>

      <p className="hint">
        Try editing a row, changing the visible window while the editor is unmounted, then
        returning. The Core session remains intact and the editor remounts with the same draft.
        Clipboard ranges can target rows outside the current window; the app commits the batch and
        the mounted cells update.
      </p>
    </section>
  );
}
