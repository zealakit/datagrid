import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text" },
] satisfies DataGridColumns<Person>;

export function FirstGridDemo() {
  const [rows, setRows] = useState<Person[]>([
    { id: 1, name: "Ada", role: "Engineer" },
    { id: 2, name: "Grace", role: "Admiral" },
  ]);

  const onCellChange = (change: DataGridCellChange<Person, number, string>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId ? { ...row, [change.column.id]: change.value } : row,
      ),
    );
  };

  return (
    <div className="demo-stack">
      <DataGrid
        className="demo-grid"
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        onCellChange={onCellChange}
        aria-label="People"
      />
    </div>
  );
}
