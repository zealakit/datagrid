import {
  createDataGrid,
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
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
    { id: "department", getValue: (row) => row.department },
    { id: "salary", getValue: (row) => row.salary },
  ],
  getRowId: (row) => row.id,
  capabilities: { editable: false },
});

grid.selectCell({ rowId: 1, columnId: "name" });

function describeCell(cell: { readonly rowId: number; readonly columnId: string } | null): string {
  return cell ? `${cell.rowId} / ${cell.columnId}` : "none";
}

function SelectionSummary() {
  const { activeCell, selectedCell, range } = useDataGridSelection(grid);

  return (
    <dl className="demo-selection" aria-live="polite">
      <div>
        <dt>Active</dt>
        <dd>{describeCell(activeCell)}</dd>
      </div>
      <div>
        <dt>Selected</dt>
        <dd>{describeCell(selectedCell)}</dd>
      </div>
      <div>
        <dt>Range</dt>
        <dd>{range ? `${describeCell(range.anchor)} → ${describeCell(range.focus)}` : "none"}</dd>
      </div>
    </dl>
  );
}

export function SelectionGrid() {
  return (
    <div className="demo-stack">
      <SelectionSummary />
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
                    {String(column.getValue(row))}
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
