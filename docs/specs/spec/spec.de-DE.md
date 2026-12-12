# Technical Specification — Zealakit Data Grid (Zealagrid)

## 1. Layered Architecture & Dependency Rules

### 1.1 Package Topology

Zealakit Data Grid erzwingt einen strikten unidirektionalen Abhängigkeitsfluss (`core → dom → adapters`):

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

| Paket | Pfad | Sichtbarkeit | Rolle & Build |
| --- | --- | --- | --- |
| `@zealakit/datagrid` | [`packages/core`](../../../packages/core/package.json) | `private: true` | Reine TypeScript-Engine über 18 per Subpath exportierte Domain-Ordner (`tsc -p tsconfig.build.json`, `"sideEffects": false`). |
| `@zealakit/datagrid-dom` | [`packages/dom`](../../../packages/dom/package.json) | `private: true` | Framework-freie DOM-Runtime (`clipboard`, `diagnostics`, `fill`, `grid`, `interaction`, `keyboard`, `selection`, `server`, `shared`, `sizing`, `state`, `tanstack`, `types`) + gemeinsame Adapter-Konformitätstestsuite (`packages/dom/tests/conformance`). |
| `@zealakit/datagrid-react` | [`packages/react`](../../../packages/react/package.json) | Öffentlich (`1.0.0-beta.1`) | Primärer React-Adapter. `core` und `dom` sind `devDependencies`, die beim Packen in `dist/vendor/{core,dom}` gevendort werden. |
| `@zealakit/datagrid-vue` / `-svelte` / `-vanilla` | `packages/{vue,svelte,vanilla}` | Siehe Abschnitt 6 | Geschwister-Adapter, die `dom` teilen und `packages/dom/tests/conformance` bestehen. |

### 1.2 Domain DAG (`scripts/check-domains.ts`)

`pnpm check:domains` analysiert statische und dynamische `import`/`export`-Kanten in `packages/core/src` und `packages/react/src` und beendet sich mit einem Exit-Code ungleich null bei jeder unzulässigen ordnerübergreifenden Abhängigkeit:

- **Core (`packages/core/src/*`)**:
  - `foundation` → `[]`
  - `view` → `["foundation"]`
  - `store`, `headers` → `["foundation", "view"]`
  - `sizing`, `selection` → `["foundation", "view", "store"]`
  - `editing`, `modules` → `["foundation", "view", "store", "selection"]` (Hinweis: `modules` lässt `selection` aus und verwendet `["foundation", "view", "store", "editing"]`)
  - `history` → `["foundation", "view", "store", "editing"]`
  - `clipboard` → `["foundation", "view", "store", "selection", "editing"]`
  - `keyboard` → `["foundation", "view", "selection", "editing"]`
  - `fill` → `["foundation", "view", "store", "editing", "clipboard"]`
  - `serialization` → `["foundation", "clipboard"]`
  - `row-model`, `columns`, `rows` → `["foundation", "view", "modules"]`
  - `data-source` → `["foundation", "row-model"]`
  - `grid` → `["foundation", "view", "store", "headers", "sizing", "selection", "editing", "history", "clipboard", "keyboard", "modules", "fill"]`
- **React (`packages/react/src/*`)**:
  - `types` → `[]`
  - `shared` → `["types"]`
  - `state` → `["types", "shared"]`
  - Domain-Ordner (`a11y`, `headers`, `sizing`, `selection`, `editing`, `history`, `announcements`) → `["types", "shared", "state"]`
  - Zusammengesetzte Ordner (`keyboard`, `clipboard`, `frozen-layout`, `server`, `layout`, `data-export`) → `lowerLayers` + `domainFolders`; `context-menu` erlaubt zusätzlich `"clipboard"`, `"history"`.
  - `grid` → alle oben genannten Ordner; `components/base` → alle Ordner + `"grid"`; `components/prebuilt` → alle Ordner + `"grid"` + `"components/base"`.
  - Implementierungsmodule müssen Zielmodule direkt importieren, **niemals** das Root-Barrel (`packages/react/src/index.ts`).

### 1.3 Package Isolation (`scripts/check-isolation.mjs`)

Setzt **Regel X36** durch: durchsucht alle Repository-Dateien (unter Ausschluss von `node_modules`, `dist`, `build`, `coverage`, `artifacts`, `.next`, `.svelte-kit`, `README*`, `CHANGELOG*`, Lockfiles und `plans/docs/_plans`-Markdown) und folgt dabei Symlinks. Schlägt fehl, falls ein `@zealakit/<other-component>` oder ein relativer Geschwisterpfad (`../<other-component>`) für `overlay`, `disclosure`, `omniselect`, `chrono`, `notice`, `pattern-input`, `treeview` oder `quill` vorkommt. Nur `@zealakit/ui-engine` wird gemeinsam genutzt.

