# Business Requirements Document (BRD) — Zealakit Data Grid (Zealagrid)

## 1. Document Metadata & Release Context

- **Produit :** Zealakit Data Grid (`zealakit-datagrid` / Zealagrid)
- **Paquet public principal :** `@zealakit/datagrid-react` (`v1.0.0-beta.1`, licence MIT, ESM, `"sideEffects": false`)
- **Paquets privés embarqués (vendored) :** `@zealakit/datagrid`, `@zealakit/datagrid-dom` (embarqués dans `dist/vendor/{core,dom}` lors de l'empaquetage ; jamais publiés séparément)
- **Paquets adaptateurs frères :** `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, `@zealakit/datagrid-vanilla` (voir la Section 8 sur le statut de publication)
- **Dépendances peer requises :** `react` (`^18.0.0 || ^19.0.0`), `react-dom` (`^18.0.0 || ^19.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.1`)
- **Socle d'exécution et d'espace de travail :** Node `>=22.12.0`, `pnpm@12.14.0`, code source exclusivement en TypeScript (`^7.0.2`)
- **Phase du cycle de publication :** **Phase 13 — validation du candidat à la publication `v1.0.0-beta.1`** (mode prerelease actif dans [`.changeset/pre.json`](../../../.changeset/pre.json) avec `"tag": "beta"`).

---

## 2. Product Vision & Positioning

Zealakit Data Grid est une **grille de données React orientée headless (headless-first) dotée de capacités de tableur**. La grille prend en charge toute la mécanique d'interaction tableur — identité logique des cellules, sélection, géométrie des plages, sessions d'édition, navigation clavier, presse-papiers, remplissage/remplacement, historique annuler/rétablir, pipelines modulaires de lignes/colonnes et indexation de virtualisation — tandis que le code applicatif conserve la maîtrise complète de la récupération/mutation des données, du balisage DOM, du style/thème et des éditeurs personnalisés.

### Key Positioning Pillars

1. **API Progressive à Trois Couches depuis un Point d'Entrée Unique (`@zealakit/datagrid-react`)**
   - **Composants Prebuilt (`<DataGrid>`)** : balisage et comportements prêts à l'emploi reposant sur des `features` déclaratives (mode géré) ou une `instance` externe (mode externe).
   - **Composants Base (`<Grid>`, `<GridHeader>`, `<GridBody>`, `<GridRow>`, `<GridCell>`, `<DataGridEditor>`, etc.)** : primitives composables sans style et avec transmission de `ref`, qui protègent les attributs ARIA et d'identité gérés tout en laissant le balisage et le style au consommateur.
   - **Hooks et Fonctions (`createDataGrid`, `useDataGrid*`, assistants de props)** : accès programmatique direct et basé sur `useSyncExternalStore` à l'état de la grille, aux commandes, au dimensionnement, au presse-papiers, à l'historique, aux modules de lignes/colonnes, à l'export et à la persistance de mise en page.
   - Les trois couches opèrent sur **exactement la même instance `DataGrid`** et peuvent être combinées sur la même page ou la même grille sans dupliquer l'état.

2. **Intégration Minimale et Ciblée de `@zealakit/ui-engine`**
   - `@zealakit/ui-engine` est utilisé strictement pour l'infrastructure de page transversale : annonces de région dynamique à l'échelle de la page pour les lecteurs d'écran (`announce`) et coordination de la pile Escape/superpositions (`createLayer`).
   - `@zealakit/ui-engine` n'est **pas** un système de style, un fournisseur de thème ni un kit de composants visuels pour la grille.

3. **Ergonomie de Premier Plan pour les Développeurs Humains et les Agents de Code IA**
   - **Pour les Développeurs Humains :** aucune importation de sous-chemin requise, inférence de types TypeScript sur les définitions de colonnes et les writers, packs de messages i18n intégrés (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`) et diagnostics de développement à l'exécution (p. ex. avertissement `columns-identity-churn`).
   - **Pour les Agents de Code IA :** invariants d'état déterministes, codes d'erreur explicites (`DG0001`–`DG0012`), schémas d'appels interdits clairs et règles de frontières sans ambiguïté appliquées par des scripts automatisés du dépôt (`check:domains`, `check:isolation`, `api:check`, `validate:package`, `validate:tree-shaking`).

---

## 3. Target Personas & Core Use Cases

