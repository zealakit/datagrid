# @zealakit/datagrid-react

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

L'adaptateur React pour Zealakit Data Grid (Zealagrid). Il fournit un comportement d'interaction de type tableur — sélection, plages, édition, navigation au clavier, presse-papiers et annuler/rétablir — tout en laissant les données, le balisage, les éditeurs et le style visuel à l'application.

Le moteur central (`@zealakit/datagrid`) et `@zealakit/ui-engine` (utilisé strictement pour les annonces d'accessibilité live-region et l'empilement des superpositions/Escape) sont des peer dependencies aux côtés de React et React DOM. Le runtime DOM partagé (`@zealakit/datagrid-dom`) est privé et automatiquement intégré dans cet adaptateur.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

Prérequis :

- React et React DOM `^18.0.0 || ^19.0.0`
- `@zealakit/ui-engine` `^1.0.0-beta.2` (annonces d'accessibilité et couche de superposition)
- Bundler compatible ESM ou environnement Node
- `@zealakit/datagrid`, `@zealakit/ui-engine`, `react` et `react-dom` sont déclarés en peer dependencies

## Three API levels

| Niveau d'API | Idéal pour |
| --- | --- |
| **Prebuilt Components** | Obtenir une grille fonctionnelle avec une configuration minimale. |
| **Base Components** | Construire des mises en page et des comportements de grille personnalisés. |
| **Hooks & Functions** | Intégrer le comportement de la grille dans des composants et une logique applicative personnalisés. |

Les trois niveaux utilisent la même instance de grille, le même moteur Core, le même état, les mêmes gestionnaires d'interaction et le même cycle de vie. Passer de `DataGrid` à `Grid` ou aux hooks ne modifie pas le modèle sous-jacent.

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

Aucune importation de sous-chemin (`/hooks`, `/components`, `/prebuilt`, `/utils`) n'est prise en charge. Chaque API publique et type public est disponible depuis `@zealakit/datagrid-react`.

## Documentation

Commencez par Prebuilt Components. Passez aux Base Components ou aux Hooks & Functions uniquement lorsque vous avez besoin de plus de contrôle.

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — point de départ recommandé
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — composer une interface de grille personnalisée
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — état, commandes et comportement personnalisé
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — exemples pratiques pour chaque niveau d'API
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — méthodes d'instance, options, types et carte du clavier

Liens associés :

- [Aperçu du dépôt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md)
- [Fonctionnement interne du moteur Core](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md)
- [Guide de contribution](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Rendering untrusted data

Les valeurs de cellule et les en-têtes sont traités comme des données non fiables. Les moteurs de rendu et éditeurs intégrés les affichent sous forme de texte (React échappe le texte par défaut), et aucun composant de grille n'accepte `dangerouslySetInnerHTML` (il est omis de chaque type de prop personnalisé). L'adaptateur ne construit jamais de valeurs `href`, `src`, `action` ou `style` à partir des données de cellule.

Les moteurs de rendu personnalisés (`cell`, `header`, éditeurs) sont votre code, alors respectez la même règle : affichez les valeurs en tant que React children, validez toute URL construite à partir des données (autorisez `https:`/`mailto:` et rejetez `javascript:`), et n'injectez jamais de HTML depuis les valeurs de cellule.

Le texte copié peut être collé dans des tableurs, qui peuvent exécuter les cellules commençant par `=`, `+`, `-` ou `@` comme des formules. Le `DataGrid` préconstruit préfixe ce texte par une apostrophe par défaut (`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`) ; les hooks et Base Components utilisent `off` par défaut (`createDataGrid({ formulaGuard })`). Les nombres ne sont jamais modifiés et la valeur typée survit à un copier-coller interne. Les validateurs et gestionnaires de validation reçoivent un `AbortSignal` (`context.signal`) qui s'interrompt lorsque le brouillon est remplacé, la session se termine ou la grille est détruite, permettant d'annuler les appels réseau. La copie, la coupe et le collage sont bornés (100 000 cellules par défaut) et signalent `too-large`.

## Quick tips for beginners & AI agents

- **Mémorisez `columns`, `features` et les callbacks** passés à `<DataGrid>` (ou sortez les constantes de votre composant) pour éviter toute recréation inutile d'instance.
- **Passez `onCellsChange`** dès que vous activez `clipboard` (couper/coller), `history` (annuler/rétablir) ou `fillHandle`.
- **Mise en page de tableau fixe pour le redimensionnement :** Ajoutez `table-layout: fixed; width: 0; min-width: 100%;` à votre `<table>` afin que les largeurs de colonnes et les poignées de redimensionnement fonctionnent avec précision.
- **L'auto-virtualisation** s'active automatiquement lorsque `rows.length > 1000` ; passez `features.virtualization: { height: 480, overscan: 5 }` pour activer la virtualisation sur des jeux de données plus petits.
- **Consultez la démonstration exécutable à 3 onglets** dans [`examples/react`](https://github.com/zealakit/datagrid/tree/main/examples/react) (`pnpm dev:react`) ainsi que le contrat complet pour IA/pro dans [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md).

## A note on data ownership

La grille ne modifie jamais vos `rows`. Fournissez `rows` et `columns`, validez les modifications via `onCellChange`/`onCellsChange` et mettez à jour votre propre état. Pour une interface avancée, créez une instance avec `createDataGrid` et passez-la aux Base Components ou utilisez-la via des hooks.

Les modules intégrés couvrent le tri, le filtrage, la recherche, le regroupement, les lignes arborescentes, la pagination, la virtualisation Fenwick, le redimensionnement de colonnes/lignes, le presse-papiers TSV/HTML, l'historique annuler/rétablir, la poignée de recopie et la sérialisation CSV/mise en page. Consultez l'[API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) et l'[aperçu du dépôt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md#scope-and-limitations) pour connaître la portée complète et les limitations.

## License

MIT
