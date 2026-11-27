# @zealakit/datagrid-vanilla

> [English](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README_VI.md) · **中文**

面向 Zealakit Data Grid (Zealagrid) 的无框架原生 DOM 适配器，与 React、Vue 和 Svelte 共享完全一致的运行时与无障碍交互模型。

## Install

```bash
npm install @zealakit/datagrid-vanilla @zealakit/ui-engine
```

## Usage

```ts
import {
  attachDataGridCell,
  attachDataGridContainer,
  createDataGrid,
} from "@zealakit/datagrid-vanilla";

const grid = createDataGrid({
  rows: [{ id: 1, name: "Ada" }],
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

const cleanupContainer = attachDataGridContainer(gridEl, {
  grid,
  rowCount: 1,
  columnCount: 1,
});
```

## License

[MIT](https://github.com/zealakit/datagrid/blob/main/LICENSE)
