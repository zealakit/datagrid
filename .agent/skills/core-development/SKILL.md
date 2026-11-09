---

name: core-development
description: >-
Rules for implementing the private framework-agnostic data-grid core: logical
cell identity, interaction state, the transactional store, granular
subscriptions, editing sessions, and adapter boundaries. Use when creating or
changing any file under packages/core.
---

# Core development

This skill applies to `packages/core`. It is intentionally stricter than general
repository guidance because framework or DOM leakage into core would break every adapter.

## Read first

- `docs/architecture/overview.md`
- `docs/architecture/core-responsibilities.md`
- `docs/architecture/state-model.md`
- `docs/architecture/store-and-subscriptions.md`
- `docs/architecture/editing-lifecycle.md`
- `docs/architecture/editor-contract.md`
- `docs/architecture/typescript-contracts.md`
- Relevant ADRs in `docs/architecture/decisions/`

## Current phase guard

Phase 13 is v1.0.0-beta.1 release validation; the Core surface is frozen for release verification. Identity, store state, selection, subscriptions,
editing sessions, validation/commit orchestration, keyboard resolution, clipboard, history,
and per-cell data versions are implemented. Do not add features or redesign Core. The React
adapter consumes Core through its own public wrapper; ARIA/focus/pointer/system-clipboard/
history/benchmark semantics remain adapter/app concerns.

Do not add DOM, ARIA attributes, React/Vue/Svelte, editor-component, focus, virtualization,
or portal concerns to Core. Do not add data update/sorting/filtering methods as part of
unrelated work. Vue/Svelte and a floating editor layer remain future work.

## Hard rules

1. **No framework imports.** Core must not import React, Vue, Svelte, or any adapter
   package.
2. **No DOM.** Do not reference `document`, `window`, `HTMLElement`, keyboard/focus/
   composition event types, or browser-only globals.
3. **No application-data mutation.** Core reads rows and columns. The consumer applies
   committed changes through an injected callback.
4. **No module-level mutable state.** Every store, ID map, session sequence, and subscriber
   registry belongs to a grid instance.
5. **No string-concatenated cell keys.** Use logical `{ rowId, columnId }` addresses and
   nested maps keyed by the actual ID values.
6. **No array indices as persistent identity.** Indices may be used for transient iteration
   only.
7. **No silent commit.** Validation must pass before the commit callback; cancellation
   discards the draft.
8. **No `any`.** Use `unknown` and narrow at the boundary.
9. **No public core types.** Adapters own public declarations; do not add public exports
   that force core paths into `.d.ts` files.

## Cell identity

- Row IDs come from the consumer's `getRowId(row, index)`.
- Column IDs come from the stable column definition `id`.
- A cell is `{ rowId, columnId }`; create it with `createCellAddress` and compare with
  `cellAddressesEqual`.
- Equality is SameValueZero for IDs (matching `Map`/`Set`), so `NaN` matches `NaN` and
  `-0` matches `0`; object IDs compare by reference.
- Store cell records/subscriptions in nested maps keyed by the actual ID values, not by a
  composite string.
- Reject duplicate row IDs and duplicate column IDs when creating a store.
- Reject active/selected/subscription addresses whose row or column is not in the current
  model.
- Sorting, filtering, and virtualization change order/visibility, not identity.
- State can address an unmounted cell. Do not tie state to cell DOM nodes.
- If a row or column is removed later, normalize active/selected state and cancel any
  affected editing session in one explicit transaction.

## Store and subscriptions

Actual store surface:

```ts
type GridStore<TRow, TRowId, TColumnId> = {
  getState(): GridState<TRow, TRowId, TColumnId>;
  getSelectionState(): GridSelectionState<TRowId, TColumnId>;
  getNavigationOrder(): GridNavigationOrder<TRowId, TColumnId>;
  setActiveCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  setSelectedCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  selectCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  clearSelection(): void;
  setRange(anchor, focus): RangeChangeResult;
  extendRange(focus): ExtendRangeResult;
  replaceRange(range): RangeChangeResult;
  collapseRange(): CollapseRangeResult;
  clearRange(): ClearRangeResult;
  getRange(): ResolvedCellRange | null;
  isCellInRange(cell): boolean;
  copySelection(): ClipboardCopyResult;
  createCutPlan(): ClipboardCutPlanResult;
  applyCut(plan): Promise<ClipboardCutApplyResult>;
  planPaste(data, target?): ClipboardPastePlanResult;
  applyPaste(plan): Promise<ClipboardPasteApplyResult>;
  getHistoryState(): HistoryState;
  subscribeHistory(listener: () => void): () => void;
  undo(): Promise<HistoryApplyResult>;
  redo(): Promise<HistoryApplyResult>;
  clearHistory(): void;
  beginEdit(cell, options?): StartEditingResult;
  updateDraft(sessionId, value): UpdateDraftResult;
  commitEdit(sessionId): Promise<CommitResult>;
  cancelEdit(sessionId): CancelEditResult;
  subscribe(listener): () => void;
  subscribeCell(address, listener): () => void;
  subscribeRange(listener): () => void;
  dispose(): void;
};
```

Rules:

- Build one independent store per grid instance; no module-level mutable store.
- `GridState` carries `rows`, `columns`, `activeCell`, `selectedCell`, `range`, `editing`, and
  `version`. Store rows/columns arrays as frozen copies at creation.
- `getState()` and `getSelectionState()` return stable cached references; do not allocate
  during reads.
- `setActiveCell` changes only active; `setSelectedCell` changes only selected. Passing
  `null` clears that field. `selectCell(cell)` atomically sets both and is used by keyboard
  navigation. `clearSelection()` resets both and is a no-op when already empty. All four
  throw while an editing session is active.
- `getNavigationOrder()` returns cached frozen `rowIds`/`columnIds`; navigation/range
  resolution searches by ID with SameValueZero, never by array position.
- Range state is `{ anchor, focus }`; resolved row/column bounds/directions are derived.
  `setRange`/`extendRange` validate both endpoints and set active/selected to focus.
  `collapseRange` collapses to focus; `clearRange` keeps active and clears selected.
- Range notifications use `subscribeRange` plus membership-changed observed cells only.
  Invalid/no-op range operations do not notify. Range mutations throw while editing.
- Clipboard data is tagged `{kind:'value'|'empty'}`; TSV codec lives in `clipboard.ts`.
  Copy/cut/paste planning uses stable IDs and navigation order. Core never accesses the
  system clipboard or mutates rows.
- Cut plans capture the payload before one batch clear. Paste plans resolve top-left targets,
  reject out-of-bounds rectangles, and omit unchanged values. Batch commits use
  `commitCellChanges`; paste validation uses optional `validateCellChange`.
- Plans carry IDs and store versions. Apply rejects stale/duplicate/in-flight operations.
  Successful commits increment `version` and notify only changed cells; selection/range stay
  unchanged. Clipboard plans are not stored in snapshots.
- Do not validate cut clearing with paste rules; do not simulate cut with editing sessions.
- History stores only stable cell IDs with previous/new values. Never full snapshots, row/
  column references, deep clones, or per-cell entries for one batch. One edit/cut/paste is
  one operation.
- Record only successful, changed applications. Undo/redo build inverse `CellChange`s and use
  `commitCellChanges`; move stacks only after success. Conflict-check current values before
  applying; return `conflict` instead of overwriting.
- Default history limit 100; evict oldest and release references. Clear redo on new operation.
  History state is a separate snapshot/subscription, not `GridState`.
- Share the batch write lock with clipboard. Reject while editing. Do not revalidate undo/redo.
- Affected-cell deduplication must be linear. Use ordered nested `Map`/`Set` keyed by stable IDs;
  never `Array.some` in notification paths. Preserve first-seen order.
