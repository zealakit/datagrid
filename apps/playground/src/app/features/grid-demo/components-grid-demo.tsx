import { useCallback, useState } from "react";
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
} from "@zealamic/data-grid-react";
import type { DataGridClipboardOperationResult, DataGridColumn } from "@zealamic/data-grid-react";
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
  validateEdit: async (context) => {
    if (String(context.value ?? "").trim().length > 0) {
      return { valid: true };
    }

    await new Promise((resolve) => setTimeout(resolve, 120));

    return {
      valid: false,
      error: `${String(context.column.id)} is required`,
    };
  },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
  commitCellChanges: (changes) => {
    for (const change of changes) {
      (change.row as unknown as Record<string, unknown>)[String(change.column.id)] =
        change.value === null ? "" : change.value;
    }
  },
  history: { limit: 50 },
});

grid.selectCell({ rowId: 1, columnId: "name" });

export function ComponentsGridDemo() {
  const [clipboardLabel, setClipboardLabel] = useState("none");
  const handleClipboardResult = useCallback(
    (result: DataGridClipboardOperationResult<number, string>) => {
      setClipboardLabel(formatClipboardResult(result));
    },
    [],
  );

  return (
    <section className="demo" aria-labelledby="components-demo-heading">
      <div className="demo-heading">
        <div>
          <p className="eyebrow">Components API · Headless composition</p>
          <h2 id="components-demo-heading">Composable table markup</h2>
        </div>
        <p className="hint">
          This demo uses only the Components API for grid behavior. The table, rows, cells, classes,
          and editor slots are application-owned; the adapter supplies state and interaction.
        </p>
      </div>

      <div className="status" aria-live="polite">
        <span>
          Clipboard: <strong data-testid="components-status-clipboard">{clipboardLabel}</strong>
        </span>
        <span>
          Composition: <strong>Grid → Header/Body → Row → Cell → Editor</strong>
        </span>
      </div>

      <div className="table-wrap">
        <Grid
          grid={grid}
          as="table"
          rowCount={people.length + 1}
          columnCount={columns.length}
          aria-label="Components API people"
          aria-describedby="components-grid-instructions"
          className="components-grid"
          data-demo="components"
          onClipboardResult={handleClipboardResult}
        >
          <GridHeader as="thead" className="components-head">
            <GridHeaderRow as="tr" rowIndex={1}>
              {columns.map((column, columnIndex) => (
                <GridColumnHeader<Person, number, string>
                  key={String(column.id)}
                  as="th"
                  columnId={column.id}
                  columnIndex={columnIndex + 1}
                  scope="col"
                  className="components-header"
                >
                  {({ column: headerColumn }) => String(headerColumn.id)}
                </GridColumnHeader>
              ))}
            </GridHeaderRow>
          </GridHeader>

          <GridBody as="tbody">
            {people.map((person, rowIndex) => (
              <GridRow<Person, number>
                key={person.id}
                as="tr"
                rowId={person.id}
                rowIndex={rowIndex + 2}
                className="components-row"
              >
                {({ row }) =>
                  columns.map((column, columnIndex) => (
                    <GridCell<Person, number, string>
                      key={String(column.id)}
                      as="td"
                      columnId={column.id}
                      columnIndex={columnIndex + 1}
                      className="components-cell"
                      data-row={row.id}
                      data-column={String(column.id)}
                      data-testid={`components-cell-${row.id}-${String(column.id)}`}
                    >
                      {({ value, active, selected, editing }) => (
                        <div
                          className={[
                            "components-cell-content",
                            active ? "is-active" : "",
                            selected ? "is-selected" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          {editing ? (
                            <GridEditor />
                          ) : (
                            <span className="components-value">{String(value)}</span>
                          )}
                        </div>
                      )}
                    </GridCell>
                  ))
                }
              </GridRow>
            ))}
          </GridBody>
        </Grid>
      </div>

      <ul className="shortcuts" id="components-grid-instructions">
        <li>
          <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> navigate by stable row and column ID
        </li>
        <li>
          <kbd>F2</kbd> / <kbd>Enter</kbd> edit; the active cell mounts its column editor
        </li>
        <li>
          <kbd>Shift</kbd> + arrows extend the range; clipboard and undo/redo use the shared
          behavior
        </li>
      </ul>
    </section>
  );
}
