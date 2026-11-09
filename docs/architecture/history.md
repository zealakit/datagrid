# Undo/redo history

- **Status:** Phase 10 implemented
- **Decision record:** [`ADR-0014`](decisions/0014-operation-history.md)
- **Related:** [`editing-lifecycle.md`](editing-lifecycle.md), [`clipboard.md`](clipboard.md), [`store-and-subscriptions.md`](store-and-subscriptions.md), [`react-adapter.md`](react-adapter.md), [`keyboard-interaction.md`](keyboard-interaction.md)

## Responsibility split

| Layer         | Owns                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------ |
| Core          | Operation records, undo/redo stacks, inverse changes, conflict checks, history limits, history state/subscriptions |
| React adapter | History-state hook, Ctrl/Cmd+Z and redo shortcuts, editor-native shortcut protection                               |
| Application   | Actual inverse data application through the existing batch callback, persistence, external refresh policy          |

Core does not mutate application rows and does not store full-grid snapshots. Undo/redo uses the
Phase 9 `commitCellChanges` contract.

## Operation model

```ts
type HistoryCellChange<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly previousValue: unknown;
  readonly value: unknown;
};

type HistoryOperation<TRowId, TColumnId> = {
  readonly id: number;
  readonly type: "edit" | "paste" | "cut";
  readonly changes: readonly HistoryCellChange<TRowId, TColumnId>[];
};
```

- Only affected cells are stored, never a grid snapshot.
- Values are stored by reference; no deep cloning or structural comparison.
- Equality is the existing `Object.is` value semantics.
- Stable cell identities are preserved; row/column objects are resolved at undo/redo time.
- Original order is retained from the committed edit or clipboard plan.
- The new value is read back from the application columns after a successful commit, so
  application-side transformations become the redo target.
- One operation contains all cells for a cut/paste; there is no per-cell history entry.
- Applications must make their batch write inverse-capable for the values they store;
  transformed values are recorded, but custom non-invertible transformations are an app
  concern.
- Operation IDs are monotonic per store instance.
- No timestamp or automatic time grouping is stored.

### Recording

An operation is recorded only when all of the following are true:

- history is enabled and the limit is positive;
- a `commitCellChanges` batch handler is configured;
- the operation actually changed at least one value;
- the edit/cut/paste application succeeded;
- the changes are not identical to the latest undo operation.

Never recorded:

- cancelled edits;
- validation failures;
- no-op commits;
- failed cut/paste validation or commit;
- undo/redo applications themselves;
- partial clipboard commits that returned a failure.

A successful edit records one `edit` operation. A successful paste records one `paste`
operation. A successful cut records one `cut` operation.

## Stacks and limits

```ts
type HistoryState = {
  readonly enabled: boolean;
  readonly limit: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoDepth: number;
  readonly redoDepth: number;
};
```

- Default: enabled with a 100-operation limit.
- Configure with `createDataGrid({ history: { enabled, limit } })`.
- Reaching the limit discards the oldest undo entries and releases their references.
- A new operation clears redo history.
- `clearHistory()` clears both stacks and releases references.
- Disabling history records nothing; undo returns `disabled`.
- History without a batch handler records nothing and cannot undo/redo.
- Memory depends on the number and size of stored values; no constant-memory claim is made.
- History state is separate from `GridState` and has a dedicated subscription. History-only
  changes do not notify cells or the broad grid state.

## Undo and redo lifecycle

Undo takes the latest undo operation without removing it. Redo takes the latest redo operation.

1. Reject while an editor session is active (`editing-active`).
2. Reject while another batch application is in flight (`in-progress`).
3. Resolve every target cell by stable identity; unavailable targets return `invalid-cell`.
4. Read the current application value.
5. Compare it with the expected value:
   - undo expects the operation's new value;
   - redo expects the operation's previous value.
6. If any value differs, return `conflict` with expected/actual values; do not apply.
7. Build inverse `CellChange` records and call `commitCellChanges` once.
8. Move the operation between stacks only after the application callback succeeds.
9. Increment the store version and notify only affected cells.

A failed undo/redo leaves the stacks unchanged. A successful undo/redo does not create a new
history operation.

Undo/redo do **not** rerun edit/paste validation. They restore previously committed values;
the conflict check protects against overwriting newer application values. Applications that
need stricter policy can reject the batch callback and keep history intact.

## Conflict policy