- `touchDataCells` increments a per-cell data version for changed cells. `getCellVersion` lets
  adapters rerender data-only updates without broad version/context invalidation or draft-only
  rerenders.
- Benchmark before optimizing. Core benchmark command: `pnpm bench:core`. Stress tests cover
  large subscribers/ranges/pastes; timing is not a CI gate.
- `beginEdit(cell, { initialDraftValue })` atomically seeds a printable draft while keeping
  the original as `initialValue`, and clears any range.
- Validate duplicate IDs and addresses; throw clear errors for invalid model access.
- No-op updates return without changing state or notifying.
- Increment `version` once per committed selection change.
- Notify state subscribers once, then only cell subscribers for cells whose active,
  selected, or editing state actually changed. Deduplicate cells per transaction. Editing
  reuses the editing cell's subscription; there is no separate editing channel.
- Snapshot listeners before notification: subscribers added during a transaction do not
  receive that transaction.
- Defer re-entrant selection commands until the current notification pass completes;
  editing commands reject while a notification is in progress.
- Unsubscribe must be idempotent and remove empty cell buckets. `dispose()` clears all
  listeners and makes further updates/subscriptions throw; unsubscribing after disposal is
  safe.
- Do not add an external state library without an ADR and a measured justification.
- Do not add a general data-update API; clipboard uses the narrow application batch callback.

## Editing engine

Implemented surface:

```ts
beginEdit(cell) => StartEditingResult
updateDraft(sessionId, value) => UpdateDraftResult
commitEdit(sessionId) => Promise<CommitResult>
cancelEdit(sessionId) => CancelEditResult
```

Rules:

- One session per instance; IDs are unique per instance (`edit-1`, `edit-2`, …) and never
  reused. Starting another session while one is active returns `session-active`.
- `beginEdit` sets active and selected to the target, captures `initialValue` from the
  column accessor, and creates the session in one transaction.
- Invalid cells return `invalid-cell`; they do not throw or create state.
- Draft values live on the session, never on row objects. Capture returns references; never
  deep-clone arbitrary values.
- Value equality is `Object.is`: primitives by value, `NaN` equal to `NaN`, `-0` distinct
  from `0`, objects by reference.
- `updateDraft` accepts a changed value while `editing` or `validating`; an identical value
  returns `unchanged` without notification. A draft change during validation returns the
  session to `editing`, increments `revision`, and makes the pending commit `superseded`.
- `commitEdit` no-op (draft equals initial) closes the session, emits no change, and skips
  validation/commit orchestration.
- Validation runs before optional commit orchestration. Synchronous, asynchronous, thrown,
  and rejected validators are supported; throw/reject becomes a validation failure.
- Validation failure returns `validation-failed`, keeps the session `editing`, preserves the
  draft, and stores `{ phase: 'validation', cause }`.
- Commit orchestration failure returns `commit-failed`, keeps the draft, stores
  `{ phase: 'commit', cause }`, and may be retried.
- Duplicate commit calls while `validating`/`committing` return `commit-in-progress`.
- Guard async results with session ID and revision; cancellation/disposal/new session makes
  old results `invalid-session`; draft changes during validation make them `superseded`.
- A successful commit returns an `EditChange` in the result. There is no event bus and no
  core-side data persistence; the application persists the change.
- Cancellation discards the draft, emits no change, and is rejected while `committing`.
- Selection changes throw while editing. Commit or cancel first.
- Disposal clears the session and ignores pending async results.
- Do not auto-commit when another cell is edited; reject until commit/cancel.

## Keyboard engine

Actual Core surface:

```ts
handleKeyboardInput(store, input): Promise<KeyboardResult>
```

Input is normalized (`key`, modifiers, `isPrintable`, `isComposing`,
`editorClaimsKey`); no DOM event enters Core. Rules:

- Resolution precedence: composition → editor ownership → Ctrl/Alt/Meta modifier guard →
  supported command.