### 1.4 `@zealakit/ui-engine` Integration Points

`@zealakit/ui-engine` (`^1.0.0-beta.1`) wird strikt für seitenweite Koordination verwendet, niemals für visuelles Styling:

| Primitive | React-Aufrufstellen | Aufrufstellen der Geschwister-Adapter | Verhalten & Vertrag |
| --- | --- | --- | --- |
| `announce` | [`packages/react/src/announcements/announcements.ts`](../../../packages/react/src/announcements/announcements.ts), [`packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx) | `vue/src/composables-extra.ts`, `svelte/src/readers-extra.ts`, `vanilla/src/attach.ts` | Sendet formatierte Grid-/Pager-Meldungen (`active-cell`, `range`, `edit-start`, `edit-end`, `edit-validation-failed`, `clipboard`, `clear`, `history`) an die seitenweite Live-Region der Engine. `useDataGridAnnouncements` gibt nur `{ announce }` zurück (kein gerendertes Region-Element). |
| `createLayer` | [`packages/react/src/components/base/data-grid-editor.tsx`](../../../packages/react/src/components/base/data-grid-editor.tsx), [`packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx) | `vue/src/components.ts`, `svelte/src/components/DataGridEditor.svelte`, `vanilla/src/attach.ts` | Registriert aktive `DataGridEditor` und `PrebuiltContextMenu` im Layer-Stack der Engine, sodass `Escape` oberste Overlays (z. B. Dropdowns) schließt, bevor die Bearbeitung abgebrochen oder ein umschließender Dialog geschlossen wird. Benutzerdefinierte Editoren rufen `preventDefault()` auf, um `Escape` zu behalten. |

---

## 2. Public API Contract (`packages/react/src/index.ts` & Types)

- **Einzelner Einstiegspunkt**: `package.json` definiert `exports["."] = { types: "./dist/index.d.ts", import: "./dist/index.js", default: "./dist/index.js" }` (`scripts/validate-package.ts` lehnt jegliche Subpath-Exports oder `export * from`-Wildcards ab).
- **Drei progressive Ebenen**:
  1. **Hooks & Funktionen**: `createDataGrid`, Status-/Abo-Hooks (`useDataGridState`, `useDataGridView`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection`, `useDataGridEditing`, `useDataGridCell`, `useDataGridRowIds`, `useDataGridColumnIds`, `useDataGridModule`), Interaktions-Hooks (`useDataGridKeyboard`, `useDataGridClipboard`, `useDataGridHistory`, `useDataGridEditInteraction`, `useDataGridEditorFocusTarget`, `useDataGridEditorKeyboard`, `useDataGridContextMenu`, `useDataGridAnnouncements`), Größenanpassung/Layout/Virtualisierung (`useDataGridSizing`, `useDataGridColumnResize`, `useDataGridRowResize`, `useDataGridFrozenLayout`, `useDataGridVirtualizer`, `useDataGridAutoScroll`, `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`), Zeilen-/Spaltenmodule (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, plus Hooks, Prop-Helfer, Prädikate, `flattenSubRows`), Ausfüllen (`getDataGridFillHandleProps`, `useDataGridFillPreview`, `useDataGridCellError`), Server (`useDataGridLoading`, `useDataGridPendingWrites`), Persistenz/Export (`getDataGridLayoutState`, `setDataGridLayoutState`, `useDataGridLayoutState`, `exportDataGridCsv`, `exportDataGridCsvChunks`, `importDataGridCsv`, `getDataGridExportMatrix`, `getDataGridPrintModel`, `printDataGrid`, `printModelToHtml`, `useDataGridExport`, `downloadText`), `fromTanStackTable`, Ergebnis-Guards (`isDataGridSuccess`, `isDataGridError`, `isDataGridNoop`) und Prebuilt-Nachrichtenpakete (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`).
  2. **Basiskomponenten**: `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridSelectableColumnHeader`, `GridCornerHeader`, `GridBody`, `GridRow`, `GridRowHeader`, `GridCell`, `GridColumnResizeHandle`, `GridRowResizeHandle`, `GridEditor`, `DataGridEditor`.
  3. **Prebuilt-Komponenten**: `DataGrid` (exportiert sowohl den Komponentenwert als auch den Instanztyp `DataGrid<TRow, TRowId, TColumnId>`).

### 2.1 Prebuilt `<DataGrid>` Modes & Customization

