# @zealakit/datagrid

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)

Le moteur principal headless et indépendant des frameworks de Zealakit Data Grid (Zealagrid). Ici, il n'y a ni DOM, ni React, ni Vue, ni Svelte — uniquement de l'état, des commandes et des abonnements.

## Installation

```bash
pnpm add @zealakit/datagrid
```

Si vous utilisez un adaptateur de framework (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte` ou `@zealakit/datagrid-vanilla`), installez `@zealakit/datagrid` avec votre adaptateur et `@zealakit/ui-engine`.

## What it is

`createGridStore(options)` renvoie un store par instance. L'adaptateur appelle les commandes et lit les instantanés ; le store notifie les abonnés lorsque l'état d'interaction change.

```ts
const store = createGridStore({
  rows,
  columns,
  getRowId,
  validateEdit,
  commitEdit,
  commitCellChanges,
});
store.selectCell({ rowId: 1, columnId: "name" });
store.getState(); // immutable snapshot
```

## Modules

Core est organisé par dossiers de domaine ; chacun possède un `index.ts` et est exposé en tant que sous-chemin (`@zealakit/datagrid/<domain>`). `pnpm check:domains` applique la direction des imports.

| Folder | Responsibility |
| --- | --- |
| `foundation` | `CellAddress`, égalité, garde de listeners, codes `GridError` / `GridRangeError` |
| `view` | Types de colonne/plage/capacité, ordre de navigation, modèle de cellule, géométrie de plage et indicateurs de bord |
| `store` | Noyau partagé : état, passes de notification, transaction de validation d'état |
| `headers` | Libellés de colonnes A/B/C, normalisation de la configuration d'en-tête |
| `sizing` | Dimensions par ID stable, sessions de redimensionnement, gardes min/max |
| `selection` | Cellule active/sélectionnée, plages, sélection de ligne/colonne/tout |
| `editing` | Sessions d'édition, orchestration validation/commit, types de modifications par lot |
| `history` | Annuler/rétablir basé sur les opérations |
| `clipboard` | Codec TSV balisé, planification copier/couper/coller/effacer |
| `keyboard` | `KeyboardInput` normalisé → `KeyboardResult`, raccourcis clavier, `getKeyboardIntent` (sans DOM) |
| `modules` | Contrat de module de fonctionnalité, noyau de module restreint, pipeline d'étapes de vue de row-model |
| `row-model` | Modules de tri, filtrage, recherche, groupement, agrégats, arborescence et pagination |
| `columns` | Visibilité des colonnes, ordre, épinglage, groupes d'en-têtes multiniveaux et largeurs flex |
| `rows` | Sélection de lignes par case à cocher, panneaux de détails, lignes épinglées et planificateurs CRUD de lignes |
| `fill` | Écritures groupées (`transaction`, `fill`, `replace`), continuation de séries, erreurs par cellule |
| `data-source` | Cache de blocs serveur, éviction LRU, IDs de remplacement et couches d'écriture optimiste |
| `serialization` | Export/import CSV RFC 4180 et assainissement d'état de mise en page non fiable |
| `grid` | Racine de composition (`createGridStore`), `updateView`, changements de capacité à l'exécution |

## Invariants

1. **L'identité est logique.** `{ rowId, columnId }` provenant de votre `getRowId` et des IDs de colonne. Les IDs en double sont rejetés à la construction. Les positions dans le tableau ne sont jamais une identité.
2. **Un seul de chaque.** Au plus une cellule active, une cellule sélectionnée, une plage brute et une session d'édition par instance.
3. **La sélection est gelée pendant l'édition.** Changer la sélection ou la plage lève une erreur pendant une édition.
4. **Les brouillons ne touchent jamais `rows`.** La session détient `initialValue` / `draftValue` ; seul `commitEdit` (ou un callback par lot) peut écrire les données de l'application.
5. **Valider, puis valider (commit).** La validation précède le callback de commit optionnel ; une validation échouée laisse la session ouverte avec le brouillon intact.
6. **Les résultats asynchrones sont protégés.** Les résultats tardifs de validation/commit sont ignorés si l'ID de session, la révision du brouillon ou l'instance a changé.
7. **Les opérations nulles sont silencieuses.** Définir la même valeur ne notifie pas les abonnés et n'incrémente pas `version` (sauf les lots de presse-papiers réussis, qui l'incrémentent).
8. **Les notifications sont par cellule.** Un abonné de cellule ne se déclenche que lorsque l'appartenance, l'état d'édition ou la version de données de cette cellule change.
9. **Core est sans DOM.** Aucun événement, focus, portail, IME ou accès au presse-papiers. Les adaptateurs traduisent.
10. **Un seul écrivain.** Les lignes ne changent que via les callbacks de l'application — couper/coller/annuler inclus.
11. **Les mises à jour de vue sont atomiques.** `updateView` valide tout le modèle de lignes/colonnes avant de muter l'état ; un ID en double ou une contrainte invalide laisse la vue précédente intacte.
12. **Les listeners sont isolés.** Un listener qui lève une exception ne bloque jamais les autres, et les commandes de sélection différées se vident toujours dans la même passe. Sans `onListenerError`, la première erreur (ou un `AggregateError`) est relancée après la passe ; avec lui, les erreurs y sont signalées et rien n'est relancé. Core ne journalise jamais.
13. **Deux versions.** `version` change à chaque modification d'instantané ; `dataVersion` ne change que lorsque les données ou la vue changent, jamais lors d'un changement de sélection seul.
14. **Les capacités contrôlent les mutations.** Chaque capacité est activée par défaut. La lecture seule au niveau de la grille et l'éditabilité par cellule sont vérifiées par le store avant tout chemin de mutation.

## Capabilities

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  capabilities: {
    editable: true, // default
    selectable: true, // default
    rangeSelectable: true, // default
    clipboard: { copy: true, cut: true, paste: true }, // defaults
  },
  isCellEditable: ({ row, rowId, columnId }) => row.locked !== true,
});
```

Les capacités résolues sont disponibles via `getCapabilities()` ; l'éditabilité est interrogée avec `isCellEditable(cell)`. Priorité :

1. `editable: false` bloque l'édition indépendamment de `isCellEditable`.
2. `isCellEditable` est évalué sur l'objet ligne/colonne courant à chaque vérification ; il n'est jamais mis en cache, et un résolveur qui lève une exception est traité comme non éditable.
3. `selectable` contrôle les commandes de sélection ; `rangeSelectable` contrôle en plus la sélection de plage/en-tête. La sélection d'une seule cellule fonctionne toujours lorsque seul `rangeSelectable` est à `false`.
4. Les indicateurs du presse-papiers sont indépendants. Copier ne nécessite pas l'éditabilité ; couper/coller/effacer nécessitent l'éditabilité pour chaque cellule affectée et s'appliquent de manière atomique.

Les mutations bloquées renvoient des résultats explicites (`not-editable` avec les cellules affectées, `disabled`). Couper/coller/effacer vérifie toutes les cellules cibles avant le callback par lot, de sorte que des permissions mixtes n'écrivent jamais partiellement. Annuler/rétablir sont bloqués lorsque la grille est en lecture seule ou qu'une cellule cible n'est pas éditable ; les piles d'historique restent inchangées. Les capacités peuvent changer à l'exécution sans recréer l'instance :

```ts
store.setCapabilities({ editable: false }); // { status: "updated" | "unchanged" }
store.setCellEditabilityResolver(({ row }) => !row.locked); // or null to remove
```

Désactiver `editable` annule une édition active ; désactiver `rangeSelectable` replie la plage. Seules les cellules observées dont l'éditabilité a basculé sont notifiées, et les abonnés d'état reçoivent une nouvelle `version`. Les deux lèvent une erreur s'ils sont appelés pendant qu'une passe de notification est en cours. Les permissions par cellule suivent également `updateView`, et une session d'édition est annulée si sa cellule perd son éditabilité.

## Cell range state

`getCellRangeInfo(cell)` renvoie `{ inRange, isAnchor, edges }` ; `edges` marque les côtés de la cellule qui se trouvent sur le périmètre de la plage (`null` hors d'une plage). Les abonnés de cellule sont notifiés lorsque l'appartenance, l'ancre ou les bords basculent, donc étendre une plage ne touche que les nouveaux membres et l'ancien périmètre, jamais l'intérieur.

## Keyboard

Raccourcis par défaut (normalisés, sans DOM) : flèches, Shift+flèches (étendre), Ctrl/Cmd+flèches (sauter au bord de la grille ; Shift étend), Home/End et Ctrl/Cmd+Home/End (début et fin de ligne/grille ; Shift étend), PageUp/PageDown (Shift étend), Delete/Backspace (`clear-requested` ; l'adaptateur exécute `clearSelectedCells`), Shift+Space (sélectionner la ligne), Ctrl/Cmd+Space (sélectionner la colonne), Ctrl/Cmd+A (tout sélectionner). Space simple démarre toujours la saisie pour éditer (type-to-edit). Tab, Enter, Escape, F2 et type-to-edit sont fixes.

`KeyboardOptions.bindings` remplace les raccourcis par intention (`DEFAULT_KEYBOARD_BINDINGS` liste les noms). Une intention listée est liée exactement aux raccourcis donnés ; `null` la désactive. Le saut tenant compte des données vers la prochaine cellule non vide n'est pas implémenté ; les déplacements au bord vont jusqu'à la limite de la grille.

## Feature modules

`GridOptions.modules` compose les modules de fonctionnalités à la création. Un module reçoit un noyau restreint (lire les instantanés, `notifyCells`, `touchDataCells` et `commitCellChanges` sous le verrou d'écriture ; pas de maps mutables brutes) et renvoie `{ api, getState?, subscribe?, deriveView?, onViewChange?, onDispose? }`. Recherchez-en un avec `store.getModule(name)`. Les noms doivent être uniques (`DG0010`).

Les étapes de modèle de lignes (`deriveView`) ont un type : `filter | sort | group | paginate`. Elles s'exécutent dans cet ordre canonique quel que soit l'ordre de déclaration (`store.deriveRowOrder(rowIds)`) ; deux étapes d'un même type sont rejetées (`DG0011`). L'ordre de navigation suit automatiquement la vue affichée dérivée.

## Row model: sorting, filtering, search, tree, pagination

Les fonctionnalités de modèle de lignes sont des modules (`GridOptions.modules`). Le pipeline possède les lignes **source** et dérive les lignes **affichées** à travers des étapes dans un ordre fixe : filter → sort → group (tree) → paginate. La sélection, la plage, le presse-papiers, l'historique et la virtualisation ne voient que les lignes affichées, il n'y a donc pas de second modèle de sélection ; l'ordre affiché est appliqué via la même mise à jour de vue que `updateView`, qui contraint la sélection et replie une plage invalide.

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  modules: [createSortingModule(), createFilteringModule(), createPaginationModule()],
});
```

- **Sorting** (`createSortingModule`) : `SortingModel` multi-colonnes, stable, un calcul de clé par ligne et par exécution, comparateurs `compareText` (`Intl.Collator`, numeric), `compareNumber`, `compareDate`, `compareBy` et `autoCompare` pour types mixtes. Les options de colonne résident sur `GridColumn.sort` (`sortable`, `comparator`, `value`, `undefined`, `descFirst`). `toggleSort` alterne asc → desc → none. `manual: true` stocke uniquement le modèle.
- **Filtering** (`createFilteringModule`) : ET logique entre colonnes plus un filtre rapide ; intégrés `includesText` (insensible à la casse/aux diacritiques), `equals`, `notEquals`, `inSet`, `between`, `isEmpty`, `isNotEmpty`, `startsWith`, `regex` (longueur plafonnée, un motif invalide ne correspond à rien) et arbres `FilterExpression` (`filter.fn: "expression"`). `getColumnFacets` renvoie des valeurs de style Excel et des comptes sur les lignes passant tous les autres filtres. Options de colonne : `GridColumn.filter`.
- **Search** (`createSearchModule`) : rechercher et surligner, pas filtrer. Les correspondances sont des adresses de cellules dans l'ordre de navigation (plafonnées à `maxMatches`) ; `next`/`previous` déplacent la cellule active.
- **Tree** (`createTreeModule({ getParentId })`) : les lignes d'arborescence sont des lignes de données ordinaires. Les nœuds frères conservent l'ordre de tri ; `filterMode` est `keep-ancestors` (par défaut) ou `leaf-only`. `flattenSubRows` transforme des données imbriquées en liste plate. `getRowInfo(rowId)` renvoie depth, `canExpand`, `expanded`, `setSize` et `posInSet` pour ARIA.
- **Pagination** (`createPaginationModule`) : découpe l'ordre aplati ; `manual: true` + `rowCount` pour la pagination serveur. Une plage dont les extrémités sortent de la page se replie sur la cellule active. Franchir une limite de page au clavier s'arrête au bord (cela ne tourne pas la page).
- **Grouping** (`createGroupingModule`) : regroupe par une ou plusieurs colonnes avec des agrégats (`GridColumn.aggregate` : `sum`, `avg`, `min`, `max`, `count`, `countDistinct` ou une fonction) et un pied de page optionnel. Les en-têtes de groupe et le pied de page sont des **lignes synthétiques** avec des `GroupRowId` internés (`{ kind, path }`, des chemins égaux donnent le même objet). Core ne les passe jamais aux callbacks de l'application, elles ne sont jamais éditables, coller et couper les ignorent (`not-editable`), et copier écrit leur texte affiché : la clé de groupe dans la colonne groupée, et un agrégat calculé paresseusement et mis en cache ailleurs. `getRowKind`, `getRowInfo` (profondeur, compteurs ARIA), `getGroupChildren` et `getAggregate` les décrivent. Éditer une cellule de données invalide uniquement les agrégats de ses groupes ancêtres et notifie exactement ces cellules ; remplacer les lignes source les rafraîchit après l'application de la vue. Le module enveloppe les colonnes que voit Core afin que les lignes synthétiques puissent fournir des valeurs (`store.getCellValue(cell)` lit la valeur affichée). Il ne peut pas être combiné avec le module d'arborescence (tous deux sont des étapes `group`). Avec le groupement, les `rowId` de la vue peuvent être des `GroupRowId`.

Règles : les commandes trier/filtrer/déplier ne lèvent jamais d'erreur pendant l'édition ; la ligne éditée est **épinglée sur place** jusqu'à la fin de l'édition (`rowModel.deferReorderWhileEditing`, par défaut `true`), puis se déplace. `rowModel.selectionOnHide` est `"clamp"` (par défaut) ou `"clear"`. Un changement de données ne ré-exécute que les étapes qui lisent la colonne modifiée (éditer une colonne non triée ne retrie jamais). Les lignes masquées sont exclues de copier/coller et ne peuvent être annulées tant qu'elles ne sont pas à nouveau visibles. `getRowSourceIndex(rowId)` et `getSourceRowCount()` exposent les positions source. Non implémenté : `crossPageNavigation: "turn-page"`, le tri des groupes par un agrégat et un pied de page épinglé (le pied de page est la dernière ligne de la dernière page).

## Column layout

`createColumnsModule` (`@zealakit/datagrid/columns`) possède une vue de colonnes `{ order, hidden, pinned: { left, right } }` et des `groups` d'en-tête optionnels. C'est une étape de colonnes dans le pipeline : l'hôte conserve les colonnes source et n'applique que celles affichées à Core (épinglées à gauche, centre, épinglées à droite), de sorte que la navigation, le presse-papiers et la sélection voient un seul modèle de colonnes. Les commandes (`setColumnHidden`, `toggleColumn`, `showAllColumns`, `moveColumn`, `setColumnOrder`, `pinColumn`) renvoient un statut (`unchanged`, `unknown-column`, `not-hideable`, `not-reorderable`, `last-visible`) ; les déplacements sont bornés au groupe d'épinglage de la colonne. Les colonnes acceptent `hideable`, `reorderable` et `flex` ; `setContainerWidth` distribue la largeur restante aux colonnes `flex` jusqu'à ce qu'une largeur utilisateur les fixe. Un déplacement re-dérive la vue une fois (`subscribeView`) et ne notifie aucun abonné de cellule.

## Row features

`createRowsModule` (`@zealakit/datagrid/rows`, installé en tant que `rows()` dans React) ajoute :

- **Sélection de lignes** (enregistrements cochés, distincte de la plage de cellules) : `{ mode: "include" | "exclude", ids }`. Tout sélectionner utilise le mode exclusion (O(1), « tout sauf ») ; `toggleRow`, `selectRows`, `selectRowRange` (ordre affiché), `selectAllRows({ scope })`, `getRowSelectionSummary` et `subscribeRowChecked` par ligne. `isRowSelectable` et `mode: "single"` sont respectés ; effacer la sélection de lignes ne touche jamais la plage de cellules.
- **Lignes de détails** : état d'expansion, `getDetailPanelId` (pour `aria-controls`) et `setRowDetailHeight`. Le panneau n'est pas une ligne de navigation.
- **Lignes épinglées** : une étape finale `pin` du pipeline qui place les lignes du haut/bas aux extrémités de l'ordre de navigation.
- **Opérations sur les lignes** : `insertRows`, `deleteRows`, `duplicateRows`, `moveRows` sont des planificateurs qui appellent `commitRowChanges(ops)` ; Core ne mute jamais les lignes. Chaque opération réussie est une entrée de la propre pile d'annulation avec vérification de conflit du module (`undoRows`/`redoRows` ; les piles n'avancent qu'après succès). Le réordonnancement est bloqué lorsqu'un tri est actif (`reorder-blocked-by-sort`), sauf si `allowReorderWhileSorted` est activé.

## Spreadsheet editing: grouped writes, fill, tiling, replace, HTML clipboard

- **Écritures groupées** (domaine `fill`) : transactions, remplissage et remplacement partagent un même chemin (verrou d'écriture, validation comme pour coller, revérification d'éditabilité, un `commitCellChanges`, une opération d'historique, notifications de données). `transaction(fn, { label })` met en file `tx.set(cell, value)` ; les types d'opération d'historique sont `"transaction"`, `"fill"`, `"replace"` (avec un `label` optionnel). Un changement de données pendant la validation fait échouer l'écriture. La dernière erreur de validation d'une écriture échouée est conservée par cellule (`getCellError`, effacée à l'écriture suivante de la cellule).
- **Remplissage (Fill)** : `planFill(source, target, { mode })` → `applyFill(plan)` (les plans portent version/ID comme pour coller). La cible est toute la plage résultante et doit étendre la source le long d'un axe d'un seul côté. `"series"` continue les nombres linéaires, les dates à pas constant de jours/mois et les textes avec un nombre final, avec `column.fillSeries` comme hook personnalisé ; sinon il copie. `fillSelection("down" | "right")` correspond à Ctrl+D / Ctrl+R (`fill-down` / `fill-right` sont des raccourcis optionnels).
- **Collage en mosaïque (Tiling paste)** : `planPaste(data, undefined, { fill: "tile" })` répète le bloc sur une plage sélectionnée qui en est un multiple entier.
- **Remplacer** : `search.replaceCurrent/replaceAll(text)` écrivent via une écriture groupée ; les correspondances non éditables sont signalées dans `skipped`, les colonnes typées sont converties via `clipboardCodec.parse`. Aucun raccourci par défaut.
- **Ergonomie d'édition** : `enterDirection` (`"down"`, `"right"`, `"none"`), et `commitEditToRange(sessionId)` (Ctrl/Cmd+Enter dans les éditeurs) écrit le brouillon dans la plage où l'édition a commencé.
- **Presse-papiers HTML** : `parseClipboardHtml` / `serializeClipboardHtml` lisent et écrivent le sous-ensemble `<table>` sans DOM (tokeniseur ; texte uniquement ; script/style ignorés ; les spans s'étendent en cellules vides ; les indices Excel `x:num`/`x:bool` et Sheets `data-sheets-value` deviennent des valeurs typées ; mêmes limites de taille que TSV).

## Dynamic data view

`updateView({ rows?, columns? })` remplace le modèle de lignes et/ou de colonnes sans recréer le store. Les dimensions omises sont conservées.

- **Atomique.** Les IDs en double et les contraintes de taille invalides lèvent une erreur avant tout changement d'état.
- **L'identité d'abord.** Le réordonnancement conserve `{ rowId, columnId }` ; les nouveaux IDs deviennent navigables, les IDs supprimés cessent de l'être.
- **`unchanged`** signifie qu'aucun tableau de dimension n'a été fourni sous forme de référence différente. Un nouveau tableau avec des éléments identiques reste une mise à jour, mais les cellules ne sont notifiées que lorsque leur résultat effectif de `getValue` change (`Object.is`).
- **Sélection.** Une cellule active/sélectionnée valide est conservée. Une cellule supprimée est ramenée à la ligne/colonne survivante la plus proche à sa position précédente ; le résultat signale `clamped`. S'il ne reste aucune cellule valide, la sélection est signalée comme `cleared`. Une plage n'est conservée que tant que les deux extrémités existent ; sinon elle se replie (la plage brute devient `null`) et les bornes sont recalculées selon le nouvel ordre.
- **Édition.** Une cellule en cours d'édition valide conserve sa session et son brouillon lors du remplacement et du réordonnancement des lignes/colonnes. Supprimer la cellule en cours d'édition annule la session. Si une validation/un commit asynchrone est en cours et que son objet ligne ou colonne est remplacé, la session est annulée afin que le résultat obsolète ne puisse pas être appliqué. Core ne fait jamais d'auto-commit lors d'une mise à jour de vue.
- **Historique.** L'historique n'est ni réécrit ni jeté. Les opérations ciblant des cellules supprimées renvoient `invalid-cell` ; réintroduire le même ID rend l'opération de nouveau éligible, sous réserve de la vérification normale de conflit avec la valeur actuelle.
- **Dimensionnement.** Les largeurs/hauteurs explicites sont conservées par ID, bornées aux nouvelles contraintes et élaguées pour les IDs supprimés. Les nouveaux IDs utilisent les valeurs par défaut configurées. Les libellés d'en-tête et les bornes de plage sont recalculés à partir du nouvel ordre.
- **Notifications.** Les cellules modifiées obtiennent une nouvelle version de données ; les cellules inchangées ne notifient pas. Les abonnements d'en-tête se déclenchent lorsque les libellés/indices changent. L'appartenance à la plage est recalculée lors du réordonnancement, de l'insertion et de la suppression.

Le tri, le filtrage et la pagination restent sous la responsabilité de l'application : calculez le tableau de lignes souhaité et appelez `updateView`.

## Editing lifecycle

```
editing ──validateEdit──▶ validating ──ok──▶ committing ──ok──▶ (closed, change returned)
   ▲                          │                   │
   └──────── error ◀──────────┘                   └──▶ commit-failed (draft kept, retryable)
```

Les résultats de commit sont discriminés : `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`. Il n'y a pas de bus d'événements — le résultat réussi transporte le `EditChange`.

`Tab`/`Enter` sont résolus dans core : commit d'abord, navigation uniquement lorsque le résultat est `committed` ou `unchanged`. La navigation s'arrête aux bords. Les touches imprimables initialisent un brouillon via les options de `beginEdit`, une fois.

Home/End se déplacent dans la ligne courante ; Ctrl/Cmd+Home/End se déplacent aux limites de la grille ; PageUp/PageDown se déplacent de `pageRowCount` (10 par défaut) et s'arrêtent aux bords. Les variantes avec Shift étendent la plage. `Ctrl` et `Meta` sont équivalents ; les autres touches modificatrices appartiennent au navigateur. La taille de page est fournie par l'adaptateur via `handleKeyboardInput(store, input, { pageRowCount })`, ainsi Core reste dépourvu de connaissance du viewport/DOM.

## Clipboard and history

- Les données du presse-papiers sont des cellules `{ kind: "value" | "empty" }` ; TSV est le seul format externe.
- Une colonne peut fournir `clipboardCodec.serialize` / `clipboardCodec.parse`. Le texte sérialisé est transporté à côté de la valeur brute pour le texte coupé/copié ; l'analyse s'exécute avant la validation/le commit pour le texte externe. Les cellules vides sont des opérations d'effacement et ne sont jamais analysées. Les exceptions du codec font échouer explicitement copier/couper/coller ; le collage reste atomique.
- Les plans copier/couper/coller portent un id + `dataVersion`, donc les plans rendus obsolètes par un changement de données et les plans en double ou en cours sont rejetés au lieu d'être appliqués deux fois. Les changements de sélection seuls n'invalident pas un plan. Un plan n'est marqué comme appliqué qu'après un commit réussi, de sorte qu'un lot échoué peut être réessayé ; cela suppose que `commitCellChanges` n'écrit rien lorsqu'il lève une exception (l'application gère l'atomicité).
- `planPaste(data, target?, { overflow })` rejette les données qui ne tiennent pas (`"reject"`, par défaut) ou colle la partie qui tient et signale le reste dans `plan.clipped` (`"clip"`). `parseClipboardText(text, { mode: "lenient" })` lit du texte externe comme Excel/Sheets (les guillemets isolés sont littéraux) ; le mode `"strict"` par défaut effectue un aller-retour avec `serializeClipboardData`. Le cache de doublons est borné ; les IDs conservés couvrent le cycle de vie pris en charge de l'application.
- Couper capture d'abord la charge utile, puis efface la source avec **un** lot `commitCellChanges`.
- `clearSelectedCells()` utilise le même verrou d'écriture par lot et le même canal d'historique que couper, sans charge utile de presse-papiers ni validation. Il enregistre une opération `clear`.
- L'historique stocke les valeurs précédentes/nouvelles des cellules affectées (jamais d'instantanés de la grille). Une opération réussie = une entrée ; échecs, opérations nulles et annulations ne sont pas enregistrés. Annuler/rétablir réutilisent `commitCellChanges`, ne déplacent les piles qu'après succès et refusent d'écraser une valeur modifiée hors de la grille. Ils ne revalident pas.
- `history.recordCommittedValues` enregistre la valeur cible validée lorsque l'application ne l'a pas encore reflétée dans le store (par exemple, une mise à jour d'état React immuable). Il est à `false` par défaut ; la Simple React API l'active.

## Security notes

- `formulaGuard` (`off` par défaut, `prefix-quote`, `strip`) réécrit le **texte** copié/coupé qui commence par `=`, `+`, `-`, `@`, tabulation ou CR (injection de formule de tableur). Les nombres ne sont jamais protégés et la valeur typée reste dans la charge utile, donc copier→coller en interne conserve le cycle complet. Surcharge par colonne : `clipboardCodec.formulaGuard` ; par appel : `copySelection({ formulaGuard })`.
- `copySelection`, `createCutPlan` et `planPaste` refusent tous plus de `maxCells` (100 000 par défaut) avec `too-large`, avant d'effectuer le travail. Un copier/couper/coller refusé d'1M de cellules prend bien moins de 50 ms.
- Les validateurs et gestionnaires de commit reçoivent un deuxième argument `{ signal }` (les validateurs d'édition reçoivent `context.signal`). Le signal s'interrompt lors de la suppression ; les signaux d'édition s'interrompent aussi lorsque le brouillon est remplacé ou que la session se termine ; la validation de collage s'interrompt également lorsque les données changent (le collage renvoie alors `stale`).
- Les messages d'erreur n'intègrent jamais d'IDs de ligne/colonne (voir le tableau des codes d'erreur).

## Complexity notes

- Les changements de plage ne notifient que les cellules observées dont les indicateurs ont changé. Le diff parcourt la différence symétrique des rectangles ancien et nouveau plus leurs périmètres lorsque cela est inférieur au nombre de cellules observées ; sinon il parcourt les cellules observées avec des bornes entières : O(min(observed, changed region)).
- `updateView({ rows })` et `patchRows` empruntent un chemin O(replaced rows) lorsque la longueur, les IDs et l'ordre sont inchangés (les lignes dont l'identité d'objet est inchangée ne sont pas relues via `getRowId`). Tout autre cas reconstruit les maps. `getRowId` doit donc être stable par objet ligne.
- `copySelection({ maxCells })` refuse les sélections de plus de 100 000 cellules par défaut (`too-large`).
- La validation de collage exécute des validateurs par cellule via un petit pool (`pasteValidationConcurrency`, 16 par défaut) ou un appel par lot `validateCellChanges`, et s'arrête avec `stale` si les données changent.
- L'analyseur TSV découpe les séquences ordinaires au lieu d'ajouter des caractères un par un.

## Errors and result vocabulary

Les violations d'état/d'usage lèvent `GridError` (ou `GridRangeError`, un `RangeError`, pour les mauvais nombres) avec un `code` stable et `details`. Les messages n'intègrent jamais d'IDs de ligne/colonne ; les valeurs sont dans `details`.

| Code | Meaning |
| --- | --- |
| `DG0001` | ID de ligne en double (`details.index`, `details.rowId`) |
| `DG0002` | ID de colonne en double |
| `DG0003` | Store détruit (disposed) |
| `DG0004` | Commande émise pendant une passe de notification |
| `DG0005` | Changement de sélection alors qu'une session d'édition est active |
| `DG0006` | L'adresse de cellule n'existe pas |
| `DG0007` | ID de ligne/colonne/en-tête inconnu |
| `DG0008` | Taille ou contrainte de taille invalide |
| `DG0009` | Configuration d'en-tête invalide |
| `DG0010` | Nom de module en double |
| `DG0011` | Deux étapes de vue du même type |
| `DG0012` | Ordre de patch de lignes invalide |

Les résultats de commande utilisent un seul vocabulaire de statut : `disabled` (une capacité est désactivée), `not-configured` (un gestionnaire est manquant), `invalid-*` (ID/session/plan inconnu), `in-progress` (verrou d'écriture détenu), `stale` (données modifiées) et `unchanged` (sans effet).

## What core does not do

DOM, focus, événements clavier, IME, accès au presse-papiers, rendu, virtualisation/mesure, algorithmes de tri/filtrage/pagination, persistance des données. La _politique_ des capacités réside dans l'application ; Core possède l'_application_ des capacités pour les mutations d'état. `updateView` accepte une vue calculée par l'application mais n'en calcule jamais.

## Design decisions

Condensé des ADR originaux ; « open » signifie que la décision n'est pas définitive.

| # | Decision | Status |
| --- | --- | --- |
| 0001 | Identité de cellule stable `{ rowId, columnId }`, jamais d'index | Final |
| 0002 | Store transactionnel par instance avec instantanés immuables | Final |
| 0003 | Les sessions d'édition détiennent l'état du brouillon ; commit/cancel explicite | Final |
| 0004 | Core possède la logique, les adaptateurs possèdent DOM/focus/rendu | Final |
| 0005 | Core et DOM sont des paquets publics ; les adaptateurs les déclarent comme peer dependencies | Final |
| 0006 | Couche éditeur : emplacement par cellule maintenant, couche flottante plus tard | **Open** |
| 0007 | Adaptateur TanStack Table | **Deferred** |
| 0008 | Entrée clavier normalisée et résolution de commandes dans core | Final |
| 0009 | Frontière de l'adaptateur React : un store externe, pas de provider | Final |
| 0010 | La virtualisation appartient à l'app ; l'adaptateur demande seulement défilement + focus | Final |
| 0011 | Vrai focus + roving tab index, pas de `aria-activedescendant` | Final |
| 0012 | La plage vit dans l'instantané de sélection comme `{ anchor, focus }` | Final |
| 0013 | Planification du presse-papiers dans core, événements navigateur dans l'adaptateur, écritures par lot par l'app | Final |
| 0014 | Historique basé sur les opérations, vérifié contre les conflits, en mémoire uniquement | Final |
| 0015 | Versions de données par cellule au lieu d'une mémoïsation globale | Final |
| 0016 | Vue de données dynamique atomique ; préservation d'identité, tri/filtrage gérés par l'adaptateur | Final |
| 0017 | Mutations contrôlées par capacité ; éditabilité par cellule résolue selon la vue courante | Final |
| 0018 | Codecs de presse-papiers par colonne ; TSV reste le seul format externe | Final |

Également ouvert : `Tab` reste une touche de navigation de la grille (compromis documenté) ; les capacités d'éditabilité/lecture seule (`aria-readonly`) sont implémentées, tandis qu'un modèle ARIA distinct pour l'état désactivé est différé.

## Testing and benchmarks

```bash
pnpm test        # core unit tests run in Node, without a DOM
pnpm bench:core  # 10k-row store/selection/range/clipboard scenarios
pnpm typecheck
```

Les modifications des chemins de notification nécessitent un benchmark avant/après et un test prouvant que les cellules non liées ne sont pas re-rendues.
