# Zealakit Data Grid

> **English** · [Tiếng Việt](https://github.com/zealakit/data-grid/blob/main/README_VI.md) · [中文](https://github.com/zealakit/data-grid/blob/main/README_CN.md)

Zealakit Data Grid is a **headless** data grid: spreadsheet behaviour — selection, editing, keyboard,
clipboard, undo — without owning your markup, CSS, or editor UI. One framework-agnostic engine,
plus a thin adapter per framework.

| You own                                                   | The library owns                                      |
| --------------------------------------------------------- | ----------------------------------------------------- |
| Markup (`<table>`, `<div>`, CSS) and the scroll container | Which cell is active, selected, or being edited       |
| Row data, storage, and saving                             | Keyboard navigation and focus movement                |
| Editor components (input, select, date picker…)           | Editing lifecycle: start → validate → commit / cancel |
| Visual feedback (status bars, toasts, highlights)         | Selection, ranges, clipboard plans, undo/redo stacks  |

## Concepts

- **Cells have identity.** A cell is `{ rowId, columnId }`, from your `getRowId` and column
  ids — never an array index. Rows can be filtered, sorted, or unmounted without losing
  selection or an open editor.
- **One state machine.** At most one active cell, one selected cell, one range, and one
  editing session per grid instance.
- **Drafts are not data.** Editing keeps an initial value plus a draft. Your rows change only
  when the application accepts a commit.
- **Explicit completion.** Validation runs before commit; nothing commits because a cell
  scrolled away or the editor lost focus.
- **Granular updates.** Subscriptions are per cell, so an edit rerenders a cell — not the grid.
- **Headless.** No table component, no bundled CSS, no editor library, no virtualizer
  dependency.

## Packages

| Package                     | Status      | What it is                                       |
| --------------------------- | ----------- | ------------------------------------------------ |
| `@zealakit/datagrid-core`   | Private     | Framework-agnostic engine, bundled into adapters |
| `@zealakit/datagrid-react`  | Public v1.0 | React adapter — install this in a React app      |
| `@zealakit/datagrid-vue`    | Planned     | Vue adapter                                      |
| `@zealakit/datagrid-svelte` | Planned     | Svelte adapter                                   |

An app installs one package: the adapter, which bundles the engine. React is a peer dependency
of the React adapter.

## Install and first grid

```bash
npm install @zealakit/datagrid-react
```

```tsx
import {
  createDataGrid,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/datagrid-react";

// One instance per screen, created outside render.
const grid = createDataGrid({ rows, columns, getRowId: (row) => row.id });

// Per cell: identity in, accessible props out.
const { cellProps } = useDataGridCell(grid, { rowId, columnId });

// On the grid container: keyboard navigation, editing and focus.
const onKeyDown = useDataGridKeyboard(grid);
const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount });
```

The snippet uses the React adapter because it is the first one implemented. Every adapter
exposes the same shape: create one instance, give each cell its identity, spread the props the
adapter returns, and render your own markup.

### Simple API (React)

The React adapter also provides a managed `DataGrid` for common cases. It composes the same
instance, Components API, editors, selection, clipboard, history, and sizing, with declarative
feature configuration:

```tsx
import { DataGrid } from "@zealakit/datagrid-react";

<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  features={{ selection: "range", clipboard: true, history: true, columnResizing: true }}
  onCellChange={saveCell}
  onCellsChange={saveBatch}
/>;
```

The Advanced API remains the full-control path. Cells, headers, rows, row headers, and editors
can also be customized through column render/prop hooks and grid-level row composition. See the
[React guide](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md#31-simple-api-managed-datagrid)
for column types, feature defaults, custom editors, rendering customization, validation, and
lifecycle details.

## Documentation

Each package README is the source of truth for that framework — install, tutorial, editor
contract, and API cheatsheet.

- **English** — [React guide and API](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md)
- **Tiếng Việt** — [Hướng dẫn React và API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_VI.md)
- **中文** — [React 使用指南与 API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_CN.md)
- **Contributors** — [Core internals](https://github.com/zealakit/data-grid/blob/main/packages/core/README.md), [contributing](https://github.com/zealakit/data-grid/blob/main/CONTRIBUTING.md), [benchmarks](https://github.com/zealakit/data-grid/blob/main/benchmarks/README.md)

## Status

Zealakit Data Grid v1.0: the React adapter covers editing, configurable single/double-click activation, selection, ranges, dynamic data views, capabilities
and read-only mode, clipboard with typed column codecs, an extensible right-click context menu, operation history, row/column sizing,
accessibility announcements, and frozen layout helpers. It is verified with React 19 and React
18 plus TypeScript 5.9. See [release readiness](https://github.com/zealakit/data-grid/blob/main/RELEASE_READINESS.md).
Fill handles, rich/Excel clipboard formats, collaborative/persistent history, sorting/filtering,
built-in virtualization, and the Vue/Svelte adapters are not implemented.

## License

MIT