### 3.1 Target Personas

| Persona | Couche d'entrée principale | Objectifs et préoccupations clés | Pièges courants et garde-fous |
| --- | --- | --- | --- |
| **Développeur React adoption rapide / débutant** | Prebuilt `<DataGrid>` (Mode géré) | Livrer rapidement un tableau éditable ou en lecture seule avec tri, filtrage, pagination ou presse-papiers sans câbler manuellement des stores d'état. | 1) Définir `columns` en ligne à chaque rendu déclenche l'avertissement `columns-identity-churn` après 3 rendus — mémoïsez `columns` ou définissez-les hors du rendu.<br>2) Modifier les `features` de capacité/module (`history`, `sorting`, `filtering`, etc.) ou `onCellsChange` recrée l'instance gérée.<br>3) Attendre des thèmes CSS intégrés — le balisage et les styles restent sous la responsabilité de l'application.<br>4) Activer `cut`/`paste`/`history`/`fillHandle` sans fournir `onCellsChange` désactive silencieusement les écritures par lot. |
| **Développeur avancé / UI personnalisée** | Composants Base (`<Grid*>`) + Hooks (`createDataGrid`, `useDataGrid*`) | Construire des mises en page de tableau sur mesure, des éditeurs spécifiques (y compris portals/popovers), des barres d'outils externes, des volets figés/collants ou des virtualiseurs personnalisés partageant un même store. | 1) Créer `createDataGrid(...)` dans le rendu — créez-le hors du rendu ou dans un initialiseur stable.<br>2) Compter sur blur/unmount pour valider automatiquement les éditions — les validations/annulations doivent être explicites.<br>3) Appeler `useDataGridState` dans chaque cellule au lieu de `useDataGridCell` par cellule provoque le re-rendu de toute la grille. |
| **Agent de Code IA** | Les 3 couches (en respectant la frontière `core → dom → react`) | Générer des intégrations correctes, sûres sur le plan des types et accessibles sans enfreindre les invariants Core/Adapter ni introduire d'antipatterns. | Respecter le contrat explicite d'invariants et de schémas interdits à la Section 3.3. |

### 3.2 Primary Business Workflows

1. **Tableaux CRUD d'Administration et d'Exploitation**
   - Colonnes typées (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), éditabilité par cellule (`isCellEditable`), validation de champ synchrone/asynchrone (`validate`), cycle de vie explicite de validation/annulation, sélection de lignes par case à cocher (module `rows` avec sélection globale en mode exclusion O(1)) et planification d'insertion/suppression/duplication/réorganisation de lignes via `commitRowChanges`.
2. **Tableur et Saisie de Données en Masse**
   - Sélection d'une cellule unique et de plage rectangulaire `{ anchor, focus }` (`Shift+Arrow`, `Shift+Click`, glisser au pointeur avec `useDataGridAutoScroll` optionnel, `Shift+Space` pour la ligne, `Ctrl/Cmd+Space` pour la colonne, `Ctrl/Cmd+A` pour tout).
   - Copier/couper/coller dans le presse-papiers du navigateur via TSV et analyse/sérialisation HTML `<table>` sans DOM, collage en mosaïque (`fill: "tile"`), protection contre l'injection de formules (`formulaGuard`, par défaut `"prefix-quote"` en Prebuilt), poignée de remplissage par glisser (`"copy" | "series"`), écritures groupées (`transaction`, `fill`, `replace`), `Ctrl/Cmd+Enter` pour valider sur la plage, annuler/rétablir avec détection de conflits (limite par défaut `100`) et gestion sûre de la composition IME/Telex (`isComposing` + `keyCode === 229`).
3. **Tableaux de Données Serveur avec Cache par Blocs**
   - Cache de blocs `data-source` avec éviction LRU (n'évinçant jamais le bloc de la ligne active ou en cours d'édition), annulation par `AbortSignal` lors des changements de tri/filtrage, rejet des réponses obsolètes, lignes de remplacement navigables et non éditables (`{ kind: "placeholder", index }`), hooks de chargement et d'écritures en attente (`useDataGridLoading`, `useDataGridPendingWrites`), et surcouches d'écriture `"optimistic"` optionnelles n'enregistrant dans l'historique qu'après confirmation du serveur.
