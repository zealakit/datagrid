# @zealakit/datagrid-svelte

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Adaptador de Svelte 5 para Zealakit Data Grid (Zealagrid): `<DataGrid>` preconstruido, componentes base `<Grid*>` componibles y lectores reactivos respaldados por runes sobre el motor headless compartido.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

- **Peer dependencies:** `svelte` (`^5.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.2`).
- `@zealakit/datagrid`, `@zealakit/ui-engine` y `svelte` están declarados como peer dependencies.
- Importa todo desde `"@zealakit/datagrid-svelte"` (sin importaciones de subrutas).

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

`@zealakit/datagrid-svelte` renderiza elementos `<div>` semánticos con roles ARIA (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Estilízalos con disposición de tabla CSS:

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

- **Componentes:** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Lectores de Svelte 5:** `createDataGrid`, `dataGridState`, `dataGridCell`, `dataGridSelection`, `dataGridEditing`, `dataGridRange`, `dataGridHistory`.
- **Estructura del lector de historial:** `dataGridHistory(grid)` devuelve `{ state, undo, redo, clearHistory }` — lee `history.state.current.canUndo` y `history.state.current.canRedo` (no `history.current`).
- **Sincronización reactiva de `$state`:** pasa un array inicial plano a `createDataGrid({ rows: initialRows })` y sincroniza las actualizaciones reactivas mediante `$effect(() => { grid.updateView({ rows }); })` para evitar advertencias `state_referenced_locally` de Svelte 5.
- **Liberación de recursos:** llama a `onDestroy(() => grid.dispose())` para las instancias que crees con `createDataGrid`.

## Examples & AI Skill

- Demostración ejecutable de 3 pestañas (Prebuilt, Base + Runes, benchmark de 1,000+ filas): [`examples/svelte`](https://github.com/zealakit/datagrid/tree/main/examples/svelte) (`pnpm dev:svelte`)
- Contrato completo para IA y profesionales: [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md)

## License

MIT
