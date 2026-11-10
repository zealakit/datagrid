import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridColumnResizeHandle,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
  GridRowResizeHandle,
  createDataGrid,
  useDataGridColumnSize,
  useDataGridRowSize,
  useDataGridSizing,
} from "@zealakit/data-grid-react";
import type { DataGrid, DataGridColumn, DataGridEditorProps } from "@zealakit/data-grid-react";
import { ExampleFrame } from "../shared/example-frame";
import { useGridDismiss } from "../shared/use-grid-dismiss";

type Row = {
  id: number;
  name: string;
  role: string;
  team: string;
};

const columns: readonly DataGridColumn<Row, number, string>[] = [
  {
    id: "name",
    getValue: (row) => row.name,
    component: ResizeTextEditor,
    minWidth: 100,
    maxWidth: 220,
  },
  {
    id: "role",
    getValue: (row) => row.role,
    component: ResizeTextEditor,
    minWidth: 100,
    maxWidth: 220,
  },
  {
    id: "team",
    getValue: (row) => row.team,
    component: ResizeTextEditor,
    minWidth: 100,
    maxWidth: 220,
  },
];

function ResizeTextEditor(props: DataGridEditorProps<Row, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, column, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <input
      {...a11y.editorProps}
      ref={inputRef}
      className="resize-editor-input"
      aria-label={`Edit resize ${String(column.id)}`}
      value={String(value ?? "")}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Tab") {
          event.stopPropagation();
        }
        if (event.key === "Enter") {
          event.preventDefault();
          void commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    />
  );
}

const rows: Row[] = [
  { id: 1, name: "Ada", role: "Engineer", team: "Core" },
  { id: 2, name: "Grace", role: "Admiral", team: "Platform" },
  { id: 3, name: "Linus", role: "Engineer", team: "Growth" },
  { id: 4, name: "Margaret", role: "Designer", team: "Platform" },
  { id: 5, name: "Alan", role: "Engineer", team: "Core" },
];

const grid = createDataGrid<Row, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  sizing: {
    defaultColumnWidth: 160,
    defaultRowHeight: 42,
    minimumColumnWidth: 72,
    maximumColumnWidth: 360,
    minimumRowHeight: 30,
    maximumRowHeight: 120,
    // rowSizing: (row) => (row.id === 1 ? { minHeight: 42, maxHeight: 100 } : {}),
  },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
});

grid.selectCell({ rowId: 1, columnId: "name" });

function ColumnWidth({
  grid: instance,
  columnId,
}: {
  readonly grid: DataGrid<Row, number, string>;
  readonly columnId: string;
}) {
  const { width } = useDataGridColumnSize(instance, columnId);
  return <col style={{ width }} />;
}

function ResizeRow({
  grid: instance,
  row,
  rowIndex,
}: {
  readonly grid: DataGrid<Row, number, string>;
  readonly row: Row;
  readonly rowIndex: number;
}) {
  const { height, resizing } = useDataGridRowSize(instance, row.id);

  return (
    <GridRow<Row, number>
      as="tr"
      rowId={row.id}
      rowIndex={rowIndex}
      style={{ height }}
      data-resizing={resizing ? "" : undefined}
      data-testid={`resize-row-${row.id}`}
    >
      <th
        scope="row"
        aria-label={`Row ${row.id}`}
        aria-colindex={1}
        className="resize-rowheader-cell"
      >
        <span className="resize-rowheader-label">{row.id}</span>
        <GridRowResizeHandle
          className="resize-row-handle"
          aria-label={`Resize row ${row.id}`}
          title="Drag to resize row"
        />
      </th>
      {columns.map((column, columnIndex) => (
        <GridCell<Row, number, string>
          key={String(column.id)}
          as="td"
          columnId={column.id}
          columnIndex={columnIndex + 2}
          data-testid={`resize-cell-${row.id}-${String(column.id)}`}
          onDoubleClick={() => {
            grid.beginEdit({ rowId: row.id, columnId: column.id });
          }}
        >
          {({ value, editing }) =>
            editing ? (
              <GridEditor />
            ) : (
              <>
                <span>{String(value)}</span>
                <GridColumnResizeHandle
                  columnId={column.id}
                  className="resize-cell-column-handle"
                  aria-hidden="true"
                  tabIndex={-1}
                  data-testid={`resize-cell-column-${row.id}-${String(column.id)}`}
                />
                <GridRowResizeHandle
                  className="resize-cell-row-handle"
                  aria-hidden="true"
                  tabIndex={-1}
                  data-testid={columnIndex === 0 ? `resize-cell-row-${row.id}` : undefined}
                />
              </>
            )
          }
        </GridCell>
      ))}
    </GridRow>
  );
}

export function ResizeExample() {
  const tableRef = useRef<HTMLDivElement>(null);
  const sizing = useDataGridSizing(grid);
  useGridDismiss(grid, tableRef, { parseRowId: Number });

  return (
    <ExampleFrame
      title="Resizable rows and columns"
      description="Drag column borders anywhere in the sheet, or row borders from the left Row header. Core owns stable-ID dimensions; the app only renders handles and applies the sizes."
      source="src/examples/resize/resize-example.tsx"
    >
      <div className="resize-toolbar">
        <span>
          {sizing.resize
            ? `${sizing.resize.axis === "column" ? "Column" : "Row"} ${String(
                sizing.resize.axis === "column" ? sizing.resize.columnId : sizing.resize.rowId,
              )}: ${sizing.resize.size}px`
            : "Drag a handle to resize"}
        </span>
        <button
          type="button"
          className="eco-button"
          onClick={() => {
            for (const column of columns) {
              grid.resetColumnWidth(column.id);
            }
            for (const row of rows) {
              grid.resetRowHeight(row.id);
            }
          }}
        >
          Reset sizes
        </button>
      </div>
      <div ref={tableRef} className="resize-table-wrap">
        <Grid
          grid={grid}
          as="table"
          rowCount={rows.length + 1}
          columnCount={columns.length + 1}
          aria-label="Resizable example"
          className="resize-grid"
        >
          <colgroup>
            <col style={{ width: 64 }} />
            {columns.map((column) => (
              <ColumnWidth key={String(column.id)} grid={grid} columnId={String(column.id)} />
            ))}
          </colgroup>
          <GridHeader as="thead">
            <GridHeaderRow as="tr" rowIndex={1}>
              <th
                scope="col"
                aria-label="Row headers"
                aria-colindex={1}
                className="resize-rowheader"
              />
              {columns.map((column, index) => (
                <GridColumnHeader<Row, number, string>
                  key={String(column.id)}
                  as="th"
                  columnId={column.id}
                  columnIndex={index + 2}
                  scope="col"
                  className="resize-header"
                >
                  {String(column.id)}
                  <GridColumnResizeHandle
                    className="resize-column-handle"
                    aria-label={`Resize ${String(column.id)} column`}
                    title="Drag to resize column"
                  />
                </GridColumnHeader>
              ))}
            </GridHeaderRow>
          </GridHeader>
          <GridBody as="tbody">
            {rows.map((row, rowIndex) => (
              <ResizeRow key={row.id} grid={grid} row={row} rowIndex={rowIndex + 2} />
            ))}
          </GridBody>
        </Grid>
      </div>
      <p className="eco-hint">
        Minimum and maximum sizes are enforced. Double-click a cell to edit; cell selection and
        range selection remain independent from resizing.
      </p>
    </ExampleFrame>
  );
}
