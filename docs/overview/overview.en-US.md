# Zealakit Data Grid (Zealagrid)

[English](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid (**Zealagrid**) is a **headless-first, spreadsheet-capable** data grid built around one framework-agnostic engine. It gives you keyboard navigation, cell & range selection, inline editing with async validation, TSV/HTML clipboard, undo/redo history, fill handle, sorting, filtering, search, grouping, tree rows, pagination, virtualization, column/row resizing, and CSV/layout export — while keeping your data, markup, editors, and styling 100% application-owned.

Status: **`1.0.0-beta.4` — beta pre-release; APIs may change until `1.0.0`.**

> **Note**
> `@zealakit/datagrid` and its framework adapters (`react`, `vue`, `svelte`, `vanilla`) ship zero required CSS themes and never mutate your `rows`. Install `@zealakit/datagrid`, your framework adapter, and `@zealakit/ui-engine`.

## Packages (`v1.0.0-beta.4`)

Install `@zealakit/datagrid` for headless core usage, or install your framework adapter alongside `@zealakit/datagrid`, and `@zealakit/ui-engine` (used strictly for accessible live-region announcements and overlay/Escape stacking — zero styling):

| Package | Stack | Install | Guide & AI Skill |
| --- | --- | --- | --- |
| [`@zealakit/datagrid`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) | Headless Core (TS/JS) | `pnpm add @zealakit/datagrid` | [Core Guide](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) |
| [`@zealakit/datagrid-react`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) | React 18 & 19 | `pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine` | [React Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) |
| [`@zealakit/datagrid-vue`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md) | Vue 3.5+ | `pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine` | [Vue Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) |
| [`@zealakit/datagrid-svelte`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md) | Svelte 5 | `pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine` | [Svelte Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) |
| [`@zealakit/datagrid-vanilla`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.en-US.md) | Vanilla DOM / TS | `pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine` | [Vanilla Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md) |

## Three Progressive API Levels

Every framework adapter exposes the same three layers over one shared engine instance:

| API Level | Best For |
| --- | --- |
| **1. Prebuilt `<DataGrid>`** | Working grid in 60 seconds with sensible defaults and feature flags. |
| **2. Base `<Grid*>` Components** | Full control over markup, styling (Tailwind, shadcn/ui, CSS), and custom editors. |
| **3. Hooks / Composables / Runes / Imperative** | Direct reactive subscriptions, custom toolbars, and headless integration. |

## 60-Second Quick Start (React)

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

```tsx
import { useCallback, useMemo, useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const INITIAL_ROWS: Person[] = [
  { id: 1, name: "Ada Lovelace", role: "Engineer" },
  { id: 2, name: "Grace Hopper", role: "Admiral" },
];

const COLUMNS = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text", editable: true },
] satisfies DataGridColumns<Person>;

export function PeopleGrid() {
  const [rows, setRows] = useState(INITIAL_ROWS);
  const getRowId = useCallback((row: Person) => row.id, []);
  const features = useMemo(() => ({ editing: true, sorting: true, history: true }), []);

  const handleCellChange = useCallback((change: DataGridCellChange<Person, number, unknown>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId
          ? { ...row, [change.cell.columnId]: String(change.value ?? "") }
          : row,
      ),
    );
  }, []);

  return (
    <DataGrid
      rows={rows}
      columns={COLUMNS}
      getRowId={getRowId}
      onCellChange={handleCellChange}
      features={features}
      aria-label="People"
    />
  );
}
```

Looking for Vue, Svelte, or Vanilla DOM? Jump straight to [`docs/packages/vue/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md), [`docs/packages/svelte/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md), or [`docs/packages/vanilla/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.en-US.md).

## Key Concepts

- **Stable cell identity:** Every cell is `{ rowId, columnId }`, derived from `getRowId` and column IDs — never an array index.
- **One grid instance:** At most one active cell, selection range, and editing session exist per instance. Prebuilt, Base, and hook/composable UIs all share the same instance.
- **Drafts are not data:** Editing stores `initialValue` and `draftValue` inside the session. Your rows update only when `onCellChange` or `onCellsChange` commits.
- **Explicit editing:** Sync/async validation runs before commit (with `AbortSignal` cancellation). The grid never silently commits on blur, unmount, or scroll.
- **Application-owned data & styling:** The grid never mutates your rows and ships zero required CSS themes.
- **Built-in modular pipeline:** Opt into `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, `dataSource` server block cache, Fenwick `virtualization`, `clipboard`, `history`, `fillHandle`, and CSV/layout export as needed.

## Runnable Examples

Each example is a full 3-tab showcase (Prebuilt, Base + Custom Validation, and 1,000+ Row Benchmark):

```bash
pnpm install
pnpm dev:react    # examples/react   (React + React Hook Form + Zod)
pnpm dev:nextjs   # examples/nextjs  (Next.js App Router)
pnpm dev:vue      # examples/vue     (Vue 3 + VeeValidate)
pnpm dev:svelte   # examples/svelte  (Svelte 5 Runes)
pnpm dev:vanilla  # examples/vanilla (Framework-free DOM + Zod)
```

## Documentation & Specifications

### User & Framework Guides

- [React Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) · [Prebuilt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)
- [Vue Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.en-US.md)
- [Svelte Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.en-US.md)
- [Vanilla Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.en-US.md)

### AI Skills & Technical Specs

- Framework AI skills: [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) · [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) · [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) · [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)
- Architecture & product specs: [`docs/specs/brd/brd.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/brd/brd.en-US.md) · [`docs/specs/spec/spec.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/spec/spec.en-US.md) · [`docs/specs/a11y-matrix/a11y-matrix.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/a11y-matrix/a11y-matrix.en-US.md) · [`docs/packages/core/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md)
- Contributor & benchmark docs: [`CONTRIBUTING.md`](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md) · [`AGENTS.md`](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) · [`benchmarks/README.md`](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)

## Scope and Limitations

- **Included:** 4 public adapters (`react`, `vue`, `svelte`, `vanilla`), modular row/column pipeline (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`), server block cache (`dataSource`), built-in Fenwick virtualization (`useDataGridVirtualizer` and Prebuilt auto-virtualization above 1,000 rows), TSV & HTML `<table>` clipboard with formula guard, operation-based undo/redo, fill handle, column/row resizing, TanStack Table interop, and CSV/layout serialization.
- **Out of scope for `v1.0.0-beta.4`:** Built-in XLSX binary writer (apps own XLSX via `getDataGridExportMatrix`), multi-range selection, collaborative/persistent/time-travel history (in-memory undo/redo only), and combining `grouping` + `tree` simultaneously (`DG0011`).

## License

MIT
