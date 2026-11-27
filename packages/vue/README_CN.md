# @zealakit/datagrid-vue

> [English](https://github.com/zealakit/datagrid/blob/main/packages/vue/README.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/vue/README_VI.md) · **中文**

Zealakit Data Grid (Zealagrid) 的 Vue 3 适配器，基于 `@zealakit/ui-engine` 提供组合式函数、基础组件与预构建 `<DataGrid>`。

## Install

```bash
pnpm add @zealakit/datagrid-vue vue
```

## Usage

```ts
import { defineComponent, h } from "vue";
import { DataGrid } from "@zealakit/datagrid-vue";

export default defineComponent({
  setup() {
    const rows = [{ id: 1, name: "Ada" }];
    return () =>
      h(DataGrid, {
        rows,
        getRowId: (row: { id: number }) => row.id,
        columns: [{ id: "name", header: "Name", getValue: (row: { name: string }) => row.name, editable: true }],
        ariaLabel: "People",
      });
  },
});
```

## License

[MIT](https://github.com/zealakit/datagrid/blob/main/LICENSE)
