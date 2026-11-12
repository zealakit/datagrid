import {
  createDataGrid,
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
  useDataGridSelection,
} from "@zealakit/datagrid-react";
import { EMPLOYEES } from "../../../mock-data/employees";
import type { Employee } from "../../../mock-data/employees";

const grid = createDataGrid<Employee, number, string>({
  rows: EMPLOYEES,
  columns: [
    { id: "name", getValue: (row) => row.name },
    { id: "role", getValue: (row) => row.role },
    { id: "department", getValue: (row) => row.department },
  ],
  getRowId: (row) => row.id,
  capabilities: { editable: false },
});

grid.selectCell({ rowId: 1, columnId: "name" });

function ActiveCellLabel() {
  const { activeCell } = useDataGridSelection(grid);

  return (
    <p className="demo-status" aria-live="polite">
      Active cell:{" "}
      <strong>{activeCell ? `${activeCell.rowId} / ${activeCell.columnId}` : "none"}</strong>
    </p>
  );
}

export function BaseLayoutGrid() {
  return (
    <div className="demo-stack">
      <ActiveCellLabel />
      <div className="demo-table-scroll">
        <Grid
          instance={grid}
          as="table"
          className="demo-grid"
          rowCount={EMPLOYEES.length + 1}
          columnCount={grid.columns.length}
          aria-label="Employees"
        >
          <GridHeader as="thead">
            <GridHeaderRow as="tr" rowIndex={1}>
              {grid.columns.map((column, index) => (
                <GridColumnHeader
                  key={column.id}
                  as="th"
                  columnId={column.id}
                  columnIndex={index + 1}
                  scope="col"
                >
                  {String(column.id)}
                </GridColumnHeader>
              ))}
            </GridHeaderRow>
          </GridHeader>
          <GridBody as="tbody">
            {EMPLOYEES.map((row, rowIndex) => (
              <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
                {grid.columns.map((column, columnIndex) => (
                  <GridCell
                    key={column.id}
                    as="td"
                    columnId={column.id}
                    columnIndex={columnIndex + 1}
                  >
                    {({ value, editing }) => (editing ? <GridEditor /> : String(value))}
                  </GridCell>
                ))}
              </GridRow>
            ))}
          </GridBody>
        </Grid>
      </div>
    </div>
  );
}
