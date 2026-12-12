# @zealakit/datagrid-react

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

The React adapter for Zealakit Data Grid (Zealagrid). It provides spreadsheet-like interaction behavior — selection, ranges, editing, keyboard navigation, clipboard, and undo/redo — while leaving data, markup, editors, and visual styling to the application.

The core engine (`@zealakit/datagrid`) and `@zealakit/ui-engine` (used strictly for accessible live-region announcements and overlay/Escape stacking) are peer dependencies alongside React and React DOM. The shared DOM runtime (`@zealakit/datagrid-dom`) is private and bundled automatically into this adapter.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

Requirements:

- React and React DOM `^18.0.0 || ^19.0.0`
- `@zealakit/ui-engine` `^1.0.0-beta.3` (accessibility announcements & overlay layer)
- ESM-compatible bundler or Node runtime
- `@zealakit/datagrid`, `@zealakit/ui-engine`, `react`, and `react-dom` are declared as peer dependencies

## Three API levels

| API level | Best for |
| --- | --- |
| **Prebuilt Components** | Getting a working grid with minimal setup. |
| **Base Components** | Building custom grid layouts and behavior. |
| **Hooks & Functions** | Integrating grid behavior into custom components and application logic. |

All three levels use the same grid instance, Core engine, state, interaction handlers, and lifecycle. Moving from `DataGrid` to `Grid` or hooks does not change the underlying model.

```tsx
import {
  DataGrid,
  Grid,
  GridRow,
  GridCell,
  createDataGrid,
  useDataGridState,
} from "@zealakit/datagrid-react";
```

There are no supported subpath imports (`/hooks`, `/components`, `/prebuilt`, `/utils`). Every public API and public type is available from `@zealakit/datagrid-react`.

## Documentation

Start with Prebuilt Components. Move to Base Components or Hooks & Functions only when you need more control.

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — recommended starting point
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — compose custom grid UI
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — state, commands, and custom behavior
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — practical examples for each API level
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — instance methods, options, types, and keyboard map

Related:

- [Repository overview](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md)
- [Core engine internals](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md)
- [Contributing](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Rendering untrusted data

Cell values and headers are treated as untrusted. Built-in renderers and editors output them as text (React escapes text by default), and no grid component accepts `dangerouslySetInnerHTML` (it is omitted from every custom prop type). The adapter never builds `href`, `src`, `action` or `style` values from cell data.

Custom renderers (`cell`, `header`, editors) are your code, so keep it that way: render values as React children, validate any URL you build from data (allow `https:`/`mailto:` and reject `javascript:`), and never inject HTML from cell values.

Copied text can be pasted into spreadsheets, which may run cells that start with `=`, `+`, `-` or `@` as formulas. The Prebuilt `DataGrid` prefix-quotes such text by default (`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`); hooks and Base Components default to `off` (`createDataGrid({ formulaGuard })`). Numbers are never altered and the typed value survives an internal copy and paste. Validators and commit handlers receive an `AbortSignal` (`context.signal`) that aborts when the draft is superseded, the session ends or the grid is disposed, so network calls can be cancelled. Copy, cut and paste are bounded (100 000 cells by default) and report `too-large`.

## Quick tips for beginners & AI agents

- **Memoize `columns`, `features`, and callbacks** passed to `<DataGrid>` (or hoist constants outside your component) to avoid unnecessary instance churn.
- **Pass `onCellsChange`** whenever enabling `clipboard` (cut/paste), `history` (undo/redo), or `fillHandle`.
- **Fixed table layout for resizing:** Add `table-layout: fixed; width: 0; min-width: 100%;` to your grid `<table>` so column widths and resize handles work accurately.
- **Auto-virtualization** activates automatically when `rows.length > 1000`; pass `features.virtualization: { height: 480, overscan: 5 }` to enable virtualization on smaller datasets.
- **See the runnable 3-tab showcase** in [`examples/react`](https://github.com/zealakit/datagrid/tree/main/examples/react) (`pnpm dev:react`) and the full AI/pro contract in [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md).

## A note on data ownership

The grid never mutates your rows. Supply `rows` and `columns`, commit changes through `onCellChange`/`onCellsChange`, and update your own state. For advanced UI, create one instance with `createDataGrid` and pass it to Base Components or use it through hooks.

Built-in modules cover sorting, filtering, search, grouping, tree rows, pagination, Fenwick virtualization, column/row resizing, TSV/HTML clipboard, undo/redo history, fill handle, and CSV/layout serialization. See the [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) and [repository overview](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md#scope-and-limitations) for full scope and limitations.

## License

MIT
