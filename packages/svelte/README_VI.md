# @zealakit/datagrid-svelte

> [English](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_CN.md)

Adapter Svelte 5 cho Zealakit Data Grid (Zealagrid), cung cấp store reader dựa trên rune, action, Base Component và Prebuilt `<DataGrid>`.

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
