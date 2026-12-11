# @zealakit/datagrid-svelte

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Svelte-5-Adapter für Zealakit Data Grid (Zealagrid): vorgefertigte `<DataGrid>`, zusammensetzbare Base-`<Grid*>`-Komponenten und reaktive, auf Svelte-5-Runes basierende Reader auf Basis der gemeinsamen Headless-Engine.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

- **Peer dependencies:** `svelte` (`^5.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.2`).
- `@zealakit/datagrid`, `@zealakit/ui-engine` und `svelte` sind als Peer-Dependencies deklariert.
- Importieren Sie alles aus `"@zealakit/datagrid-svelte"` (keine Subpath-Imports).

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

`@zealakit/datagrid-svelte` rendert semantische `<div>`-Elemente mit ARIA-Rollen (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Gestalten Sie sie mit einem CSS-Tabellenlayout:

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

- **Komponenten:** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Svelte-5-Reader:** `createDataGrid`, `dataGridState`, `dataGridCell`, `dataGridSelection`, `dataGridEditing`, `dataGridRange`, `dataGridHistory`.
- **Struktur des History-Readers:** `dataGridHistory(grid)` gibt `{ state, undo, redo, clearHistory }` zurück — lesen Sie `history.state.current.canUndo` und `history.state.current.canRedo` (nicht `history.current`).
- **Reaktive `$state`-Synchronisierung:** Übergeben Sie ein einfaches Initial-Array an `createDataGrid({ rows: initialRows })` und synchronisieren Sie reaktive Aktualisierungen über `$effect(() => { grid.updateView({ rows }); })`, um Svelte-5-Warnungen vom Typ `state_referenced_locally` zu vermeiden.
- **Ressourcenfreigabe:** Rufen Sie `onDestroy(() => grid.dispose())` für Instanzen auf, die Sie mit `createDataGrid` erstellen.

## Examples & AI Skill

- Ausführbares 3-Tab-Showcase (Prebuilt, Base + Runes, Benchmark mit 1.000+ Zeilen): [`examples/svelte`](https://github.com/zealakit/datagrid/tree/main/examples/svelte) (`pnpm dev:svelte`)
- Vollständiger KI- und Profi-Vertrag: [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md)

## License

MIT
