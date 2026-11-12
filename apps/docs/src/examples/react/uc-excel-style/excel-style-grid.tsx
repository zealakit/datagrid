import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumns,
} from "@zealakit/datagrid-react";
import { BooleanCell, NumberCell, StatusBadge } from "../components/cell-renderers";
import { FormulaBar } from "./components/formula-bar";
import {
  applyEmployeeChange,
  applyEmployeeChanges,
  DEPARTMENTS,
  EMPLOYEES,
  ROLES,
  STATUSES,
} from "../../../mock-data/employees";
import type { Employee } from "../../../mock-data/employees";

const columns = [
  {
    id: "name",
    header: "A · Name",
    accessorKey: "name",
    type: "text",
    editable: true,
    width: 190,
  },
  {
    id: "department",
    header: "B · Department",
    accessorKey: "department",
    type: "select",
    options: DEPARTMENTS,
    editable: true,
    width: 170,
  },
  {
    id: "role",
    header: "C · Role",
    accessorKey: "role",
    type: "select",
    options: ROLES,
    editable: true,
    width: 170,
  },
  {
    id: "age",
    header: "D · Age",
    accessorKey: "age",
    type: "number",
    editable: true,
    width: 84,
    cellProps: { className: "excel-number" },
    cell: ({ value }) => <NumberCell value={value} />,
  },
  {
    id: "salary",
    header: "E · Salary",
    accessorKey: "salary",
    type: "number",
    editable: true,
    width: 130,
    cellProps: { className: "excel-number" },
    formatValue: (value) => (value == null ? "—" : `$${Number(value).toLocaleString("en-US")}`),
  },
  {
    id: "status",
    header: "F · Status",
    accessorKey: "status",
    type: "select",
    options: STATUSES,
    editable: true,
    width: 140,
    cell: ({ value }) => (value ? <StatusBadge status={String(value)} /> : <span>—</span>),
  },
  {
    id: "active",
    header: "G · Active",
    accessorKey: "active",
    type: "boolean",
    editable: true,
    width: 120,
    cell: ({ value }) => <BooleanCell value={value === true} />,
  },
  {
    id: "joinDate",
    header: "H · Join date",
    accessorKey: "joinDate",
    type: "date",
    editable: true,
    width: 140,
    cellProps: { className: "excel-number" },
  },
] satisfies DataGridColumns<Employee>;

export function ExcelStyleGrid() {
  const [rows, setRows] = useState<readonly Employee[]>(EMPLOYEES);
  const [grid, setGrid] = useState<DataGridInstance<Employee, number, string> | null>(null);

  const applyCellChange = (change: DataGridCellChange<Employee, number, string>) => {
    setRows((current) => applyEmployeeChange(current, change));
  };

  const applyCellChanges = (changes: readonly DataGridCellChange<Employee, number, string>[]) => {
    setRows((current) => applyEmployeeChanges(current, changes));
  };

  return (
    <div className="demo-stack">
      <div className="excel-sheet">
        {grid ? <FormulaBar grid={grid} /> : <div className="excel-formula-bar" />}
        <DataGrid
          className="demo-grid excel-table"
          rows={rows}
          columns={columns}
          getRowId={(row) => row.id}
          defaultActiveCell="first"
          features={{
            selection: "range",
            editing: true,
            clipboard: true,
            history: { limit: 20 },
            columnResizing: true,
            rowHeaders: true,
            rowResizing: true,
          }}
          onCellChange={applyCellChange}
          onCellsChange={applyCellChanges}
          onGridReady={setGrid}
          aria-label="Employees spreadsheet"
        />
      </div>
    </div>
  );
}
