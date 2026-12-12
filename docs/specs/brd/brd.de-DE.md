# Business Requirements Document (BRD) — Zealakit Data Grid (Zealagrid)

## 1. Document Metadata & Release Context

- **Produkt:** Zealakit Data Grid (`zealakit-datagrid` / Zealagrid)
- **Primäres öffentliches Paket:** `@zealakit/datagrid-react` (`v1.0.0-beta.1`, MIT-Lizenz, ESM, `"sideEffects": false`)
- **Eingebettete private Pakete (vendored):** `@zealakit/datagrid`, `@zealakit/datagrid-dom` (werden beim Packen in `dist/vendor/{core,dom}` eingebettet; niemals separat veröffentlicht)
- **Geschwister-Adapterpakete:** `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, `@zealakit/datagrid-vanilla` (siehe Abschnitt 8 zum Veröffentlichungsstatus)
- **Erforderliche Peer-Abhängigkeiten:** `react` (`^18.0.0 || ^19.0.0`), `react-dom` (`^18.0.0 || ^19.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.1`)
- **Runtime- & Workspace-Baseline:** Node `>=22.12.0`, `pnpm@12.14.0`, reiner TypeScript-Quellcode (`^7.0.2`)
- **Release-Lebenszyklusphase:** **Phase 13 — Release-Candidate-Validierung `v1.0.0-beta.1`** (Prerelease-Modus aktiv in [`.changeset/pre.json`](../../../.changeset/pre.json) mit `"tag": "beta"`).

---

## 2. Product Vision & Positioning

Zealakit Data Grid ist ein **Headless-First-, tabellenkalkulationsfähiges React-Data-Grid**. Das Grid besitzt die gesamte Tabellenkalkulations-Interaktionsmechanik — logische Zellidentität, Auswahl, Bereichsgeometrie, Bearbeitungssitzungen, Tastaturnavigation, Zwischenablage, Ausfüllen/Ersetzen, Undo/Redo-Verlauf, modulare Zeilen-/Spalten-Pipelines und Virtualisierungsindizierung — während der Anwendungscode die vollständige Eigentümerschaft über Datenabruf/-mutation, DOM-Markup, Styling/Theming und benutzerdefinierte Editoren behält.

### Key Positioning Pillars

1. **Progressives Drei-Schichten-API über einen einzigen Einstiegspunkt (`@zealakit/datagrid-react`)**
   - **Prebuilt-Komponenten (`<DataGrid>`)**: Sofort einsatzbereites Markup und Verhalten über deklarative `features` (Managed-Modus) oder eine externe `instance` (External-Modus).
   - **Base-Komponenten (`<Grid>`, `<GridHeader>`, `<GridBody>`, `<GridRow>`, `<GridCell>`, `<DataGridEditor>` usw.)**: Ungestylte, `ref`-weiterleitende komponierbare Primitive, die verwaltete ARIA- und Identitätsattribute schützen und gleichzeitig Markup/Styling dem Konsumenten überlassen.
   - **Hooks & Funktionen (`createDataGrid`, `useDataGrid*`, Prop-Helfer)**: Direkter programmatischer sowie `useSyncExternalStore`-gestützter Zugriff auf Grid-Zustand, Befehle, Größenberechnung, Zwischenablage, Verlauf, Zeilen-/Spaltenmodule, Export und Layout-Persistenz.
   - Alle drei Schichten arbeiten auf **genau derselben `DataGrid`-Instanz** und können auf derselben Seite oder im selben Grid gemischt werden, ohne Zustand zu duplizieren.

2. **Minimale, fokussierte `@zealakit/ui-engine`-Integration**
   - `@zealakit/ui-engine` wird strikt für komponentenübergreifende Seiteninfrastruktur verwendet: seitenweite Screenreader-Live-Region-Ansagen (`announce`) und Escape-/Overlay-Stack-Koordination (`createLayer`).
   - `@zealakit/ui-engine` ist **kein** Styling-System, Theme-Provider oder visuelles Komponenten-Kit für das Grid.

3. **Erstklassige Nutzbarkeit für menschliche Entwickler & AI Coding Agents**
   - **Für menschliche Entwickler:** Keine erforderlichen Subpath-Imports, TypeScript-Typinferenz über Spaltendefinitionen und Writer hinweg, integrierte i18n-Nachrichtenpakete (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`) sowie Laufzeit-Dev-Diagnosen (z. B. `columns-identity-churn`-Warnung).
   - **Für AI Coding Agents:** Deterministische Zustandsinvarianten, explizite Fehlercodes (`DG0001`–`DG0012`), klare verbotene Aufrufmuster und eindeutige Grenzregeln, die durch automatisierte Repo-Skripte (`check:domains`, `check:isolation`, `api:check`, `validate:package`, `validate:tree-shaking`) durchgesetzt werden.

