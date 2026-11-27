# `@zealakit/datagrid-vue`

Headless-first Vue 3 adapter for Zealagrid (`@zealakit/datagrid-vue`).

## Install

```bash
pnpm add @zealakit/datagrid-vue vue
```

## Quick Start (`<DataGrid>`)

```ts
import { defineComponent, h } from "vue";
import { DataGrid } from "@zealakit/datagrid-vue";

export default defineComponent({
  setup() {
    const rows = [{ id: "1", name: "Ada" }];
    return () =>
      h(DataGrid, {
        rows,
        getRowId: (row: { id: string }) => row.id,
        columns: [{ id: "name", header: "Name", getValue: (row: { name: string }) => row.name, editable: true }],
        ariaLabel: "People",
      });
  },
});
```

## Composable Tiers

- **Composables:** `createDataGrid`, `useDataGridView`, `useDataGridContainer`, `useDataGridCell`, `useDataGridEditing`, `useDataGridRange`, `useDataGridSelection`, `useDataGridClipboard`, `useDataGridHistory`, `useDataGridExport`, `useDataGridAnnouncements`.
- **Base Components:** `Grid`, `GridHeader`, `GridHeaderRow`, `GridBody`, `GridRow`, `GridCell`, `GridColumnHeader`, `GridSelectableColumnHeader`, `GridRowHeader`, `GridCornerHeader`, `GridColumnResizeHandle`, `GridRowResizeHandle`, `DataGridEditor`.
- **Prebuilt:** `DataGrid`.