`DataGrid` ([`data-grid.tsx`](../../../packages/react/src/components/prebuilt/data-grid.tsx), [`props-types.ts`](../../../packages/react/src/components/prebuilt/props-types.ts)) akzeptiert zwei sich gegenseitig ausschließende Prop-Formen:
- **Verwalteter Modus (`DataGridProps`)**: Erfordert `rows`, `columns`, `getRowId`. Akzeptiert `features`, Top-Level-Komfortaliase (`editable`, `clipboard`, `history`), `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editingBehavior`, `contextMenu`, `frozenLayout`, `rowProps`, `getRowHeader`, `onGridReady`, `emptyState`, `messages`.
- **Externer Instanzmodus (`DataGridExternalProps`)**: Akzeptiert `instance` (`DataGrid<TRow, TRowId, string>`) und rein darstellungsbezogene `DataGridExternalFeatures` (`columnResizing`, `rowResizing`, `rowHeaders`, `filtering`, `grouping`, `columns`, `rowSelection`, `rowDetail`, `pinnedRows`, `rowOperations`, `fillHandle`, `virtualization`, `export`). Das Mischen von `instance` mit einer verwalteten Prop (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) wirft synchron beim Rendern einen Fehler.

**Anpassungsoberfläche**:
- **Spalten (`DataGridColumnDef` in [`column-types.ts`](../../../packages/react/src/components/prebuilt/columns/column-types.ts))**: `type` (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), `accessorKey` oder `getValue`, `formatValue`, benutzerdefinierte Zellenrenderer, `editable` (Boolean oder Prädikat), `validate`, `clipboardCodec`, `sort`, `filter`, `aggregate`, `fillSeries`, `hideable`, `reorderable`, `flex`.
- **Editoren**: `column.component` erhält `DataGridColumnEditorProps` (`value`, `initialValue`, `setValue`, `commit`, `cancel`, `registerFocusTarget`, `a11y: { "aria-invalid", "aria-busy", "aria-describedby" }`).
- **Rahmen & Menüs**: `rowProps`, `getRowHeader`, `emptyState`, `contextMenu.render`, `messages` (`Partial<DataGridMessages>`).
- **Module**: Deklarativ über `features` in Prebuilt oder imperativ über `createDataGrid({ modules: [...] })` / `useDataGridModule` im Hooks/Base-Modus (`GridModule` erhält einen eingeschränkten `ModuleKernel`).

### 2.2 Error Codes (`packages/core/src/foundation/errors.ts`) & Result Vocabulary

Core wirft `GridError` (oder `GridRangeError` bei numerischen/Constraint-Verstößen) mit stabilen Codes; Zeilen-/Spalten-IDs liegen in `error.details`, niemals in `error.message`:

| Code | Bedeutung | Primäre Auslösestellen |
| --- | --- | --- |
| `DG0001` | Doppelte Zeilen-ID | `store/kernel.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0002` | Doppelte Spalten-ID | `store/kernel.ts`, `grid/update-view.ts` |
| `DG0003` | Store verworfen (disposed) | `store/kernel.ts` |
| `DG0004` | Befehl während eines Benachrichtigungsdurchlaufs ausgeführt | `editing/create-editing.ts`, `selection/create-selection.ts`, `grid/runtime-config.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0005` | Auswahländerung während einer aktiven Bearbeitungssitzung | `selection/create-selection.ts` |
| `DG0006` | Zellenadresse existiert nicht | `view/cell-model.ts` |
| `DG0007` | Unbekannte Zeilen-/Spalten-/Header-ID | `sizing/create-sizing.ts`, `selection/create-selection.ts` |
| `DG0008` | Ungültige Größe oder Größenbeschränkung | `sizing/constraints.ts`, `sizing/context.ts` |
| `DG0009` | Ungültige Header-Konfiguration | `headers/header-config.ts` |
| `DG0010` | Doppelter Modulname | `modules/create-modules.ts` |
| `DG0011` | Zwei View-Phasen derselben Art (`filter \| sort \| group \| paginate`) | `modules/view-pipeline.ts` |
| `DG0012` | Ungültige Zeilen-Patch-Reihenfolge | `view/row-patch.ts` |

Befehlsergebnisse geben diskriminierte Statusobjekte zurück, anstatt bei erwarteten Ablehnungen Ausnahmen zu werfen: `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`, `disabled`, `not-configured`, `invalid-*`, `in-progress`, `stale`, `not-editable`, `too-large`, `reorder-blocked-by-sort`.

---

## 3. Core & Adapter Mechanics & Invariants

### 3.1 Store, Identity & Notifications