---

## 3. Target Personas & Core Use Cases

### 3.1 Target Personas

| Persona | Primäre Einstiegsschicht | Ziele & Hauptanliegen | Häufige Fallstricke & Leitplanken |
| --- | --- | --- | --- |
| **React-Entwickler (Schnelleinstieg / Anfänger)** | Prebuilt `<DataGrid>` (Managed-Modus) | Schnell eine bearbeitbare oder schreibgeschützte Tabelle mit Sortierung, Filterung, Paginierung oder Zwischenablage ausliefern, ohne State-Stores manuell zu verdrahten. | 1) Inline-Definition von `columns` bei jedem Render löst nach 3 Renders `columns-identity-churn`-Warnungen aus — `columns` memoisieren oder außerhalb des Renders definieren.<br>2) Änderungen an Fähigkeits-/Modul-`features` (`history`, `sorting`, `filtering` usw.) oder `onCellsChange` erzeugen die Managed-Instanz neu.<br>3) Erwartung eingebauter CSS-Themes — Markup/Styles bleiben anwendungseigen.<br>4) Aktivieren von `cut`/`paste`/`history`/`fillHandle` ohne Übergabe von `onCellsChange` deaktiviert Batch-Schreibvorgänge stillschweigend. |
| **Power- / Custom-UI-Entwickler** | Base-Komponenten (`<Grid*>`) + Hooks (`createDataGrid`, `useDataGrid*`) | Benutzerdefinierte Tabellenlayouts, maßgeschneiderte Editoren (einschließlich Portals/Popovers), externe Toolbars, fixierte/sticky Bereiche oder eigene Virtualizer auf einem gemeinsamen Store aufbauen. | 1) `createDataGrid(...)` innerhalb des Renders erzeugen — außerhalb des Renders oder in einem stabilen Initializer erstellen.<br>2) Auf Blur/Unmount zum automatischen Bestätigen von Bearbeitungen verlassen — Commits/Abbrüche müssen explizit erfolgen.<br>3) Aufruf von `useDataGridState` in jeder Zelle statt zellbezogenem `useDataGridCell` verursacht Neu-Rendern des gesamten Grids. |
| **AI Coding Agent** | Alle 3 Schichten (unter Einhaltung der Grenze `core → dom → react`) | Korrekte, typsichere und barrierefreie Integrationen erzeugen, ohne Core/Adapter-Invarianten zu verletzen oder Anti-Patterns einzuführen. | Den expliziten Invarianten- und Verbotsvertrag in Abschnitt 3.3 befolgen. |

### 3.2 Primary Business Workflows

1. **Admin- & operative CRUD-Tabellen**
   - Typisierte Spalten (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), zellbezogene Bearbeitbarkeit (`isCellEditable`), synchrone/asynchrone Feldvalidierung (`validate`), expliziter Commit/Cancel-Lebenszyklus, Zeilen-Checkbox-Auswahl (`rows`-Modul mit O(1)-Ausschlussmodus für Alles-auswählen) sowie Planung von Zeileneinfügung/-löschung/-duplizierung/-neuanordnung über `commitRowChanges`.
