# Technical Specification — Zealakit Data Grid (Zealagrid)

## 1. Layered Architecture & Dependency Rules

### 1.1 Package Topology

Zealakit Data Grid impose un flux de dépendances unidirectionnel strict (`core → dom → adapters`) :

```text
@zealakit/datagrid (private, DOM-free, framework-agnostic)
          │
          ▼
@zealakit/datagrid-dom (private, framework-free DOM runtime, focus, TanStack interop, conformance)
          │
          ├──▶ @zealakit/datagrid-react (public v1.0.0-beta.1; peer: react, react-dom, @zealakit/ui-engine)
          ├──▶ @zealakit/datagrid-vue (Vue 3 adapter; conformance-tested)
          ├──▶ @zealakit/datagrid-svelte (Svelte 5 adapter; conformance-tested)
          └──▶ @zealakit/datagrid-vanilla (Vanilla DOM adapter; conformance-tested)
```

| Paquet | Chemin | Visibilité | Rôle et compilation |
| --- | --- | --- | --- |
| `@zealakit/datagrid` | [`packages/core`](../../../packages/core/package.json) | `private: true` | Moteur TypeScript pur réparti sur 18 dossiers de domaine exportés par sous-chemins (`tsc -p tsconfig.build.json`, `"sideEffects": false`). |
| `@zealakit/datagrid-dom` | [`packages/dom`](../../../packages/dom/package.json) | `private: true` | Runtime DOM sans framework (`clipboard`, `diagnostics`, `fill`, `grid`, `interaction`, `keyboard`, `selection`, `server`, `shared`, `sizing`, `state`, `tanstack`, `types`) + suite partagée de tests de conformité des adaptateurs (`packages/dom/tests/conformance`). |
| `@zealakit/datagrid-react` | [`packages/react`](../../../packages/react/package.json) | Public (`1.0.0-beta.1`) | Adaptateur React principal. `core` et `dom` sont des `devDependencies` intégrées (vendored) dans `dist/vendor/{core,dom}` lors de l'empaquetage. |
| `@zealakit/datagrid-vue` / `-svelte` / `-vanilla` | `packages/{vue,svelte,vanilla}` | Voir Section 6 | Adaptateurs frères partageant `dom` et passant `packages/dom/tests/conformance`. |

### 1.2 Domain DAG (`scripts/check-domains.ts`)

`pnpm check:domains` analyse les arcs `import`/`export` statiques et dynamiques dans `packages/core/src` et `packages/react/src` et se termine avec un code non nul en cas de dépendance croisée non autorisée entre dossiers :

- **Core (`packages/core/src/*`)** :
  - `foundation` → `[]`
  - `view` → `["foundation"]`
  - `store`, `headers` → `["foundation", "view"]`
  - `sizing`, `selection` → `["foundation", "view", "store"]`
  - `editing`, `modules` → `["foundation", "view", "store", "selection"]` (note : `modules` omet `selection`, utilise `["foundation", "view", "store", "editing"]`)
  - `history` → `["foundation", "view", "store", "editing"]`
  - `clipboard` → `["foundation", "view", "store", "selection", "editing"]`
  - `keyboard` → `["foundation", "view", "selection", "editing"]`
  - `fill` → `["foundation", "view", "store", "editing", "clipboard"]`
  - `serialization` → `["foundation", "clipboard"]`
  - `row-model`, `columns`, `rows` → `["foundation", "view", "modules"]`
  - `data-source` → `["foundation", "row-model"]`
  - `grid` → `["foundation", "view", "store", "headers", "sizing", "selection", "editing", "history", "clipboard", "keyboard", "modules", "fill"]`
- **React (`packages/react/src/*`)** :
  - `types` → `[]`
  - `shared` → `["types"]`
  - `state` → `["types", "shared"]`
  - Dossiers de domaine (`a11y`, `headers`, `sizing`, `selection`, `editing`, `history`, `announcements`) → `["types", "shared", "state"]`
  - Dossiers composites (`keyboard`, `clipboard`, `frozen-layout`, `server`, `layout`, `data-export`) → `lowerLayers` + `domainFolders` ; `context-menu` autorise en plus `"clipboard"`, `"history"`.
  - `grid` → tous les dossiers ci-dessus ; `components/base` → tous les dossiers + `"grid"` ; `components/prebuilt` → tous les dossiers + `"grid"` + `"components/base"`.
  - Les modules d'implémentation doivent importer les modules directement, **jamais** le barrel racine (`packages/react/src/index.ts`).