- Editor-claimed or composing input returns `ignored` and never changes state.
- Arrow navigation clamps at boundaries; never wrap. Shift+Arrow is unsupported (no range
  selection).
- Tab/Shift+Tab: while editing, commit first via `commitEdit`; navigate only on
  `committed`/`unchanged`. At boundaries, commit and stay. Without editing, navigate
  directly.
- Enter/Shift+Enter: start editing when idle; while editing, commit then move down/up only
  on `committed`/`unchanged`. Commit failures/in-progress block navigation.
- Escape: cancel the active session; commit-in-progress is rejected; no session is a no-op.
- F2: start editing the active cell; no duplicate session.
- Printable: start editing with `initialDraftValue` equal to the exact character; the draft
  replaces the cell value, original remains `initialValue`. Do not apply the character twice.
  Ignore printable input while editing.
- Printable type-to-edit is ignored with Ctrl/Alt/Meta; Shift is allowed.
- Navigation uses `selectCell` in one transaction and preserves active/selected sync.
- Async validation/commit is awaited; no navigation until the commit result succeeds.
- Duplicate Tab/Enter while a commit is pending returns `commit-blocked` /
  `commit-in-progress` and does not navigate.
- Shift+Arrow extends a range from focus, preserves the anchor, and returns
  `range-extended`; at a boundary it creates/changes no range. Normal arrows collapse the
  range via `selectCell`. Tab/Shift+Tab retain established navigation and clear the range.
  Shift+Arrow while editing is a no-op. This supersedes ADR-0008's Shift+Arrow clause.
- `commit-completed` includes the existing `CommitResult`; `commit-blocked` never navigates.
- No second navigation state, event bus, plugin system, or DOM focus inspection.

## Editor boundary

- The session still has no `editorId`. The React adapter resolves the component from its own
  column definitions by `columnId`; Core remains component-free.
- Do not pass DOM events, focus calls, or portal concerns into core.
- Adapters translate DOM events to `KeyboardInput` and set `editorClaimsKey` /
  `isComposing`; Core resolves semantic commands.
- Focus restoration, ARIA attributes, browser IME listeners, pending virtualized focus,
  scroll integration, popovers, and layer placement are adapter concerns. ADR-0006 remains
  open.
- Core must not assume an active or editing cell is mounted; do not couple session lifetime
  to DOM lifetime.

## Module layout

The core stays flat:

```text
packages/core/src/
├── index.ts        # Only package entry; re-exports internal core surface
├── identity.ts     # CellAddress, createCellAddress, cellAddressesEqual
├── types.ts        # Options/state/store, editing, validation, result contracts
├── editing.ts      # Object.is equality, session creation/transitions, change event
├── keyboard.ts     # Normalized input/results and command resolution
├── clipboard.ts    # Tagged clipboard model and bounded TSV codec
├── store.ts        # createGridStore, selection, clipboard planning, editing, navigation order
├── identity.test.ts
├── store.test.ts
├── editing.test.ts
├── keyboard.test.ts
├── range.test.ts
├── clipboard.test.ts
├── history.test.ts
└── index.test.ts
```

Do not create empty `grid/`, `model/`, or `events/` directories in advance. Split modules
only when real code warrants a new boundary.

Keep `src/index.ts` as the only package entry. Do not add package subpath exports.

## TypeScript

- Prefer `type` aliases; use `import type`.
- Use readonly state, options, and event payloads.
- Use generics for `TRow`, `TRowId`, and `TColumnId`; infer them at the adapter boundary.
  `GridOptions`/`createGridStore` should infer `TRow` from `rows`, `TColumnId` from
  `columns`, and `TRowId` from `getRowId`.
- Do not add a global cell-value generic until a concrete editor needs it; use `unknown`
  internally.
- Keep generics out of internal helpers unless they improve inference or safety.
- Do not assume IDs are strings in internal types.
- Do not expose internal brands or implementation types through adapter declarations.
- Do not add a fourth generic for cell values; they remain `unknown` until an adapter/editor
  needs a concrete type.

