# @zealakit/datagrid-react

> **English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/README_VI.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/README_CN.md)

The React adapter for Zealakit Data Grid (Zealagrid). It provides spreadsheet-like interaction behavior —
selection, ranges, editing, keyboard navigation, clipboard, and undo/redo — while leaving data,
markup, editors, and visual styling to the application.

The engine is framework-agnostic and is bundled into this package. React and React DOM are peer
dependencies; you install only `@zealakit/datagrid-react`.

## Installation

```bash
npm install @zealakit/datagrid-react @zealakit/ui-engine
```

Requirements:

- React and React DOM `^18.0.0 || ^19.0.0`
- ESM-compatible bundler or Node runtime
- No runtime dependencies beyond React and React DOM (used by the Prebuilt context-menu portal)
- Core is included in the package; do not install `@zealakit/datagrid-core`

## Three API levels

| API level               | Best for                                                                |
| ----------------------- | ----------------------------------------------------------------------- |
| **Prebuilt Components** | Getting a working grid with minimal setup.                              |
| **Base Components**     | Building custom grid layouts and behavior.                              |
| **Hooks & Functions**   | Integrating grid behavior into custom components and application logic. |

All three levels use the same grid instance, Core engine, state, interaction handlers, and
lifecycle. Moving from `DataGrid` to `Grid` or hooks does not change the underlying model.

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

There are no supported subpath imports (`/hooks`, `/components`, `/prebuilt`, `/utils`). Every
public API and public type is available from `@zealakit/datagrid-react`.

## Documentation

Start with Prebuilt Components. Move to Base Components or Hooks & Functions only when you need
more control.

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — recommended starting point
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — compose custom grid UI
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — state, commands, and custom behavior
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — practical examples for each API level
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — instance methods, options, types, and keyboard map

Related:

- [Repository overview](https://github.com/zealakit/datagrid/blob/main/README.md)
- [Core engine internals](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md)
- [Contributing](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Rendering untrusted data

Cell values and headers are treated as untrusted. Built-in renderers and editors output them as
text (React escapes text by default), and no grid component accepts `dangerouslySetInnerHTML`
(it is omitted from every custom prop type). The adapter never builds `href`, `src`, `action` or
`style` values from cell data.

Custom renderers (`cell`, `header`, editors) are your code, so keep it that way: render values as
React children, validate any URL you build from data (allow `https:`/`mailto:` and reject
`javascript:`), and never inject HTML from cell values.

Copied text can be pasted into spreadsheets, which may run cells that start with `=`, `+`, `-` or
`@` as formulas. The Prebuilt `DataGrid` prefix-quotes such text by default
(`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`); hooks and Base
Components default to `off` (`createDataGrid({ formulaGuard })`). Numbers are never altered and the
typed value survives an internal copy and paste. Validators and commit handlers receive an
`AbortSignal` (`context.signal`) that aborts when the draft is superseded, the session ends or the
grid is disposed, so network calls can be cancelled. Copy, cut and paste are bounded (100 000 cells
by default) and report `too-large`.

## A note on data ownership

The grid never mutates your rows. Supply `rows` and `columns`, commit changes through
`onCellChange`/`onCellsChange`, and update your own state. For advanced UI, create one instance
with `createDataGrid` and pass it to Base Components or use it through hooks.

Known limitations, including the absence of built-in sorting, filtering, pagination, and
virtualization, are documented in the [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md#limitations) and the
[repository README](https://github.com/zealakit/datagrid/blob/main/README.md#scope-and-limitations).

## License

MIT
