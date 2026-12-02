# `@zealakit/datagrid-svelte`

> [English](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_VI.md) · **中文**

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（Zealagrid）的 Svelte 5 适配器：基于统一无头引擎提供预构建 `<DataGrid>`、可组合基础组件 `<Grid*>` 以及基于 Svelte 5 Runes 的响应式读取器。

## 安装

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine
```

- **Peer dependencies：** `svelte`（`^5.0.0`）、`@zealakit/ui-engine`（`^1.0.0-beta.1`）。
- `@zealakit/datagrid`、`@zealakit/ui-engine` 与 `svelte` 为 peer dependencies；`@zealakit/datagrid-dom` 已自动内置打包，请勿单独安装。
- 所有导出均来自 `"@zealakit/datagrid-svelte"`（不支持子路径导入）。

## 快速上手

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

## ARIA 网格表格布局 CSS

`@zealakit/datagrid-svelte` 渲染语义化 `<div>` ARIA 角色（`[role="grid"]`、`[role="rowgroup"]`、`[role="row"]`、`[role="columnheader"]`、`[role="gridcell"]`）。建议添加 CSS 表格布局以对齐列宽：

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

## Readers 与重要注意事项

- **组件：** `DataGrid`、`Grid`、`GridHeader`、`GridHeaderRow`、`GridColumnHeader`、`GridBody`、`GridRow`、`GridCell`、`DataGridEditor`。
- **Svelte 5 Readers：** `createDataGrid`、`dataGridState`、`dataGridCell`、`dataGridSelection`、`dataGridEditing`、`dataGridRange`、`dataGridHistory`。
- **历史读取器结构：** `dataGridHistory(grid)` 返回 `{ state, undo, redo, clearHistory }`，请读取 `history.state.current.canUndo` 与 `history.state.current.canRedo`（切勿读取 `history.current`）。
- **同步 `$state`：** 向 `createDataGrid({ rows: initialRows })` 传入普通初始数组，再通过 `$effect(() => { grid.updateView({ rows }); })` 同步响应式变更，避免触发 Svelte 5 的 `state_referenced_locally` 警告。
- **释放资源：** 对通过 `createDataGrid` 创建的实例，请在 `onDestroy(() => grid.dispose())` 中释放。

## 示例与 AI Skill

- 可运行三标签页示例（预构建、基础组件 + Runes、1,000+ 行基准）：[`examples/svelte`](https://github.com/zealakit/datagrid/tree/main/examples/svelte)（`pnpm dev:svelte`）
- 完整 AI 与专业契约：[`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md)

## 许可证

MIT
