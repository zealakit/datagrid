# @zealakit/datagrid-svelte

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Адаптер Svelte 5 для Zealakit Data Grid (Zealagrid): готовый компонент `<DataGrid>`, компонуемые базовые компоненты `<Grid*>` и реактивные ридеры на основе Svelte 5 runes, построенные на общем headless-движке.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

- **Peer dependencies:** `svelte` (`^5.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.2`).
- `@zealakit/datagrid`, `@zealakit/ui-engine` и `svelte` объявлены как peer dependencies.
- Импортируйте всё из `"@zealakit/datagrid-svelte"` (без subpath-импортов).

## Quick Start

```svelte
<script lang="ts">
  import { DataGrid } from "@zealakit/datagrid-svelte";
  import type { DataGridColumn } from "@zealakit/datagrid-svelte";

  type Row = { id: string; name: string; amount: number };

  let rows = $state<Row[]>([
    { id: "1", name: "Ada Lovelace", amount: 420 },
    { id: "2", name: "Grace Hopper", amount: 890 },
  ]);

  const columns = [
    { id: "name", header: "Name", getValue: (r: Row) => r.name, editable: true },
    { id: "amount", header: "Amount", getValue: (r: Row) => r.amount, editable: true },
  ];

  function handleCellChange(change: { cell: { rowId: string; columnId: string }; value: unknown }) {
    rows = rows.map((r) =>
      r.id === change.cell.rowId ? { ...r, [change.cell.columnId]: change.value } : r,
    );
  }
</script>

<DataGrid
  {rows}
  {columns}
  getRowId={(r) => r.id}
  onCellChange={handleCellChange}
  aria-label="Orders"
/>
```

## ARIA Grid Table CSS

`@zealakit/datagrid-svelte` рендерит семантические теги `<div>` с ARIA-ролями (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Задайте им табличную раскладку через CSS:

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

## Readers & Important Notes

- **Компоненты:** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Ридеры Svelte 5:** `createDataGrid`, `dataGridState`, `dataGridCell`, `dataGridSelection`, `dataGridEditing`, `dataGridRange`, `dataGridHistory`.
- **Структура ридера истории:** `dataGridHistory(grid)` возвращает `{ state, undo, redo, clearHistory }` — читайте `history.state.current.canUndo` и `history.state.current.canRedo` (а не `history.current`).
- **Синхронизация реактивного `$state`:** передавайте обычный начальный массив в `createDataGrid({ rows: initialRows })` и синхронизируйте обновления через `$effect(() => { grid.updateView({ rows }); })`, чтобы избежать предупреждений `state_referenced_locally` в Svelte 5.
- **Освобождение ресурсов:** вызывайте `onDestroy(() => grid.dispose())` для экземпляров, созданных через `createDataGrid`.

## Examples & AI Skill

- Запускаемое 3-вкладочное демо (Prebuilt, Base + Runes, бенчмарк на 1 000+ строк): [`examples/svelte`](https://github.com/zealakit/datagrid/tree/main/examples/svelte) (`pnpm dev:svelte`)
- Полный контракт для ИИ и разработчиков: [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md)

## License

MIT
