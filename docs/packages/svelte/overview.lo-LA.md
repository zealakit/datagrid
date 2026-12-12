# @zealakit/datagrid-svelte

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Adapter Svelte 5 ສຳລັບ Zealakit Data Grid (Zealagrid): Prebuilt `<DataGrid>`, Base `<Grid*>` component ທີ່ປະກອບເຂົ້າກັນໄດ້ ແລະ reader ແບບ reactive ທີ່ຂັບເຄື່ອນດ້ວຍ Svelte 5 runes ບົນ engine headless ທີ່ໃຊ້ຮ່ວມກັນ.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

- **Peer dependencies:** `svelte` (`^5.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.3`).
- `@zealakit/datagrid`, `@zealakit/ui-engine`, ແລະ `svelte` ຖືກປະກາດເປັນ peer dependencies.
- ໃຫ້ import ທຸກຢ່າງຈາກ `"@zealakit/datagrid-svelte"` (ບໍ່ມີການ import ແບບ subpath).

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

`@zealakit/datagrid-svelte` ຈະ render `<div>` ທີ່ມີ ARIA roles (`[role="grid"]`, `[role="rowgroup"]`, `[role="row"]`, `[role="columnheader"]`, `[role="gridcell"]`). ໃຫ້ກຳນົດ style ດ້ວຍ CSS table layout:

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
- **ໂຄງສ້າງຂອງ history reader:** `dataGridHistory(grid)` ສົ່ງຄ່າ `{ state, undo, redo, clearHistory }` — ໃຫ້ອ່ານ `history.state.current.canUndo` ແລະ `history.state.current.canRedo` (ບໍ່ແມ່ນ `history.current`).
- **ການ sync `$state` ແບບ reactive:** ສົ່ງ array ເລີ່ມຕົ້ນທຳມະດາໃຫ້ `createDataGrid({ rows: initialRows })` ແລະ sync ການອັບເດດແບບ reactive ຜ່ານ `$effect(() => { grid.updateView({ rows }); })` ເພື່ອຫຼີກລ່ຽງຄຳເຕືອນ `state_referenced_locally` ຂອງ Svelte 5.
- **ການທຳລາຍ instance:** ເອີ້ນໃຊ້ `onDestroy(() => grid.dispose())` ສຳລັບ instance ທີ່ທ່ານສ້າງດ້ວຍ `createDataGrid`.

## Examples & AI Skill

- ຕົວຢ່າງ 3 ແທັບທີ່ສາມາດລັນໄດ້ (Prebuilt, Base + Runes, Benchmark 1,000+ ແຖວ): [`examples/svelte`](https://github.com/zealakit/datagrid/tree/main/examples/svelte) (`pnpm dev:svelte`)
- ຂໍ້ກຳນົດສຳລັບ AI ແລະ ມືອາຊີບສະບັບສົມບູນ: [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md)

## License

MIT
