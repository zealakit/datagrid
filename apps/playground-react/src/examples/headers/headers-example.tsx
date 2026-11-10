import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnResizeHandle,
  GridCornerHeader,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
  GridRowHeader,
  GridRowResizeHandle,
  GridSelectableColumnHeader,
  createDataGrid,
  getDataGridColumnLabel,
  useDataGridColumnSize,
  useDataGridHeaderConfig,
  useDataGridRowSize,
} from "@zealakit/data-grid-react";
import type { DataGrid, DataGridColumn, DataGridEditorProps } from "@zealakit/data-grid-react";
import { ExampleFrame } from "../shared/example-frame";
import { useGridDismiss } from "../shared/use-grid-dismiss";

type Task = {
  id: number;
  task: string;
  owner: string;
  status: string;
};

const rows: Task[] = [
  { id: 1, task: "Draft grid spec", owner: "Ada", status: "In progress" },
  { id: 2, task: "Review API surface", owner: "Grace", status: "Blocked" },
  { id: 3, task: "Polish keyboard flow", owner: "Linus", status: "Done" },
  { id: 4, task: "Audit a11y labels", owner: "Margaret", status: "In progress" },
  { id: 5, task: "Run browser checks", owner: "Alan", status: "Done" },
  { id: 6, task: "Document sizing", owner: "Barbara", status: "Blocked" },
  { id: 7, task: "Review virtualization", owner: "Edsger", status: "In progress" },
  { id: 8, task: "Prepare release notes", owner: "Ada", status: "Done" },
];

function HeaderTextEditor(props: DataGridEditorProps<Task, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, column, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <input
      ref={inputRef}
      className="headers-editor"
      aria-label={`Edit ${String(column.id)}`}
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

const columns: readonly DataGridColumn<Task, number, string>[] = [
  { id: "task", getValue: (row) => row.task, component: HeaderTextEditor, minWidth: 170 },
  { id: "owner", getValue: (row) => row.owner, component: HeaderTextEditor, minWidth: 110 },
  { id: "status", getValue: (row) => row.status, component: HeaderTextEditor, minWidth: 130 },
];

const grid = createDataGrid<Task, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  sizing: {
    defaultColumnWidth: 220,
    defaultRowHeight: 40,
    minimumColumnWidth: 100,
    maximumColumnWidth: 320,
    minimumRowHeight: 30,
    maximumRowHeight: 100,
  },
  headers: {
    showRowHeaders: true,
    showColumnHeaders: true,
    showCornerHeader: true,
    rowHeaderWidth: 54,
    columnHeaderHeight: 32,
  },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
});

grid.selectCell({ rowId: 1, columnId: "task" });

function ColumnWidth({
  instance,
  columnId,
}: {
  readonly instance: DataGrid<Task, number, string>;
  readonly columnId: string;
}) {
  const { width } = useDataGridColumnSize(instance, columnId);
  return <col style={{ width }} />;
}

function HeaderedRow({
  instance,
  row,
  rowIndex,
  showRowHeaders,
}: {
  readonly instance: DataGrid<Task, number, string>;
  readonly row: Task;
  readonly rowIndex: number;
  readonly showRowHeaders: boolean;
}) {
  const { height } = useDataGridRowSize(instance, row.id);

  return (
    <GridRow<Task, number>
      as="tr"
      rowId={row.id}
      rowIndex={rowIndex}
      style={{ height }}
      data-testid={`headers-row-${row.id}`}
    >
      {showRowHeaders ? (
        <GridRowHeader<Task, number>
          className="headers-rowheader"
          data-testid={`headers-rowheader-${row.id}`}
        >
          {({ label }) => (
            <>
              <span>{label}</span>
              <GridRowResizeHandle
                className="headers-row-resize"
                aria-label={`Resize row ${row.id}`}
              />
            </>
          )}
        </GridRowHeader>
      ) : null}
      {columns.map((column, columnIndex) => (
        <GridCell<Task, number, string>
          key={column.id}
          as="td"
          columnId={column.id}
          columnIndex={columnIndex + (showRowHeaders ? 2 : 1)}
          data-testid={`headers-cell-${row.id}-${column.id}`}
          onDoubleClick={() => {
            grid.beginEdit({ rowId: row.id, columnId: column.id });
          }}
        >
          {({ value, editing }) => (editing ? <GridEditor /> : <span>{String(value)}</span>)}
        </GridCell>
      ))}
    </GridRow>
  );
}

