import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";
import { applyEmployeeChange, EMPLOYEES, ROLES } from "../../../mock-data/employees";
import type { Employee } from "../../../mock-data/employees";

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true, width: 180 },
  {
    id: "role",
    header: "Role",
    accessorKey: "role",
    type: "select",
    options: ROLES,
    editable: true,
    width: 170,
  },
  { id: "department", header: "Department", accessorKey: "department", type: "text", width: 160 },
] satisfies DataGridColumns<Employee>;

export function BasicDataGrid() {
  const [rows, setRows] = useState<readonly Employee[]>(EMPLOYEES);

  const applyChange = (change: DataGridCellChange<Employee, number, string>) => {
    setRows((current) => applyEmployeeChange(current, change));
  };

  return (
    <div className="demo-stack">
      <DataGrid
        className="demo-grid"
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        defaultActiveCell="first"
        features={{ selection: "range", editing: true }}
        onCellChange={applyChange}
        aria-label="Employees"
      />
    </div>
  );
}