2. **Tabellenkalkulation & Massendateneingabe**
   - Einzelzell- und rechteckige `{ anchor, focus }`-Bereichsauswahl (`Shift+Arrow`, `Shift+Click`, Zeigerziehen mit optionalem `useDataGridAutoScroll`, `Shift+Space` Zeile, `Ctrl/Cmd+Space` Spalte, `Ctrl/Cmd+A` alles).
   - Browser-Zwischenablage Kopieren/Ausschneiden/Einfügen via TSV und DOM-freiem HTML-`<table>`-Parsing/-Serialisierung, Kachel-Einfügen (`fill: "tile"`), Formelinjektionsschutz (`formulaGuard`, standardmäßig `"prefix-quote"` in Prebuilt), Zieh-Ausfüllgriff (`"copy" | "series"`), gruppierte Schreibvorgänge (`transaction`, `fill`, `replace`), `Ctrl/Cmd+Enter` Bestätigung in den Bereich, konfliktgeprüftes Undo/Redo (Standardlimit `100`) und IME/Telex-sichere Kompositionsbehandlung (`isComposing` + `keyCode === 229`).
3. **Serverseitige Block-gecachte Datentabellen**
   - `data-source`-Block-Cache mit LRU-Verdrängung (verdrängt niemals den Block der aktiven oder gerade bearbeiteten Zeile), `AbortSignal`-Abbruch bei Sortier-/Filteränderungen, Verwerfen veralteter Antworten, navigierbare nicht-bearbeitbare Platzhalterzeilen (`{ kind: "placeholder", index }`), Lade-/ausstehende-Schreibvorgänge-Hooks (`useDataGridLoading`, `useDataGridPendingWrites`) und optionale `"optimistic"`-Schreib-Overlays, die erst nach Serverbestätigung in den Verlauf übernommen werden.
4. **Hierarchische, gruppierte & Master-Detail-Ansichten**
   - `tree`-Modul (`getParentId`, `flattenSubRows`, Filtermodi `keep-ancestors`/`leaf-only`, `treegrid`-ARIA-Attribute).
   - `grouping`-Modul (Mehrspalten-Gruppierung, eingebaute Aggregate `sum`/`avg`/`min`/`max`/`count`/`countDistinct` oder benutzerdefinierte Aggregatfunktionen, optionaler Gruppen-Footer, synthetische `GroupRowId`s).
   - Aufklappbare `rowDetail`-Panels und oben/unten fixierte `pinnedRows`.

### 3.3 AI Coding Agent Golden Rules & Forbidden Patterns

- **Niemals** `@zealakit/datagrid` oder `@zealakit/datagrid-dom` direkt im Konsumenten-/Anwendungscode importieren; ausschließlich aus `@zealakit/datagrid-react` importieren.
- **Niemals** Quellzeilen innerhalb eines Editor-Entwurfs mutieren; Entwürfe existieren nur in der Core-Bearbeitungssitzung, bis `commitEdit` / `commitCellChanges` erfolgreich ist.
- **Niemals** sowohl `instance` als auch Managed-Props (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) gleichzeitig an `<DataGrid>` übergeben (wirft synchron in `packages/react/src/components/prebuilt/data-grid.tsx`).
- **Niemals** die Module `grouping` und `tree` im selben Grid kombinieren (beide registrieren eine `group`-View-Stufe und werfen `DG0011`).
- **Niemals** `updateView({ columns })` aufrufen, wenn eine Server-`dataSource` verwendet wird (verwirft ummantelte Server-Accessors).
- **Niemals** Auswahl-/Bereichs-/Bearbeitungs-/View-/Fähigkeitsbefehle innerhalb eines synchronen Store-Benachrichtigungsdurchlaufs absetzen (`DG0004`, außer verzögerten re-entranten Auswahlbefehlen).
- **Niemals** Auswahl oder Bereich ändern, während eine Bearbeitungssitzung aktiv ist (`DG0005`).

---

## 4. Functional Requirements