- **Logische Identität**: Zellen sind über `{ rowId, columnId }` indiziert. `getRowId` muss pro Zeilenobjekt deterministisch sein, damit `updateView({ rows })` und `patchRows` ihren `O(replaced rows)`-Fast-Path nehmen können, wenn Länge, IDs und Reihenfolge übereinstimmen.
- **Zwei Versionszähler**: `GridState.version` wird bei jeder Änderung des Status-Snapshots erhöht; `GridState.dataVersion` wird nur bei View-/Datenmutationen erhöht (niemals bei reinen Auswahländerungen), wodurch verhindert wird, dass Auswahländerungen Zwischenablage-/Ausfüllpläne ungültig machen.
- **Zellenweise Abonnements & Bereichs-Diffs**: `useDataGridCell` abonniert über `subscribeCell`; Bereichsaktualisierungen berechnen Bit-Flag-Diffs (`inRange`, `isAnchor`, `edges`) in `O(min(observed, changed region))` mittels linearer reihenfolgeerhaltender Deduplizierung.
- **Listener-Isolation & Reentrancy**: Listener laufen isoliert (`onListenerError` oder `AggregateError`, falls mehrere werfen). Reentrante Auswahlbefehle werden im selben Benachrichtigungsdurchlauf abgearbeitet; Bereichs-, Bearbeitungs-, View- und Capability-Befehle werfen `DG0004`, wenn sie mitten in einer Benachrichtigung aufgerufen werden.

### 3.2 Editing Lifecycle & Focus Restoration

- **Zustandsautomat**: `editing → validating → committing → closed` (`commit-failed` hält Sitzung und Entwurf offen). Entwürfe verwenden `Object.is`-Gleichheit und mutieren niemals Quellzeilen.
- **Asynchrone Sicherheit**: Validatoren und Commit-Handler erhalten `{ signal: AbortSignal }`, das bei Dispose, Entwurfsersetzung, Sitzungsende oder Datenänderung während des Einfügens abgebrochen wird. Veraltete asynchrone Ergebnisse werden durch Prüfung von Sitzungs-ID und Entwurfsrevision verworfen.
- **Fokusverwaltung**: `DataGridEditor` wird nur für die aktive zu bearbeitende Zelle gemountet. Editoren registrieren ihr Eingabefeld über `registerFocusTarget`; ein Unmount/Remount durch Virtualisierung erhält die Core-Sitzung und fokussiert beim Remount synchron neu, während ein echtes Unmount per Microtask auf den Grid-Container zurückfällt, jedoch nur, wenn der Fokus auf `document.body` gefallen ist. Es gibt kein Commit-on-Blur oder Commit-on-Unmount.

### 3.3 Row-Model, Column & Row Pipelines

- **Phasenreihenfolge**: Module registrieren `ViewStage`-Hooks, die in kanonischer Reihenfolge ausgeführt werden: `filter → sort → group → paginate`, gefolgt von der `pin`-Phase des `rows`-Moduls. Die Phasen-Memoisierung verfolgt Eingabeidentität, Modellversion und gelesene Spalten (das Bearbeiten einer unsortierten Spalte löst keine Neusortierung aus).
- **Fixierung während der Bearbeitung**: Mit `rowModel.deferReorderWhileEditing` (Standard `true`) bleibt eine bearbeitete Zeile an ihrer visuellen Position fixiert, bis die Bearbeitung geschlossen wird. `rowModel.selectionOnHide` ist standardmäßig `"clamp"` (oder `"clear"`).
- **Gegenseitiger Ausschluss von Grouping und Tree**: Sowohl `grouping` als auch `tree` registrieren eine `group`-Phase; die Installation beider wirft `DG0011`. `grouping` erzeugt internierte `GroupRowId`s (`{ kind, path }`), die niemals bearbeitbar sind, beim Ausschneiden/Einfügen übersprungen und niemals an Anwendungs-Zeilen-Callbacks übergeben werden.
- **Spaltenlayout (`columns`-Modul)**: Verwaltet `{ order, hidden, pinned: { left, right } }`, Header-`groups` und `flex`-Breitenverteilung über `setContainerWidth`. Das Neuordnen von Spalten leitet die View einmalig neu ab (`subscribeView`), ohne Zellen-Abonnenten auszulösen.
- **Zeilenfunktionen (`rows`-Modul)**: Die Zeilenauswahl per Checkbox verwendet `{ mode: "include" | "exclude", ids }` (O(1) Alle-Auswählen), getrennt von Zellbereichen; `detail`-Panels sind von der Navigationsreihenfolge ausgeschlossen; `insertRows`/`deleteRows`/`duplicateRows`/`moveRows` planen Operationen für `commitRowChanges` und pflegen einen separaten konfliktgeprüften `undoRows`/`redoRows`-Stack (Neuanordnen wird im sortierten Zustand blockiert, sofern nicht `allowReorderWhileSorted` gesetzt ist).

### 3.4 Clipboard, Fill & History

