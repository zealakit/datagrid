# `@zealakit/datagrid-svelte`

Headless-first Svelte 5 adapter for Zealagrid (`@zealakit/datagrid-svelte`).

## Install

```bash
pnpm add @zealakit/datagrid-svelte svelte
```

## Quick Start (`<DataGrid>`)

```svelte
<script lang="ts">
  import { DataGrid } from "@zealakit/datagrid-svelte";
  const rows = [{ id: "1", name: "Ada" }];
</script>

<DataGrid
  {rows}
  getRowId={(row) => row.id}
  columns={[{ id: "name", header: "Name", getValue: (row) => row.name, editable: true }]}
  ariaLabel="People"
/>
```

## Composable Tiers

- **Store Readers:** `createDataGrid`, `dataGridView`, `dataGridState`, `dataGridRange`, `dataGridEditing`, `dataGridSelection`, `dataGridClipboard`, `dataGridHistory`, `dataGridExport`, `dataGridAnnouncements`.
- **Base Components:** `Grid`, `GridHeader`, `GridHeaderRow`, `GridBody`, `GridRow`, `GridCell`, `GridColumnHeader`, `GridSelectableColumnHeader`, `GridRowHeader`, `GridCornerHeader`, `GridColumnResizeHandle`, `GridRowResizeHandle`, `DataGridEditor`.
- **Prebuilt:** `DataGrid`.
