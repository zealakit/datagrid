---

title: Getting started
description: Install @zealakit/datagrid-react and render your first editable grid.
---

## Install

```bash
npm install @zealakit/datagrid-react
```

Requirements:

- React `^18.0.0 || ^19.0.0`
- ESM-compatible bundler or Node runtime
- No runtime dependencies beyond React
- Core is bundled into the package; do not install `@zealakit/datagrid-core`

## First grid

```tsx
import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const initialRows: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text" },
] satisfies DataGridColumns<Person>;

export function PeopleGrid() {
  const [rows, setRows] = useState(initialRows);

  const handleCellChange = (change: DataGridCellChange<Person, number, string>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId ? { ...row, name: String(change.value) } : row,
      ),
    );
  };

  return (
    <DataGrid
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
      onCellChange={handleCellChange}
      aria-label="People"
    />
  );
}
```

Editing turns on automatically when at least one column is editable and a writer such as
`onCellChange` is provided.

## Next steps

- [Prebuilt Components](../guides/prebuilt-components/) — columns, editors, features, lifecycle
- [Base Components](../guides/base-components/) — compose your own table chrome
- [Hooks & Functions](../guides/hooks-and-functions/react/) — headless integration
- [Examples](../guides/examples/react/) — playground demos
- [API Reference](../reference/api-reference/) — public surface

## Key concepts

- **Stable cell identity.** A cell is `{ rowId, columnId }`, never an array index.
- **One grid instance.** At most one active cell, selected cell, range, and editing session.
- **Drafts are not data.** Rows change only when your commit callback accepts a value.
- **Editing is explicit.** No commit on blur, unmount, or scroll.
- **Your app owns data concerns.** Fetching, sorting, filtering, persistence, and styling stay
  outside the grid.
