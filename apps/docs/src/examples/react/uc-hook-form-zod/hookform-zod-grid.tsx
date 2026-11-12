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
} from "@zealakit/datagrid-react";
import type { DataGridColumn } from "@zealakit/datagrid-react";
import { StatusBadge } from "../components/cell-renderers";
import { HookFormCellEditor } from "./components/hook-form-cell-editor";
import { EMPLOYEES } from "../../../mock-data/employees";
import type { Employee } from "../../../mock-data/employees";

/** Isolated copies so this demo can mutate rows without touching other examples. */
const members: Employee[] = EMPLOYEES.map((employee) => ({
  ...employee,
  skills: [...employee.skills],
}));

const columns: readonly DataGridColumn<Employee, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: HookFormCellEditor },
  { id: "email", getValue: (row) => row.email, component: HookFormCellEditor },
  { id: "role", getValue: (row) => row.role, component: HookFormCellEditor },
  { id: "status", getValue: (row) => row.status },
];

const grid = createDataGrid<Employee, number, string>({
  rows: members,
  columns,
  getRowId: (row) => row.id,
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
  commitCellChanges: (changes) => {
    for (const change of changes) {
      (change.row as unknown as Record<string, unknown>)[String(change.column.id)] =
        change.value === null ? "" : change.value;
    }
  },
});

grid.selectCell({ rowId: members[0]?.id ?? 1, columnId: "name" });

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function renderCell(member: Employee, columnId: string, value: unknown) {
  if (columnId === "name") {
    return (
      <span className="rhf-user">
        <span className="rhf-avatar" aria-hidden="true">
          {initials(member.name)}
        </span>
        <span className="rhf-name">{String(value)}</span>
      </span>
    );
  }

  if (columnId === "email") {
    return <span className="rhf-email">{String(value)}</span>;
  }

  if (columnId === "role") {
    return <span className="demo-badge demo-badge--role">{String(value)}</span>;
  }

  return <StatusBadge status={String(value)} />;
}

export function HookFormZodGrid() {
  return (
    <div className="rhf-card">
      <div className="rhf-card__head">
        <div>
          <p className="rhf-card__title">Team members</p>
          <p className="rhf-card__description">
            Custom Base Components with React Hook Form and Zod validation.
          </p>
        </div>
        <span className="rhf-badge">{members.length} members</span>
      </div>
      <div className="rhf-table-wrap">
        <Grid
          instance={grid}
          as="table"
          className="rhf-table"
          rowCount={members.length + 1}
          columnCount={columns.length}
          aria-label="Team members"
        >
          <GridHeader as="thead">
            <GridHeaderRow as="tr" rowIndex={1}>
              {columns.map((column, index) => (
                <GridColumnHeader
                  key={column.id}
                  as="th"
                  columnId={column.id}
                  columnIndex={index + 1}
                  scope="col"
                  className="rhf-th"
                >
                  {String(column.id).charAt(0).toUpperCase() + String(column.id).slice(1)}
                </GridColumnHeader>
              ))}
            </GridHeaderRow>
          </GridHeader>
          <GridBody as="tbody">
            {members.map((member, rowIndex) => (
              <GridRow
                key={member.id}
                as="tr"
                rowId={member.id}
                rowIndex={rowIndex + 2}
                className="rhf-row"
              >
                {columns.map((column, columnIndex) => (
                  <GridCell
                    key={column.id}
                    as="td"
                    columnId={column.id}
                    columnIndex={columnIndex + 1}
                    className="rhf-td"
                  >
                    {({ value, editing }) =>
                      editing ? <GridEditor /> : renderCell(member, String(column.id), value)
                    }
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