| Bereich | Anforderungszusammenfassung | Implementierung / API |
| --- | --- | --- |
| **Logische Identität** | Jede Zelle wird über `{ rowId, columnId }` adressiert, abgeleitet aus `getRowId` und Spalten-IDs, niemals über Array-Indizes. Doppelte Zeilen-/Spalten-IDs müssen atomar fehlschlagen (`DG0001`, `DG0002`). | `packages/core/src/foundation/`, `packages/core/src/store/kernel.ts` |
| **Auswahl & Bereiche** | Einzelne aktive Zelle, einzelne ausgewählte Zelle und einzelner `{ anchor, focus }`-Bereich; fähigkeitsgesteuert (`selectable`, `rangeSelectable`); `Shift+Arrow`, `Shift+Click`, Zeigerziehen, `Home`/`End`, `PageUp`/`PageDown`, `Ctrl/Cmd+Arrows`. | `packages/core/src/selection/`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection` |
| **Bearbeitungslebenszyklus** | Entwürfe isolieren unbestätigte Eingaben (`Object.is`-Gleichheit); Validierung geht der Bestätigung voraus; keine Bestätigung bei Blur/Unmount/Scroll; asynchrone Validierungs-/Bestätigungsergebnisse sind durch Session-ID, Entwurfsrevision und `AbortSignal` geschützt. Virtualisiertes Unmount/Remount erhält die Sitzung und stellt den Editor-Fokus wieder her. | `packages/core/src/editing/`, `DataGridEditor`, `useDataGridEditing`, `useDataGridEditorFocusTarget` |
| **Fähigkeiten & Berechtigungen** | Steuerung auf Grid-Ebene (`editable`, `selectable`, `rangeSelectable`, `clipboard.{copy,cut,paste}`) und Zellebene (`isCellEditable`). Laufzeitaktualisierung über `setCapabilities` / `setCellEditabilityResolver`; Deaktivieren von `editable` bricht aktive Bearbeitungen ab; schreibgeschützte Ziele geben `aria-readonly` aus. | `packages/core/src/grid/runtime-config.ts`, `packages/core/src/view/` |
| **Zeilenmodell- & Spalten-Pipeline** | Kanonische Stufenreihenfolge: `filter → sort → group → paginate` (+ abschließende `pin`-Stufe in `rows`). Bearbeitete Zeilen bleiben bis zum Bearbeitungsende an Ort und Stelle fixiert (`deferReorderWhileEditing`, Standard `true`). Das Spaltenmodul verwaltet Sichtbarkeit, Reihenfolge, Links-/Rechts-Fixierung, mehrstufige Header-Gruppen und `flex`-Breiten (`setContainerWidth`). | `packages/core/src/modules/`, `packages/core/src/row-model/`, `packages/core/src/columns/`, `packages/core/src/rows/` |
| **Zwischenablage, Ausfüllen & Verlauf** | TSV- + HTML-`<table>`-Zwischenablage, Kachel-Einfügen, spaltenbezogener `clipboardCodec`, `formulaGuard` (`"off" \| "prefix-quote" \| "strip"`), Ausfüllgriff (`"copy" \| "series"`), gruppierte Schreibvorgänge (`transaction`/`fill`/`replace`) sowie konfliktgeprüftes In-Memory-Undo/Redo (Standardlimit `100`). | `packages/core/src/clipboard/`, `packages/core/src/fill/`, `packages/core/src/history/` |
| **Virtualisierung** | Fenwick-Baum-Größenindex über Core-Sizing (`useDataGridVirtualizer`) + `useDataGridAutoScroll`. Prebuilt aktiviert Zeilenvirtualisierung automatisch bei `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`) mit standardmäßig `480px` Viewport-Höhe und `5` Zeilen Overscan. | `packages/react/src/virtualization/`, `packages/react/src/components/prebuilt/features.ts` |
| **Serialisierung & Interop** | RFC-4180-CSV-Export, Chunked-CSV-Export (Async-Generator/Chunked über Server-Blöcke), CSV-Import via `pasteText`, Exportmatrix (`getDataGridExportMatrix`), Druckmodell/-HTML (`printDataGrid`), bereinigte Layout-Persistenz (`sanitizeLayoutState` + `useDataGridLayoutState`) und TanStack-Table-Interop (`fromTanStackTable`). | `packages/core/src/serialization/`, `packages/react/src/data-export/`, `packages/react/src/layout/`, `packages/react/src/tanstack/` |
| **Barrierefreiheit & i18n** | Echter DOM-Fokus + Roving-`tabIndex` (kein `aria-activedescendant`), Container-`tabIndex=-1`-Fallback, RTL-Pfeilspiegelung (`direction: "auto"`), `tabBehavior` (Standard `"navigate"` vs. `"exit"`), `@zealakit/ui-engine`-Live-Region-Ansagen & Layer-Stack sowie EN/VI/zh-CN-Prebuilt-Nachrichtenpakete. | `packages/react/src/a11y/`, `packages/react/src/announcements/`, `packages/react/src/components/prebuilt/messages/` |

---

## 5. Non-Functional Requirements

1. **Rendering- & Algorithmus-Performance**
   - Granulare Zell-Subscriptions über `useSyncExternalStore` + `subscribeCell`: Einzelzell-Datenbearbeitungen, Einfügen, Ausschneiden und Undo rendern nur betroffene Zellen neu; reine Entwurfsaktualisierungen rendern keine nicht-bearbeiteten Zellen neu.
   - Bit-Flag-Bereichs-Diffing (`inRange`, `isAnchor`, `edges`) läuft in `O(min(observed, changed region))`.
   - `updateView({ rows })` und `patchRows` nehmen einen `O(replaced rows)`-Fast-Path, wenn Länge, IDs und Reihenfolge übereinstimmen.
   - Kopieren/Ausschneiden/Einfügen in der Zwischenablage erzwingen `maxCells` (Standard `100,000`) vorab; zellbezogene Validierung beim Einfügen nutzt begrenzte Parallelität (`pasteValidationConcurrency`, Standard `16`).
2. **Bundle-Größe & Tree-Shaking**
   - Die kombinierte gzip-Größe aller `.js`-Dateien in `packages/{core,dom,react}/dist` muss innerhalb von **`170,890` Bytes gzip ± 2 %** bleiben (maximal **`174,307` Bytes** gemäß `scripts/size-budget.json` und `scripts/check-size.ts`).
   - Das Paket muss `"sideEffects": false` beibehalten und die Vite-Produktions-Tree-Shaking-Prüfung über Hooks-only-, Base-only-, Prebuilt-only- und Mixed-API-Bundles bestehen (`scripts/validate-tree-shaking.ts`).
3. **Sicherheit & sichere DOM-Grenzen**
   - Kopierter/ausgeschnittener Tabellenkalkulationstext unterstützt `formulaGuard` (Prebuilt verwendet standardmäßig `"prefix-quote"`), um führende Zeichen `=`, `+`, `-`, `@`, `\t`, `\r` bei String-Werten zu neutralisieren und dabei numerische Typen zu erhalten.
   - Null HTML-Injection-Sinks in `packages/` und `examples/`: `scripts/check-html-sinks.ts` blockiert `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")` und `style.cssText`.
   - `GridError`- / `GridRangeError`-Meldungen betten niemals Zeilen- oder Spalten-IDs ein (`details` trägt strukturierte IDs).
   - `sanitizeLayoutState` wirft niemals bei nicht vertrauenswürdigem JSON, verwirft Prototype-Pollution-Schlüssel (`__proto__`) und begrenzt Layout-Payload-Größen.
