# @zealakit/datagrid

The framework-agnostic, headless Zealakit Data Grid (Zealagrid) core engine. There is
no DOM, no React, no Vue, no Svelte in here — only state, commands and subscriptions.

> Read this in [Tiếng Việt](./README_VI.md) | [简体中文](./README_CN.md)

## Installation

```bash
pnpm add @zealakit/datagrid
```

If you are using a framework adapter (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`,
`@zealakit/datagrid-svelte`, or `@zealakit/datagrid-vanilla`), install `@zealakit/datagrid`
alongside your adapter and `@zealakit/ui-engine`.

## What it is

`createGridStore(options)` returns a per-instance store. The adapter calls commands and reads
snapshots; the store notifies subscribers when interaction state changes.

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

Core is organized by domain folders; each has an `index.ts` and is exposed as a subpath
(`@zealakit/datagrid/<domain>`). `pnpm check:domains` enforces the import direction.

| Folder       | Responsibility                                                                             |
| ------------ | ------------------------------------------------------------------------------------------ |
| `foundation` | `CellAddress`, equality, listener guard, `GridError` / `GridRangeError` codes              |
| `view`       | Column/range/capability types, navigation order, cell model, range geometry and edge flags |
| `store`      | Shared kernel: state, notification passes, commit-state transaction                        |
| `headers`    | A/B/C column labels, header config normalisation                                           |
| `sizing`     | Stable-ID dimensions, resize sessions, min/max guards                                      |
| `selection`  | Active/selected cell, ranges, whole row/column/all selection                               |
| `editing`    | Edit sessions, validation/commit orchestration, batch change types                         |
| `history`    | Operation-based undo/redo                                                                  |
| `clipboard`  | Tagged TSV codec, copy/cut/paste/clear planning                                            |
| `keyboard`   | Normalized `KeyboardInput` → `KeyboardResult`, key bindings, `getKeyboardIntent` (no DOM)  |
| `modules`       | Feature-module contract, restricted module kernel, row-model view-stage pipeline           |
| `row-model`     | Sorting, filtering, search, grouping, aggregates, tree, and pagination modules             |
| `columns`       | Column visibility, ordering, pinning, multi-level header groups, and flex widths           |
| `rows`          | Checked-row selection, detail panels, pinned rows, and row CRUD planners                   |
| `fill`          | Grouped writes (`transaction`, `fill`, `replace`), series continuation, per-cell errors    |
| `data-source`   | Server block cache, LRU eviction, placeholder IDs, and optimistic write overlays           |
| `serialization` | RFC 4180 CSV export/import and untrusted layout-state sanitization                         |
| `grid`          | Composition root (`createGridStore`), `updateView`, runtime capability changes             |

## Invariants

1. **Identity is logical.** `{ rowId, columnId }` from your `getRowId` and column ids. Duplicate
   ids are rejected at construction. Array positions are never identity.
2. **One of each.** At most one active cell, one selected cell, one raw range, one editing
   session per instance.
3. **Selection is frozen while editing.** Changing selection or range throws during an edit.
4. **Drafts never touch rows.** The session holds `initialValue` / `draftValue`; only
   `commitEdit` (or a batch callback) can write application data.
5. **Validate, then commit.** Validation precedes the optional commit callback; a failed
   validation leaves the session open with the draft intact.
6. **Async results are guarded.** Late validation/commit results are dropped if the session id,
   draft revision, or instance changed.
7. **No-ops are silent.** Setting the same value does not notify subscribers or bump `version`
   (except successful clipboard batches, which bump it).
8. **Notifications are per cell.** A cell subscriber fires only when that cell's membership,
   editing state, or data version changed.
9. **Core is DOM-free.** No events, focus, portals, IME, or clipboard access. Adapters translate.
10. **One writer.** Rows change only through application callbacks — cut/paste/undo included.
11. **View updates are atomic.** `updateView` validates the whole row/column model before
    mutating state; a duplicate ID or invalid constraint leaves the previous view untouched.
12. **Listeners are isolated.** A throwing listener never blocks the others, and deferred
    selection commands always drain in the same pass. Without `onListenerError` the first error
    (or an `AggregateError`) is rethrown after the pass; with it, errors are reported there and
    nothing is rethrown. Core never logs.
13. **Two versions.** `version` changes on any snapshot change; `dataVersion` changes only when
    data or the view changes, never on a selection-only change.
14. **Capabilities gate mutations.** Every capability defaults to enabled. Grid-level
    read-only and per-cell editability are checked by the store before any mutation path.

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

Resolved capabilities are available from `getCapabilities()`; editability is queried with
`isCellEditable(cell)`. Precedence:

1. `editable: false` blocks editing regardless of `isCellEditable`.
2. `isCellEditable` is evaluated against the current row/column object on every check; it is
   never cached, and a thrown resolver is treated as non-editable.
3. `selectable` gates selection commands; `rangeSelectable` additionally gates range/header
   selection. Single-cell selection still works when only `rangeSelectable` is false.
4. Clipboard flags are independent. Copy does not require editability; cut/paste/clear require
   editability for every affected cell and apply atomically.

Blocked mutations return explicit results (`not-editable` with affected cells, `disabled`).
Cut/paste/clear checks all target cells before the batch callback, so mixed permissions never
partially write. Undo/redo are blocked when the grid is read-only or a target cell is not
editable; history stacks are left unchanged. Capabilities can change at runtime without recreating
the instance:

```ts
store.setCapabilities({ editable: false }); // { status: "updated" | "unchanged" }
store.setCellEditabilityResolver(({ row }) => !row.locked); // or null to remove
```

Disabling `editable` cancels an active edit; disabling `rangeSelectable` collapses the range.
Only observed cells whose editability flipped are notified, and state subscribers get a new
`version`. Both throw while a notification pass is running. Per-cell permissions also follow
`updateView`, and an editing session is cancelled if its cell loses editability.

## Cell range state

`getCellRangeInfo(cell)` returns `{ inRange, isAnchor, edges }`; `edges` marks the sides of the
cell that lie on the range perimeter (`null` outside a range). Cell subscribers are notified when
any of membership, anchor or edges flip, so extending a range touches only the new members and the
old perimeter, never the interior.

## Keyboard

Default chords (normalized, no DOM): arrows, Shift+arrows (extend), Ctrl/Cmd+arrows (jump to the
grid edge; Shift extends), Home/End and Ctrl/Cmd+Home/End (row/grid start and end; Shift extends),
PageUp/PageDown (Shift extends), Delete/Backspace (`clear-requested`; the adapter runs
`clearSelectedCells`), Shift+Space (select row), Ctrl/Cmd+Space (select column), Ctrl/Cmd+A (select
all). Plain Space still starts type-to-edit. Tab, Enter, Escape, F2 and type-to-edit are fixed.

`KeyboardOptions.bindings` overrides chords per intent (`DEFAULT_KEYBOARD_BINDINGS` lists the
names). A listed intent is bound to exactly the given chords; `null` disables it. Data-aware "jump
to the next non-empty cell" is not implemented; edge moves go to the grid boundary.

## Feature modules

`GridOptions.modules` composes feature modules at creation. A module gets a restricted kernel
(read snapshots, `notifyCells`, `touchDataCells`, and `commitCellChanges` under the write lock; no
raw mutable maps) and returns `{ api, getState?, subscribe?, deriveView?, onViewChange?, onDispose? }`.
Look one up with `store.getModule(name)`. Names must be unique (`DG0010`).

Row-model stages (`deriveView`) have a kind: `filter | sort | group | paginate`. They run in that
canonical order regardless of listing order (`store.deriveRowOrder(rowIds)`); two stages of one
kind are rejected (`DG0011`). The navigation order follows the derived displayed view automatically.

## Row model: sorting, filtering, search, tree, pagination

Row-model features are modules (`GridOptions.modules`). The pipeline owns the **source** rows and
derives the **displayed** rows through stages in a fixed order: filter → sort → group (tree) →
paginate. Selection, range, clipboard, history and virtualization only see the displayed rows, so
there is no second selection model; the displayed order is applied through the same view update
as `updateView`, which clamps selection and collapses an invalid range.

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  modules: [createSortingModule(), createFilteringModule(), createPaginationModule()],
});
```

- **Sorting** (`createSortingModule`): multi-column `SortingModel`, stable, one key computation per
  row per run, comparators `compareText` (`Intl.Collator`, numeric), `compareNumber`, `compareDate`,
  `compareBy`, and a mixed-type `autoCompare`. Column options live on `GridColumn.sort`
  (`sortable`, `comparator`, `value`, `undefined`, `descFirst`). `toggleSort` cycles
  asc → desc → none. `manual: true` only stores the model.
- **Filtering** (`createFilteringModule`): AND across columns plus a quick filter; built-ins
  `includesText` (case/diacritic-insensitive), `equals`, `notEquals`, `inSet`, `between`, `isEmpty`,
  `isNotEmpty`, `startsWith`, `regex` (length-capped, a bad pattern matches nothing) and
  `FilterExpression` trees (`filter.fn: "expression"`). `getColumnFacets` returns Excel-style
  values and counts over rows passing every other filter. Column options: `GridColumn.filter`.
- **Search** (`createSearchModule`): find-and-highlight, not filtering. Matches are cell addresses
  in navigation order (capped at `maxMatches`); `next`/`previous` move the active cell.
- **Tree** (`createTreeModule({ getParentId })`): tree rows are ordinary data rows. Siblings keep the
  sort order; `filterMode` is `keep-ancestors` (default) or `leaf-only`. `flattenSubRows` turns nested
  data into the flat list. `getRowInfo(rowId)` returns depth, `canExpand`, `expanded`, `setSize` and
  `posInSet` for ARIA.
- **Pagination** (`createPaginationModule`): slices the flattened order; `manual: true` + `rowCount`
  for server paging. A range whose endpoints leave the page collapses to the active cell.
  Crossing a page boundary with the keyboard clamps (it does not turn the page).

- **Grouping** (`createGroupingModule`): group by one or more columns with aggregates
  (`GridColumn.aggregate`: `sum`, `avg`, `min`, `max`, `count`, `countDistinct` or a function) and an
  optional footer. Group headers and the footer are **synthetic rows** with interned `GroupRowId`s
  (`{ kind, path }`, equal paths give the identical object). Core never passes them to application
  callbacks, they are never editable, paste and cut skip them (`not-editable`), and copy writes
  their displayed text: the group key in the grouped column, a lazily computed and cached
  aggregate elsewhere. `getRowKind`, `getRowInfo` (depth, ARIA counts), `getGroupChildren` and
  `getAggregate` describe them. Editing a data cell invalidates only the aggregates of its ancestor
  groups and notifies exactly those cells; replacing source rows refreshes them after the view is
  applied. The module wraps the columns Core sees so synthetic rows can supply values
  (`store.getCellValue(cell)` reads the displayed value). It cannot be combined with the tree
  module (both are `group` stages). With grouping, `rowId`s from the view can be `GroupRowId`s.

Rules: sort/filter/expand commands never throw while editing; the edited row is **pinned in
place** until the edit ends (`rowModel.deferReorderWhileEditing`, default `true`), then moves.
`rowModel.selectionOnHide` is `"clamp"` (default) or `"clear"`. A data change re-runs only the
stages that read the changed column (editing an unsorted column never re-sorts). Hidden rows are
excluded from copy/paste and cannot be undone until visible again. `getRowSourceIndex(rowId)` and
`getSourceRowCount()` expose source positions. Not implemented: `crossPageNavigation: "turn-page"`,
sorting groups by an aggregate, and a pinned footer (the footer is the last row of the last page).

## Column layout

`createColumnsModule` (`@zealakit/datagrid/columns`) owns a column view
`{ order, hidden, pinned: { left, right } }` and optional header `groups`. It is a column stage in
the pipeline: the host keeps the source columns and applies only the displayed ones to Core (left
pinned, centre, right pinned), so navigation, clipboard and selection see one column model.
Commands (`setColumnHidden`, `toggleColumn`, `showAllColumns`, `moveColumn`, `setColumnOrder`,
`pinColumn`) return a status (`unchanged`, `unknown-column`, `not-hideable`, `not-reorderable`,
`last-visible`); moves are clamped to the column's pin group. Columns accept `hideable`,
`reorderable` and `flex`; `setContainerWidth` distributes the remaining width to `flex` columns until
a user width fixes them. A move re-derives the view once (`subscribeView`) and notifies no cell subscribers.

## Row features

`createRowsModule` (`@zealakit/datagrid/rows`, installed as `rows()` in React) adds:

- **Row selection** (checked records, separate from the cell range): `{ mode: "include" | "exclude", ids }`.
  Select-all uses exclude mode (O(1), "all except"); `toggleRow`, `selectRows`, `selectRowRange` (displayed
  order), `selectAllRows({ scope })`, `getRowSelectionSummary`, and per-row `subscribeRowChecked`.
  `isRowSelectable` and `mode: "single"` are honoured; clearing the row selection never touches the range.
- **Detail rows**: expansion state, `getDetailPanelId` (for `aria-controls`) and `setRowDetailHeight`. The panel is
  not a navigation row.
- **Pinned rows**: a final `pin` pipeline stage that places top/bottom rows at the ends of the navigation order.
- **Row operations**: `insertRows`, `deleteRows`, `duplicateRows`, `moveRows` are planners that call
  `commitRowChanges(ops)`; Core never mutates rows. Each successful operation is one entry of the module's own
  conflict-checked undo stack (`undoRows`/`redoRows`; stacks move only after success). Reordering is blocked while a
  sort is active (`reorder-blocked-by-sort`) unless `allowReorderWhileSorted`.

## Spreadsheet editing: grouped writes, fill, tiling, replace, HTML clipboard

- **Grouped writes** (`fill` domain): transactions, fill and replace share one path (write lock, validation like
  paste, editability re-check, one `commitCellChanges`, one history operation, data notifications).
  `transaction(fn, { label })` queues `tx.set(cell, value)`; history operation types `"transaction"`, `"fill"`,
  `"replace"` (with an optional `label`). A data change during validation fails the write. The last validation
  error of a failed write is kept per cell (`getCellError`, cleared by the cell's next write).
- **Fill**: `planFill(source, target, { mode })` → `applyFill(plan)` (plans carry version/ID like paste). The target is
  the whole resulting range and must extend the source along one axis on one side. `"series"` continues linear
  numbers, constant day/month dates and trailing-number text, with `column.fillSeries` as a custom hook; otherwise it
  copies. `fillSelection("down" | "right")` is Ctrl+D / Ctrl+R (`fill-down` / `fill-right` are opt-in key bindings).
- **Tiling paste**: `planPaste(data, undefined, { fill: "tile" })` repeats the block over a selected range that is a
  whole multiple of it.
- **Replace**: `search.replaceCurrent/replaceAll(text)` write through one grouped write; non-editable matches are
  reported in `skipped`, typed columns convert through `clipboardCodec.parse`. No default shortcut.
- **Editing ergonomics**: `enterDirection` (`"down"`, `"right"`, `"none"`), and `commitEditToRange(sessionId)`
  (Ctrl/Cmd+Enter in editors) writes the draft to the range the edit started in.
- **HTML clipboard**: `parseClipboardHtml` / `serializeClipboardHtml` read and write the `<table>` subset without a
  DOM (tokenizer; text only; script/style skipped; spans expand to empty cells; Excel `x:num`/`x:bool` and Sheets
  `data-sheets-value` hints become typed values; same size limits as TSV).

## Dynamic data view

`updateView({ rows?, columns? })` replaces the row and/or column model without recreating the
store. Omitted dimensions are preserved.

- **Atomic.** Duplicate IDs and invalid sizing constraints throw before any state changes.
- **Identity first.** Reordering keeps `{ rowId, columnId }`; new IDs become navigable, removed
  IDs stop being navigable.
- **`unchanged`** means neither dimension array was provided as a different reference. A new
  array with identical elements is still an update, but cells are notified only when their
  effective `getValue` result changes (`Object.is`).
- **Selection.** A valid active/selected cell is preserved. A removed cell is clamped to the
  nearest surviving row/column at its previous position; the result reports `clamped`. If no
  valid cell remains, selection is reported as `cleared`. A range is preserved only while both
  endpoints exist; otherwise it collapses (the raw range becomes `null`) and bounds are
  recomputed using the new order.
- **Editing.** A valid editing cell keeps its session and draft across row/column replacement
  and reorder. Removing the editing cell cancels the session. If an async validation/commit is
  in flight and its row or column object is replaced, the session is cancelled so the stale
  result cannot be applied. Core never auto-commits during a view update.
- **History.** History is not rewritten or discarded. Operations targeting removed cells return
  `invalid-cell`; reintroducing the same ID makes the operation eligible again, subject to the
  normal current-value conflict check.
- **Sizing.** Explicit widths/heights are preserved by ID, clamped to new constraints, and
  pruned for removed IDs. New IDs use the configured defaults. Header labels and range bounds
  are recomputed from the new order.
- **Notifications.** Changed cells get one new data version; unchanged cells do not notify.
  Header subscriptions fire when labels/indices change. Range membership is recomputed across
  reorder, insertion, and removal.

Sorting, filtering, and pagination stay application-owned: compute the desired row array and
call `updateView`.

## Editing lifecycle

```
editing ──validateEdit──▶ validating ──ok──▶ committing ──ok──▶ (closed, change returned)
   ▲                          │                   │
   └──────── error ◀──────────┘                   └──▶ commit-failed (draft kept, retryable)
```

Commit results are discriminated: `committed`, `unchanged`, `validation-failed`,
`commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`. There is no event bus —
the successful result carries the `EditChange`.

`Tab`/`Enter` are resolved in core: commit first, navigate only when the result is
`committed` or `unchanged`. Navigation clamps at the edges. Printable keys seed a draft through
`beginEdit` options, once.

Home/End move within the current row; Ctrl/Cmd+Home/End move to the grid boundaries;
PageUp/PageDown move by `pageRowCount` (default 10) and clamp. Shift variants extend the range.
`Ctrl` and `Meta` are equivalent; other modified keys are browser-owned. Page size is supplied by
the adapter through `handleKeyboardInput(store, input, { pageRowCount })`, so Core stays free of
viewport/DOM knowledge.

## Clipboard and history

- Clipboard data is `{ kind: "value" | "empty" }` cells; TSV is the only external format.
- A column may provide `clipboardCodec.serialize` / `clipboardCodec.parse`. Serialized text is
  carried beside the raw value for cut/copy text; parsing runs before validation/commit for
  external text. Empty cells are clear operations and are never parsed. Codec exceptions fail
  copy/cut/paste explicitly; paste remains atomic.
- Copy/cut/paste plans carry an id + `dataVersion`, so plans made stale by a data change and
  duplicate or in-flight plans are rejected instead of applied twice. Selection changes alone do
  not invalidate a plan. A plan is marked applied only after a successful commit, so a failed
  batch can be retried; this assumes `commitCellChanges` writes nothing when it throws (the app
  owns atomicity).
- `planPaste(data, target?, { overflow })` rejects data that does not fit (`"reject"`, default) or
  pastes the part that fits and reports the rest in `plan.clipped` (`"clip"`).
  `parseClipboardText(text, { mode: "lenient" })` reads external text like Excel/Sheets (stray
  quotes are literal); the default `"strict"` mode round-trips `serializeClipboardData`. The duplicate cache is bounded; retained IDs cover the
  supported application lifecycle.
- Cut captures the payload first, then clears the source with **one** `commitCellChanges` batch.
- `clearSelectedCells()` uses the same batch write lock and history channel as cut, without a
  clipboard payload or validation. It records one `clear` operation.
- History stores affected-cell previous/new values (never grid snapshots). One successful
  operation = one entry; failures, no-ops and cancels are not recorded. Undo/redo reuse
  `commitCellChanges`, move stacks only after success, and refuse to overwrite a value that
  changed outside the grid. They do not revalidate.
- `history.recordCommittedValues` records the committed target value when the application has not
  yet reflected it in the store (for example, an immutable React state update). It defaults to
  `false`; the Simple React API opts in.

## Security notes

- `formulaGuard` (`off` default, `prefix-quote`, `strip`) rewrites copied/cut **text** that starts
  with `=`, `+`, `-`, `@`, tab or CR (spreadsheet formula injection). Numbers are never guarded and
  the typed value stays in the payload, so internal copy→paste round-trips. Per-column override:
  `clipboardCodec.formulaGuard`; per call: `copySelection({ formulaGuard })`.
- `copySelection`, `createCutPlan` and `planPaste` all refuse more than `maxCells` (default
  100 000) with `too-large`, before doing the work. A refused 1M-cell copy/cut/paste takes well
  under 50 ms.
- Validators and commit handlers get a second argument `{ signal }` (edit validators get
  `context.signal`). The signal aborts on dispose; edit signals also abort when the draft is
  superseded or the session ends; paste validation also aborts when data changes (the paste then
  returns `stale`).
- Error messages never embed row/column IDs (see the error-code table).

## Complexity notes

- Range changes notify only observed cells whose flags changed. The diff walks the symmetric
  difference of the old and new rectangles plus their perimeters when that is smaller than the
  number of observed cells, otherwise scans observed cells with integer bounds: O(min(observed,
  changed region)).
- `updateView({ rows })` and `patchRows` take an O(replaced rows) path when the length, IDs and
  order are unchanged (rows with an unchanged object identity are not re-read through `getRowId`).
  Anything else rebuilds the maps. `getRowId` must therefore be stable per row object.
- `copySelection({ maxCells })` refuses selections over 100 000 cells by default (`too-large`).
- Paste validation runs per-cell validators through a small pool (`pasteValidationConcurrency`,
  default 16) or one `validateCellChanges` batch call, and stops with `stale` if data changes.
- The TSV parser slices ordinary runs instead of appending characters.

## Errors and result vocabulary

State/usage violations throw `GridError` (or `GridRangeError`, a `RangeError`, for bad numbers) with
a stable `code` and `details`. Messages never embed row/column IDs; the values are in `details`.

| Code     | Meaning                                             |
| -------- | --------------------------------------------------- |
| `DG0001` | Duplicate row ID (`details.index`, `details.rowId`) |
| `DG0002` | Duplicate column ID                                 |
| `DG0003` | Store disposed                                      |
| `DG0004` | Command issued during a notification pass           |
| `DG0005` | Selection change while an edit session is active    |
| `DG0006` | Cell address does not exist                         |
| `DG0007` | Unknown row/column/header ID                        |
| `DG0008` | Invalid size or size constraint                     |
| `DG0009` | Invalid header configuration                        |
| `DG0010` | Duplicate module name                               |
| `DG0011` | Two view stages of the same kind                    |
| `DG0012` | Invalid row patch order                             |

Command results use one status vocabulary: `disabled` (a capability is off), `not-configured` (a
handler is missing), `invalid-*` (unknown ID/session/plan), `in-progress` (write lock held), `stale`
(data changed) and `unchanged` (no-op).

## What core does not do

DOM, focus, keyboard events, IME, clipboard access, rendering, virtualization/measurement,
sorting/filtering/pagination algorithms, data persistence. Capability _policy_ lives in the
application; Core owns capability _enforcement_ for state mutations. `updateView` accepts an
application-computed view but never computes one.

## Design decisions

Compressed from the original ADRs; "open" means the decision is not final.

| #    | Decision                                                                           | Status       |
| ---- | ---------------------------------------------------------------------------------- | ------------ |
| 0001 | Stable cell identity `{ rowId, columnId }`, never indexes                          | Final        |
| 0002 | Per-instance transactional store with immutable snapshots                          | Final        |
| 0003 | Editing sessions own draft state; explicit commit/cancel                           | Final        |
| 0004 | Core owns logic, adapters own DOM/focus/rendering                                  | Final        |
| 0005 | Core and DOM are public packages; adapters declare them as peer dependencies       | Final        |
| 0006 | Editor layer: per-cell slot now, floating layer later                              | **Open**     |
| 0007 | TanStack Table adapter                                                             | **Deferred** |
| 0008 | Normalized keyboard input and command resolution in core                           | Final        |
| 0009 | React adapter boundary: one external store, no provider                            | Final        |
| 0010 | Virtualization is app-owned; adapter only requests scroll + focus                  | Final        |
| 0011 | Real focus + roving tab index, no `aria-activedescendant`                          | Final        |
| 0012 | Range lives in the selection snapshot as `{ anchor, focus }`                       | Final        |
| 0013 | Clipboard planning in core, browser events in the adapter, batch writes by the app | Final        |
| 0014 | Operation-based history, conflict-checked, in memory only                          | Final        |
| 0015 | Per-cell data versions instead of blanket memoization                              | Final        |
| 0016 | Atomic dynamic data view; identity-preserving, adapter-owned sorting/filtering     | Final        |
| 0017 | Capability-gated mutations; per-cell editability resolved against the current view | Final        |
| 0018 | Column clipboard codecs; TSV stays the only external format                        | Final        |

Also open: `Tab` stays a grid navigation key (documented tradeoff); editability/read-only
capabilities (`aria-readonly`) are implemented, while a separate disabled-state ARIA model is deferred.

## Testing and benchmarks

```bash
pnpm test        # core unit tests run in Node, without a DOM
pnpm bench:core  # 10k-row store/selection/range/clipboard scenarios
pnpm typecheck
```

Changes to notification paths need a before/after benchmark and a test proving unrelated cells
do not rerender.
