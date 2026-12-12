# Zealakit Data Grid (Zealagrid)

[English](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid (**Zealagrid**) ist ein **headless-first, tabellenkalkulationsfähiges** Data Grid rund um eine framework-unabhängige Engine. Es bietet Tastaturnavigation, Zell- und Bereichsauswahl, Inline-Bearbeitung mit asynchroner Validierung, TSV/HTML-Zwischenablage, Undo/Redo-Verlauf, Fill Handle, Sortierung, Filterung, Suche, Gruppierung, Baumzeilen, Paginierung, Virtualisierung, Spalten-/Zeilengrößenänderung sowie CSV/Layout-Export — während Daten, Markup, Editoren und Styling zu 100 % in der Hand der Anwendung bleiben.

Status: **`1.0.0-beta.4` — Beta-Vorabversion; APIs können sich bis `1.0.0` ändern.**

> **Note**
> `@zealakit/datagrid` und seine Framework-Adapter (`react`, `vue`, `svelte`, `vanilla`) liefern keine verpflichtenden CSS-Themes mit und mutieren niemals dein `rows`-Array. Installiere `@zealakit/datagrid`, deinen Framework-Adapter und `@zealakit/ui-engine`.

## Packages (`v1.0.0-beta.4`)

Installiere `@zealakit/datagrid` für reine Headless-Nutzung oder deinen Framework-Adapter zusammen mit `@zealakit/datagrid` und `@zealakit/ui-engine` (ausschließlich für barrierefreie Live-Region-Ansagen und Overlay-/Escape-Stacking — ohne Styling):

| Paket | Stack | Installation | Guide & AI Skill |
| --- | --- | --- | --- |
| [`@zealakit/datagrid`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md) | Headless Core (TS/JS) | `pnpm add @zealakit/datagrid` | [Core Guide](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md) |
| [`@zealakit/datagrid-react`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md) | React 18 & 19 | `pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine` | [React Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) |
| [`@zealakit/datagrid-vue`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.de-DE.md) | Vue 3.5+ | `pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine` | [Vue Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) |
| [`@zealakit/datagrid-svelte`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md) | Svelte 5 | `pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine` | [Svelte Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) |
| [`@zealakit/datagrid-vanilla`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.de-DE.md) | Vanilla DOM / TS | `pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine` | [Vanilla Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md) |

## Three Progressive API Levels

Jeder Framework-Adapter stellt dieselben drei Ebenen über einer gemeinsamen Engine-Instanz bereit:

| API-Ebene | Optimal für |
| --- | --- |
| **1. Prebuilt `<DataGrid>`** | Funktionsfähiges Grid in 60 Sekunden mit sinnvollen Standardwerten und Feature-Flags. |
| **2. Base `<Grid*>` Components** | Volle Kontrolle über Markup, Styling (Tailwind, shadcn/ui, CSS) und eigene Editoren. |
| **3. Hooks / Composables / Runes / Imperative** | Direkte reaktive Subscriptions, eigene Toolbars und Headless-Integration. |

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

Du nutzt Vue, Svelte oder Vanilla DOM? Sieh dir direkt [`docs/packages/vue/overview.de-DE.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.de-DE.md), [`docs/packages/svelte/overview.de-DE.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md) oder [`docs/packages/vanilla/overview.de-DE.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.de-DE.md) an.

## Key Concepts

- **Stabile Zell-Identität:** Jede Zelle ist `{ rowId, columnId }`, abgeleitet aus `getRowId` und Spalten-IDs — niemals ein Array-Index.
- **Eine Grid-Instanz:** Pro Instanz existieren höchstens eine aktive Zelle, ein Auswahlbereich und eine Bearbeitungssitzung. Prebuilt, Base und Hook-/Composable-UIs teilen sich dieselbe Instanz.
- **Entwürfe sind keine Daten:** Die Bearbeitung speichert `initialValue` und `draftValue` in der Sitzung. Deine Zeilen werden erst aktualisiert, wenn `onCellChange` oder `onCellsChange` bestätigt.
- **Explizite Bearbeitung:** Synchrone/asynchrone Validierung läuft vor dem Commit (mit `AbortSignal`-Abbruch). Das Grid bestätigt niemals stillschweigend bei Blur, Unmount oder Scroll.
- **Daten und Styling gehören der Anwendung:** Das Grid mutiert niemals deine Zeilen und liefert keine verpflichtenden CSS-Themes mit.
- **Integrierte modulare Pipeline:** Aktiviere nach Bedarf `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, Server-Block-Cache `dataSource`, Fenwick-`virtualization`, `clipboard`, `history`, `fillHandle` sowie CSV-/Layout-Export.

## Runnable Examples

Jedes Beispiel ist eine vollständige 3-Tab-Demo (Prebuilt, Base + Custom Validation und Benchmark mit 1.000+ Zeilen):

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

- [React Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md) · [Prebuilt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)
- [Vue Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.de-DE.md)
- [Svelte Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.de-DE.md)
- [Vanilla Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.de-DE.md)

### AI Skills & Technical Specs

- Framework-AI-Skills: [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) · [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) · [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) · [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)
- Architektur & Produktspezifikationen: [`docs/specs/brd/brd.de-DE.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/brd/brd.de-DE.md) · [`docs/specs/spec/spec.de-DE.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/spec/spec.de-DE.md) · [`docs/specs/a11y-matrix/a11y-matrix.de-DE.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/a11y-matrix/a11y-matrix.de-DE.md) · [`docs/packages/core/overview.de-DE.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)
- Mitwirkende & Benchmarks: [`CONTRIBUTING.md`](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md) · [`AGENTS.md`](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) · [`benchmarks/README.md`](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)

## Scope and Limitations

- **Enthalten:** 4 öffentliche Adapter (`react`, `vue`, `svelte`, `vanilla`), modulare Zeilen-/Spalten-Pipeline (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`), Server-Block-Cache (`dataSource`), integrierte Fenwick-Virtualisierung (`useDataGridVirtualizer` und Prebuilt-Auto-Virtualisierung ab 1.000 Zeilen), TSV- & HTML-`<table>`-Zwischenablage mit Formelschutz, operationsbasiertes Undo/Redo, Fill Handle, Spalten-/Zeilengrößenänderung, TanStack-Table-Interoperabilität und CSV/Layout-Serialisierung.
- **Nicht enthalten in `v1.0.0-beta.4`:** Integrierter binärer XLSX-Writer (Anwendungen erzeugen XLSX über `getDataGridExportMatrix`), Mehrfachbereichsauswahl (multi-range), kollaborativer/persistenter Verlauf (nur In-Memory-Undo/Redo) sowie die gleichzeitige Kombination von `grouping` + `tree` (`DG0011`).

## License

MIT
