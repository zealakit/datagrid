# @zealakit/datagrid-vanilla

> [English](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README_CN.md)

Adapter Vanilla DOM không phụ thuộc framework cho Zealakit Data Grid (Zealagrid), dùng chung runtime và mô hình trợ năng như React, Vue và Svelte.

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