export function HeadersExample() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const config = useDataGridHeaderConfig(grid);
  const [showRowHeaders, setShowRowHeaders] = useState(config.showRowHeaders);
  const [showColumnHeaders, setShowColumnHeaders] = useState(config.showColumnHeaders);
  const showCornerHeader = showRowHeaders && showColumnHeaders && config.showCornerHeader;
  useGridDismiss(grid, scrollRef, { parseRowId: Number });

  return (
    <ExampleFrame
      title="Excel-style headers"
      description="Spreadsheet A/B/C column headers and 1/2/3 row headers share the Core selection and sizing engines. Headers are sticky inside the scroll container."
      source="src/examples/headers/headers-example.tsx"
    >
      <div className="headers-toolbar">
        <label>
          <input
            type="checkbox"
            checked={showRowHeaders}
            onChange={(event) => setShowRowHeaders(event.target.checked)}
          />
          Row headers
        </label>
        <label>
          <input
            type="checkbox"
            checked={showColumnHeaders}
            onChange={(event) => setShowColumnHeaders(event.target.checked)}
          />
          Column headers
        </label>
        <span className="headers-status">
          Click a header to select a whole row/column. Drag across headers; click the corner to
          select all.
        </span>
      </div>

      <div ref={scrollRef} className="headers-scroll">
        <Grid
          grid={grid}
          as="table"
          rowCount={rows.length + (showColumnHeaders ? 1 : 0)}
          columnCount={columns.length + (showRowHeaders ? 1 : 0)}
          aria-label="Excel-style header example"
          className="headers-grid"
        >
          <colgroup>
            {showRowHeaders ? <col style={{ width: config.rowHeaderWidth }} /> : null}
            {columns.map((column) => (
              <ColumnWidth key={column.id} instance={grid} columnId={column.id} />
            ))}
          </colgroup>
          {showColumnHeaders ? (
            <GridHeader as="thead">
              <GridHeaderRow as="tr" rowIndex={1}>
                {showCornerHeader ? (
                  <GridCornerHeader
                    className="headers-corner"
                    aria-label="Select entire grid"
                    style={{ width: config.rowHeaderWidth, height: config.columnHeaderHeight }}
                  />
                ) : null}
                {columns.map((column, index) => (
                  <GridSelectableColumnHeader<Task, number, string>
                    key={column.id}
                    as="th"
                    columnId={column.id}
                    columnIndex={index + (showRowHeaders ? 2 : 1)}
                    className="headers-columnheader"
                    aria-label={getDataGridColumnLabel(index + 1)}
                    style={{ height: config.columnHeaderHeight }}
                    data-testid={`headers-columnheader-${column.id}`}
                  >
                    {getDataGridColumnLabel(index + 1)}
                    <GridColumnResizeHandle
                      className="headers-column-resize"
                      aria-label={`Resize column ${getDataGridColumnLabel(index + 1)}`}
                    />
                  </GridSelectableColumnHeader>
                ))}
              </GridHeaderRow>
            </GridHeader>
          ) : null}
          <GridBody as="tbody">
            {rows.map((row, rowIndex) => (
              <HeaderedRow
                key={row.id}
                instance={grid}
                row={row}
                rowIndex={rowIndex + (showColumnHeaders ? 2 : 1)}
                showRowHeaders={showRowHeaders}
              />
            ))}
          </GridBody>
        </Grid>
      </div>
      <p className="eco-hint">
        Column headers stay at the top and row headers stay at the left while the table scrolls.
        Resize handles remain available inside the headers.
      </p>
    </ExampleFrame>
  );
}
