# Data Grid

> **English** · [Tiếng Việt](https://github.com/zealakit/data-grid/blob/main/README_VI.md) · [中文](https://github.com/zealakit/data-grid/blob/main/README_CN.md)

A small, headless data grid for React. **You render the table** — markup, styles, editors and
scroll container are yours. The library owns the behaviour: state, keyboard, editing,
selection, clipboard and history.

```tsx
import {
  createDataGrid,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/data-grid-react";

const grid = createDataGrid({ rows, columns, getRowId: (row) => row.id });

function Cell({ rowId, columnId }) {
  const { cellProps } = useDataGridCell(grid, { rowId, columnId });
  return <td {...cellProps}>{/* your content */}</td>;
}
```

## Why this one

- **Stable identity.** Cells are `{ rowId, columnId }`, never array indexes, so filtering,
  sorting, and virtualization keep selection and editing on the right cell.
- **One state machine.** One active cell, one selection, one editing session per grid. No
  duplicate state to sync.
- **Explicit editing.** Validation runs before commit; drafts never touch your rows; nothing
  commits on blur or unmount.
- **Granular updates.** Per-cell subscriptions: an edit rerenders that cell, not the grid.
- **Accessible by default.** `role="grid"`, roving tab index, real focus, ARIA props generated
  from the data you supply.
- **Headless.** No CSS, no table component, no editor library, no virtualizer dependency.

## Packages

| Package                      | Status                       | What it is                                       |
| ---------------------------- | ---------------------------- | ------------------------------------------------ |
| `@zealakit/data-grid-react`  | Public beta (`1.0.0-beta.1`) | React adapter — the package you install          |
| `@zealakit/data-grid-core`   | Private                      | Framework-agnostic engine, bundled into adapters |
| `@zealakit/data-grid-vue`    | Planned                      | Vue adapter skeleton                             |
| `@zealakit/data-grid-svelte` | Planned                      | Svelte adapter skeleton                          |

## Install

```bash
pnpm add @zealakit/data-grid-react@beta react
```

React is a peer dependency (`^18 || ^19`). The core is bundled — do not install it separately.

## Documentation

| Guide                                                                                                                                                                | Language   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| [React guide & API](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md)                                                                        | English    |
| [Hướng dẫn React & API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_VI.md)                                                                 | Tiếng Việt |
| [React 使用指南与 API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_CN.md)                                                                  | 中文       |
| [Core internals (contributors)](https://github.com/zealakit/data-grid/blob/main/packages/core/README.md)                                                             | English    |
| [Contributing](https://github.com/zealakit/data-grid/blob/main/CONTRIBUTING.md) · [Benchmarks](https://github.com/zealakit/data-grid/blob/main/benchmarks/README.md) | English    |

Start with the React guide for a step-by-step tutorial, then use its API cheatsheet as a
reference. The core guide explains what happens under the hood and why.

## Status

Beta: the React API is feature-complete for editing, selection, clipboard and history, and is
verified with React 19 and 18 plus TypeScript 7 and 5.9. Nothing is published to `latest`; see
[release readiness](https://github.com/zealakit/data-grid/blob/main/RELEASE_READINESS.md). Fill handles, rich/Excel clipboard formats,
collaborative history, and Vue/Svelte adapters are not implemented.

## License

MIT
