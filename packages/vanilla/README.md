# @zealakit/datagrid-vanilla

> [English](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README_VI.md) | [中文](https://github.com/zealakit/datagrid/blob/main/packages/vanilla/README_CN.md)

Framework-free Vanilla DOM adapter for Zealakit Data Grid (Zealagrid), sharing the exact same runtime and accessibility model as React, Vue, and Svelte.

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
