# Zealakit Data Grid (Zealagrid)

[English](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid (**Zealagrid**) est une grille de données **headless-first avec capacités de tableur** construite autour d'un moteur unique indépendant du framework. Elle offre navigation clavier, sélection de cellules et de plages, édition en ligne avec validation asynchrone, presse-papiers TSV/HTML, historique undo/redo, poignée de recopie (fill handle), tri, filtrage, recherche, regroupement, lignes arborescentes, pagination, virtualisation, redimensionnement colonnes/lignes et export CSV/layout — tout en laissant vos données, votre balisage, vos éditeurs et vos styles 100 % sous le contrôle de l'application.

Statut : **`1.0.0-beta.4` — pré-version bêta ; les APIs peuvent évoluer jusqu'à la `1.0.0`.**

> **Note**
> `@zealakit/datagrid` et ses adaptateurs (`react`, `vue`, `svelte`, `vanilla`) ne livrent aucun thème CSS obligatoire et ne mutent jamais votre tableau `rows`. Installez `@zealakit/datagrid`, votre adaptateur de framework et `@zealakit/ui-engine`.

## Packages (`v1.0.0-beta.4`)

Installez `@zealakit/datagrid` pour un usage headless pur, ou installez l'adaptateur de votre framework avec `@zealakit/datagrid` et `@zealakit/ui-engine` (utilisé uniquement pour les annonces live-region d'accessibilité et l'empilement des overlays/Escape — zéro style) :

| Paquet | Stack | Installation | Guide & AI Skill |
| --- | --- | --- | --- |
| [`@zealakit/datagrid`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md) | Headless Core (TS/JS) | `pnpm add @zealakit/datagrid` | [Core Guide](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md) |
| [`@zealakit/datagrid-react`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) | React 18 & 19 | `pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine` | [React Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) |
| [`@zealakit/datagrid-vue`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.fr-FR.md) | Vue 3.5+ | `pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine` | [Vue Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) |
| [`@zealakit/datagrid-svelte`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md) | Svelte 5 | `pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine` | [Svelte Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) |
| [`@zealakit/datagrid-vanilla`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.fr-FR.md) | Vanilla DOM / TS | `pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine` | [Vanilla Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md) |

## Three Progressive API Levels

Chaque adaptateur de framework expose les trois mêmes couches au-dessus d'une instance partagée du moteur :

| Niveau d'API | Idéal pour |
| --- | --- |
| **1. Prebuilt `<DataGrid>`** | Grille fonctionnelle en 60 secondes avec valeurs par défaut et options de fonctionnalités. |
| **2. Base `<Grid*>` Components** | Contrôle complet du balisage, des styles (Tailwind, shadcn/ui, CSS) et des éditeurs personnalisés. |
| **3. Hooks / Composables / Runes / Imperative** | Abonnements réactifs directs, barres d'outils personnalisées et intégration headless. |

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

Vous utilisez Vue, Svelte ou Vanilla DOM ? Consultez directement [`docs/packages/vue/overview.fr-FR.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.fr-FR.md), [`docs/packages/svelte/overview.fr-FR.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md) ou [`docs/packages/vanilla/overview.fr-FR.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.fr-FR.md).

## Key Concepts

- **Identité stable des cellules :** Chaque cellule est `{ rowId, columnId }`, dérivée de `getRowId` et des IDs de colonne — jamais d'un index de tableau.
- **Une seule instance de grille :** Au plus une cellule active, une plage sélectionnée et une session d'édition existent par instance. Prebuilt, Base et les UIs hooks/composables partagent la même instance.
- **Les brouillons ne sont pas des données :** L'édition stocke `initialValue` et `draftValue` dans la session. Vos lignes ne sont mises à jour que lorsque `onCellChange` ou `onCellsChange` valide.
- **Édition explicite :** La validation synchrone/asynchrone s'exécute avant la validation finale (avec annulation `AbortSignal`). La grille ne valide jamais silencieusement au blur, au démontage ou au défilement.
- **Données et styles gérés par l'application :** La grille ne mute jamais vos lignes et ne fournit aucun thème CSS imposé.
- **Pipeline modulaire intégré :** Activez selon vos besoins `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, le cache de blocs serveur `dataSource`, la virtualisation Fenwick `virtualization`, `clipboard`, `history`, `fillHandle` et l'export CSV/layout.

## Runnable Examples

Chaque exemple est une démonstration complète en 3 onglets (Prebuilt, Base + Validation personnalisée et Benchmark 1 000+ lignes) :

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

- [React Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) · [Prebuilt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)
- [Vue Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.fr-FR.md)
- [Svelte Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.fr-FR.md)
- [Vanilla Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.fr-FR.md)

### AI Skills & Technical Specs

- AI Skills par framework : [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) · [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) · [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) · [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)
- Architecture et spécifications : [`docs/specs/brd/brd.fr-FR.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/brd/brd.fr-FR.md) · [`docs/specs/spec/spec.fr-FR.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/spec/spec.fr-FR.md) · [`docs/specs/a11y-matrix/a11y-matrix.fr-FR.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/a11y-matrix/a11y-matrix.fr-FR.md) · [`docs/packages/core/overview.fr-FR.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md)
- Documentation contributeur et benchmarks : [`CONTRIBUTING.md`](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md) · [`AGENTS.md`](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) · [`benchmarks/README.md`](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)

## Scope and Limitations

- **Inclus :** 4 adaptateurs publics (`react`, `vue`, `svelte`, `vanilla`), pipeline modulaire lignes/colonnes (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`), cache de blocs serveur (`dataSource`), virtualisation Fenwick intégrée (`useDataGridVirtualizer` et auto-virtualisation Prebuilt au-delà de 1 000 lignes), presse-papiers TSV & HTML `<table>` avec protection des formules, undo/redo basé sur les opérations, poignée de recopie, redimensionnement colonnes/lignes, interopérabilité TanStack Table et sérialisation CSV/layout.
- **Hors périmètre pour `v1.0.0-beta.4` :** Générateur binaire XLSX intégré (les applications produisent du XLSX via `getDataGridExportMatrix`), sélection multi-plages, historique collaboratif ou persistant (undo/redo en mémoire uniquement) et combinaison simultanée de `grouping` + `tree` (`DG0011`).

## License

MIT
