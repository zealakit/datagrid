# @zealakit/datagrid-svelte

> **English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_VI.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/svelte/README_CN.md)

Svelte 5 adapter for Zealakit Data Grid (Zealagrid), exposing rune store readers, actions, composable Base Components, and Prebuilt `<DataGrid>`.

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
