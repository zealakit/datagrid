# `@zealakit/datagrid-vanilla`

Framework-agnostic imperative DOM adapter for Zealagrid (`@zealakit/datagrid-vanilla`).

## Install

```bash
pnpm add @zealakit/datagrid-vanilla
```

## Quick Start

```ts
import {
  attachDataGridCell,
  attachDataGridContainer,
  createDataGrid,
} from "@zealakit/datagrid-vanilla";

const grid = createDataGrid({
  rows: [{ id: "1", name: "Ada" }],
  getRowId: (row) => row.id,
  columns: [{ id: "name", getValue: (row) => row.name }],
});

const stopContainer = attachDataGridContainer(containerEl, { grid });
const stopCell = attachDataGridCell(cellEl, {
  grid,
  cell: { rowId: "1", columnId: "name" },
});
```

## Key Exports

- `createDataGrid`, `attachDataGridContainer`, `attachDataGridCell`, `attachDataGridEditor`, `announceDataGrid`.
- Shared headless utilities: `exportDataGridCsv`, `importDataGridCsv`, `getDataGridLayoutState`, `setDataGridLayoutState`, `resolveDataGridMessages`.
