# Zealakit Data Grid (Zealagrid)

> **English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/README_VI.md) · [中文](https://github.com/zealakit/datagrid/blob/main/README_CN.md)

Zealakit Data Grid is a **headless-first** data grid for spreadsheet-like interactions:
selection, ranges, editing, keyboard navigation, clipboard, and undo/redo. Interaction logic is
owned by the grid; your data, markup, editors, and styling remain application-owned.

The React adapter exposes three API levels from one entry point, `@zealakit/datagrid-react`:

| API level               | Description                                                                  |
| ----------------------- | ---------------------------------------------------------------------------- |
| **Prebuilt Components** | Ready-to-use components with sensible defaults and convenient configuration. |
| **Base Components**     | Small, composable headless components for custom interfaces.                 |
| **Hooks & Functions**   | Low-level APIs for direct control over grid behavior and state.              |

All three levels share the same grid instance and engine. Every public API and public type is
exported from the package root; no subpath imports are required or supported.

## Quick start

```bash
npm install @zealakit/datagrid-react @zealakit/ui-engine
```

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

Editing is enabled automatically when at least one column is editable and a writer such as
`onCellChange` is provided. See the [Prebuilt Components guide](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md)
for column types, custom cells, editors, features, and lifecycle details.

## Key concepts

- **Cells have stable identity.** A cell is `{ rowId, columnId }`, derived from `getRowId` and
  column IDs, never an array index.
- **One grid instance.** At most one active cell, selected cell, range, and editing session exist
  per instance. The same instance can be shared by Prebuilt, Base, and hook-driven UI.
- **Drafts are not data.** Editing keeps an initial value and a draft. Application rows change
  only when your commit callback accepts the value.
- **Editing is explicit.** Validation runs before commit. The grid does not commit on blur,
  unmount, or scroll.
- **The application owns data concerns.** Fetching, sorting, filtering, pagination, persistence,
  and virtualization remain application responsibilities.
- **Usage is progressive.** Start with `DataGrid`; replace parts with Base Components or consume
  the same instance through Hooks & Functions when you need more control.

## Documentation

React package markdown sources:

- [Introduction and installation](https://github.com/zealakit/datagrid/blob/main/packages/react/README.md)
- [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md)
- [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md)
- [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md)
- [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md)
- [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)

Other resources:

- [Core engine internals](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md)
- [Contributing](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)
- [Benchmarks](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)
- Translations: [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/README_VI.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/README_CN.md)

## Scope and limitations

Current release scope:

- Adapters: `@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, and `@zealakit/datagrid-vanilla` with runnable `examples/{vanilla,react,vue,svelte,nextjs}`.
- Modular row/column pipeline (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`), server block cache (`data-source`), built-in Fenwick virtualization (`useDataGridVirtualizer` and Prebuilt auto-virtualization above 1,000 rows), TSV & HTML `<table>` clipboard, fill handle, and CSV/layout serialization are included.
- No built-in XLSX binary writer (apps own XLSX via `getDataGridExportMatrix`), no rich/Excel-only binary/XML clipboard formats, and no multi-range selection.
- No collaborative editing, persistent history, or time-travel history (in-memory undo/redo only).
- Frozen layout and announcements are opt-in hooks, not mandatory behavior.
- Manual screen-reader and hydration matrices are not complete for this release.

See the [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) for public APIs and
the scope and limitations above.

## License

MIT