- **Zwischenablage**: Interne Payloads markieren Zellen mit `{ kind: "value" | "empty" }`; TSV (`strict` / `lenient`) und DOM-freies HTML `<table>` (`parseClipboardHtml` / `serializeClipboardHtml` mit Excel `x:num`/`x:bool` und Sheets `data-sheets-value`) werden unterstützt. `formulaGuard` (`"off" | "prefix-quote" | "strip"`, Prebuilt-Standard `"prefix-quote"`) schützt kopierten Zeichenkettentext. Operationen über `maxCells` (Standard `100,000`) schlagen vorab mit `too-large` fehl; die zellenweise Validierung beim Einfügen nutzt standardmäßig `pasteValidationConcurrency = 16`.
- **Gruppierte Schreibvorgänge (`fill`-Domain)**: `transaction`, `fill` und `replace` teilen sich eine Schreibsperre, eine Validierungspipeline und eine einzige Verlaufsoperation. Fehlgeschlagene Schreibvorgänge speichern zellenweise Fehler, die über `getCellError` / `useDataGridCellError` auslesbar sind.
- **Verlauf (History)**: Speichert Vorher/Nachher-Deltas betroffener Zellen (Standardlimit `100`), prüft aktuelle Werte auf Konflikte, bevor inverse `commitCellChanges`-Batches angewendet werden, validiert bei Undo/Redo nicht erneut und verschiebt Stacks erst nach Commit-Abschluss. Prebuilt aktiviert `recordCommittedValues: true`.

### 3.5 Prebuilt Managed Instance Lifecycle ([`managed-data-grid.tsx`](../../../packages/react/src/components/prebuilt/managed-data-grid.tsx) & [`features.ts`](../../../packages/react/src/components/prebuilt/features.ts))

- **Zur Laufzeit aktualisierbar (keine Neuerstellung)**: `selection`, `editing`, `clipboard.{copy,cut,paste}` werden über `grid.setCapabilities(...)` aktualisiert; `columnResizing`, `rowResizing`, `rowHeaders`, `virtualization`, `export` dienen ausschließlich der Darstellung.
- **Auslöser für Neuerstellung (`resolvedFeatures.signature`)**: Änderungen an `history` (aktiviert/Limit), Vorhandensein von `onCellsChange`, `formulaGuard`, `sorting`, `filtering`, `grouping`, `columns`, `rows`, `fillHandle`, `tree` oder `pagination` lösen eine Neuerstellung der Instanz aus.
- **Verzögerte Aktualisierung/Neuerstellung während aktiver Bearbeitungen**: Wenn `grid.getState().editing !== null`, werden View-Aktualisierungen (`pendingViewRef`) und Neuerstellungen (`pendingRecreateRef`) zurückgestellt und per `queueMicrotask` ausgeführt, sobald die Bearbeitung schließt. Neuerstellungen bewahren `activeCell` und `range`, sofern diese noch gültig sind.
- **Diagnose**: Das Ändern der `columns`-Array-Identität über ≥3 aufeinanderfolgende Renderings hinweg mit flach identischen Definitionen gibt eine `columns-identity-churn`-Warnung über `warnOnce` aus.

### 3.6 Virtualization

- `useDataGridVirtualizer` verwaltet einen Fenwick-Baum über die Zeilen-/Spaltengrößen von Core, registriert `scrollToCell` beim Fokusmanager zur Wiederherstellung des Fokus außerhalb des sichtbaren Bereichs und begrenzt die Scrollhöhe über `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`.
- Prebuilt (`PrebuiltGridView`) aktiviert die Zeilenvirtualisierung automatisch bei `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`, `overscan = 5`, Viewport-`height = 480`), sofern nicht explizit mit `features.virtualization: false | { overscan, height }` überschrieben.

### 3.7 Server Data-Source (`data-source` domain & `grid.server`)

- **Block-Cache & Nebenläufigkeit**: Lädt Zeilenbereiche blockweise mit LRU-Verdrängung (wobei der Block der aktiven/bearbeiteten Zeile gegen Verdrängung fixiert wird). Änderungen am Sortier-/Filtermodell brechen laufende Anfragen ab (`AbortSignal`), leeren den Cache und verwerfen veraltete Antworten.
- **Platzhalterzeilen (Placeholder)**: Nicht geladene Indizes werden zu internierten `{ kind: "placeholder", index }`-IDs (`grid.server.isPlaceholder(id)`) aufgelöst. Platzhalter sind navigierbar, niemals bearbeitbar, werden als leer kopiert, legen `loading`/`data-loading` offen und übertragen die Auswahl der aktiven Zelle nach dem Auflösen auf die geladene Zeile an diesem Index.
- **Schreibvorgänge & harte Einschränkungen**: Unterstützt zellenweise `"optimistic"`-Overlays (Verlauf zeichnet erst auf, nachdem das Server-Promise aufgelöst wurde). **Einschränkungen**: `search` durchsucht nur geladene Zeilen; das Kopieren ungeladener Bereiche ergibt leere Zellen; das Einfügen in Platzhalter schlägt fehl; `selectAll` nutzt den Exclude-Modus; **der Aufruf von `updateView({ columns })` im Server-Modus ist verboten**, da er umhüllte Server-Accessoren überschreibt.