The current value must equal the value expected by the history direction before applying.

- External change to a different value: `conflict`; nothing is overwritten.
- External change that happens to leave the expected value: no conflict.
- Removed/unavailable row or column: `invalid-cell` (the current model has no update/removal
  API, so this path is future-facing).
- Multiple conflicts: all are returned; no partial apply.
- No collaborative merge or distributed conflict resolution.
- There is no separate data revision. A same-value external write is invisible to this
  comparison. Applications that refresh data should call `clearHistory()` when retaining
  history would be misleading.

## Editing behavior

- `commitEdit` records only successful non-no-op changes.
- Validation/commit failures and cancellation never record.
- One committed session creates at most one edit operation.
- History is not implemented in React editor components.

## Clipboard behavior

- `applyCut` records one cut operation after a successful batch clear.
- `applyPaste` records one paste operation after a successful committed batch.
- Failed/partial operations record nothing.
- Undo of a cut restores every source cell; redo clears them again.
- Undo of a paste restores every prior value; redo reapplies the full rectangle.
- Clipboard and history share the same batch write lock, preventing concurrent application
  writes.

## React integration

```tsx
const history = useDataGridHistory(grid);

history.canUndo; // boolean
history.canRedo; // boolean
history.undoDepth;
history.redoDepth;
```

- `useDataGridHistory` subscribes only through `subscribeHistory`.
- `grid.clearHistory()` is exposed for explicit invalidation after external data refreshes.
- No built-in undo/redo buttons or styling.
- Keyboard shortcuts:
  - Ctrl/Cmd+Z: undo
  - Ctrl/Cmd+Shift+Z: redo
  - Ctrl+Y: redo
- Shortcuts are ignored when the grid has no available operation.
- `preventDefault` happens only when the grid actually claims the shortcut.
- Events targeting inputs, textareas, selects, contenteditable regions, or textbox roles are
  ignored so native editor text undo remains intact.
- Undo/redo while an editor session is active is not intercepted.
- The keyboard bridge uses the same bubbling marker as other grid keys, preventing duplicate
  execution from nested handlers.
- No automatic focus restoration is performed; the existing active/range focus remains.
- History success/conflict/commit failures have no built-in visual UI; app-owned status is
  recommended.

## History grouping

V1 groups only explicit Core operations:

- one edit = one entry;
- one cut = one entry;
- one paste = one entry.

There is no arbitrary time-based grouping, automatic merge of adjacent edits, or general
transaction framework. A future explicit application grouping API would need its own design.

## Public API

Core (private/shared with adapters):

- `HistoryState`, `HistoryOperation`, `HistoryCellChange`, `HistoryConflict`,
  `HistoryApplyResult`, `HistoryOperationType`, `HistoryOptions`
- `getHistoryState`, `subscribeHistory`, `undo`, `redo`, `clearHistory`
- `GridOptions.history`
- `DataGrid.clearHistory()` for app-owned external invalidation

React adapter:

- `useDataGridHistory(grid)`
- `DataGridHistoryState`, `DataGridHistoryOptions`
- `DataGridOptions.history`
- Conventional keyboard shortcuts through `useDataGridKeyboard`

## Tests

- `packages/core/src/history.test.ts`:
  edit/cut/paste recording, no-op/failure/cancel exclusion, one-entry grouping, undo/redo,
  history preservation on commit failure, external conflicts, concurrent undo, limit/clear/
  disable, redo clearing, history-only notifications, editing guard.
- `packages/react/src/history.test.tsx`:
  canUndo/canRedo subscription, edit undo/redo shortcuts, Ctrl+Y, native editor undo,
  no-history default prevention, nested-handler deduplication.
- `e2e/playground.spec.ts`:
  edit undo/redo, redo clearing after a new edit, multi-cell paste undo as one operation.

## Limitations

- History requires `commitCellChanges`; edit-only applications cannot undo.
- Undo/redo do not revalidate; they restore committed values.
- Conflict detection compares current values only; no data revision, merge, or remote protocol.
- No persistent/cross-session/collaborative history.
- No external refresh integration beyond explicit `clearHistory()`.
- No arbitrary grouping/transaction API or time-based merge.
- No operation timestamps or labels.
- No focus restoration after undo/redo.
- No built-in status UI or accessibility announcement.
- No model-update API means invalid-target history paths are future-facing.
- No fill handle, column resizing, or other Phase 11 features.
