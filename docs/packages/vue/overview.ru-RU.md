# @zealakit/datagrid-vue

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Адаптер Vue 3 для Zealakit Data Grid (Zealagrid): готовый компонент `<DataGrid>`, компонуемые базовые компоненты `<Grid*>` и реактивные composables на основе Composition API поверх общего headless-движка.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine
# Optional (recommended for form/cell validation):
npm install vee-validate
```

- **Peer dependencies:** `vue` (`^3.5.0`), `@zealakit/ui-engine` (`^1.0.0-beta.3`).
- `@zealakit/datagrid`, `@zealakit/ui-engine` и `vue` объявлены как peer dependencies.
- Импортируйте все из `"@zealakit/datagrid-vue"` (импорты из подпутей не поддерживаются).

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

`@zealakit/datagrid-vue` рендерит семантические теги `<div>` с ARIA-ролями (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Добавьте табличную CSS-разметку для четкого выравнивания столбцов:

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

- **Компоненты:** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Composables:** `createDataGrid`, `useDataGridState`, `useDataGridCell`, `useDataGridSelection`, `useDataGridEditing`, `useDataGridRange`, `useDataGridHistory`, `useDataGridAnnouncements`.
- **Редактирование при внешнем `:instance="grid"`:** При передаче `:instance="grid"` в `<DataGrid>` каждый редактируемый столбец обязан указывать `component` (например, редактор ячейки с `useField` из VeeValidate). `<DataGrid>` автоматически подключает текстовый редактор по умолчанию только в управляемом режиме.
- **Структура состояния истории:** `useDataGridHistory(grid)` возвращает `{ state, undo, redo, clearHistory }` — читайте `history.state.value.canUndo` и `history.state.value.canRedo`.
- **Сигнатура валидации:** `validateEdit` получает `{ row, cell, value, signal }` (используйте `value`, а не `draftValue`).
- **Освобождение ресурсов:** Вызывайте `onBeforeUnmount(() => grid.dispose())` для экземпляров, созданных через `createDataGrid`.

## Examples & AI Skill

- Запускаемый пример с 3 вкладками (Prebuilt, Base + Composables, бенчмарк на 1 000+ строк и VeeValidate): [`examples/vue`](https://github.com/zealakit/datagrid/tree/main/examples/vue) (`pnpm dev:vue`)
- Полный контракт для AI и профессионалов: [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md)

## License

MIT