---

## 4. Build, Vendoring, Verification & Release Pipeline

### 4.1 Build & Pack-Time Vendoring

1. **Ungebündelter TypeScript-Build**: Jedes Paket wird mit `tsc -p tsconfig.build.json` gebaut (ersetzte Rslib gemäß [`.changeset/tsc-build.md`](../../../.changeset/tsc-build.md)) und gibt ESM `.js` und `.d.ts` in `dist/` aus.
2. **Vendoring beim Packen ([`scripts/vendor-private-packages.ts`](../../../scripts/vendor-private-packages.ts))**:
   - Entpackt den `pnpm pack`-Tarball des Adapters in ein temporäres Staging-Verzeichnis.
   - Kopiert `packages/core/dist` → `package/dist/vendor/core` und `packages/dom/dist` → `package/dist/vendor/dom`.
   - Schreibt alle in Anführungszeichen stehenden `@zealakit/datagrid`- und `@zealakit/datagrid-dom`-Bezeichner in `.js`-, `.d.ts`- und `.svelte`-Dateien in relative Pfade nach `dist/vendor/{core,dom}` um (wirft einen Fehler, wenn 0 Bezeichner umgeschrieben wurden oder ein nicht-literaler Template-Bezeichner verbleibt).
   - Entfernt `@zealakit/datagrid`, `@zealakit/datagrid-dom` und alle `devDependencies` aus der gepackten `package.json`, führt eventuelle Laufzeit-`dependencies` aus `core`/`dom` zusammen und packt über `npm pack --ignore-scripts` neu.

### 4.2 Quality, Budget & API Verification Gates

| Skript | Quelle | Durchgesetzte Regel / Schwellenwert |
| --- | --- | --- |
| `pnpm api:check` | [`scripts/check-api.ts`](../../../scripts/check-api.ts) | Führt `@microsoft/api-extractor` (`api:rollup` → `packages/react/.api/index.d.ts`) aus und verlangt exakte Byte-Gleichheit mit der committeten [`packages/react/etc/public-api.d.ts`](../../../packages/react/etc/public-api.d.ts). |
| `pnpm size:check` | [`scripts/check-size.ts`](../../../scripts/check-size.ts), [`scripts/size-budget.json`](../../../scripts/size-budget.json) | Gzip-komprimiertes JS über `packages/{core,dom,react}/dist`: Basiswert **`170,890` Bytes gzip**, **`0.02` (2 %) Toleranz**, Max **`174,307` Bytes**. |
| `pnpm validate:package` | [`scripts/validate-package.ts`](../../../scripts/validate-package.ts) | Packt gevendorten Tarball; prüft `dist/vendor/{core,dom}`, null private Bezeichner in `.d.ts`/`.js`, externes `react`/`react-dom`/`react/jsx-runtime`/`@zealakit/ui-engine`, nur `exports["."]`, `sideEffects: false`, Prerelease-Tag-Abgleich und saubere Ausführung beim Konsumenten. |
| `pnpm validate:tree-shaking` | [`scripts/validate-tree-shaking.ts`](../../../scripts/validate-tree-shaking.ts) | Führt Vite-Produktionsbuilds für die Szenarien `A-minimal-base-components`, `B-hooks-only`, `C-prebuilt-data-grid` und `D-mixed-api` aus; prüft, dass ungenutzte Ebenen/Marker (`DataGrid`, `useDataGridContextMenu`, `useDataGridFrozenLayout`, `useDataGridAnnouncements`, `sorting` usw.) durch Dead-Code-Elimination entfernt werden. |
| `pnpm check:domains` | [`scripts/check-domains.ts`](../../../scripts/check-domains.ts) | Blockiert jeden unzulässigen ordnerübergreifenden Import in `packages/core/src` oder `packages/react/src` (Abschnitt 1.2). |
| `pnpm check:isolation` | [`scripts/check-isolation.mjs`](../../../scripts/check-isolation.mjs) | Komponentenübergreifender Isolationsscan nach Regel X36 (Abschnitt 1.3). |
| `pnpm check:html-sinks` | [`scripts/check-html-sinks.ts`](../../../scripts/check-html-sinks.ts) | Blockiert `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")`, `style.cssText` in `packages/` und `examples/`. |
| `pnpm check:internal-leak` | [`scripts/check-internal-leak.ts`](../../../scripts/check-internal-leak.ts) | Lehnt `/Users/`, `_plans-finish` und `_plans-init-monitor` in `src/` und `README.md` öffentlicher Adapter ab. |
| `pnpm check:file-names` | [`scripts/check-file-names.ts`](../../../scripts/check-file-names.ts) | Erzwingt kebab-case-Dateinamen für `.ts`/`.tsx`/`.js`/`.mjs`/`.css` (und `PascalCase.svelte` für Svelte). |
| `pnpm check:readmes` | [`scripts/check-readmes.ts`](../../../scripts/check-readmes.ts) | Prüft `README.md` (>50 Zeichen, kein `TODO`, nennt Paketnamen) und `LICENSE` bei öffentlichen Adaptern. |
| `pnpm check:local-engine` | [`scripts/check-local-engine.ts`](../../../scripts/check-local-engine.ts) | Prüft die Platzierung von `@zealakit/ui-engine` und verbietet `link:`/`file:`-Specs (siehe Abschnitt 6 zum Konflikt). |
| `pnpm check:engine-usage` | [`scripts/check-engine-usage.ts`](../../../scripts/check-engine-usage.ts) | Prüft `@zealakit/ui-engine`-Imports in erforderlichen `src/`-Bäumen (siehe Abschnitt 6 zum `dom`-Konflikt). |
| `pnpm test` / `test:browser` / `test:scripts` | Root-[`package.json`](../../../package.json) | Vitest Unit-/jsdom-Suite, Vitest Browser-Playwright-Suite, Node-Testrunner für `scripts/tests/*.test.ts`. |
| `pnpm compat` / `pnpm bench` | `scripts/compat-matrix.ts`, `benchmarks/` | React/TypeScript-Kompatibilitätsmatrix + Core/React-Benchmarks. |

