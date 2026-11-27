# @zealakit/datagrid-vue

> **English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/vue/README_VI.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/vue/README_CN.md)

Vue 3 adapter for Zealakit Data Grid (Zealagrid), exposing composables, Base Components, and Prebuilt `<DataGrid>` over `@zealakit/ui-engine`.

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
