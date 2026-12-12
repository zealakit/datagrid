# @zealakit/datagrid

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)

Die framework-agnostische, headlose Kern-Engine von Zealakit Data Grid (Zealagrid). Hier gibt es kein DOM, kein React, kein Vue und kein Svelte — nur Zustand, Befehle und Abonnements.

## Installation

```bash
pnpm add @zealakit/datagrid
```

Wenn Sie einen Framework-Adapter (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte` oder `@zealakit/datagrid-vanilla`) verwenden, installieren Sie `@zealakit/datagrid` zusammen mit Ihrem Adapter und `@zealakit/ui-engine`.

## What it is

`createGridStore(options)` gibt einen Store pro Instanz zurück. Der Adapter ruft Befehle auf und liest Snapshots; der Store benachrichtigt Abonnenten, wenn sich der Interaktionszustand ändert.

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

Core ist nach Domänenordnern organisiert; jeder besitzt eine `index.ts` und wird als Subpath (`@zealakit/datagrid/<domain>`) bereitgestellt. `pnpm check:domains` erzwingt die Importrichtung.

| Folder | Responsibility |
| --- | --- |
| `foundation` | `CellAddress`, Gleichheit, Listener-Schutz, `GridError` / `GridRangeError`-Codes |
| `view` | Spalten-/Bereichs-/Capability-Typen, Navigationsreihenfolge, Zellenmodell, Bereichsgeometrie und Kanten-Flags |
| `store` | Gemeinsamer Kernel: Zustand, Benachrichtigungsdurchläufe, Commit-State-Transaktion |
| `headers` | A/B/C-Spaltenbeschriftungen, Normalisierung der Header-Konfiguration |
| `sizing` | Dimensionen über stabile IDs, Resize-Sitzungen, Min-/Max-Schutz |
| `selection` | Aktive/ausgewählte Zelle, Bereiche, Auswahl ganzer Zeilen/Spalten/aller Zellen |
| `editing` | Bearbeitungssitzungen, Validierungs-/Commit-Orchestrierung, Batch-Änderungstypen |
| `history` | Operationsbasiertes Undo/Redo |
| `clipboard` | Getaggter TSV-Codec, Planung von Copy/Cut/Paste/Clear |
| `keyboard` | Normalisierter `KeyboardInput` → `KeyboardResult`, Tastenbelegungen, `getKeyboardIntent` (ohne DOM) |
| `modules` | Feature-Modul-Vertrag, eingeschränkter Modul-Kernel, Row-Model-View-Stage-Pipeline |
| `row-model` | Module für Sortierung, Filterung, Suche, Gruppierung, Aggregate, Baumstruktur und Paginierung |
| `columns` | Spaltensichtbarkeit, Reihenfolge, Fixierung, mehrstufige Header-Gruppen und Flex-Breiten |
| `rows` | Zeilenauswahl per Checkbox, Detail-Panels, fixierte Zeilen und Zeilen-CRUD-Planer |
| `fill` | Gruppierte Schreibvorgänge (`transaction`, `fill`, `replace`), Reihenfortsetzung, zellenbezogene Fehler |
| `data-source` | Server-Block-Cache, LRU-Verdrängung, Platzhalter-IDs und optimistische Schreib-Overlays |
| `serialization` | RFC-4180-CSV-Export/-Import und Bereinigung nicht vertrauenswürdiger Layout-Zustände |
| `grid` | Kompositionswurzel (`createGridStore`), `updateView`, Laufzeitänderungen von Capabilities |

## Invariants

1. **Identität ist logisch.** `{ rowId, columnId }` aus Ihrem `getRowId` und den Spalten-IDs. Doppelte IDs werden bei der Konstruktion abgelehnt. Array-Positionen sind niemals Identität.
2. **Jeweils höchstens eines.** Höchstens eine aktive Zelle, eine ausgewählte Zelle, ein Rohbereich und eine Bearbeitungssitzung pro Instanz.
3. **Auswahl ist während der Bearbeitung eingefroren.** Das Ändern von Auswahl oder Bereich wirft während einer Bearbeitung einen Fehler.
4. **Entwürfe berühren niemals `rows`.** Die Sitzung hält `initialValue` / `draftValue`; nur `commitEdit` (oder ein Batch-Callback) kann Anwendungsdaten schreiben.
5. **Erst validieren, dann committen.** Die Validierung geht dem optionalen Commit-Callback voraus; eine fehlgeschlagene Validierung lässt die Sitzung mit intaktem Entwurf offen.
6. **Asynchrone Ergebnisse sind geschützt.** Verspätete Validierungs-/Commit-Ergebnisse werden verworfen, wenn sich die Sitzungs-ID, die Entwurfsrevision oder die Instanz geändert hat.
7. **No-ops sind stumm.** Das Setzen desselben Werts benachrichtigt keine Abonnenten und erhöht `version` nicht (außer bei erfolgreichen Zwischenablage-Batches, die sie erhöhen).
8. **Benachrichtigungen erfolgen pro Zelle.** Ein Zellen-Abonnent wird nur ausgelöst, wenn sich Zugehörigkeit, Bearbeitungszustand oder Datenversion dieser Zelle geändert haben.
9. **Core ist DOM-frei.** Keine Events, kein Fokus, keine Portale, kein IME und kein Zugriff auf die Zwischenablage. Adapter übernehmen die Übersetzung.
10. **Ein Schreiber.** Zeilen ändern sich nur über Anwendungs-Callbacks — einschließlich Ausschneiden/Einfügen/Rückgängig.
11. **View-Updates sind atomar.** `updateView` validiert das gesamte Zeilen-/Spaltenmodell, bevor der Zustand geändert wird; eine doppelte ID oder ungültige Einschränkung lässt die vorherige Ansicht unberührt.
12. **Listener sind isoliert.** Ein werfender Listener blockiert niemals andere, und verzögerte Auswahlbefehle werden immer im selben Durchlauf abgearbeitet. Ohne `onListenerError` wird der erste Fehler (oder ein `AggregateError`) nach dem Durchlauf erneut geworfen; mit ihm werden Fehler dort gemeldet und nichts wird erneut geworfen. Core protokolliert niemals.
13. **Zwei Versionen.** `version` ändert sich bei jeder Snapshot-Änderung; `dataVersion` ändert sich nur bei Daten- oder View-Änderungen, niemals bei einer reinen Auswahländerung.
14. **Capabilities steuern Mutationen.** Jede Capability ist standardmäßig aktiviert. Schreibschutz auf Grid-Ebene und Bearbeitbarkeit pro Zelle werden vom Store vor jedem Mutationspfad geprüft.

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

Aufgelöste Capabilities stehen über `getCapabilities()` bereit; die Bearbeitbarkeit wird mit `isCellEditable(cell)` abgefragt. Priorität:

1. `editable: false` blockiert die Bearbeitung unabhängig von `isCellEditable`.
2. `isCellEditable` wird bei jeder Prüfung anhand des aktuellen Zeilen-/Spaltenobjekts ausgewertet; es wird niemals zwischengespeichert, und ein werfender Resolver wird als nicht bearbeitbar behandelt.
3. `selectable` steuert Auswahlbefehle; `rangeSelectable` steuert zusätzlich Bereichs-/Header-Auswahl. Einzelzellenauswahl funktioniert weiterhin, wenn nur `rangeSelectable` auf `false` steht.
4. Zwischenablage-Flags sind unabhängig. Kopieren erfordert keine Bearbeitbarkeit; Ausschneiden/Einfügen/Löschen erfordern Bearbeitbarkeit für jede betroffene Zelle und werden atomar angewendet.

Blockierte Mutationen geben explizite Ergebnisse zurück (`not-editable` mit betroffenen Zellen, `disabled`). Ausschneiden/Einfügen/Löschen prüft alle Zielzellen vor dem Batch-Callback, sodass gemischte Berechtigungen niemals teilweise schreiben. Undo/Redo werden blockiert, wenn das Grid schreibgeschützt oder eine Zielzelle nicht bearbeitbar ist; Verlaufsstapel bleiben unverändert. Capabilities können zur Laufzeit geändert werden, ohne die Instanz neu zu erstellen:

```ts
store.setCapabilities({ editable: false }); // { status: "updated" | "unchanged" }
store.setCellEditabilityResolver(({ row }) => !row.locked); // or null to remove
```

Das Deaktivieren von `editable` bricht eine aktive Bearbeitung ab; das Deaktivieren von `rangeSelectable` klappt den Bereich zusammen. Nur beobachtete Zellen, deren Bearbeitbarkeit sich umgekehrt hat, werden benachrichtigt, und Zustandsabonnenten erhalten eine neue `version`. Beides wirft einen Fehler, wenn ein Benachrichtigungsdurchlauf aktiv ist. Berechtigungen pro Zelle folgen ebenfalls `updateView`, und eine Bearbeitungssitzung wird abgebrochen, wenn ihre Zelle die Bearbeitbarkeit verliert.

## Cell range state

`getCellRangeInfo(cell)` gibt `{ inRange, isAnchor, edges }` zurück; `edges` markiert die Seiten der Zelle, die auf dem Umfang des Bereichs liegen (`null` außerhalb eines Bereichs). Zellen-Abonnenten werden benachrichtigt, wenn sich Zugehörigkeit, Anker oder Kanten ändern, sodass das Erweitern eines Bereichs nur die neuen Mitglieder und den alten Umfang berührt, niemals das Innere.

## Keyboard

Standard-Tastenkombinationen (normalisiert, ohne DOM): Pfeiltasten, Shift+Pfeiltasten (erweitern), Ctrl/Cmd+Pfeiltasten (zum Grid-Rand springen; Shift erweitert), Home/End und Ctrl/Cmd+Home/End (Zeilen-/Grid-Anfang und -Ende; Shift erweitert), PageUp/PageDown (Shift erweitert), Delete/Backspace (`clear-requested`; der Adapter führt `clearSelectedCells` aus), Shift+Space (Zeile auswählen), Ctrl/Cmd+Space (Spalte auswählen), Ctrl/Cmd+A (alles auswählen). Einfaches Space startet weiterhin Type-to-Edit. Tab, Enter, Escape, F2 und Type-to-Edit sind fest.

`KeyboardOptions.bindings` überschreibt Tastenkombinationen pro Intent (`DEFAULT_KEYBOARD_BINDINGS` listet die Namen auf). Ein aufgeführter Intent ist exakt an die angegebenen Kombinationen gebunden; `null` deaktiviert ihn. Datenbewusstes „Springen zur nächsten nicht-leeren Zelle“ ist nicht implementiert; Randbewegungen gehen bis zur Grid-Grenze.

## Feature modules

`GridOptions.modules` setzt Feature-Module bei der Erstellung zusammen. Ein Modul erhält einen eingeschränkten Kernel (Snapshots lesen, `notifyCells`, `touchDataCells` und `commitCellChanges` unter dem Schreib-Lock; keine rohen veränderbaren Maps) und gibt `{ api, getState?, subscribe?, deriveView?, onViewChange?, onDispose? }` zurück. Suchen Sie eines mit `store.getModule(name)`. Namen müssen eindeutig sein (`DG0010`).

Row-Model-Stufen (`deriveView`) haben eine Art: `filter | sort | group | paginate`. Sie laufen unabhängig von der Auflistungsreihenfolge in dieser kanonischen Reihenfolge (`store.deriveRowOrder(rowIds)`); zwei Stufen derselben Art werden abgelehnt (`DG0011`). Die Navigationsreihenfolge folgt automatisch der abgeleiteten angezeigten Ansicht.

## Row model: sorting, filtering, search, tree, pagination

Row-Model-Funktionen sind Module (`GridOptions.modules`). Die Pipeline besitzt die **Quell**-Zeilen und leitet die **angezeigten** Zeilen über Stufen in fester Reihenfolge ab: filter → sort → group (tree) → paginate. Auswahl, Bereich, Zwischenablage, Verlauf und Virtualisierung sehen nur die angezeigten Zeilen, daher gibt es kein zweites Auswahlmodell; die angezeigte Reihenfolge wird über dasselbe View-Update wie `updateView` angewendet, was die Auswahl klemmt und ungültige Bereiche zusammenklappt.

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  modules: [createSortingModule(), createFilteringModule(), createPaginationModule()],
});
```

- **Sorting** (`createSortingModule`): mehrspaltiges `SortingModel`, stabil, eine Schlüsselberechnung pro Zeile und Durchlauf, Komparatoren `compareText` (`Intl.Collator`, numeric), `compareNumber`, `compareDate`, `compareBy` und ein gemischtes `autoCompare`. Spaltenoptionen liegen auf `GridColumn.sort` (`sortable`, `comparator`, `value`, `undefined`, `descFirst`). `toggleSort` wechselt zyklisch asc → desc → none. `manual: true` speichert nur das Modell.
- **Filtering** (`createFilteringModule`): UND über Spalten plus Schnellfilter; eingebaut sind `includesText` (unabhängig von Groß-/Kleinschreibung und Diakritika), `equals`, `notEquals`, `inSet`, `between`, `isEmpty`, `isNotEmpty`, `startsWith`, `regex` (längenbegrenzt, ein ungültiges Muster findet nichts) und `FilterExpression`-Bäume (`filter.fn: "expression"`). `getColumnFacets` gibt Excel-ähnliche Werte und Anzahlen über Zeilen zurück, die alle anderen Filter bestehen. Spaltenoptionen: `GridColumn.filter`.
- **Search** (`createSearchModule`): Suchen und Hervorheben, kein Filtern. Treffer sind Zellenadressen in Navigationsreihenfolge (begrenzt durch `maxMatches`); `next`/`previous` bewegen die aktive Zelle.
- **Tree** (`createTreeModule({ getParentId })`): Baumzeilen sind gewöhnliche Datenzeilen. Geschwister behalten die Sortierreihenfolge; `filterMode` ist `keep-ancestors` (Standard) oder `leaf-only`. `flattenSubRows` wandelt verschachtelte Daten in eine flache Liste um. `getRowInfo(rowId)` liefert depth, `canExpand`, `expanded`, `setSize` und `posInSet` für ARIA.
- **Pagination** (`createPaginationModule`): schneidet die abgeflachte Reihenfolge in Seiten; `manual: true` + `rowCount` für serverseitiges Paging. Ein Bereich, dessen Endpunkte die Seite verlassen, klappt auf die aktive Zelle zusammen. Das Überschreiten einer Seitengrenze per Tastatur klemmt am Rand (es blättert nicht um).
- **Grouping** (`createGroupingModule`): Gruppieren nach einer oder mehreren Spalten mit Aggregaten (`GridColumn.aggregate`: `sum`, `avg`, `min`, `max`, `count`, `countDistinct` oder einer Funktion) und optionalem Footer. Gruppenheader und Footer sind **synthetische Zeilen** mit internierten `GroupRowId`s (`{ kind, path }`, gleiche Pfade liefern dasselbe Objekt). Core übergibt sie niemals an Anwendungs-Callbacks, sie sind niemals bearbeitbar, Einfügen und Ausschneiden überspringen sie (`not-editable`), und Kopieren schreibt ihren angezeigten Text: den Gruppenschlüssel in der gruppierten Spalte und ein verzögert berechnetes und zwischengespeichertes Aggregat anderswo. `getRowKind`, `getRowInfo` (Tiefe, ARIA-Zähler), `getGroupChildren` und `getAggregate` beschreiben sie. Das Bearbeiten einer Datenzelle invalidiert nur die Aggregate ihrer Vorgängergruppen und benachrichtigt genau diese Zellen; das Ersetzen von Quellzeilen aktualisiert sie nach Anwendung der Ansicht. Das Modul umschließt die Spalten, die Core sieht, damit synthetische Zeilen Werte liefern können (`store.getCellValue(cell)` liest den angezeigten Wert). Es kann nicht mit dem Tree-Modul kombiniert werden (beide sind `group`-Stufen). Bei Gruppierung können `rowId`s aus der Ansicht `GroupRowId`s sein.

Regeln: Sortier-/Filter-/Expand-Befehle werfen während der Bearbeitung niemals Fehler; die bearbeitete Zeile bleibt **an Ort und Stelle fixiert**, bis die Bearbeitung endet (`rowModel.deferReorderWhileEditing`, Standard `true`), und bewegt sich dann. `rowModel.selectionOnHide` ist `"clamp"` (Standard) oder `"clear"`. Eine Datenänderung führt nur die Stufen erneut aus, die die geänderte Spalte lesen (das Bearbeiten einer unsortierten Spalte sortiert niemals neu). Ausgeblendete Zeilen sind von Kopieren/Einfügen ausgeschlossen und können nicht rückgängig gemacht werden, bis sie wieder sichtbar sind. `getRowSourceIndex(rowId)` und `getSourceRowCount()` legen Quellpositionen offen. Nicht implementiert: `crossPageNavigation: "turn-page"`, Sortieren von Gruppen nach einem Aggregat und ein fixierter Footer (der Footer ist die letzte Zeile der letzten Seite).

## Column layout

`createColumnsModule` (`@zealakit/datagrid/columns`) besitzt eine Spaltenansicht `{ order, hidden, pinned: { left, right } }` und optionale Header-`groups`. Es ist eine Spaltenstufe in der Pipeline: Der Host behält die Quellspalten und wendet nur die angezeigten auf Core an (links fixiert, Mitte, rechts fixiert), sodass Navigation, Zwischenablage und Auswahl ein einziges Spaltenmodell sehen. Befehle (`setColumnHidden`, `toggleColumn`, `showAllColumns`, `moveColumn`, `setColumnOrder`, `pinColumn`) geben einen Status zurück (`unchanged`, `unknown-column`, `not-hideable`, `not-reorderable`, `last-visible`); Verschiebungen sind auf die Fixierungsgruppe der Spalte beschränkt. Spalten akzeptieren `hideable`, `reorderable` und `flex`; `setContainerWidth` verteilt die verbleibende Breite auf `flex`-Spalten, bis eine Benutzerbreite sie festlegt. Eine Verschiebung leitet die Ansicht einmal neu ab (`subscribeView`) und benachrichtigt keine Zellen-Abonnenten.

## Row features

`createRowsModule` (`@zealakit/datagrid/rows`, in React als `rows()` installiert) ergänzt:

- **Zeilenauswahl** (angehakte Datensätze, getrennt vom Zellenbereich): `{ mode: "include" | "exclude", ids }`. Alles auswählen verwendet den Ausschlussmodus (O(1), „alle außer“); `toggleRow`, `selectRows`, `selectRowRange` (angezeigte Reihenfolge), `selectAllRows({ scope })`, `getRowSelectionSummary` und zeilenweises `subscribeRowChecked`. `isRowSelectable` und `mode: "single"` werden beachtet; das Leeren der Zeilenauswahl berührt niemals den Zellenbereich.
- **Detailzeilen**: Erweiterungszustand, `getDetailPanelId` (für `aria-controls`) und `setRowDetailHeight`. Das Panel ist keine Navigationszeile.
- **Fixierte Zeilen**: eine abschließende `pin`-Pipeline-Stufe, die obere/untere Zeilen an die Enden der Navigationsreihenfolge setzt.
- **Zeilenoperationen**: `insertRows`, `deleteRows`, `duplicateRows`, `moveRows` sind Planer, die `commitRowChanges(ops)` aufrufen; Core mutiert niemals Zeilen. Jede erfolgreiche Operation ist ein Eintrag im eigenen konfliktgeprüften Undo-Stapel des Moduls (`undoRows`/`redoRows`; Stapel bewegen sich erst nach Erfolg). Neuanordnen ist blockiert, solange eine Sortierung aktiv ist (`reorder-blocked-by-sort`), außer `allowReorderWhileSorted` ist gesetzt.

## Spreadsheet editing: grouped writes, fill, tiling, replace, HTML clipboard

- **Gruppierte Schreibvorgänge** (`fill`-Domäne): Transaktionen, Füllen und Ersetzen teilen einen Pfad (Schreib-Lock, Validierung wie beim Einfügen, erneute Bearbeitbarkeitsprüfung, ein `commitCellChanges`, eine Verlaufsoperation, Datenbenachrichtigungen). `transaction(fn, { label })` reiht `tx.set(cell, value)` ein; Verlaufsoperationstypen `"transaction"`, `"fill"`, `"replace"` (mit optionalem `label`). Eine Datenänderung während der Validierung lässt den Schreibvorgang fehlschlagen. Der letzte Validierungsfehler eines fehlgeschlagenen Schreibvorgangs wird pro Zelle gespeichert (`getCellError`, gelöscht beim nächsten Schreiben der Zelle).
- **Füllen (Fill)**: `planFill(source, target, { mode })` → `applyFill(plan)` (Pläne tragen Version/ID wie beim Einfügen). Das Ziel ist der gesamte resultierende Bereich und muss die Quelle entlang einer Achse auf einer Seite erweitern. `"series"` setzt lineare Zahlen, konstante Tages-/Monatsdaten und Text mit nachgestellter Zahl fort, mit `column.fillSeries` als benutzerdefiniertem Hook; andernfalls wird kopiert. `fillSelection("down" | "right")` ist Ctrl+D / Ctrl+R (`fill-down` / `fill-right` sind optionale Tastenbelegungen).
- **Kachel-Einfügen (Tiling paste)**: `planPaste(data, undefined, { fill: "tile" })` wiederholt den Block über einen ausgewählten Bereich, der ein ganzzahliges Vielfaches davon ist.
- **Ersetzen**: `search.replaceCurrent/replaceAll(text)` schreiben über einen gruppierten Schreibvorgang; nicht bearbeitbare Treffer werden in `skipped` gemeldet, typisierte Spalten werden über `clipboardCodec.parse` konvertiert. Keine Standard-Tastenkombination.
- **Bearbeitungsergonomie**: `enterDirection` (`"down"`, `"right"`, `"none"`), und `commitEditToRange(sessionId)` (Ctrl/Cmd+Enter in Editoren) schreibt den Entwurf in den Bereich, in dem die Bearbeitung begonnen hat.
- **HTML-Zwischenablage**: `parseClipboardHtml` / `serializeClipboardHtml` lesen und schreiben die `<table>`-Teilmenge ohne DOM (Tokenizer; nur Text; script/style übersprungen; Spans werden zu leeren Zellen expandiert; Excel-Hinweise `x:num`/`x:bool` und Sheets-Hinweise `data-sheets-value` werden zu typisierten Werten; gleiche Größenlimits wie TSV).

## Dynamic data view

`updateView({ rows?, columns? })` ersetzt das Zeilen- und/oder Spaltenmodell, ohne den Store neu zu erstellen. Ausgelassene Dimensionen bleiben erhalten.

- **Atomar.** Doppelte IDs und ungültige Größeneinschränkungen werfen vor jeder Zustandsänderung einen Fehler.
- **Identität zuerst.** Neuanordnen behält `{ rowId, columnId }` bei; neue IDs werden navigierbar, entfernte IDs sind nicht mehr navigierbar.
- **`unchanged`** bedeutet, dass kein Dimensions-Array als andere Referenz übergeben wurde. Ein neues Array mit identischen Elementen ist dennoch ein Update, aber Zellen werden nur benachrichtigt, wenn sich ihr effektives `getValue`-Ergebnis ändert (`Object.is`).
- **Auswahl.** Eine gültige aktive/ausgewählte Zelle bleibt erhalten. Eine entfernte Zelle wird auf die nächste verbleibende Zeile/Spalte an ihrer vorherigen Position geklemmt; das Ergebnis meldet `clamped`. Wenn keine gültige Zelle übrig bleibt, wird die Auswahl als `cleared` gemeldet. Ein Bereich bleibt nur erhalten, solange beide Endpunkte existieren; andernfalls klappt er zusammen (der Rohbereich wird `null`) und die Grenzen werden anhand der neuen Reihenfolge neu berechnet.
- **Bearbeitung.** Eine gültige bearbeitete Zelle behält ihre Sitzung und ihren Entwurf über Zeilen-/Spaltenerstzung und -neuanordnung hinweg. Das Entfernen der bearbeiteten Zelle bricht die Sitzung ab. Wenn eine asynchrone Validierung/ein Commit läuft und das Zeilen- oder Spaltenobjekt ersetzt wird, wird die Sitzung abgebrochen, damit das veraltete Ergebnis nicht angewendet werden kann. Core führt während eines View-Updates niemals ein Auto-Commit durch.
- **Verlauf.** Der Verlauf wird nicht umgeschrieben oder verworfen. Operationen, die auf entfernte Zellen abzielen, geben `invalid-cell` zurück; das erneute Einführen derselben ID macht die Operation wieder zulässig, vorbehaltlich der normalen Konfliktprüfung gegen den aktuellen Wert.
- **Größenbestimmung.** Explizite Breiten/Höhen bleiben nach ID erhalten, werden an neue Einschränkungen geklemmt und für entfernte IDs bereinigt. Neue IDs verwenden die konfigurierten Standardwerte. Header-Beschriftungen und Bereichsgrenzen werden aus der neuen Reihenfolge neu berechnet.
- **Benachrichtigungen.** Geänderte Zellen erhalten eine neue Datenversion; unveränderte Zellen benachrichtigen nicht. Header-Abonnements werden ausgelöst, wenn sich Beschriftungen/Indizes ändern. Bereichszugehörigkeit wird bei Neuanordnung, Einfügen und Entfernen neu berechnet.

Sortierung, Filterung und Paginierung bleiben in Anwendungshand: Berechnen Sie das gewünschte Zeilen-Array und rufen Sie `updateView` auf.

## Editing lifecycle

```
editing ──validateEdit──▶ validating ──ok──▶ committing ──ok──▶ (closed, change returned)
   ▲                          │                   │
   └──────── error ◀──────────┘                   └──▶ commit-failed (draft kept, retryable)
```

Commit-Ergebnisse sind diskriminiert: `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`. Es gibt keinen Event-Bus — das erfolgreiche Ergebnis trägt das `EditChange`.

`Tab`/`Enter` werden in Core aufgelöst: zuerst committen, nur navigieren, wenn das Ergebnis `committed` oder `unchanged` ist. Die Navigation klemmt an den Rändern. Druckbare Tasten befüllen einen Entwurf über `beginEdit`-Optionen, einmalig.

Home/End bewegen innerhalb der aktuellen Zeile; Ctrl/Cmd+Home/End bewegen zu den Grid-Grenzen; PageUp/PageDown bewegen um `pageRowCount` (Standard 10) und klemmen. Shift-Varianten erweitern den Bereich. `Ctrl` und `Meta` sind gleichwertig; andere Modifikatortasten gehören dem Browser. Die Seitengröße wird vom Adapter über `handleKeyboardInput(store, input, { pageRowCount })` geliefert, sodass Core frei von Viewport-/DOM-Wissen bleibt.

## Clipboard and history

- Zwischenablagedaten sind `{ kind: "value" | "empty" }`-Zellen; TSV ist das einzige externe Format.
- Eine Spalte kann `clipboardCodec.serialize` / `clipboardCodec.parse` bereitstellen. Serialisierter Text wird neben dem Rohwert für Cut/Copy-Text mitgeführt; das Parsen läuft bei externem Text vor Validierung/Commit. Leere Zellen sind Löschoperationen und werden niemals geparst. Codec-Ausnahmen lassen Copy/Cut/Paste explizit fehlschlagen; Paste bleibt atomar.
- Copy/Cut/Paste-Pläne tragen eine ID + `dataVersion`, sodass durch Datenänderungen veraltete Pläne sowie doppelte oder laufende Pläne abgelehnt werden, anstatt doppelt angewendet zu werden. Auswahländerungen allein machen einen Plan nicht ungültig. Ein Plan wird erst nach erfolgreichem Commit als angewendet markiert, sodass ein fehlgeschlagener Batch wiederholt werden kann; dies setzt voraus, dass `commitCellChanges` nichts schreibt, wenn es wirft (die App besitzt die Atomarität).
- `planPaste(data, target?, { overflow })` lehnt Daten ab, die nicht passen (`"reject"`, Standard), oder fügt den passenden Teil ein und meldet den Rest in `plan.clipped` (`"clip"`). `parseClipboardText(text, { mode: "lenient" })` liest externen Text wie Excel/Sheets (einzelne Anführungszeichen sind wörtlich); der Standardmodus `"strict"` führt Round-Trips mit `serializeClipboardData` aus. Der Duplikat-Cache ist begrenzt; beibehaltene IDs decken den unterstützten Anwendungslebenszyklus ab.
- Cut erfasst zuerst die Nutzlast und löscht dann die Quelle mit **einem** `commitCellChanges`-Batch.
- `clearSelectedCells()` verwendet denselben Batch-Schreib-Lock und Verlaufskanal wie Cut, ohne Zwischenablage-Nutzlast oder Validierung. Es zeichnet eine `clear`-Operation auf.
- Der Verlauf speichert Vorher-/Nachher-Werte betroffener Zellen (niemals Grid-Snapshots). Eine erfolgreiche Operation = ein Eintrag; Fehler, No-ops und Abbrüche werden nicht aufgezeichnet. Undo/Redo verwenden `commitCellChanges` wieder, bewegen Stapel erst nach Erfolg und verweigern das Überschreiben eines außerhalb des Grids geänderten Werts. Sie validieren nicht erneut.
- `history.recordCommittedValues` zeichnet den committeten Zielwert auf, wenn die Anwendung ihn noch nicht im Store widergespiegelt hat (z. B. bei einem unveränderlichen React-State-Update). Standard ist `false`; die Simple React API aktiviert es.

## Security notes

- `formulaGuard` (Standard `off`, `prefix-quote`, `strip`) schreibt kopierten/ausgeschnittenen **Text** um, der mit `=`, `+`, `-`, `@`, Tab oder CR beginnt (Tabellenkalkulations-Formelinjektion). Zahlen werden niemals geschützt und der typisierte Wert bleibt in der Nutzlast, sodass internes Kopieren→Einfügen verlustfrei bleibt. Spaltenweise Überschreibung: `clipboardCodec.formulaGuard`; pro Aufruf: `copySelection({ formulaGuard })`.
- `copySelection`, `createCutPlan` und `planPaste` lehnen mehr als `maxCells` (Standard 100 000) vor Arbeitsbeginn mit `too-large` ab. Ein abgelehntes 1M-Zellen-Copy/Cut/Paste dauert deutlich unter 50 ms.
- Validatoren und Commit-Handler erhalten ein zweites Argument `{ signal }` (Edit-Validatoren erhalten `context.signal`). Das Signal bricht bei Dispose ab; Edit-Signale brechen auch ab, wenn der Entwurf ersetzt wird oder die Sitzung endet; Paste-Validierung bricht auch bei Datenänderung ab (Paste gibt dann `stale` zurück).
- Fehlermeldungen betten niemals Zeilen-/Spalten-IDs ein (siehe Fehlercodetabelle).

## Complexity notes

- Bereichsänderungen benachrichtigen nur beobachtete Zellen, deren Flags sich geändert haben. Der Diff durchläuft die symmetrische Differenz des alten und neuen Rechtecks plus deren Umfänge, wenn das kleiner als die Anzahl der beobachteten Zellen ist, andernfalls scannt er beobachtete Zellen mit ganzzahligen Grenzen: O(min(observed, changed region)).
- `updateView({ rows })` und `patchRows` nehmen einen O(replaced rows)-Pfad, wenn Länge, IDs und Reihenfolge unverändert sind (Zeilen mit unveränderter Objektidentität werden nicht erneut über `getRowId` gelesen). Alles andere baut die Maps neu auf. `getRowId` muss daher pro Zeilenobjekt stabil sein.
- `copySelection({ maxCells })` lehnt Auswahlen über 100 000 Zellen standardmäßig ab (`too-large`).
- Paste-Validierung führt Zellen-Validatoren über einen kleinen Pool (`pasteValidationConcurrency`, Standard 16) oder einen `validateCellChanges`-Batch-Aufruf aus und stoppt mit `stale`, wenn sich Daten ändern.
- Der TSV-Parser schneidet gewöhnliche Abschnitte per Slice aus, statt Zeichen einzeln anzuhängen.

## Errors and result vocabulary

Zustands-/Nutzungsverstöße werfen `GridError` (oder `GridRangeError`, einen `RangeError`, für ungültige Zahlen) mit stabilem `code` und `details`. Meldungen betten niemals Zeilen-/Spalten-IDs ein; die Werte stehen in `details`.

| Code | Meaning |
| --- | --- |
| `DG0001` | Doppelte Zeilen-ID (`details.index`, `details.rowId`) |
| `DG0002` | Doppelte Spalten-ID |
| `DG0003` | Store verworfen (disposed) |
| `DG0004` | Befehl während eines Benachrichtigungsdurchlaufs ausgegeben |
| `DG0005` | Auswahländerung bei aktiver Bearbeitungssitzung |
| `DG0006` | Zellenadresse existiert nicht |
| `DG0007` | Unbekannte Zeilen-/Spalten-/Header-ID |
| `DG0008` | Ungültige Größe oder Größenbeschränkung |
| `DG0009` | Ungültige Header-Konfiguration |
| `DG0010` | Doppelter Modulname |
| `DG0011` | Zwei View-Stufen derselben Art |
| `DG0012` | Ungültige Zeilen-Patch-Reihenfolge |

Befehlsergebnisse verwenden ein einheitliches Statusvokabular: `disabled` (eine Capability ist aus), `not-configured` (ein Handler fehlt), `invalid-*` (unbekannte ID/Sitzung/Plan), `in-progress` (Schreib-Lock gehalten), `stale` (Daten geändert) und `unchanged` (No-op).

## What core does not do

DOM, Fokus, Tastatur-Events, IME, Zwischenablage-Zugriff, Rendering, Virtualisierung/Messung, Sortier-/Filter-/Paginierungsalgorithmen, Datenpersistenz. Die Capability-_Policy_ liegt in der Anwendung; Core besitzt die Capability-_Durchsetzung_ für Zustandsmutationen. `updateView` akzeptiert eine anwendungsberechnete Ansicht, berechnet aber niemals selbst eine.

## Design decisions

Aus den ursprünglichen ADRs komprimiert; „open“ bedeutet, die Entscheidung ist noch nicht endgültig.

| # | Decision | Status |
| --- | --- | --- |
| 0001 | Stabile Zellenidentität `{ rowId, columnId }`, niemals Indizes | Final |
| 0002 | Transaktionaler Store pro Instanz mit unveränderlichen Snapshots | Final |
| 0003 | Bearbeitungssitzungen besitzen Entwurfszustand; explizites Commit/Cancel | Final |
| 0004 | Core besitzt Logik, Adapter besitzen DOM/Fokus/Rendering | Final |
| 0005 | Core und DOM sind öffentliche Pakete; Adapter deklarieren sie als Peer Dependencies | Final |
| 0006 | Editor-Ebene: derzeit Slot pro Zelle, später schwebende Ebene | **Open** |
| 0007 | TanStack-Table-Adapter | **Deferred** |
| 0008 | Normalisierte Tastatureingabe und Befehlsauflösung in Core | Final |
| 0009 | React-Adapter-Grenze: ein externer Store, kein Provider | Final |
| 0010 | Virtualisierung ist Sache der App; Adapter fordert nur Scroll + Fokus an | Final |
| 0011 | Echter Fokus + Roving Tab Index, kein `aria-activedescendant` | Final |
| 0012 | Bereich lebt im Auswahl-Snapshot als `{ anchor, focus }` | Final |
| 0013 | Zwischenablage-Planung in Core, Browser-Events im Adapter, Batch-Schreibvorgänge durch die App | Final |
| 0014 | Operationsbasierter Verlauf, konfliktgeprüft, nur im Arbeitsspeicher | Final |
| 0015 | Datenversionen pro Zelle statt pauschaler Memoisierung | Final |
| 0016 | Atomare dynamische Datenansicht; identitätserhaltend, Sortierung/Filterung durch Adapter | Final |
| 0017 | Capability-gesteuerte Mutationen; Bearbeitbarkeit pro Zelle gegen aktuelle Ansicht aufgelöst | Final |
| 0018 | Spalten-Zwischenablage-Codecs; TSV bleibt das einzige externe Format | Final |

Ebenfalls offen: `Tab` bleibt eine Grid-Navigationstaste (dokumentierter Kompromiss); Bearbeitbarkeits-/Schreibschutz-Capabilities (`aria-readonly`) sind implementiert, während ein separates ARIA-Modell für den deaktivierten Zustand zurückgestellt ist.

## Testing and benchmarks

```bash
pnpm test        # core unit tests run in Node, without a DOM
pnpm bench:core  # 10k-row store/selection/range/clipboard scenarios
pnpm typecheck
```

Änderungen an Benachrichtigungspfaden erfordern einen Vorher-/Nachher-Benchmark und einen Test, der nachweist, dass unbeteiligte Zellen nicht neu gerendert werden.