### 4.3 Changesets & Release Pipeline

- `.changeset/pre.json` befindet sich in `"mode": "pre"` mit `"tag": "beta"`.
- `pnpm changeset` → `pnpm version-packages` → `pnpm release:check` (`scripts/publish.ts` Trockenlauf) → `pnpm release:beta` (`scripts/publish.ts --publish --tag beta`).
- `scripts/publish.ts` prüft vor der Veröffentlichung, ob Prerelease-Versionen `-beta.N` mit `.changeset/pre.json` übereinstimmen, baut alle Pakete, packt gevendorte Tarballs in `artifacts/`, prüft jeden Tarball auf erforderliche `dist/vendor/{core,dom}`-Dateien und verbietet `/src/`, `/tests/`, `node_modules/`, `workspace:`, `link:` sowie nicht umgeschriebene `@zealakit/datagrid-{core,dom}`-Strings.

---

## 5. Known Limitations, Edge Cases & Open Decisions

- **Offene Architekturentscheidungen (`AGENTS.md`, `packages/core/README.md`)**:
  - **ADR 0006 (Offen)**: Layer-Platzierung des schwebenden Editors (`DataGridEditor` rendert derzeit als layer-neutraler zellenweiser Slot, integriert mit `createLayer`).
  - **ADR 0007 (Zurückgestellt)**: Dedizierter TanStack-Table-Adapter (nur `fromTanStackTable(table).sync()`-Interoperabilität).
  - **Tastatur- & ARIA-Kompromisse**: `Tab`/`Shift+Tab` bleiben standardmäßig innerhalb des Grids gefangen (`keyboard.tabBehavior: "exit"` ist Opt-in); ein ARIA-Capability-Modell für den deaktivierten Zustand existiert nicht.
