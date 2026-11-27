# `@zealakit/datagrid-react`

Headless-first React adapter for Zealagrid (`@zealakit/datagrid-react`).

## Install

```bash
pnpm add @zealakit/datagrid-react react react-dom
```

## Quick Start (`<DataGrid>`)

```tsx
import { DataGrid } from "@zealakit/datagrid-react";

export function PeopleGrid({ rows }: { rows: { id: string; name: string }[] }) {
  return (
    <DataGrid
      rows={rows}
      getRowId={(row) => row.id}
      columns={[{ id: "name", header: "Name", getValue: (row) => row.name, editable: true }]}
      aria-label="People"
    />
  );
}
```

## Composable Tiers

- **Hooks:** `createDataGrid`, `useDataGridView`, `useDataGridContainer`, `useDataGridCell`, `useDataGridEditing`, `useDataGridRange`, `useDataGridSelection`, `useDataGridClipboard`, `useDataGridHistory`, `useDataGridExport`, `useDataGridAnnouncements`.
- **Base Components:** `<Grid>`, `<GridHeader>`, `<GridHeaderRow>`, `<GridBody>`, `<GridRow>`, `<GridCell>`, `<GridColumnHeader>`, `<GridSelectableColumnHeader>`, `<GridRowHeader>`, `<GridCornerHeader>`, `<GridColumnResizeHandle>`, `<GridRowResizeHandle>`, `<DataGridEditor>`.
- **Prebuilt:** `<DataGrid>` for turn-key rendering and editing.
