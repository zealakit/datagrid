# @zealakit/datagrid-vue

> [English](https://github.com/zealakit/datagrid/blob/main/packages/vue/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/vue/README_CN.md)

Adapter Vue 3 cho Zealakit Data Grid (Zealagrid), cung cấp composable, Base Component và Prebuilt `<DataGrid>` trên `@zealakit/ui-engine`.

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