- **Ungeprüfte / eingeschränkte Testabdeckung**:
  - [`docs/a11y-matrix.md`](../a11y-matrix/a11y-matrix.de-DE.md): Manuelle Screenreader-Matrix (NVDA, JAWS, VoiceOver macOS/iOS, TalkBack) und IME-Matrix (Safari/Firefox für Japanisch, vereinfachtes Chinesisch, Koreanisch, Vietnamesisch Telex) stehen auf `not run`.
  - Root-[`README.md`](../../../README.md): Manuelle Screenreader- und Hydration-Matrizen sind für `v1.0.0-beta.1` unvollständig.
  - [`packages/react/tests/browser/grid.browser.test.tsx:91`](../../../packages/react/tests/browser/grid.browser.test.tsx#L91): Browser-Test wird bei Nicht-Chrome-User-Agents übersprungen (`it.skipIf(!navigator.userAgent.includes("Chrome"))`).
- **Architektonische Engpässe & Grenzfälle**:
  - **View-Neuerstellungen**: Das Hinzufügen/Entfernen/Neuordnen von Zeilen in `updateView({ rows })` baut interne Maps neu auf (der `O(replaced rows)`-Fast-Path greift nur, wenn Zeilenlänge, IDs und Reihenfolge unverändert bleiben).
  - **Neuerstellung verwalteter Instanzen**: Das Umschalten modulgestützter `features` oder eine Änderung der `onCellsChange`-Identität auf `<DataGrid>` baut den Store ab und erstellt ihn neu (während der Bearbeitung zurückgestellt).
  - **Teilweiser Cache im Server-Modus**: Die Suche deckt nur geladene Zeilen ab; das Kopieren ungeladener Bereiche ergibt leere Zellen; das Einfügen in Platzhalter ist blockiert; `updateView({ columns })` beschädigt Server-Accessoren.
  - **Synchrone Layout-Benachrichtigungen**: Core gibt Layout-/Größenbenachrichtigungen synchron aus, sodass Persistenz-Hooks wie `useDataGridLayoutState` `debounceMs` verwenden sollten.

---

## 6. Discrepancies & Follow-ups

Folgende Abweichungen wurden beim ersten Audit festgestellt und **wurden behoben** (Multi-Adapter-Richtlinie `1.0.0-beta.1`):

1. **`scripts/check-local-engine.ts` vs. `packages/react/package.json` & `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` schlägt fehl, wenn ein Paket `@zealakit/ui-engine` in `peerDependencies` aufnimmt, was direkt im Widerspruch zu `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` und `scripts/validate-package.ts:206-210` steht, die `"@zealakit/ui-engine": "^1.0.0-beta.1"` in `peerDependencies` verlangen. Zudem importieren `packages/vue`, `packages/svelte` und `packages/vanilla` `@zealakit/ui-engine` in `src/`, führen es jedoch nur in `devDependencies`.
2. **`scripts/check-engine-usage.ts` vs. `packages/dom/src`**: `scripts/check-engine-usage.ts:5` verlangt, dass `"dom"` `@zealakit/ui-engine` importiert, `packages/dom/src` enthält jedoch keine `@zealakit/ui-engine`-Imports.
3. **Veröffentlichbarkeit von Vue / Svelte / Vanilla**: `AGENTS.md` (Zeilen 24, 31, 61) und `.changeset/README.md` beschreiben Vue/Svelte als privat/unveröffentlicht und geben an, nur React sei veröffentlichbar, wohingegen `packages/{vue,svelte,vanilla}/package.json` `"private": false`, `"version": "1.0.0-beta.1"` und `"publishConfig": { "access": "public" }` deklarieren; `scripts/validate-package.ts:159-160` bestätigt, dass Vue und Svelte veröffentlichbar sind; `scripts/publish.ts:8-13` veröffentlicht alle vier Adapter; und `artifacts/` enthält `1.0.0-beta.1.tgz`-Tarballs für alle vier.
4. **Veraltete Einschränkungen in der Root-`README.md`**: `README.md:115-118` behauptet, es gebe keine integrierte Sortierung, Filterung, Paginierung, Virtualisierung, HTML-Zwischenablage oder Ausfüllziehpunkt, was den implementierten und exportierten Modulen in `packages/react/src/index.ts` widerspricht.
5. **Undokumentiertes `DG0012` in `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` definiert `DG0012` (geworfen in `packages/core/src/view/row-patch.ts:56,63`), das in `packages/core/README.md:375-387` fehlt.
6. **Unvollständige Modultabelle in `packages/core/README.md`**: `packages/core/README.md:32-45` listet 12 Domain-Ordner auf und lässt 6 aktive Ordner (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) aus, die in `packages/core/src/`, `packages/core/package.json` und `scripts/check-domains.ts` vorhanden sind.
7. **Aussagen zum Capability-Modell in `AGENTS.md` & `packages/core/README.md`**: `AGENTS.md:31-32,211` und `packages/core/README.md:425-426` besagen, es existiere kein Disabled-/Read-only-Capability-Modell, während `capabilities`, `isCellEditable`, `setCapabilities` und `aria-readonly` in `packages/core/README.md:77-119` und `packages/react/CHANGELOG.md:38-45` implementiert und dokumentiert sind (lediglich ein separates `disabled`-Zustands-/ARIA-Modell fehlt).
8. **Veralteter `grid`-Alias in `AGENTS.md`**: `AGENTS.md:161-163` erwähnt einen veralteten `grid`-Alias auf Prebuilt `DataGrid`, während `packages/react/src/components/prebuilt/data-grid.tsx` und `props-types.ts` ausschließlich `instance` akzeptieren.
