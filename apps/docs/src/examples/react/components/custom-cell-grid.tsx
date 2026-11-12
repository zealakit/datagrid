import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type {
  DataGridCellChange,
  DataGridColumnEditorProps,
  DataGridColumns,
} from "@zealakit/datagrid-react";
import { EmptyCell, StatusBadge } from "./cell-renderers";
import { TextFieldEditor } from "./text-field-editor";
import { applyEmployeeChange, EMPLOYEES, STATUSES } from "../../../mock-data/employees";
import type { Employee } from "../../../mock-data/employees";

function NameEditor(props: DataGridColumnEditorProps<Employee, string>) {
  return <TextFieldEditor {...props} label="name" />;
}

const columns = [
  {
    id: "name",
    header: "Name",
    accessorKey: "name",
    type: "text",
    editable: true,
    editor: NameEditor,
    validate: ({ value }) => (String(value ?? "").trim() ? true : "Name is required"),
    width: 190,
  },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: STATUSES,
    editable: true,
    cell: ({ value }) => (value ? <StatusBadge status={String(value)} /> : <EmptyCell />),
    width: 150,
  },
] satisfies DataGridColumns<Employee>;

export function CustomCellGrid() {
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
        features={{ selection: "cell", editing: true }}
        onCellChange={applyChange}
        aria-label="Employees"
      />
    </div>
  );
}