4. **Vues Hiérarchiques, Groupées et Maître-Détail**
   - Module `tree` (`getParentId`, `flattenSubRows`, modes de filtrage `keep-ancestors`/`leaf-only`, attributs ARIA `treegrid`).
   - Module `grouping` (groupement multi-colonnes, agrégats intégrés `sum`/`avg`/`min`/`max`/`count`/`countDistinct` ou fonctions d'agrégation personnalisées, pied de groupe optionnel, `GroupRowId` synthétiques).
   - Panneaux dépliables `rowDetail` et lignes figées en haut/bas `pinnedRows`.

### 3.3 AI Coding Agent Golden Rules & Forbidden Patterns

- **Ne jamais** importer `@zealakit/datagrid` ou `@zealakit/datagrid-dom` directement dans le code consommateur/applicatif ; importer exclusivement depuis `@zealakit/datagrid-react`.
- **Ne jamais** muter les lignes sources dans un brouillon d'éditeur ; les brouillons vivent uniquement dans la session d'édition Core jusqu'à ce que `commitEdit` / `commitCellChanges` réussisse.
- **Ne jamais** passer à la fois `instance` et des props gérées (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) à `<DataGrid>` (lève une erreur synchrone dans `packages/react/src/components/prebuilt/data-grid.tsx`).
- **Ne jamais** combiner les modules `grouping` et `tree` sur la même grille (tous deux enregistrent une étape de vue `group` et lèvent `DG0011`).
- **Ne jamais** appeler `updateView({ columns })` lors de l'utilisation d'un `dataSource` serveur (supprime les accesseurs serveur enveloppés).
- **Ne jamais** émettre de commandes de sélection/plage/édition/vue/capacité à l'intérieur d'une passe synchrone de notification du store (`DG0004`, sauf commandes de sélection réentrantes différées).
- **Ne jamais** modifier la sélection ou la plage pendant qu'une session d'édition est active (`DG0005`).

---

## 4. Functional Requirements

| Domaine | Résumé des exigences | Implémentation / API réelle |
| --- | --- | --- |
| **Identité Logique** | Chaque cellule est adressée par `{ rowId, columnId }` dérivé de `getRowId` et des ID de colonne, jamais par des indices de tableau. Les ID de ligne/colonne dupliqués doivent échouer atomiquement (`DG0001`, `DG0002`). | `packages/core/src/foundation/`, `packages/core/src/store/kernel.ts` |
| **Sélection et Plages** | Une cellule active, une cellule sélectionnée et une seule plage `{ anchor, focus }` ; contrôlées par capacités (`selectable`, `rangeSelectable`) ; `Shift+Arrow`, `Shift+Click`, glisser au pointeur, `Home`/`End`, `PageUp`/`PageDown`, `Ctrl/Cmd+Arrows`. | `packages/core/src/selection/`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection` |
| **Cycle de Vie d'Édition** | Les brouillons isolent la saisie non validée (égalité `Object.is`) ; la validation précède l'enregistrement ; aucune validation sur blur/unmount/scroll ; les résultats de validation/enregistrement asynchrones sont protégés par l'ID de session, la révision du brouillon et `AbortSignal`. Le démontage/remontage virtualisé préserve la session et restaure le focus de l'éditeur. | `packages/core/src/editing/`, `DataGridEditor`, `useDataGridEditing`, `useDataGridEditorFocusTarget` |
| **Capacités et Permissions** | Contrôle au niveau de la grille (`editable`, `selectable`, `rangeSelectable`, `clipboard.{copy,cut,paste}`) et par cellule (`isCellEditable`). Mises à jour à l'exécution via `setCapabilities` / `setCellEditabilityResolver` ; la désactivation de `editable` annule les éditions actives ; les cibles en lecture seule émettent `aria-readonly`. | `packages/core/src/grid/runtime-config.ts`, `packages/core/src/view/` |
| **Pipeline Modèle de Lignes et Colonnes** | Ordre canonique des étapes : `filter → sort → group → paginate` (+ étape finale `pin` dans `rows`). Les lignes éditées restent figées sur place jusqu'à la fin de l'édition (`deferReorderWhileEditing`, par défaut `true`). Le module de colonnes gère visibilité, ordre, épinglage gauche/droite, groupes d'en-têtes multiniveaux et largeurs `flex` (`setContainerWidth`). | `packages/core/src/modules/`, `packages/core/src/row-model/`, `packages/core/src/columns/`, `packages/core/src/rows/` |
| **Presse-papiers, Remplissage et Historique** | Presse-papiers TSV + HTML `<table>`, collage en mosaïque, `clipboardCodec` par colonne, `formulaGuard` (`"off" \| "prefix-quote" \| "strip"`), poignée de remplissage (`"copy" \| "series"`), écritures groupées (`transaction`/`fill`/`replace`) et annuler/rétablir en mémoire avec vérification de conflits (limite par défaut `100`). | `packages/core/src/clipboard/`, `packages/core/src/fill/`, `packages/core/src/history/` |
| **Virtualisation** | Index de tailles par arbre de Fenwick sur le dimensionnement Core (`useDataGridVirtualizer`) + `useDataGridAutoScroll`. Prebuilt active automatiquement la virtualisation des lignes lorsque `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`), avec une hauteur de fenêtre par défaut de `480px` et un overscan de `5` lignes. | `packages/react/src/virtualization/`, `packages/react/src/components/prebuilt/features.ts` |
| **Sérialisation et Interopérabilité** | Export CSV RFC 4180, export CSV par blocs (async-generator/chunked sur blocs serveur), import CSV via `pasteText`, matrice d'export (`getDataGridExportMatrix`), modèle/HTML d'impression (`printDataGrid`), persistance de mise en page assainie (`sanitizeLayoutState` + `useDataGridLayoutState`) et interopérabilité TanStack Table (`fromTanStackTable`). | `packages/core/src/serialization/`, `packages/react/src/data-export/`, `packages/react/src/layout/`, `packages/react/src/tanstack/` |
| **Accessibilité et i18n** | Focus DOM réel + `tabIndex` itinérant (sans `aria-activedescendant`), repli `tabIndex=-1` du conteneur, inversion horizontale des flèches RTL (`direction: "auto"`), `tabBehavior` (`"navigate"` par défaut contre `"exit"`), annonces live-region et pile de couches `@zealakit/ui-engine`, et packs de messages Prebuilt EN/VI/zh-CN. | `packages/react/src/a11y/`, `packages/react/src/announcements/`, `packages/react/src/components/prebuilt/messages/` |

---

## 5. Non-Functional Requirements

1. **Performance de Rendu et Algorithmique**
   - Abonnements granulaires par cellule via `useSyncExternalStore` + `subscribeCell` : les éditions de données d'une seule cellule, collages, coupes et annulations ne réaffichent que les cellules affectées ; les mises à jour de brouillon seul ne réaffichent pas les cellules non éditées.
   - Le calcul différentiel de plage par drapeaux binaires (`inRange`, `isAnchor`, `edges`) s'exécute en `O(min(observed, changed region))`.
   - `updateView({ rows })` et `patchRows` empruntent un chemin rapide `O(replaced rows)` lorsque la longueur, les ID et l'ordre correspondent.
   - Copier/couper/coller dans le presse-papiers applique `maxCells` (par défaut `100,000`) en amont ; la validation par cellule lors du collage utilise une concurrence bornée (`pasteValidationConcurrency`, par défaut `16`).
2. **Taille de Bundle et Tree-Shaking**
   - La taille gzippée combinée de tous les fichiers `.js` dans `packages/{core,dom,react}/dist` doit rester dans la limite de **`170,890` octets gzip ± 2 %** (**`174,307` octets max** selon `scripts/size-budget.json` et `scripts/check-size.ts`).
   - Le paquet doit maintenir `"sideEffects": false` et réussir la vérification de tree-shaking en production Vite sur les bundles Hooks-only, Base-only, Prebuilt-only et Mixed-API (`scripts/validate-tree-shaking.ts`).
3. **Sécurité et Frontières DOM Sûres**
   - Le texte de tableur copié/coupé prend en charge `formulaGuard` (Prebuilt utilise `"prefix-quote"` par défaut) pour neutraliser les caractères initiaux `=`, `+`, `-`, `@`, `\t`, `\r` sur les valeurs chaînes tout en préservant les types numériques.
   - Zéro puits d'injection HTML dans `packages/` et `examples/` : `scripts/check-html-sinks.ts` bloque `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")` et `style.cssText`.
   - Les messages `GridError` / `GridRangeError` n'intègrent jamais d'ID de ligne ou de colonne (`details` transporte les ID structurés).
   - `sanitizeLayoutState` ne lève jamais d'exception sur du JSON non fiable, supprime les clés de pollution de prototype (`__proto__`) et plafonne la taille de la charge utile de mise en page.
4. **Architecture, Isolation et Portabilité**
   - DAG de domaines strict appliqué par `scripts/check-domains.ts`.
   - Isolation inter-composants (Rule X36) appliquée par `scripts/check-isolation.mjs` (aucune référence à des composants frères `@zealakit/*` autres que `@zealakit/ui-engine`).
   - Fuites de chemins internes de l'espace de travail bloquées par `scripts/check-internal-leak.ts`.
   - Noms de fichiers source en kebab-case imposés par `scripts/check-file-names.ts`.
   - Les dépendances peer externes (`react`, `react-dom`, `@zealakit/ui-engine`) ne doivent jamais être embarquées dans `dist/`.

---

## 6. Release Scope (`v1.0.0-beta.1`) vs. Deferred Scope

| Dans le périmètre (`v1.0.0-beta.1`) | Explicitement différé / Hors périmètre |
| --- | --- |
| API publique à trois couches `@zealakit/datagrid-react` + `core` et `dom` embarqués | Publication de `@zealakit/datagrid-vue` / `@zealakit/datagrid-svelte` (selon `AGENTS.md` / `.changeset/README.md` ; voir Section 8) |
| Presse-papiers TSV + sous-ensemble HTML `<table>` sans DOM (`parseClipboardHtml` / `serializeClipboardHtml`) | Formats de presse-papiers binaires/XML propres à Rich/Excel ; générateur de fichiers XLSX intégré (les applications utilisent `getDataGridExportMatrix`) |
| Plage rectangulaire unique `{ anchor, focus }` | Sélection multi-plages / plages disjointes |
| Historique d'opérations en mémoire (limite `100`), avec vérification de conflits | Historique collaboratif, persistant ou de voyage dans le temps |
| Emplacement `DataGridEditor` par cellule + intégration `createLayer` | Décision finale de placement de la couche d'éditeur flottant (ADR 0006 reste Open) |
| Modèle d'éditabilité et de capacités (`editable`, `selectable`, `rangeSelectable`, `isCellEditable`, `aria-readonly`) | Modèle de capacités ARIA séparé pour l'état `disabled` |
| Assistant d'interopérabilité `fromTanStackTable` | Adaptateur complet dédié à TanStack Table (ADR 0007 Deferred) |
| Modules `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columns`, `rows`, `fill`, `data-source` | `crossPageNavigation: "turn-page"`, tri des groupes par agrégat, pied de groupe figé, saut vers la cellule non vide tenant compte des données |

---

## 7. Acceptance Criteria & Phase 13 Release Readiness

### 7.1 Automated Release Gates

Toutes les vérifications du [`package.json`](../../../package.json) racine doivent réussir avant la publication :
1. **`pnpm check`** : exécute `pnpm build`, `pnpm typecheck`, `pnpm test` (suite unitaire/jsdom Vitest), `pnpm check:isolation`, `pnpm test:scripts`, `pnpm lint` (`oxlint`), `pnpm format:check` (`oxfmt`), `pnpm check:domains`, `pnpm validate:package`, `pnpm api:check` (`@microsoft/api-extractor` face à `packages/react/etc/public-api.d.ts`), `pnpm size:check`, `pnpm readme:check`, `pnpm check:local-engine`, `pnpm check:html-sinks`, `pnpm check:engine-usage`, `pnpm check:internal-leak` et `pnpm check:file-names`.
2. **Portes RC supplémentaires** : `pnpm validate:tree-shaking` (vérification DCE Vite), `pnpm test:browser` (Vitest browser + Playwright), `pnpm compat` (matrice de compatibilité React/TypeScript), `pnpm bench` (benchmarks core + React) et `pnpm release:check` (validation des tarballs et manifestes dans `scripts/publish.ts`).

### 7.2 Known Phase 13 Gaps & Trade-offs

- **Matrice manuelle lecteurs d'écran et IME non exécutée :** [`docs/specs/a11y-matrix/a11y-matrix.fr-FR.md`](../a11y-matrix/a11y-matrix.fr-FR.md) liste les scénarios NVDA, JAWS, VoiceOver (macOS/iOS), TalkBack et Safari/Firefox CJK + Telex vietnamien avec le statut `not run`.
- **Matrice d'hydratation incomplète :** le [`README.md`](../../../README.md) racine indique que les matrices manuelles de lecteurs d'écran et d'hydratation SSR ne sont pas terminées pour `v1.0.0-beta.1`.
- **Test navigateur restreint à Chrome :** `packages/react/tests/browser/grid.browser.test.tsx:91` utilise `it.skipIf(!navigator.userAgent.includes("Chrome"))`.
- **Compromis clavier et pointeur :** `Tab`/`Shift+Tab` restent bornés dans la grille par défaut (`tabBehavior: "exit"` est optionnel) ; le défilement automatique lors du glisser au pointeur est optionnel via `useDataGridAutoScroll`.

---

## 8. Discrepancies & Follow-ups

Les écarts suivants ont été observés lors de l'audit initial et **ont été corrigés** (politique multi-adaptateur `1.0.0-beta.1`) :

1. **`scripts/check-local-engine.ts` face à `packages/react/package.json` et `scripts/validate-package.ts`** : `scripts/check-local-engine.ts:22-26` échoue si un paquet liste `@zealakit/ui-engine` dans `peerDependencies`, contredisant directement `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` et `scripts/validate-package.ts:206-210` (qui exigent `@zealakit/ui-engine` dans `peerDependencies`). De plus, `packages/vue`, `packages/svelte` et `packages/vanilla` importent `@zealakit/ui-engine` dans `src/` tout en ne le listant que dans `devDependencies`, et non dans `peerDependencies`.
2. **`scripts/check-engine-usage.ts` exige `@zealakit/ui-engine` dans `packages/dom/src`** : `scripts/check-engine-usage.ts:5` inclut `"dom"` dans `REQUIRED_PACKAGES`, mais `packages/dom/src` ne contient aucune importation de `@zealakit/ui-engine`.
3. **Publiabilité des adaptateurs Vue / Svelte / Vanilla** : `AGENTS.md` (lignes 24, 31, 61) et `.changeset/README.md` indiquent que seul `@zealakit/datagrid-react` est publiable tandis que Vue/Svelte sont privés/non publiés, alors que `packages/{vue,svelte,vanilla}/package.json` définissent `"private": false`, `"version": "1.0.0-beta.1"` et `"publishConfig": { "access": "public" }` ; `scripts/validate-package.ts:159-160` impose que Vue et Svelte soient publiables ; `scripts/publish.ts:8-13` empaquette/publie les quatre adaptateurs ; et `artifacts/` contient les tarballs `1.0.0-beta.1.tgz` pour les quatre.
4. **La section « Scope and limitations » du `README.md` racine est en retard sur les fonctionnalités implémentées** : `README.md:115-118` indique qu'il n'y a pas de tri, filtrage, pagination, virtualiseur, presse-papiers HTML ni poignée de remplissage intégrés, alors que tout cela est implémenté et exporté dans `packages/react/src/index.ts`.
5. **Code d'erreur `DG0012` absent de `packages/core/README.md`** : `packages/core/src/foundation/errors.ts:17` définit `DG0012` (ordre de patch de ligne invalide, levé dans `packages/core/src/view/row-patch.ts:56,63`), mais `packages/core/README.md:375-387` s'arrête à `DG0011`.
6. **Table des modules dans `packages/core/README.md` incomplète** : `packages/core/README.md:32-45` documente 12 dossiers de domaine et omet 6 dossiers actifs (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) présents dans `packages/core/src/`, `packages/core/package.json` et `scripts/check-domains.ts`.
7. **Formulation du modèle de capacités dans `AGENTS.md` et `packages/core/README.md`** : `AGENTS.md:31-32,211` et `packages/core/README.md:425-426` affirment qu'aucun modèle de capacités disabled/read-only n'existe, alors que `capabilities`, `isCellEditable`, `setCapabilities` et `aria-readonly` sont implémentés et documentés dans `packages/core/README.md:77-119` et `packages/react/CHANGELOG.md:38-45` (seul un modèle d'état/ARIA `disabled` distinct est absent).
8. **Alias de prop `grid` déprécié sur Prebuilt `DataGrid`** : `AGENTS.md:161-163` mentionne un alias `grid` déprécié sur `DataGrid`, mais `packages/react/src/components/prebuilt/data-grid.tsx` et `props-types.ts` n'acceptent que `instance`.
