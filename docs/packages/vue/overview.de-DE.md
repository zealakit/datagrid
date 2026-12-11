# @zealakit/datagrid-vue

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Vue-3-Adapter für Zealakit Data Grid (Zealagrid): Vorgefertigtes `<DataGrid>`, zusammensetzbare Base-Komponenten `<Grid*>` und reaktive Composition-API-Composables auf Basis der gemeinsamen Headless-Engine.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine
# Optional (recommended for form/cell validation):
npm install vee-validate
```

- **Peer dependencies:** `vue` (`^3.5.0`), `@zealakit/ui-engine` (`^1.0.0-beta.2`).
- `@zealakit/datagrid`, `@zealakit/ui-engine` und `vue` sind als peer dependencies deklariert.
- Importieren Sie alles aus `"@zealakit/datagrid-vue"` (keine Subpfad-Importe).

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

`@zealakit/datagrid-vue` rendert semantische `<div>`-ARIA-Rollen (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Fügen Sie CSS-Tabellenlayout für eine saubere Spaltenausrichtung hinzu:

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

- **Komponenten:** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Composables:** `createDataGrid`, `useDataGridState`, `useDataGridCell`, `useDataGridSelection`, `useDataGridEditing`, `useDataGridRange`, `useDataGridHistory`, `useDataGridAnnouncements`.
- **Bearbeitung mit externer `instance`:** Wenn Sie `:instance="grid"` an `<DataGrid>` übergeben, muss jede bearbeitbare Spalte `component` angeben (z. B. einen VeeValidate-`useField`-Zelleditor). `<DataGrid>` hängt seinen Standard-Texteditor nur im verwalteten Modus automatisch an.
- **Form des Verlaufszustands:** `useDataGridHistory(grid)` gibt `{ state, undo, redo, clearHistory }` zurück — lesen Sie `history.state.value.canUndo` und `history.state.value.canRedo`.
- **Validierungssignatur:** `validateEdit` erhält `{ row, cell, value, signal }` (verwenden Sie `value`, nicht `draftValue`).
- **Bereinigung:** Rufen Sie `onBeforeUnmount(() => grid.dispose())` für Instanzen auf, die Sie mit `createDataGrid` erstellen.

## Examples & AI Skill

- Ausführbare 3-Tab-Demo (Prebuilt, Base + Composables, 1.000+ Zeilen Benchmark & VeeValidate): [`examples/vue`](https://github.com/zealakit/datagrid/tree/main/examples/vue) (`pnpm dev:vue`)
- Vollständiger KI- & Profi-Vertrag: [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md)

## License

MIT
