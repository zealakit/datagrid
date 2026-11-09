# ADR-0014: Operation-based undo/redo

- **Status:** Accepted; implemented in Phase 10
- **Date:** 2026-11-09
- **Related:** [`history.md`](../history.md), [`editing-lifecycle.md`](../editing-lifecycle.md), [`clipboard.md`](../clipboard.md), [`ADR-0013`](0013-clipboard-and-batch-updates.md)

## Context

Phases 3 and 9 introduced committed edit changes and application-owned batch cut/paste
writes. There was no history system. A snapshot history would copy the entire grid and would
not fit the stable-ID/application-owned data architecture. Clipboard and edits already expose
previous/new cell values and apply changes through callbacks.

Undo/redo must not introduce a second data mutation system. It must use
`commitCellChanges`, preserve application ownership, and avoid blindly overwriting external
changes.

## Decision

### Operation records

Store only affected cells:

```ts
type HistoryCellChange = { cell; previousValue; value };
type HistoryOperation = { id; type: "edit" | "paste" | "cut"; changes };
```

- Values by reference, compared with `Object.is`.
- No full-grid snapshots, no row/column object retention, no deep cloning.
- Stable IDs only; current row/column references are resolved at apply time.
- One operation per edit/cut/paste, preserving original change order.
- Post-commit values are read back from the application columns so persisted transformations
  become the redo target; apps must provide inverse-capable writes.
- No timestamps or time-based grouping.
- History is recorded only when `commitCellChanges` is configured.

### Stacks and state

- Undo/redo stacks; default limit 100.
- `history: { enabled?, limit? }` config.
- New operation clears redo.
- Limit discards oldest entries and releases references.
- `clearHistory()` resets both stacks.
- Separate `HistoryState` and `subscribeHistory`; history is not part of `GridState`, so
  history-only changes do not notify cells/broad grid subscribers.
- History entries are not recorded for failed validation, cancellation, no-op commits,
  failed cut/paste, or undo/redo itself.

### Inverse application

Undo/redo:

1. resolve stable cells;
2. compare current application values with the expected direction value;
3. build inverse `CellChange`s;
4. call `commitCellChanges` once;
5. move the stack pointer only after success;
6. bump store version and notify changed cells.

- No revalidation of undo/redo values; they restore previously committed values.
- External value conflicts return `conflict` with expected/actual cells and do not apply.
- Failed application preserves history.
- Unavailable target cells return `invalid-cell`.
- Shared batch write lock with clipboard prevents concurrent application writes.
- Editing-active rejects history application.
- No collaborative/remote merge; a same-value external change is invisible to the
  comparison. Applications should call `clearHistory()` after external refreshes.

### Editing and clipboard integration

- Edit commit success records one edit operation.
- Cut/paste success records one operation each.
- Failed/partial batches record nothing.
- No per-cell history entries for a batch.
- No history code in React editor components.

### React integration

- `useDataGridHistory` returns canUndo/canRedo/depths/limit/enabled via a history-only
  subscription.
- Keyboard: Ctrl/Cmd+Z undo; Ctrl/Cmd+Shift+Z and Ctrl+Y redo.
- Only claim/prevent default when history is available.
- Ignore events from editor-owned inputs/contenteditable/textbox/select targets so native
  text undo remains intact.
- Ignore active editor sessions.
- No built-in buttons, styling, or status announcements.
- No automatic focus restoration.

## Consequences

### Positive

- Minimal, deterministic history with no full-grid snapshots.
- Reuses the existing batch/data-ownership contract.
- One logical operation for edits, cuts, and pastes.
- External value conflicts cannot silently overwrite newer data.
- History-only changes are granular and do not rerender cells.
- Native editor undo is preserved.

### Negative

- Edit-only applications without `commitCellChanges` cannot undo.
- Undo/redo do not revalidate restored values.
- Conflict detection is value-based, not revision-based.
- No arbitrary grouping or time-based merge.
- No persistent/collaborative history.
- No automatic focus/UI feedback.
- Invalid-target history paths await a future model-update API.
- History memory grows with operation/value size.

## Alternatives

- **Full-grid snapshots:** rejected; violates no-snapshot requirement and memory goals.
- **Record per cell for a paste:** rejected; one logical batch must undo together.
- **Second data mutation system:** rejected; use `commitCellChanges`.
- **Revalidate undo/redo:** rejected; restoration should not fail on current form rules.
- **Blindly restore values:** rejected; external conflicts could be overwritten.
- **Time-based grouping:** rejected for V1; explicit operation grouping is sufficient.
- **Persist history:** out of scope.
- **Intercept editor-native undo:** rejected; native text undo must work.
- **Global app event bus:** rejected; history state has its own subscription.

## Open issues

- Explicit application transaction grouping.
- External data revision/invalidation contract.
- Persistent/collaborative history.
- Focus restoration policy.
- History accessibility announcements.
- Model-update invalid-cell handling.
- Fill handle and later phases are out of scope.