4. **Architektur, Isolation & Portabilität**
   - Strikter Domain-DAG durchgesetzt durch `scripts/check-domains.ts`.
   - Komponentenübergreifende Isolation (Rule X36) durchgesetzt durch `scripts/check-isolation.mjs` (keine Referenzen auf Geschwisterkomponenten `@zealakit/*` außer `@zealakit/ui-engine`).
   - Interne Workspace-Pfadlecks blockiert durch `scripts/check-internal-leak.ts`.
   - Kebab-Case-Quelldateinamen durchgesetzt durch `scripts/check-file-names.ts`.
   - Externe Peer-Abhängigkeiten (`react`, `react-dom`, `@zealakit/ui-engine`) dürfen niemals in `dist/` gebündelt werden.

---

## 6. Release Scope (`v1.0.0-beta.1`) vs. Deferred Scope

| Im Umfang (`v1.0.0-beta.1`) | Explizit zurückgestellt / Außerhalb des Umfangs |
| --- | --- |
| Öffentliches Drei-Schichten-API `@zealakit/datagrid-react` + eingebettete `core` & `dom` | Veröffentlichung von `@zealakit/datagrid-vue` / `@zealakit/datagrid-svelte` (gemäß `AGENTS.md` / `.changeset/README.md`; siehe Abschnitt 8) |
| TSV-Zwischenablage + DOM-freies HTML-`<table>`-Subset (`parseClipboardHtml` / `serializeClipboardHtml`) | Proprietäre binäre/XML-Zwischenablageformate von Rich/Excel; eingebauter XLSX-Dateischreiber (Apps nutzen `getDataGridExportMatrix`) |
| Einzelner rechteckiger Bereich `{ anchor, focus }` | Mehrfachbereichs- / disjunkte Bereichsauswahl |
| In-Memory-Operationsverlauf (Limit `100`), konfliktgeprüft | Kollaborativer, persistenter oder Time-Travel-Verlauf |
| Zellbezogener `DataGridEditor`-Slot + `createLayer`-Integration | Endgültige Entscheidung zur Platzierung des schwebenden Editor-Layers (ADR 0006 bleibt Open) |
| Bearbeitbarkeits- & Fähigkeitsmodell (`editable`, `selectable`, `rangeSelectable`, `isCellEditable`, `aria-readonly`) | Separates `disabled`-State-ARIA-Fähigkeitsmodell |
| `fromTanStackTable`-Interop-Helfer | Vollständiger dedizierter TanStack-Table-Adapter (ADR 0007 Deferred) |
| Modulare `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columns`, `rows`, `fill`, `data-source` | `crossPageNavigation: "turn-page"`, Gruppensortierung nach Aggregat, fixierter Gruppen-Footer, datenbewusster Sprung zur nicht-leeren Zelle |

