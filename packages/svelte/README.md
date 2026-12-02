# `@zealakit/datagrid-svelte`

> **English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_VI.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_CN.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Svelte 5 adapter for Zealakit Data Grid (Zealagrid): Prebuilt `<DataGrid>`, composable Base `<Grid*>` components, and reactive rune-backed readers built on the shared headless engine.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

- **Peer dependencies:** `svelte` (`^5.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.1`).
- `@zealakit/datagrid`, `@zealakit/ui-engine`, and `svelte` are declared as peer dependencies.
- Import everything from `"@zealakit/datagrid-svelte"` (no subpath imports).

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

  const columns: DataGridColumn<Row>[] = [
    { id: "name", header: "Name", accessorKey: "name", editable: true },
    { id: "amount", header: "Amount", accessorKey: "amount", editable: true },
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

`@zealakit/datagrid-svelte` renders semantic `<div>` ARIA roles (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Style them with CSS table layout:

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

- **Components:** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Svelte 5 Readers:** `createDataGrid`, `dataGridState`, `dataGridCell`, `dataGridSelection`, `dataGridEditing`, `dataGridRange`, `dataGridHistory`.
- **History reader shape:** `dataGridHistory(grid)` returns `{ state, undo, redo, clearHistory }` — read `history.state.current.canUndo` and `history.state.current.canRedo` (not `history.current`).
- **Reactive `$state` sync:** Pass a plain initial array to `createDataGrid({ rows: initialRows })` and sync reactive updates via `$effect(() => { grid.updateView({ rows }); })` to avoid Svelte 5 `state_referenced_locally` warnings.
- **Disposing:** Call `onDestroy(() => grid.dispose())` for instances you create with `createDataGrid`.

## Examples & AI Skill

- Runnable 3-tab showcase (Prebuilt, Base + Runes, 1,000+ Row Benchmark): [`examples/svelte`](https://github.com/zealakit/datagrid/tree/main/examples/svelte) (`pnpm dev:svelte`)
- Complete AI & professional contract: [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md)

## License

MIT