### 1.3 Package Isolation (`scripts/check-isolation.mjs`)

Applique la **Règle X36** : analyse tous les fichiers du dépôt (à l'exclusion de `node_modules`, `dist`, `build`, `coverage`, `artifacts`, `.next`, `.svelte-kit`, `README*`, `CHANGELOG*`, des fichiers de verrouillage et du markdown dans `plans/docs/_plans`) tout en suivant les liens symboliques. Échoue si un `@zealakit/<other-component>` ou un chemin frère relatif (`../<other-component>`) apparaît pour `overlay`, `disclosure`, `omniselect`, `chrono`, `notice`, `pattern-input`, `treeview` ou `quill`. Seul `@zealakit/ui-engine` est partagé.

### 1.4 `@zealakit/ui-engine` Integration Points

`@zealakit/ui-engine` (`^1.0.0-beta.1`) est utilisé strictement pour la coordination au niveau de la page, jamais pour le style visuel :

| Primitive | Sites d'appel React | Sites d'appel des adaptateurs frères | Comportement et contrat |
| --- | --- | --- | --- |
| `announce` | [`packages/react/src/announcements/announcements.ts`](../../../packages/react/src/announcements/announcements.ts), [`packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx) | `vue/src/composables-extra.ts`, `svelte/src/readers-extra.ts`, `vanilla/src/attach.ts` | Pousse les messages formatés de grille/pagination (`active-cell`, `range`, `edit-start`, `edit-end`, `edit-validation-failed`, `clipboard`, `clear`, `history`) vers la région live globale de la page du moteur. `useDataGridAnnouncements` retourne uniquement `{ announce }` (aucun élément de région rendu). |
| `createLayer` | [`packages/react/src/components/base/data-grid-editor.tsx`](../../../packages/react/src/components/base/data-grid-editor.tsx), [`packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx) | `vue/src/components.ts`, `svelte/src/components/DataGridEditor.svelte`, `vanilla/src/attach.ts` | Enregistre `DataGridEditor` et `PrebuiltContextMenu` actifs dans la pile de couches du moteur afin que `Escape` ferme les superpositions supérieures (ex. menus déroulants) avant d'annuler l'édition ou de fermer une boîte de dialogue englobante. Les éditeurs personnalisés appellent `preventDefault()` pour conserver `Escape`. |

---

## 2. Public API Contract (`packages/react/src/index.ts` & Types)

- **Point d'entrée unique** : `package.json` définit `exports["."] = { types: "./dist/index.d.ts", import: "./dist/index.js", default: "./dist/index.js" }` (`scripts/validate-package.ts` rejette tout export de sous-chemin ou joker `export * from`).
- **Trois couches progressives** :
  1. **Hooks et fonctions** : `createDataGrid`, hooks d'état/abonnement (`useDataGridState`, `useDataGridView`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection`, `useDataGridEditing`, `useDataGridCell`, `useDataGridRowIds`, `useDataGridColumnIds`, `useDataGridModule`), hooks d'interaction (`useDataGridKeyboard`, `useDataGridClipboard`, `useDataGridHistory`, `useDataGridEditInteraction`, `useDataGridEditorFocusTarget`, `useDataGridEditorKeyboard`, `useDataGridContextMenu`, `useDataGridAnnouncements`), dimensionnement/disposition/virtualisation (`useDataGridSizing`, `useDataGridColumnResize`, `useDataGridRowResize`, `useDataGridFrozenLayout`, `useDataGridVirtualizer`, `useDataGridAutoScroll`, `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`), modules de lignes/colonnes (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, plus hooks, helpers de props, prédicats, `flattenSubRows`), remplissage (`getDataGridFillHandleProps`, `useDataGridFillPreview`, `useDataGridCellError`), serveur (`useDataGridLoading`, `useDataGridPendingWrites`), persistance/export (`getDataGridLayoutState`, `setDataGridLayoutState`, `useDataGridLayoutState`, `exportDataGridCsv`, `exportDataGridCsvChunks`, `importDataGridCsv`, `getDataGridExportMatrix`, `getDataGridPrintModel`, `printDataGrid`, `printModelToHtml`, `useDataGridExport`, `downloadText`), `fromTanStackTable`, gardes de résultat (`isDataGridSuccess`, `isDataGridError`, `isDataGridNoop`), et packs de messages Prebuilt (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`).
  2. **Composants de base** : `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridSelectableColumnHeader`, `GridCornerHeader`, `GridBody`, `GridRow`, `GridRowHeader`, `GridCell`, `GridColumnResizeHandle`, `GridRowResizeHandle`, `GridEditor`, `DataGridEditor`.
  3. **Composants Prebuilt** : `DataGrid` (exporte à la fois la valeur du composant et le type d'instance `DataGrid<TRow, TRowId, TColumnId>`).

### 2.1 Prebuilt `<DataGrid>` Modes & Customization

`DataGrid` ([`data-grid.tsx`](../../../packages/react/src/components/prebuilt/data-grid.tsx), [`props-types.ts`](../../../packages/react/src/components/prebuilt/props-types.ts)) accepte deux formes de props mutuellement exclusives :
- **Mode géré (`DataGridProps`)** : Requiert `rows`, `columns`, `getRowId`. Accepte `features`, les alias de commodité de premier niveau (`editable`, `clipboard`, `history`), `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editingBehavior`, `contextMenu`, `frozenLayout`, `rowProps`, `getRowHeader`, `onGridReady`, `emptyState`, `messages`.
- **Mode instance externe (`DataGridExternalProps`)** : Accepte `instance` (`DataGrid<TRow, TRowId, string>`) et `DataGridExternalFeatures` uniquement pour la présentation (`columnResizing`, `rowResizing`, `rowHeaders`, `filtering`, `grouping`, `columns`, `rowSelection`, `rowDetail`, `pinnedRows`, `rowOperations`, `fillHandle`, `virtualization`, `export`). Mélanger `instance` avec n'importe quelle prop gérée (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) lève une exception synchrone au rendu.

**Surface de personnalisation** :
- **Colonnes (`DataGridColumnDef` dans [`column-types.ts`](../../../packages/react/src/components/prebuilt/columns/column-types.ts))** : `type` (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), `accessorKey` ou `getValue`, `formatValue`, moteurs de rendu de cellule personnalisés, `editable` (booléen ou prédicat), `validate`, `clipboardCodec`, `sort`, `filter`, `aggregate`, `fillSeries`, `hideable`, `reorderable`, `flex`.
- **Éditeurs** : `column.component` reçoit `DataGridColumnEditorProps` (`value`, `initialValue`, `setValue`, `commit`, `cancel`, `registerFocusTarget`, `a11y: { "aria-invalid", "aria-busy", "aria-describedby" }`).
- **Habillage et menus** : `rowProps`, `getRowHeader`, `emptyState`, `contextMenu.render`, `messages` (`Partial<DataGridMessages>`).
- **Modules** : Déclarativement via `features` en mode Prebuilt ou impérativement via `createDataGrid({ modules: [...] })` / `useDataGridModule` en mode Hooks/Base (`GridModule` reçoit un `ModuleKernel` restreint).

### 2.2 Error Codes (`packages/core/src/foundation/errors.ts`) & Result Vocabulary

Core lève `GridError` (ou `GridRangeError` pour les violations numériques/de contraintes) avec des codes stables ; les ID de ligne/colonne résident dans `error.details`, jamais dans `error.message` :

| Code | Signification | Sites principaux de levée |
| --- | --- | --- |
| `DG0001` | ID de ligne dupliqué | `store/kernel.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0002` | ID de colonne dupliqué | `store/kernel.ts`, `grid/update-view.ts` |
| `DG0003` | Store détruit (disposed) | `store/kernel.ts` |
| `DG0004` | Commande émise pendant une passe de notification | `editing/create-editing.ts`, `selection/create-selection.ts`, `grid/runtime-config.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0005` | Changement de sélection alors qu'une session d'édition est active | `selection/create-selection.ts` |
| `DG0006` | L'adresse de cellule n'existe pas | `view/cell-model.ts` |
| `DG0007` | ID de ligne/colonne/en-tête inconnu | `sizing/create-sizing.ts`, `selection/create-selection.ts` |
| `DG0008` | Taille ou contrainte de taille invalide | `sizing/constraints.ts`, `sizing/context.ts` |
| `DG0009` | Configuration d'en-tête invalide | `headers/header-config.ts` |
| `DG0010` | Nom de module dupliqué | `modules/create-modules.ts` |
| `DG0011` | Deux étapes de vue du même type (`filter \| sort \| group \| paginate`) | `modules/view-pipeline.ts` |
| `DG0012` | Ordre de patch de lignes invalide | `view/row-patch.ts` |

Les résultats de commandes retournent des objets d'état discriminés plutôt que de lever des exceptions pour les rejets attendus : `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`, `disabled`, `not-configured`, `invalid-*`, `in-progress`, `stale`, `not-editable`, `too-large`, `reorder-blocked-by-sort`.

---

## 3. Core & Adapter Mechanics & Invariants

### 3.1 Store, Identity & Notifications

- **Identité logique** : Les cellules sont indexées par `{ rowId, columnId }`. `getRowId` doit être déterministe par objet ligne afin que `updateView({ rows })` et `patchRows` puissent emprunter leur chemin rapide `O(replaced rows)` lorsque la longueur, les ID et l'ordre correspondent.
- **Deux compteurs de version** : `GridState.version` s'incrémente à chaque changement d'instantané d'état ; `GridState.dataVersion` s'incrémente uniquement lors des mutations de vue/données (jamais lors des changements de sélection seuls), empêchant les changements de sélection d'invalider les plans de presse-papiers/remplissage.
- **Abonnements par cellule et diffs de plage** : `useDataGridCell` s'abonne via `subscribeCell` ; les mises à jour de plage calculent les diffs de drapeaux binaires (`inRange`, `isAnchor`, `edges`) en `O(min(observed, changed region))` à l'aide d'une déduplication linéaire préservant l'ordre.
- **Isolation des écouteurs et réentrance** : Les écouteurs s'exécutent isolément (`onListenerError`, ou `AggregateError` si plusieurs lèvent une erreur). Les commandes de sélection réentrantes sont vidées dans la même passe de notification ; les commandes de plage, d'édition, de vue et de capacités lèvent `DG0004` si elles sont invoquées en cours de notification.

### 3.2 Editing Lifecycle & Focus Restoration

- **Machine à états** : `editing → validating → committing → closed` (`commit-failed` garde la session et le brouillon ouverts). Les brouillons utilisent l'égalité `Object.is` et ne mutent jamais les lignes sources.
- **Sûreté asynchrone** : Les validateurs et gestionnaires de validation reçoivent `{ signal: AbortSignal }`, annulé lors de la destruction, du remplacement du brouillon, de la fin de session ou d'un changement de données pendant un collage. Les résultats asynchrones obsolètes sont ignorés en vérifiant l'ID de session et la révision du brouillon.
- **Gestion du focus** : `DataGridEditor` ne se monte que pour la cellule en cours d'édition. Les éditeurs enregistrent leur champ via `registerFocusTarget` ; le démontage/remontage par virtualisation préserve la session Core et redonne le focus de manière synchrone au remontage, tandis qu'un vrai démontage se replie sur le conteneur de la grille via microtask uniquement si le focus est tombé sur `document.body`. Aucun commit-on-blur ni commit-on-unmount n'existe.

### 3.3 Row-Model, Column & Row Pipelines

- **Ordre des étapes** : Les modules enregistrent des hooks `ViewStage` exécutés dans l'ordre canonique : `filter → sort → group → paginate`, suivis de l'étape `pin` du module `rows`. La mémoïsation des étapes suit l'identité d'entrée, la version du modèle et les colonnes lues (éditer une colonne non triée ne déclenche pas de nouveau tri).
- **Épinglage pendant l'édition** : Avec `rowModel.deferReorderWhileEditing` (`true` par défaut), une ligne éditée reste épinglée à sa position visuelle jusqu'à la fermeture de l'édition. `rowModel.selectionOnHide` vaut `"clamp"` par défaut (ou `"clear"`).
- **Exclusion mutuelle entre Grouping et Tree** : `grouping` et `tree` enregistrent tous deux une étape `group` ; installer les deux lève `DG0011`. `grouping` génère des `GroupRowId` internalisés (`{ kind, path }`) qui ne sont jamais éditables, sont ignorés par couper/coller et ne sont jamais transmis aux callbacks de ligne applicatifs.
- **Disposition des colonnes (module `columns`)** : Gère `{ order, hidden, pinned: { left, right } }`, les en-têtes `groups` et la distribution de largeur `flex` via `setContainerWidth`. Réordonner les colonnes re-dérive la vue une seule fois (`subscribeView`) sans déclencher les abonnés des cellules.
- **Fonctionnalités de ligne (module `rows`)** : La sélection de lignes par case à cocher utilise `{ mode: "include" | "exclude", ids }` (tout sélectionner en O(1)), distincte des plages de cellules ; les panneaux `detail` sont exclus de l'ordre de navigation ; `insertRows`/`deleteRows`/`duplicateRows`/`moveRows` planifient des opérations pour `commitRowChanges` et maintiennent une pile séparée `undoRows`/`redoRows` avec vérification de conflits (le réordonnancement est bloqué pendant un tri sauf avec `allowReorderWhileSorted`).

### 3.4 Clipboard, Fill & History

- **Presse-papiers** : Les charges internes marquent les cellules `{ kind: "value" | "empty" }` ; le TSV (`strict` / `lenient`) et le HTML `<table>` sans DOM (`parseClipboardHtml` / `serializeClipboardHtml` avec `x:num`/`x:bool` Excel et `data-sheets-value` Sheets) sont pris en charge. `formulaGuard` (`"off" | "prefix-quote" | "strip"`, par défaut `"prefix-quote"` dans Prebuilt) protège le texte des chaînes copiées. Les opérations dépassant `maxCells` (par défaut `100,000`) échouent d'emblée avec `too-large` ; la validation par cellule au collage utilise par défaut `pasteValidationConcurrency = 16`.
- **Écritures groupées (domaine `fill`)** : `transaction`, `fill` et `replace` partagent un même verrou d'écriture, un même pipeline de validation et une seule opération d'historique. Les écritures échouées stockent des erreurs par cellule lisibles via `getCellError` / `useDataGridCellError`.
- **Historique** : Stocke les deltas avant/nouveau des cellules affectées (limite par défaut `100`), vérifie les conflits avec les valeurs actuelles avant d'appliquer les lots inverses `commitCellChanges`, ne revalide pas lors d'annuler/rétablir et ne déplace les piles qu'après résolution du commit. Prebuilt active `recordCommittedValues: true`.

### 3.5 Prebuilt Managed Instance Lifecycle ([`managed-data-grid.tsx`](../../../packages/react/src/components/prebuilt/managed-data-grid.tsx) & [`features.ts`](../../../packages/react/src/components/prebuilt/features.ts))

- **Modifiable à l'exécution (sans recréation)** : `selection`, `editing`, `clipboard.{copy,cut,paste}` sont mis à jour via `grid.setCapabilities(...)` ; `columnResizing`, `rowResizing`, `rowHeaders`, `virtualization`, `export` sont uniquement dédiés à la présentation.
- **Déclencheur de recréation (`resolvedFeatures.signature`)** : Modifier `history` (activé/limite), la présence de `onCellsChange`, `formulaGuard`, `sorting`, `filtering`, `grouping`, `columns`, `rows`, `fillHandle`, `tree` ou `pagination` déclenche la recréation de l'instance.
- **Mise à jour/recréation différée pendant les éditions actives** : Si `grid.getState().editing !== null`, les mises à jour de vue (`pendingViewRef`) et recréations (`pendingRecreateRef`) sont différées et exécutées via `queueMicrotask` dès la fermeture de l'édition. Les recréations préservent `activeCell` et `range` lorsqu'ils restent valides.
- **Diagnostic** : Changer la référence du tableau `columns` sur ≥3 rendus consécutifs avec des définitions superficiellement identiques émet un avertissement `columns-identity-churn` via `warnOnce`.

### 3.6 Virtualization

- `useDataGridVirtualizer` maintient un arbre de Fenwick sur les tailles de lignes/colonnes de Core, enregistre `scrollToCell` auprès du gestionnaire de focus pour la récupération du focus hors écran et plafonne la hauteur de défilement via `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`.
- Prebuilt (`PrebuiltGridView`) active automatiquement la virtualisation des lignes lorsque `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`, `overscan = 5`, `height = 480` du viewport), sauf surcharge explicite avec `features.virtualization: false | { overscan, height }`.

### 3.7 Server Data-Source (`data-source` domain & `grid.server`)

- **Cache par blocs et concurrence** : Charge des plages de lignes par blocs avec éviction LRU (en épinglant le bloc de la ligne active/en édition contre l'éviction). Les changements de modèle de tri/filtre annulent les requêtes en cours (`AbortSignal`), purgent le cache et rejettent les réponses obsolètes.
- **Lignes de substitution (Placeholder)** : Les indices non chargés se résolvent en ID internalisés `{ kind: "placeholder", index }` (`grid.server.isPlaceholder(id)`). Les placeholders sont navigables, jamais éditables, copiés comme vides, exposent `loading`/`data-loading` et transfèrent la sélection de cellule active à la ligne chargée à cet indice une fois résolue.
- **Écritures et contraintes strictes** : Prend en charge les surcouches par cellule `"optimistic"` (l'historique n'enregistre qu'après résolution de la promesse serveur). **Contraintes** : `search` interroge uniquement les lignes chargées ; copier du contenu non chargé donne des cellules vides ; coller dans des placeholders échoue ; `selectAll` utilise le mode exclude ; **appeler `updateView({ columns })` en mode serveur est interdit** car cela écrase les accesseurs serveur enveloppés.

---

## 4. Build, Vendoring, Verification & Release Pipeline

### 4.1 Build & Pack-Time Vendoring

1. **Compilation TypeScript non groupée (Unbundled)** : Chaque paquet est compilé avec `tsc -p tsconfig.build.json` (a remplacé Rslib selon [`.changeset/tsc-build.md`](../../../.changeset/tsc-build.md)), émettant des `.js` ESM et `.d.ts` dans `dist/`.
2. **Vendoring à l'empaquetage ([`scripts/vendor-private-packages.ts`](../../../scripts/vendor-private-packages.ts))** :
   - Décompresse l'archive `pnpm pack` de l'adaptateur dans un répertoire temporaire.
   - Copie `packages/core/dist` → `package/dist/vendor/core` et `packages/dom/dist` → `package/dist/vendor/dom`.
   - Réécrit tous les spécificateurs entre guillemets `@zealakit/datagrid` et `@zealakit/datagrid-dom` dans les fichiers `.js`, `.d.ts` et `.svelte` en chemins relatifs vers `dist/vendor/{core,dom}` (lève une erreur si 0 spécificateur a été réécrit ou s'il reste un spécificateur de gabarit non littéral).
   - Supprime `@zealakit/datagrid`, `@zealakit/datagrid-dom` et toutes les `devDependencies` du `package.json` empaqueté, fusionne les `dependencies` d'exécution de `core`/`dom` et réempaquette via `npm pack --ignore-scripts`.

### 4.2 Quality, Budget & API Verification Gates

| Script | Source | Règle / Seuil appliqué |
| --- | --- | --- |
| `pnpm api:check` | [`scripts/check-api.ts`](../../../scripts/check-api.ts) | Exécute `@microsoft/api-extractor` (`api:rollup` → `packages/react/.api/index.d.ts`) et exige une égalité exacte octet par octet avec [`packages/react/etc/public-api.d.ts`](../../../packages/react/etc/public-api.d.ts) commité. |
| `pnpm size:check` | [`scripts/check-size.ts`](../../../scripts/check-size.ts), [`scripts/size-budget.json`](../../../scripts/size-budget.json) | JS compressé gzip sur `packages/{core,dom,react}/dist` : référence **`170,890` octets gzip**, **tolérance `0.02` (2 %)**, max **`174,307` octets**. |
| `pnpm validate:package` | [`scripts/validate-package.ts`](../../../scripts/validate-package.ts) | Empaquette l'archive avec vendoring ; vérifie `dist/vendor/{core,dom}`, zéro spécificateur privé dans `.d.ts`/`.js`, `react`/`react-dom`/`react/jsx-runtime`/`@zealakit/ui-engine` externes, `exports["."]` uniquement, `sideEffects: false`, alignement des tags prerelease et exécution propre côté consommateur. |
| `pnpm validate:tree-shaking` | [`scripts/validate-tree-shaking.ts`](../../../scripts/validate-tree-shaking.ts) | Exécute des builds de production Vite pour les scénarios `A-minimal-base-components`, `B-hooks-only`, `C-prebuilt-data-grid` et `D-mixed-api` ; vérifie que les couches/marqueurs inutilisés (`DataGrid`, `useDataGridContextMenu`, `useDataGridFrozenLayout`, `useDataGridAnnouncements`, `sorting`, etc.) sont éliminés comme code mort. |
| `pnpm check:domains` | [`scripts/check-domains.ts`](../../../scripts/check-domains.ts) | Bloque tout import inter-dossiers illégal dans `packages/core/src` ou `packages/react/src` (Section 1.2). |
| `pnpm check:isolation` | [`scripts/check-isolation.mjs`](../../../scripts/check-isolation.mjs) | Analyse d'isolation inter-composants de la Règle X36 (Section 1.3). |
| `pnpm check:html-sinks` | [`scripts/check-html-sinks.ts`](../../../scripts/check-html-sinks.ts) | Bloque `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")`, `style.cssText` dans `packages/` et `examples/`. |
| `pnpm check:internal-leak` | [`scripts/check-internal-leak.ts`](../../../scripts/check-internal-leak.ts) | Rejette `/Users/`, `_plans-finish` et `_plans-init-monitor` dans `src/` et `README.md` des adaptateurs publics. |
| `pnpm check:file-names` | [`scripts/check-file-names.ts`](../../../scripts/check-file-names.ts) | Impose des noms de fichiers en kebab-case `.ts`/`.tsx`/`.js`/`.mjs`/`.css` (et `PascalCase.svelte` pour Svelte). |
| `pnpm check:readmes` | [`scripts/check-readmes.ts`](../../../scripts/check-readmes.ts) | Vérifie `README.md` (>50 caractères, sans `TODO`, mentionne le nom du paquet) et `LICENSE` sur les adaptateurs publics. |
| `pnpm check:local-engine` | [`scripts/check-local-engine.ts`](../../../scripts/check-local-engine.ts) | Vérifie le placement de `@zealakit/ui-engine` et interdit les spécificateurs `link:`/`file:` (voir Section 6 pour le conflit). |
| `pnpm check:engine-usage` | [`scripts/check-engine-usage.ts`](../../../scripts/check-engine-usage.ts) | Vérifie les imports `@zealakit/ui-engine` dans les arborescences `src/` requises (voir Section 6 pour le conflit `dom`). |
| `pnpm test` / `test:browser` / `test:scripts` | [`package.json`](../../../package.json) racine | Suite unitaire/jsdom Vitest, suite navigateur Playwright Vitest, lanceur de tests Node pour `scripts/tests/*.test.ts`. |
| `pnpm compat` / `pnpm bench` | `scripts/compat-matrix.ts`, `benchmarks/` | Matrice de compatibilité React/TypeScript + benchmarks Core/React. |

### 4.3 Changesets & Release Pipeline

- `.changeset/pre.json` est en `"mode": "pre"` avec `"tag": "beta"`.
- `pnpm changeset` → `pnpm version-packages` → `pnpm release:check` (simulation `scripts/publish.ts`) → `pnpm release:beta` (`scripts/publish.ts --publish --tag beta`).
- `scripts/publish.ts` vérifie que les versions prerelease `-beta.N` correspondent à `.changeset/pre.json`, compile tous les paquets, empaquette les archives avec vendoring dans `artifacts/`, vérifie chaque archive pour les fichiers requis `dist/vendor/{core,dom}`, interdit `/src/`, `/tests/`, `node_modules/`, `workspace:`, `link:` et les chaînes `@zealakit/datagrid-{core,dom}` non réécrites avant publication.

---

## 5. Known Limitations, Edge Cases & Open Decisions

- **Décisions de conception ouvertes (`AGENTS.md`, `packages/core/README.md`)** :
  - **ADR 0006 (Ouverte)** : Placement de la couche de l'éditeur flottant (`DataGridEditor` est actuellement rendu comme un slot par cellule neutre vis-à-vis des couches et intégré avec `createLayer`).
  - **ADR 0007 (Différée)** : Adaptateur dédié TanStack Table (interopérabilité `fromTanStackTable(table).sync()` uniquement).
  - **Compromis clavier et ARIA** : `Tab`/`Shift+Tab` restent confinés dans la grille par défaut (`keyboard.tabBehavior: "exit"` est optionnel) ; aucun modèle de capacité ARIA pour l'état désactivé n'existe.
- **Couverture de tests non vérifiée / restreinte** :
  - [`docs/a11y-matrix.md`](../a11y-matrix/a11y-matrix.fr-FR.md) : La matrice manuelle de lecteurs d'écran (NVDA, JAWS, VoiceOver macOS/iOS, TalkBack) et la matrice IME (Safari/Firefox pour japonais, chinois simplifié, coréen, vietnamien Telex) sont à `not run`.
  - [`README.md`](../../../README.md) racine : Les matrices manuelles de lecteurs d'écran et d'hydratation sont incomplètes pour `v1.0.0-beta.1`.
  - [`packages/react/tests/browser/grid.browser.test.tsx:91`](../../../packages/react/tests/browser/grid.browser.test.tsx#L91) : Test navigateur ignoré sur les agents utilisateurs autres que Chrome (`it.skipIf(!navigator.userAgent.includes("Chrome"))`).
- **Goulots d'étranglement architecturaux et cas limites** :
  - **Reconstructions de vue** : L'ajout/suppression/réordonnancement de lignes dans `updateView({ rows })` reconstruit les tables internes (le chemin rapide `O(replaced rows)` s'applique uniquement lorsque la longueur, les ID et l'ordre des lignes sont inchangés).
  - **Recréation d'instance gérée** : Basculer des `features` adossées à des modules ou changer l'identité de `onCellsChange` sur `<DataGrid>` détruit et recrée le store (différé pendant l'édition).
  - **Cache partiel en mode serveur** : La recherche couvre uniquement les lignes chargées ; copier du contenu non chargé produit des cellules vides ; coller sur des placeholders est bloqué ; `updateView({ columns })` casse les accesseurs serveur.
  - **Notifications de disposition synchrones** : Core émet les notifications de disposition/dimensionnement de manière synchrone, donc les hooks de persistance comme `useDataGridLayoutState` doivent utiliser `debounceMs`.

---

## 6. Discrepancies & Follow-ups

Les écarts suivants ont été observés lors de l'audit initial et **ont été corrigés** (politique multi-adaptateurs `1.0.0-beta.1`) :

1. **`scripts/check-local-engine.ts` vs `packages/react/package.json` & `scripts/validate-package.ts`** : `scripts/check-local-engine.ts:22-26` échoue si un paquet place `@zealakit/ui-engine` dans `peerDependencies`, contredisant directement `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` et `scripts/validate-package.ts:206-210`, qui exigent `"@zealakit/ui-engine": "^1.0.0-beta.1"` dans `peerDependencies`. De plus, `packages/vue`, `packages/svelte` et `packages/vanilla` importent `@zealakit/ui-engine` dans `src/` tout en le listant uniquement dans `devDependencies`.
2. **`scripts/check-engine-usage.ts` vs `packages/dom/src`** : `scripts/check-engine-usage.ts:5` exige que `"dom"` importe `@zealakit/ui-engine`, mais `packages/dom/src` ne contient aucun import `@zealakit/ui-engine`.
3. **Publiabilité de Vue / Svelte / Vanilla** : `AGENTS.md` (lignes 24, 31, 61) et `.changeset/README.md` décrivent Vue/Svelte comme privés/non publiés et indiquent que seul React est publiable, alors que `packages/{vue,svelte,vanilla}/package.json` déclarent `"private": false`, `"version": "1.0.0-beta.1"` et `"publishConfig": { "access": "public" }` ; `scripts/validate-package.ts:159-160` affirme que Vue et Svelte sont publiables ; `scripts/publish.ts:8-13` publie les quatre adaptateurs ; et `artifacts/` contient des archives `1.0.0-beta.1.tgz` pour les quatre.
4. **Limitations obsolètes dans le `README.md` racine** : `README.md:115-118` prétend qu'il n'y a pas de tri, filtrage, pagination, virtualiseur, presse-papiers HTML ou poignée de recopie intégrés, contredisant les modules implémentés et exportés dans `packages/react/src/index.ts`.
5. **`DG0012` non documenté dans `packages/core/README.md`** : `packages/core/src/foundation/errors.ts:17` définit `DG0012` (levé dans `packages/core/src/view/row-patch.ts:56,63`), qui est omis dans `packages/core/README.md:375-387`.
6. **Tableau de modules incomplet dans `packages/core/README.md`** : `packages/core/README.md:32-45` liste 12 dossiers de domaine et omet 6 dossiers actifs (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) présents dans `packages/core/src/`, `packages/core/package.json` et `scripts/check-domains.ts`.
7. **Déclarations sur le modèle de capacités dans `AGENTS.md` & `packages/core/README.md`** : `AGENTS.md:31-32,211` et `packages/core/README.md:425-426` affirment qu'aucun modèle de capacité disabled/read-only n'existe, alors que `capabilities`, `isCellEditable`, `setCapabilities` et `aria-readonly` sont implémentés et documentés dans `packages/core/README.md:77-119` et `packages/react/CHANGELOG.md:38-45` (seul un modèle d'état/ARIA `disabled` distinct est absent).
8. **Alias `grid` déprécié dans `AGENTS.md`** : `AGENTS.md:161-163` mentionne un alias `grid` déprécié sur Prebuilt `DataGrid`, alors que `packages/react/src/components/prebuilt/data-grid.tsx` et `props-types.ts` n'acceptent que `instance`.
