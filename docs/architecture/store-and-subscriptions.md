# Store and subscriptions

- **Status:** v1.0.0-beta.1 release candidate; implementation through Phase 11. Covers selection, clipboard, history, granular data versions, subscriptions, editing, keyboard, React adapter, and focus.
- **Decision record:** [`ADR-0002`](decisions/0002-store-and-subscriptions.md)

## Implemented surface

`packages/core/src/store.ts` implements `createGridStore` with this contract:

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
  subscribe(listener: (state: GridState<...>) => void): () => void;
  subscribeCell(
    address: CellAddress<TRowId, TColumnId>,
    listener: () => void,
  ): () => void;
  subscribeRange(listener: () => void): () => void;
  dispose(): void;
};
```

`GridState` contains `rows`, `columns`, `activeCell`, `selectedCell`, `range`, `editing`, and
`version`. A range is `{ anchor, focus }` over stable IDs; resolved bounds/directions are
derived against navigation order. `clearSelection()` clears active, selected, and range when
not editing. Keyboard navigation uses `getNavigationOrder()` and `selectCell()`; Shift+Arrow
uses `extendRange()` and still does not add a second state store. Data updates do not exist
yet.

Commands are exposed as explicit methods, not a generic mutable dispatch surface. Adapters
and tests must not mutate snapshots directly. Clipboard cut/paste uses the application-owned
`commitCellChanges` batch callback and optional `validateCellChange`; Core does not mutate
rows. Successful clipboard commits increment `version` and notify changed cells without
changing selection/range snapshots. History records only affected cells; undo/redo apply
inverse batches through the same callback. History state is a separate snapshot/subscription,
not part of `GridState`.

`subscribeCell` is not a React/Vue/Svelte API. Framework adapters wrap it in their own
lifecycle hooks. Editing notifications reuse the editing cell's existing subscription;
there is no separate editing-subscription channel. `subscribeRange` is a separate
range-only channel so range consumers do not need coarse state.

## Requirements

- No React, Vue, Svelte, or DOM dependency.
- One store per grid instance, with no global mutable singleton.
- Granular subscriptions for cells, not just whole-grid updates.
- Stable snapshots and stable references for unchanged slices.
- Predictable transaction boundaries.
- Isolation between subscribers: a selection change for cell A must not wake observed cell B.
- No external state-management dependency unless a concrete need is demonstrated.

## Options considered

### Option A — one store with selector subscriptions only

A single snapshot is exposed through `subscribe(listener)` and selector subscriptions.
Consumers select the slice they care about and supply equality checks.

**Strengths:** smallest API; easy mental model; one authoritative snapshot.

**Weaknesses:** every selector runs on every transaction unless the store implements
dependency tracking; per-cell notifications are approximated; adapters carry equality and
memoization complexity. A draft update can wake every mounted cell selector.

### Option B — only per-cell subscriptions

Each cell has a signal or listener set; global state is assembled from per-cell pieces.

**Strengths:** maximum isolation for cell rendering.

**Weaknesses:** active/selection/editing are naturally grid-level state, not cell-local;
building a consistent snapshot for adapters is harder; more bookkeeping and potential for
inconsistent views. This over-specializes before measuring a need.

### Option C — central snapshot plus targeted cell channels

A central authoritative store exposes:

- `getState()` — stable snapshot for the current transaction,
- `subscribe(listener)` — coarse changes,
- `subscribeCell(address, listener)` — notifications only for observed cells whose
  interaction or model state changed.

**Decision:** Option C.

It keeps one source of truth while providing the granularity the project needs. Cell
channels are created lazily only for observed/mounted cells, so the store never
materializes an entry for every row/column pair.

## Snapshot and reference stability

- `getState()` returns the same object between transactions.
- `getSelectionState()` returns a cached stable selection object; reads do not allocate.
- A transaction produces a new top-level snapshot, but unchanged slices keep their
  references.
- `rows` and `columns` are frozen copies of the input arrays and stay stable across
  selection updates.
- `activeCell` and `selectedCell` keep stable references when unchanged; editing-only
  updates do not replace the cached selection snapshot.
- `getNavigationOrder()` returns a cached stable `{ rowIds, columnIds }` object backed by
  frozen ID arrays.
- `editing` is a new immutable session object whenever draft, status, or error changes.
- Addresses are logical values; do not depend on address object identity. Compare
  `rowId` and `columnId` values with `cellAddressesEqual`.
- Adapters that select derived objects must memoize or use an equality function; the core
  does not create a new derived object per subscriber.

## Transactions and notification order

Each selection or editing command runs through a transaction:

1. Validate the command and address against the current model.
2. Compute the next state immutably.
3. If nothing changed, do not notify.
4. Commit the new snapshot and increment the instance version.
5. Notify state subscribers, then range subscribers when the raw range changed.
6. Notify affected cell subscribers, deduplicated within the transaction. Range changes notify
   only observed cells whose membership actually changed. Editing changes
   notify the edited cell; selection changes notify previous/next addresses.

No subscriber observes a partially applied transaction. `getState()` inside a listener
returns the new snapshot.

Explicit transaction grouping and multi-command batching are not implemented yet.
A future data-removal transaction may need them when it clears selection and cancels editing
together.

Notifications are synchronous by design. Framework adapters may batch rendering; the core
does not schedule or debounce notifications.

Listeners are treated as read-only observers. Selection commands dispatched while
notifications are running are deferred to a follow-up transaction; editing commands reject
during notification because they return results synchronously. This prevents the snapshot
from being mutated mid-notification and is covered by tests.

## Affected-cell calculation

| Change                                     | Cell subscribers notified                             |
| ------------------------------------------ | ----------------------------------------------------- |
| Active cell changes                        | Previous and next active cells                        |
| Selected cell changes                      | Previous and next selected cells                      |
| Active and selected changes in one command | Union of changed cells, deduplicated                  |
| Keyboard navigation (`selectCell`)         | Previous and next active/selected cells, deduplicated |
| No-op command                              | None                                                  |
| Editing session starts                     | Editing cell (plus selection changes)                 |
| Draft/status/error changes                 | Editing cell                                          |
| Editing session commits/cancels            | Editing cell                                          |
| Row/column data replaced or removed        | Future — affected observed cells                      |
| Sorting/filtering order changes            | Future — affected observed cells                      |

When a future change affects an unknown or very broad scope, a deliberate
`invalidateObservedCells()` fallback may be cheaper and safer than missing a notification.
It is not implemented yet.

## Subscription isolation

Isolation is a correctness requirement, not only a performance optimization:

- A cell change must notify only subscribers for cells whose active/selected/editing state
  changed.
- Two grid instances must never share subscriber buckets or state.
- Unsubscribing is idempotent and removes empty buckets to avoid leaks.
- A subscriber added during notification does not receive the in-flight transaction.
- A subscriber removed during notification does not receive subsequent transactions.
- A state subscriber is notified once per changed transaction.
- A range subscriber is notified only when the raw range changes.
- Range membership notifications are limited to observed cell subscribers.
- Clipboard commits notify state subscribers once and only changed cell subscribers; unchanged
  values are omitted before commit.
- History-only changes notify history subscribers; history does not rerender cells unless an
  undo/redo changes data. Successful undo/redo notify only affected cells.
- Clipboard/history data batches record a per-cell data version for changed cells. Adapters
  include that version in cell snapshots so data-only changes rerender affected cells without
  broad state/context updates.
- A no-op update notifies nobody.

These rules are covered by `packages/core/src/store.test.ts`.

## Multiple instances

`createGridStore` constructs all state, validation sets, and subscriber buckets per call.
There is no shared subscriber registry and no module-level active grid. This makes multiple
independent grids safe on one page and in tests.

## Disposal

`dispose()` clears listeners, drops queued re-entrant updates, clears the active editing
session, and marks the store disposed. Pending validation/commit results are ignored.
Further update/subscribe calls throw; unsubscribing after disposal is safe. Disposal is not
a notification event.

## Why no external store library

The core needs a small, framework-neutral pub/sub mechanism with deterministic
transaction semantics. Zustand, Redux, Valtio, signals libraries, and similar tools add:

- another runtime dependency and bundle weight,
- framework-leaning semantics or selectors that do not map cleanly to per-cell channels,
- an API surface that may leak into public adapter types,
- maintenance and versioning constraints across three adapters.

None is justified by a measured requirement at this stage. If profiling later shows that
the minimal store cannot meet update budgets, evaluate a signals-based implementation as a
replacement behind the same conceptual contract, with a new ADR.

## Adapter integration notes

- **React:** implemented with `useSyncExternalStore` and cached snapshots. Broad state uses
  `subscribe`; cell components use `subscribeCell`; range consumers use `subscribeRange`.
  The public `DataGrid` wrapper owns one Core store; there is no second adapter store.
  Virtualization does not add an adapter state store; it only changes mounted cells and
  pending focus. Pointer selection mutates the same store.
- **Vue:** future; wrap `subscribeCell`/`subscribe` in shallow refs or a custom effect; do not
  leak Vue reactivity into core.
- **Svelte:** future; expose a readable store-like adapter wrapper; core remains
  framework-neutral.

No adapter-specific store exists in the v1.0.0-beta.1 release candidate. Keyboard/pointer
navigation, pending virtualized focus, container fallback, range selection, clipboard plans,
and history reuse the same Core store.
