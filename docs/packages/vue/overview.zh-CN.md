# @zealakit/datagrid-vue

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（Zealagrid）的 Vue 3 适配器：基于统一无头引擎提供预构建 `<DataGrid>`、可组合基础组件 `<Grid*>` 以及响应式 Composition API Composables。

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine
# Optional (recommended for form/cell validation):
npm install vee-validate
```

- **Peer dependencies：** `vue`（`^3.5.0`）、`@zealakit/ui-engine`（`^1.0.0-beta.3`）。
- `@zealakit/datagrid`、`@zealakit/ui-engine` 与 `vue` 为 peer dependencies；`@zealakit/datagrid-dom` 已自动内置打包，请勿单独安装。
- 所有导出均来自 `"@zealakit/datagrid-vue"`（不支持子路径导入）。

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

`@zealakit/datagrid-vue` 渲染语义化 `<div>` ARIA 角色（`[role="grid"]`、`[role="rowgroup"]`、`[role="row"]`、`[role="columnheader"]`、`[role="gridcell"]`）。建议添加 CSS 表格布局以对齐列宽：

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

- **组件：** `DataGrid`、`Grid`、`GridHeader`、`GridHeaderRow`、`GridColumnHeader`、`GridBody`、`GridRow`、`GridCell`、`DataGridEditor`。
- **Composables：** `createDataGrid`、`useDataGridState`、`useDataGridCell`、`useDataGridSelection`、`useDataGridEditing`、`useDataGridRange`、`useDataGridHistory`、`useDataGridAnnouncements`。
- **外部 `:instance="grid"` 编辑规则：** 向 `<DataGrid>` 传入外部实例时，每个可编辑列都**必须**指定 `component`（例如基于 VeeValidate `useField` 的单元格编辑器）。`<DataGrid>` 仅在托管模式下自动附加默认文本编辑器。
- **历史状态结构：** `useDataGridHistory(grid)` 返回 `{ state, undo, redo, clearHistory }`，请读取 `history.state.value.canUndo` 与 `history.state.value.canRedo`。
- **校验函数参数：** `validateEdit` 接收 `{ row, cell, value, signal }`（字段名是 `value`，不是 `draftValue`）。
- **释放资源：** 对通过 `createDataGrid` 创建的实例，请在 `onBeforeUnmount(() => grid.dispose())` 中释放。

## Examples & AI Skill

- 可运行三标签页示例（预构建、基础组件 + Composables、1,000+ 行基准与 VeeValidate）：[`examples/vue`](https://github.com/zealakit/datagrid/tree/main/examples/vue)（`pnpm dev:vue`）
- 完整 AI 与专业契约：[`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md)

## License

MIT
