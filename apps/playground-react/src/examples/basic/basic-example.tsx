import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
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
} from "@zealakit/data-grid-react";
import type { DataGridColumn, DataGridEditorProps } from "@zealakit/data-grid-react";
import { ExampleFrame } from "../shared/example-frame";
import { useGridDismiss } from "../shared/use-grid-dismiss";

type Person = { id: number; name: string; role: string };

function BasicEditor(props: DataGridEditorProps<Person, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, a11y, error, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div className="basic-editor">
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="basic-editor-input"
        aria-label="Edit basic cell"
        value={String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter") {
            event.preventDefault();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? <span {...a11y.errorProps}>{String(error.cause)}</span> : null}
    </div>
  );
}

const rows: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
  { id: 3, name: "Linus", role: "Maintainer" },
];

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: BasicEditor },
  { id: "role", getValue: (row) => row.role, component: BasicEditor },
];

const grid = createDataGrid<Person, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit: (context) =>
    String(context.value ?? "").trim() ? { valid: true } : { valid: false, error: "Required" },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
});

grid.selectCell({ rowId: 1, columnId: "name" });

export function BasicExample() {
  const tableRef = useRef<HTMLDivElement>(null);
  useGridDismiss(grid, tableRef, { parseRowId: Number });

  return (
    <ExampleFrame
      title="Basic headless grid"
      description="A minimal editable grid using the public Components API. The table, cell content, styling, and editor are application-owned."
      source="src/examples/basic/basic-example.tsx"
    >
      <div ref={tableRef} className="eco-table-wrap">
        <Grid
          grid={grid}
          as="table"
          rowCount={rows.length + 1}
          columnCount={columns.length}
          aria-label="Basic example people"
          className="eco-grid"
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
            {rows.map((row, rowIndex) => (
              <GridRow<Person, number> key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
                {columns.map((column, columnIndex) => (
                  <GridCell<Person, number, string>
                    key={String(column.id)}
                    as="td"
                    columnId={column.id}
                    columnIndex={columnIndex + 1}
                    data-column-id={String(column.id)}
                    data-row-id={row.id}
                    data-testid={`basic-eco-cell-${row.id}-${String(column.id)}`}
                    onDoubleClick={() => {
                      grid.beginEdit({ rowId: row.id, columnId: column.id });
                    }}
                  >
                    {({ value, editing }) =>
                      editing ? <GridEditor /> : <span>{String(value)}</span>
                    }
                  </GridCell>
                ))}
              </GridRow>
            ))}
          </GridBody>
        </Grid>
      </div>
      <p className="eco-hint">
        Click a cell, then press <kbd>Enter</kbd>, <kbd>F2</kbd>, or start typing. The same grid
        instance is available to the Functions and Hooks APIs.
      </p>
    </ExampleFrame>
  );
}
