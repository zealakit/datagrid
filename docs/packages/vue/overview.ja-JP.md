# @zealakit/datagrid-vue

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（Zealagrid）の Vue 3 アダプターです。共通のヘッドレスエンジン上に構築された Prebuilt `<DataGrid>`、合成可能な Base `<Grid*>` コンポーネント、およびリアクティブな Composition API composables を提供します。

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine
# Optional (recommended for form/cell validation):
npm install vee-validate
```

- **Peer dependencies:** `vue`（`^3.5.0`）、`@zealakit/ui-engine`（`^1.0.0-beta.3`）。
- `@zealakit/datagrid`、`@zealakit/ui-engine`、`vue` は peer dependencies として宣言されています。
- すべて `"@zealakit/datagrid-vue"` からインポートしてください（サブパスインポートはありません）。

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

`@zealakit/datagrid-vue` はセマンティックな `<div>` ARIA ロール（`[role="grid"]`、`[role="rowgroup"]`、`[role="row"]`、`[role="columnheader"]`、`[role="gridcell"]`）をレンダリングします。列をきれいに整列させるために CSS テーブルレイアウトを追加してください：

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

- **コンポーネント：** `DataGrid`、`Grid`、`GridHeader`、`GridHeaderRow`、`GridColumnHeader`、`GridBody`、`GridRow`、`GridCell`、`DataGridEditor`。
- **Composables：** `createDataGrid`、`useDataGridState`、`useDataGridCell`、`useDataGridSelection`、`useDataGridEditing`、`useDataGridRange`、`useDataGridHistory`、`useDataGridAnnouncements`。
- **外部 `instance` 編集時の注意：** `<DataGrid>` に `:instance="grid"` を渡す場合、編集可能なすべての列で `component` を指定する必要があります（例：VeeValidate の `useField` を使ったセルエディター）。`<DataGrid>` がデフォルトのテキストエディターを自動付与するのはマネージドモード時のみです。
- **履歴状態の構造：** `useDataGridHistory(grid)` は `{ state, undo, redo, clearHistory }` を返します。`history.state.value.canUndo` と `history.state.value.canRedo` を参照してください。
- **バリデーションのシグネチャ：** `validateEdit` は `{ row, cell, value, signal }` を受け取ります（`draftValue` ではなく `value` を使用してください）。
- **破棄処理：** `createDataGrid` で作成したインスタンスについては `onBeforeUnmount(() => grid.dispose())` を呼び出してください。

## Examples & AI Skill

- 実行可能な 3 タブショーケース（Prebuilt、Base + Composables、1,000 行以上ベンチマーク & VeeValidate）：[`examples/vue`](https://github.com/zealakit/datagrid/tree/main/examples/vue)（`pnpm dev:vue`）
- 完全な AI およびプロフェッショナル向けコントラクト：[`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md)

## License

MIT
