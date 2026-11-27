# @zealakit/datagrid-svelte

> [English](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_VI.md) · **中文**

Zealakit Data Grid (Zealagrid) 的 Svelte 5 适配器，提供基于 Runes 的状态读取器、Actions、可组合基础组件以及预构建 `<DataGrid>`。

## Install

```bash
pnpm add @zealakit/datagrid-svelte svelte
```

## Usage

```svelte
<script lang="ts">
  import { DataGrid } from "@zealakit/datagrid-svelte";
  const rows = [{ id: 1, name: "Ada" }];
</script>

<DataGrid
  {rows}
  getRowId={(row) => row.id}
  columns={[{ id: "name", header: "Name", getValue: (row) => row.name, editable: true }]}
  ariaLabel="People"
/>
```

## License

[MIT](https://github.com/zealakit/datagrid/blob/main/LICENSE)
