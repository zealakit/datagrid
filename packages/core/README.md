# @zealakit/data-grid-core

**Private, unpublished.** The framework-agnostic engine that every adapter bundles. There is
no DOM, no React, no Vue, no Svelte in here — only state, commands and subscriptions.

If you are _using_ the grid, read the [React guide](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md) instead. This page is
for people working on the core or writing a new adapter.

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

| File           | Responsibility                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------------- |
| `identity.ts`  | `CellAddress`, `createCellAddress`, equality                                                   |
| `types.ts`     | Options, state, store, editing session, clipboard and history contracts                        |
| `editing.ts`   | Immutable session transitions, `Object.is` value equality                                      |
| `keyboard.ts`  | Normalized `KeyboardInput` → `KeyboardResult` (no DOM)                                         |
| `clipboard.ts` | Tagged clipboard cells, quoted TSV codec, input limits                                         |
| `headers.ts`   | A/B/C column labels, header config normalisation                                               |
| `sizing.ts`    | Stable-ID dimensions, resize sessions, min/max guards                                          |
| `store.ts`     | The store: selection, editing orchestration, ranges, clipboard, history, sizing, subscriptions |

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

## Clipboard and history

- Clipboard data is `{ kind: "value" | "empty" }` cells; TSV is the only external format.
- Copy/cut/paste plans carry an id + store version, so stale, duplicate or in-flight plans are
  rejected instead of applied twice.
- Cut captures the payload first, then clears the source with **one** `commitCellChanges` batch.
- History stores affected-cell previous/new values (never grid snapshots). One successful
  operation = one entry; failures, no-ops and cancels are not recorded. Undo/redo reuse
  `commitCellChanges`, move stacks only after success, and refuse to overwrite a value that
  changed outside the grid. They do not revalidate.

## What core does not do

DOM, focus, keyboard events, IME, clipboard access, rendering, virtualization/measurement,
sorting/filtering, data persistence, capability (read-only/disabled) state.

## Design decisions

Compressed from the original ADRs; "open" means the decision is not final.

| #    | Decision                                                                           | Status       |
| ---- | ---------------------------------------------------------------------------------- | ------------ |
| 0001 | Stable cell identity `{ rowId, columnId }`, never indexes                          | Final        |
| 0002 | Per-instance transactional store with immutable snapshots                          | Final        |
| 0003 | Editing sessions own draft state; explicit commit/cancel                           | Final        |
| 0004 | Core owns logic, adapters own DOM/focus/rendering                                  | Final        |
| 0005 | Core is private and bundled into adapters; public types are owned by each adapter  | Final        |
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

Also open: `Tab` stays a grid navigation key (documented tradeoff), and there is no
disabled/read-only capability model yet.

## Testing and benchmarks

```bash
pnpm test        # core unit tests run in Node, without a DOM
pnpm bench:core  # 10k-row store/selection/range/clipboard scenarios
pnpm typecheck
```

Changes to notification paths need a before/after benchmark and a test proving unrelated cells
do not rerender.
