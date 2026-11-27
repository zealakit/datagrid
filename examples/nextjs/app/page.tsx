"use client";

import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";

type Person = { readonly id: string; readonly name: string; readonly role: string };

export default function HomePage() {
  const [rows, setRows] = useState<readonly Person[]>([
    { id: "1", name: "Ada Lovelace", role: "Architect" },
    { id: "2", name: "Grace Hopper", role: "Compiler Lead" },
  ]);

  return (
    <main>
      <h1>Zealagrid Next.js Example</h1>
      <DataGrid
        rows={rows}
        getRowId={(row) => row.id}
        columns={[
          { id: "name", header: "Name", getValue: (row) => row.name, editable: true },
          { id: "role", header: "Role", getValue: (row) => row.role, editable: true },
        ]}
        onCellChange={(change) => {
          setRows((current) =>
            current.map((row) =>
              row.id === change.cell.rowId
                ? { ...row, [change.cell.columnId]: String(change.value) }
                : row,
            ),
          );
        }}
        aria-label="Team directory"
      />
    </main>
  );
}