---

## 7. Acceptance Criteria & Phase 13 Release Readiness

### 7.1 Automated Release Gates

Alle Prüfungen im Root-[`package.json`](../../../package.json) müssen vor dem Release bestehen:
1. **`pnpm check`**: Führt `pnpm build`, `pnpm typecheck`, `pnpm test` (Vitest-Unit-/jsdom-Suite), `pnpm check:isolation`, `pnpm test:scripts`, `pnpm lint` (`oxlint`), `pnpm format:check` (`oxfmt`), `pnpm check:domains`, `pnpm validate:package`, `pnpm api:check` (`@microsoft/api-extractor` gegen `packages/react/etc/public-api.d.ts`), `pnpm size:check`, `pnpm readme:check`, `pnpm check:local-engine`, `pnpm check:html-sinks`, `pnpm check:engine-usage`, `pnpm check:internal-leak` und `pnpm check:file-names` aus.
2. **Zusätzliche RC-Gates**: `pnpm validate:tree-shaking` (Vite-DCE-Verifizierung), `pnpm test:browser` (Vitest Browser + Playwright), `pnpm compat` (React/TypeScript-Kompatibilitätsmatrix), `pnpm bench` (Core- + React-Benchmarks) und `pnpm release:check` (Tarball- & Manifest-Validierung in `scripts/publish.ts`).

### 7.2 Known Phase 13 Gaps & Trade-offs

- **Manuelle Screenreader- & IME-Matrix nicht ausgeführt:** [`docs/specs/a11y-matrix/a11y-matrix.de-DE.md`](../a11y-matrix/a11y-matrix.de-DE.md) listet NVDA, JAWS, VoiceOver (macOS/iOS), TalkBack sowie Safari/Firefox CJK + vietnamesische Telex-IME-Szenarien mit Status `not run`.
- **Hydration-Matrix unvollständig:** Das Root-[`README.md`](../../../README.md) dokumentiert, dass manuelle Screenreader- und SSR-Hydration-Matrizen für `v1.0.0-beta.1` nicht abgeschlossen sind.
- **Chrome-beschränkter Browser-Test:** `packages/react/tests/browser/grid.browser.test.tsx:91` verwendet `it.skipIf(!navigator.userAgent.includes("Chrome"))`.
- **Tastatur- & Zeiger-Abwägungen:** `Tab`/`Shift+Tab` bleiben standardmäßig im Grid gefangen (`tabBehavior: "exit"` ist Opt-in); Auto-Scroll beim Zeigerziehen ist Opt-in über `useDataGridAutoScroll`.