## Verification

From the repository root:

```bash
pnpm typecheck
pnpm test
pnpm --filter @zealamic/data-grid-core build
pnpm --filter @zealamic/data-grid-react build
grep -R "from 'react'\|from \"react\"\|from 'vue'\|from \"vue\"\|from 'svelte'\|from \"svelte\"" packages/core/src || true
grep -R "@zealamic/data-grid-core" packages/react/dist --include='*.d.ts' || true
grep -R "document\.\|window\.\|HTMLElement\|KeyboardEvent\|FocusEvent\|CompositionEvent" packages/core/src || true
```

The core's `build` script is a no-emit TypeScript compile check because the package is
source-only under ADR-0005; it does not create a `dist` directory. React's Rslib build is
the compiled/bundled path. The framework/DOM greps must return no matches. Test requirements
are in `.agent/skills/testing/SKILL.md`.

## Anti-patterns

| Do not                                                   | Do instead                                                           |
| -------------------------------------------------------- | -------------------------------------------------------------------- |
| Store active/editing by row/column index                 | Store `CellAddress`                                                  |
| Concatenate IDs into a string key                        | Nested maps keyed by IDs                                             |
| Mutate rows on draft update                              | Keep draft in the session                                            |
| Commit before validation                                 | Validate, then invoke the commit callback                            |
| Apply stale async results                                | Check session ID + revision                                          |
| Import React hooks/types                                 | Keep core framework-neutral                                          |
| Query DOM focus                                          | Let the adapter own focus                                            |
| Add a global singleton store                             | Factory per grid instance                                            |
| Add DOM keyboard/focus/IME listeners or adapters to Core | Keep them in the React adapter                                       |
| Cancel editing because the DOM cell unmounted            | Keep Core session; adapter remounts editor                           |
| Store mounted cell elements or focus timers in Core      | Keep them in the adapter                                             |
| Add ARIA roles/attributes or useId IDs to Core           | Keep them in React/app code                                          |
| Add a disabled/read-only permission system casually      | Defer to a deliberate capability phase                               |
| Notify all cell subscribers on one selection change      | Notify only changed active/selected/range-membership cells           |
| Deep-clone or structurally compare draft values          | Use `Object.is` reference semantics                                  |
| Emit a global edit event bus                             | Return `EditChange` in the commit result                             |
| Duplicate navigation state or DOM key mapping            | Use `getNavigationOrder`/`selectCell` and normalized `KeyboardInput` |
| Store resolved range arrays or indices as identity       | Store `{anchor, focus}` and resolve bounds from order                |
| Notify every cell on a range change                      | Notify observed cells whose membership changed                       |
| Put system clipboard/DOM events in Core                  | Keep planning in Core, events in React                               |
| Mutate application rows in Core                          | Use the `commitCellChanges` callback                                 |
| Validate cut clearing with paste rules                   | Validate paste only; cut uses the batch write                        |
| Retain clipboard plans in store snapshots                | Keep plans/cache in Core method results/adapter                      |
| Snapshot the whole grid for history                      | Store affected-cell previous/new values                              |
| Record failed/no-op/cancelled operations                 | Record successful changed applications only                          |
| Move history stacks before commit succeeds               | Move only after application success                                  |
| Blindly restore stale values                             | Conflict-check current values                                        |
| Validate undo/redo with current paste rules              | Restore committed values; app can reject                             |
| Deduplicate affected cells with `Array.some`             | Use ordered nested Map/Set                                           |
| Return a global data version to every cell               | Use per-cell data versions                                           |
| Add caches/reactive rewrites without measurements        | Benchmark, then change one thing                                     |
| Add product features during release preparation          | Freeze the surface; fix release blockers only                        |
| Infer editor ownership from DOM focus                    | Require explicit `editorClaimsKey`                                   |
| Re-export core types publicly                            | Adapter-owned types or bundled declarations                          |
