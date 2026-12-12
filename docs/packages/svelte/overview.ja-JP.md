# @zealakit/datagrid-svelte

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（Zealagrid）の Svelte 5 アダプター：共通ヘッドレスエンジン上に構築されたビルド済み `<DataGrid>`、組み合わせ可能なベース `<Grid*>` コンポーネント、および Svelte 5 runes ベースのリアクティブリーダーを提供します。

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

- **Peer dependencies:** `svelte`（`^5.0.0`）、`@zealakit/ui-engine`（`^1.0.0-beta.3`）。
- `@zealakit/datagrid`、`@zealakit/ui-engine`、`svelte` は peer dependencies として宣言されています。
- すべて `"@zealakit/datagrid-svelte"` からインポートしてください（サブパスインポートはありません）。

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

`@zealakit/datagrid-svelte` はセマンティックな `<div>` ARIA ロール（`[role="grid"]`、`[role="rowgroup"]`、`[role="row"]`、`[role="columnheader"]`、`[role="gridcell"]`）をレンダリングします。CSS テーブルレイアウトでスタイルを適用してください：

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

- **コンポーネント：** `DataGrid`、`Grid`、`GridHeader`、`GridHeaderRow`、`GridColumnHeader`、`GridBody`、`GridRow`、`GridCell`、`DataGridEditor`。
- **Svelte 5 リーダー：** `createDataGrid`、`dataGridState`、`dataGridCell`、`dataGridSelection`、`dataGridEditing`、`dataGridRange`、`dataGridHistory`。
- **履歴リーダーの形状：** `dataGridHistory(grid)` は `{ state, undo, redo, clearHistory }` を返します。`history.current` ではなく `history.state.current.canUndo` と `history.state.current.canRedo` を参照してください。
- **リアクティブ `$state` の同期：** Svelte 5 の `state_referenced_locally` 警告を避けるため、`createDataGrid({ rows: initialRows })` にはプレーンな初期配列を渡し、`$effect(() => { grid.updateView({ rows }); })` でリアクティブな更新を同期してください。
- **破棄処理：** `createDataGrid` で作成したインスタンスには `onDestroy(() => grid.dispose())` を呼び出してください。

## Examples & AI Skill

- 実行可能な 3 タブショーケース（Prebuilt、Base + Runes、1,000+ 行ベンチマーク）：[`examples/svelte`](https://github.com/zealakit/datagrid/tree/main/examples/svelte)（`pnpm dev:svelte`）
- AI およびプロフェッショナル向けの完全なコントラクト：[`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md)

## License

MIT