---

## 8. Discrepancies & Follow-ups

Die folgenden Abweichungen wurden bei der Erstprüfung festgestellt und **wurden behoben** (Multi-Adapter-`1.0.0-beta.1`-Richtlinie):

1. **`scripts/check-local-engine.ts` vs. `packages/react/package.json` & `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` schlägt fehl, wenn ein Paket `@zealakit/ui-engine` in `peerDependencies` aufführt, was direkt `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` und `scripts/validate-package.ts:206-210` (die `@zealakit/ui-engine` in `peerDependencies` verlangen) widerspricht. Zudem importieren `packages/vue`, `packages/svelte` und `packages/vanilla` `@zealakit/ui-engine` in `src/`, führen es aber nur in `devDependencies` statt in `peerDependencies` auf.
2. **`scripts/check-engine-usage.ts` verlangt `@zealakit/ui-engine` in `packages/dom/src`**: `scripts/check-engine-usage.ts:5` nimmt `"dom"` in `REQUIRED_PACKAGES` auf, obwohl `packages/dom/src` null `@zealakit/ui-engine`-Imports enthält.
3. **Veröffentlichbarkeit der Vue- / Svelte- / Vanilla-Adapter**: `AGENTS.md` (Zeilen 24, 31, 61) und `.changeset/README.md` geben an, dass nur `@zealakit/datagrid-react` veröffentlichbar ist, während Vue/Svelte privat/unveröffentlicht seien; dagegen setzen `packages/{vue,svelte,vanilla}/package.json` `"private": false`, `"version": "1.0.0-beta.1"` und `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` verlangt, dass Vue und Svelte veröffentlichbar sind; `scripts/publish.ts:8-13` paketiert/veröffentlicht alle vier Adapter; und `artifacts/` enthält `1.0.0-beta.1.tgz`-Tarballs für alle vier.
4. **Abschnitt „Scope and limitations“ im Root-`README.md` hinkt den implementierten Features hinterher**: `README.md:115-118` besagt, es gebe keine eingebaute Sortierung, Filterung, Paginierung, Virtualizer, HTML-Zwischenablage oder Ausfüllgriff, obwohl all diese in `packages/react/src/index.ts` implementiert und exportiert sind.
5. **Fehlercode `DG0012` fehlt in `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` definiert `DG0012` (ungültige Zeilen-Patch-Reihenfolge, geworfen in `packages/core/src/view/row-patch.ts:56,63`), aber `packages/core/README.md:375-387` endet bei `DG0011`.
6. **Modultabelle in `packages/core/README.md` ist unvollständig**: `packages/core/README.md:32-45` dokumentiert 12 Domain-Ordner und lässt 6 aktive Ordner (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) aus, die in `packages/core/src/`, `packages/core/package.json` und `scripts/check-domains.ts` vorhanden sind.
7. **Formulierung des Fähigkeitsmodells in `AGENTS.md` & `packages/core/README.md`**: `AGENTS.md:31-32,211` und `packages/core/README.md:425-426` geben an, es existiere kein disabled/read-only-Fähigkeitsmodell, während `capabilities`, `isCellEditable`, `setCapabilities` und `aria-readonly` in `packages/core/README.md:77-119` und `packages/react/CHANGELOG.md:38-45` implementiert und dokumentiert sind (lediglich ein separates `disabled`-State-/ARIA-Modell fehlt).
8. **Veralteter `grid`-Prop-Alias auf Prebuilt `DataGrid`**: `AGENTS.md:161-163` erwähnt einen veralteten `grid`-Alias auf `DataGrid`, aber `packages/react/src/components/prebuilt/data-grid.tsx` und `props-types.ts` akzeptieren nur `instance`.
