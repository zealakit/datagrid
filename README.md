# Zealakit Data Grid (Zealagrid)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

[English](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.vi-VN.md) · [中文](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md) · [Русский](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md) · [Español](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md) · [日本語](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md) · [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md) · [Français](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md) · [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md)

Headless-first, spreadsheet-capable data grid built around one framework-agnostic engine with keyboard navigation, selection, inline editing, clipboard, undo/redo history, fill handle, sorting, filtering, search, grouping, tree rows, pagination, virtualization, and CSV/layout export.

Status: **`1.0.0-beta.3` — beta pre-release; APIs may change until `1.0.0`.**

> **Note**
> `@zealakit/datagrid` and its framework adapters (`react`, `vue`, `svelte`, `vanilla`) ship zero required CSS themes and never mutate your `rows`. Install `@zealakit/datagrid` alongside your framework adapter and `@zealakit/ui-engine`.

## Highlights

- **Spreadsheet-capable engine**: Keyboard navigation, cell/range selection, inline editing with sync/async validation, TSV/HTML clipboard, undo/redo history, and fill handle.
- **Modular data pipeline**: Sorting, filtering, search, grouping, tree rows, pagination, Fenwick virtualization, server block cache (`dataSource`), column/row resizing, and CSV/layout export.
- **Three progressive API levels**: Prebuilt `<DataGrid>`, composable Base `<Grid*>` components, and reactive hooks/composables/runes/imperative bindings.

## Quick Install

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

## Packages

- [`@zealakit/datagrid`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) — Framework-agnostic headless data grid core engine.
- [`@zealakit/datagrid-react`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) — React 18 & 19 adapter (`<DataGrid>`, Base `<Grid*>` components, and hooks).
- [`@zealakit/datagrid-vue`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md) — Vue 3.5+ adapter (`<DataGrid>`, Base `<Grid*>` components, and composables).
- [`@zealakit/datagrid-svelte`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md) — Svelte 5 adapter (`<DataGrid>`, Base `<Grid*>` components, and runes).
- [`@zealakit/datagrid-vanilla`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.en-US.md) — Framework-free Vanilla DOM / TS adapter.
- [`@zealakit/datagrid-dom`](https://github.com/zealakit/datagrid/blob/main/docs/packages/dom/overview.en-US.md) — Internal shared DOM runtime (private, vendored into adapters).

## Specs & AI Skills

- [Technical Specs](https://github.com/zealakit/datagrid/blob/main/docs/specs/README.md) ([BRD](https://github.com/zealakit/datagrid/blob/main/docs/specs/brd/brd.en-US.md), [Spec](https://github.com/zealakit/datagrid/blob/main/docs/specs/spec/spec.en-US.md), [A11y Matrix](https://github.com/zealakit/datagrid/blob/main/docs/specs/a11y-matrix/a11y-matrix.en-US.md))
- AI Skills: [React](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) · [Vue](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) · [Svelte](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) · [Vanilla](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)

---

### 👉 [Read full documentation](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md)

---

## License

MIT. See [LICENSE](https://github.com/zealakit/datagrid/blob/main/LICENSE).
