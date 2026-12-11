# @zealakit/datagrid-svelte

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Adaptateur Svelte 5 pour Zealakit Data Grid (Zealagrid) : composant préconstruit `<DataGrid>`, composants de base composables `<Grid*>` et lecteurs réactifs basés sur les runes Svelte 5 construits sur le moteur headless partagé.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

- **Peer dependencies :** `svelte` (`^5.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.2`).
- `@zealakit/datagrid`, `@zealakit/ui-engine` et `svelte` sont déclarés en tant que peer dependencies.
- Importez tout depuis `"@zealakit/datagrid-svelte"` (aucun import de sous-chemin).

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

`@zealakit/datagrid-svelte` génère des éléments `<div>` sémantiques dotés de rôles ARIA (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). Appliquez-leur une mise en page de tableau CSS :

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

- **Composants :** `DataGrid`, `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridBody`, `GridRow`, `GridCell`, `DataGridEditor`.
- **Lecteurs Svelte 5 :** `createDataGrid`, `dataGridState`, `dataGridCell`, `dataGridSelection`, `dataGridEditing`, `dataGridRange`, `dataGridHistory`.
- **Structure du lecteur d'historique :** `dataGridHistory(grid)` renvoie `{ state, undo, redo, clearHistory }` — lisez `history.state.current.canUndo` et `history.state.current.canRedo` (et non `history.current`).
- **Synchronisation réactive de `$state` :** passez un tableau initial simple à `createDataGrid({ rows: initialRows })` et synchronisez les mises à jour réactives via `$effect(() => { grid.updateView({ rows }); })` afin d'éviter les avertissements `state_referenced_locally` de Svelte 5.
- **Libération des ressources :** appelez `onDestroy(() => grid.dispose())` pour les instances créées avec `createDataGrid`.

## Examples & AI Skill

- Vitrine exécutable à 3 onglets (Prebuilt, Base + Runes, benchmark 1 000+ lignes) : [`examples/svelte`](https://github.com/zealakit/datagrid/tree/main/examples/svelte) (`pnpm dev:svelte`)
- Contrat complet pour l'IA et les développeurs : [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md)

## License

MIT
