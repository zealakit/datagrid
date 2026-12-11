# @zealakit/datagrid-vue

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Vue 3 adapter for Zealakit Data Grid (Zealagrid): Prebuilt `<DataGrid>`, composable Base `<Grid*>` components, and reactive Composition API composables built on the shared headless engine.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine
# Optional (recommended for form/cell validation):
npm install vee-validate
```

- **Peer dependencies:** `vue` (`^3.5.0`), `@zealakit/ui-engine` (`^1.0.0-beta.2`).
- `@zealakit/datagrid`, `@zealakit/ui-engine`, and `vue` are declared as peer dependencies.
- Import everything from `"@zealakit/datagrid-vue"` (no subpath imports).

## Quick Start (Managed Mode)

```vue
<script setup lang="ts">
import { ref } from "vue";
import { DataGrid } from "@zealakit/datagrid-vue";
import type { DataGridColumn } from "@zealakit/datagrid-vue";

type Row = { id: string; name: string; amount: number };

const rows = ref<Row[]>([
  { id: "1", name: "Ada Lovelace", amount: 420 },
  { id: "2", name: "Grace Hopper", amount: 890 },
]);

const columns = [
  { id: "name", header: "Name", getValue: (r: Row) => r.name, editable: true },
  { id: "amount", header: "Amount", getValue: (r: Row) => r.amount, editable: true },
];

function handleCellChange(change: { cell: { rowId: string; columnId: string }; value: unknown }) {
  rows.value = rows.value.map((r) =>
    r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
  );
}
</script>

<template>
  <DataGrid
    :rows="rows"
    :columns="columns"
    :get-row-id="(r: Row) => r.id"
    :on-cell-change="handleCellChange"
    aria-label="Orders"
  />
</template>
```

## ARIA Grid Table CSS

`@zealakit/datagrid-vue` renders semantic `<div>` ARIA roles (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Add CSS table layout for clean column alignment:

```css
[role="grid"] {
  display: table;
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}
[role="grid"] > [role="rowgroup"]:first-child { display: table-header-group; }
[role="grid"] > [role="rowgroup"]:last-child { display: table-row-group; }
[role="row"] { display: table-row; }
[role="columnheader"], [role="gridcell"], [role="rowheader"] {
  display: table-cell;
  vertical-align: middle;
}
```

## Composables & Important Notes

- **Components:** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Composables:** `createDataGrid`, `useDataGridState`, `useDataGridCell`, `useDataGridSelection`, `useDataGridEditing`, `useDataGridRange`, `useDataGridHistory`, `useDataGridAnnouncements`.
- **External `instance` editing:** When passing `:instance="grid"` to `<DataGrid>`, every editable column must specify `component` (for example, a VeeValidate `useField` cell editor). `<DataGrid>` auto-attaches its default text editor only in managed mode.
- **History state shape:** `useDataGridHistory(grid)` returns `{ state, undo, redo, clearHistory }` — read `history.state.value.canUndo` and `history.state.value.canRedo`.
- **Validation signature:** `validateEdit` receives `{ row, cell, value, signal }` (use `value`, not `draftValue`).
- **Disposing:** Call `onBeforeUnmount(() => grid.dispose())` for instances you create with `createDataGrid`.

## Examples & AI Skill

- Runnable 3-tab showcase (Prebuilt, Base + Composables, 1,000+ Row Benchmark & VeeValidate): [`examples/vue`](https://github.com/zealakit/datagrid/tree/main/examples/vue) (`pnpm dev:vue`)
- Complete AI & professional contract: [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md)

## License

MIT
