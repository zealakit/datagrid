import { useState } from "react";
import { createRoot } from "react-dom/client";
import { DataGrid } from "@zealakit/datagrid-react";

type Person = { readonly id: string; readonly name: string; readonly role: string };

function App() {
  const [rows, setRows] = useState<readonly Person[]>([
    { id: "1", name: "Ada Lovelace", role: "Architect" },
    { id: "2", name: "Grace Hopper", role: "Compiler Lead" },
  ]);

  return (
    <main>
      <h1>Zealagrid React Example</h1>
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

const mount = document.getElementById("root");
if (mount) createRoot(mount).render(<App />);
