# State model

- **Status:** v1.0.0-beta.1 release candidate; implementation through Phase 11. Covers selection, editing, clipboard, history, per-cell data versions, and focus.
- **Scope:** minimum interaction state only

## Scope

The core stores the smallest interaction state needed for single/range selection and a
single editing session: active, selected, optional range, and the one active editing
session.

It does not store rendering state, hover state, scroll position, or application data copies
beyond the input row/column references.

## Interaction state

```ts
type GridState<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly GridColumn<TRow, TColumnId>[];
  readonly activeCell: CellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: CellAddress<TRowId, TColumnId> | null;
  readonly range: CellRange<TRowId, TColumnId> | null;
  readonly editing: EditingSession<TRowId, TColumnId> | null;
  readonly version: number;
};
```

`CellAddress` and `EditingSession` are described in
[`typescript-contracts.md`](typescript-contracts.md).

### Active cell

The cell that logically owns keyboard focus and is the target for grid commands such as
navigation and `beginEdit`.

- At most one active cell exists.
- It may be `null` before the grid is focused or after the active row/column is removed.
- It is logical state, not a DOM reference. The adapter decides which element receives
  DOM focus and may keep a roving tabindex.
- When the grid loses DOM focus, the core does not automatically clear the active cell;
  the adapter may render it differently using its own focus-within state.

### Selected cell

The single-cell/focus selection for compatibility and single-cell actions.

- At most one `selectedCell` exists.
- It may be `null`, including after `clearRange`.
- It may equal the active cell; it is not a second selection store.
- Cells are selected by `selectedCell` or by membership in `range`.
- Range operations move active and `selectedCell` to the focus end; the anchor is preserved
  separately in `range`.
- Single-cell navigation/setters clear the range.

### Range

`range` is the raw `{ anchor, focus }` pair for a multi-cell rectangular selection over the
current navigation order.

- Anchor is preserved during `extendRange`; focus moves.
- Active and `selectedCell` follow focus during range operations.
- A single-cell range is valid.
- Resolved boundaries/directions are derived, not stored as the source of truth.
- `collapseRange` removes the range and selects the focus cell.
- `clearRange` removes the range, keeps active, and clears `selectedCell`.
- Starting an edit or changing single-cell selection clears the range.

### Clipboard

Clipboard payloads are not part of the store snapshot. Core plans copy/cut/paste, but the
React adapter retains system/internal clipboard data. Successful cut/paste applies a batch
through the application callback, increments `version`, and keeps active/selected/range state
unchanged. Clipboard operations do not create editing sessions or second state stores.

### History

Undo/redo history is a separate Core-owned snapshot/subscription. Operation records contain
only stable cell identities and previous/new values; they are not part of `GridState`.
Successful undo/redo apply inverse batches, keep selection/range unchanged, increment
`version`, and notify only affected cells. History-only changes notify history subscribers
without notifying cells.

### Editing session

At most one editing session exists. Beginning an edit normalizes both active and selected
to the edited cell. The session records:

- a unique session ID (`edit-1`, `edit-2`, … per instance),
- the cell address,
- the initial value captured at start,
- the current draft value,
- a draft revision used for stale async protection,
- a status (`editing`, `validating`, or `committing`),
- an optional validation or commit error (`{ phase, cause }`).

Phase 3 is headless and does not store an editor ID or editor component. The full
lifecycle is in [`editing-lifecycle.md`](editing-lifecycle.md).

## Invariants

1. `activeCell` and `selectedCell` are either `null` or a valid address in the current
   row/column model.
2. `editing.cell` equals `activeCell` and `selectedCell` while a session is active, and
   `range` is null. Selection/range setters throw while editing to preserve this invariant.
3. Only one editing session can be active.
4. Draft updates never modify application data or the row objects held by the model.
5. A session ID is unique within a grid instance's lifetime and is never reused.
6. Async validation or commit results only apply to the exact session and draft revision
   that initiated them.
7. Removing the addressed row or column clears or cancels state through an explicit store
   transaction; state is never silently left dangling.
8. Sorting, filtering, and virtualization do not change addresses. They change row order
   or visibility, not identity.
9. Range endpoints are valid addresses when set; an invalid endpoint is rejected and leaves
   existing state unchanged. Range membership uses navigation order, not dense indices.
10. A range change notifies only observed cells whose membership actually changes.
11. Clipboard operations never mutate rows in Core; successful batches increment `version`
    and notify only changed cells. Clipboard plans are not stored in snapshots.
12. History stores affected-cell previous/new values only; no full-grid snapshot. Undo/redo
    use the application batch callback and move stack state only after success.
13. Per-cell data versions are bounded by changed cells and are not part of the public cell
    state. They invalidate adapters only for data-only changes.

## State transitions

Store-level selection, editing, and keyboard navigation transitions are implemented. The
React adapter demonstrates pointer selection through `selectCell`. Active/selected/editing
state can address a cell whose DOM node is not mounted; virtualization changes rendering,
not identity. Row/column removal normalization remains future work.

| Trigger                         | active                                       | selected                                       | editing                                                         |
| ------------------------------- | -------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------- |
| Pointer click a cell            | focus cell                                   | focus cell                                     | single-cell range; unchanged (normally `null`)                  |
| Focus a cell programmatically   | cell                                         | unchanged                                      | unchanged                                                       |
| Keyboard navigate               | next/clamped cell                            | next/clamped cell; range cleared               | unchanged                                                       |
| Shift+Arrow                     | focus end                                    | focus end                                      | range extended from anchor; unchanged                           |
| Collapse range                  | focus cell                                   | focus cell                                     | range cleared                                                   |
| Clear range                     | unchanged                                    | null                                           | range cleared                                                   |
| Copy                            | unchanged                                    | unchanged                                      | no state change                                                 |
| Cut/paste success               | unchanged                                    | unchanged                                      | range/selection unchanged; version +1; one history op           |
| Edit commit success             | unchanged                                    | unchanged                                      | session closes; one history op                                  |
| Undo/redo success               | unchanged                                    | unchanged                                      | inverse batch; version +1; stack moves                          |
| History clear                   | unchanged                                    | unchanged                                      | history state only                                              |
| Begin edit                      | editing cell                                 | editing cell                                   | range cleared; new session                                      |
| Update draft                    | unchanged                                    | unchanged                                      | same session, new draft + revision                              |
| Validation starts               | unchanged                                    | unchanged                                      | status `validating`                                             |
| Commit starts                   | unchanged                                    | unchanged                                      | status `committing`                                             |
| Commit succeeds                 | unchanged                                    | unchanged                                      | `null`; change event returned                                   |
| Commit has no changes           | unchanged                                    | unchanged                                      | `null`; no change event                                         |
| Validation fails                | unchanged                                    | unchanged                                      | status `editing`, error set; no change                          |
| Commit orchestration fails      | unchanged                                    | unchanged                                      | status `editing`, error set; no change                          |
| Cancel                          | unchanged                                    | unchanged                                      | `null`; no change                                               |
| Draft changes during validation | unchanged                                    | unchanged                                      | status `editing`, revision increment; pending commit superseded |
| Addressed row/column removed    | clear if the active address no longer exists | clear if the selected address no longer exists | cancel if the editing address no longer exists                  |
| Instance disposed               | unchanged                                    | unchanged                                      | `null`; no event (listeners cleared)                            |

"Clear" means set the field to `null` when its row or column no longer exists. The initial
policy is to clear rather than guess the nearest cell; adapters may explicitly choose the
next focus target afterwards. When the editing cell is removed, the session is cancelled
and any active/selected state that referred to the same missing cell is cleared in the same
transaction.

## Selection and editing commands

| Command                         | Effect                                                                                  |
| ------------------------------- | --------------------------------------------------------------------------------------- |
| `setActiveCell(cell)`           | Sets logical focus only; `null` clears it. Throws while editing.                        |
| `setSelectedCell(cell)`         | Sets the single selection only; `null` clears it. Throws while editing.                 |
| `clearSelection()`              | Clears **both** active and selected. Throws while editing.                              |
| `selectCell(cell)`              | Atomically sets active and selected; used by keyboard navigation. Throws while editing. |
| `getNavigationOrder()`          | Returns cached stable `rowIds`/`columnIds` for keyboard navigation.                     |
| `getSelectionState()`           | Returns a stable `{ activeCell, selectedCell }` snapshot.                               |
| `getState()`                    | Returns the stable full state snapshot, including `editing`.                            |
| `beginEdit(cell)`               | Starts a session, sets active/selected, captures the initial value.                     |
| `updateDraft(sessionId, value)` | Updates the draft; no-op for identical values.                                          |
| `commitEdit(sessionId)`         | Validates, optionally orchestrates commit, closes on success.                           |
| `cancelEdit(sessionId)`         | Discards the draft and closes the session.                                              |

- Addresses are validated against the initial row/column model. An address with a missing
  row or column throws for selection/subscription; `beginEdit` returns `invalid-cell`.
- Duplicate row IDs or column IDs are rejected when the store is created.
- Repeating the same selection value is a no-op: no new snapshot, no version increment, no
  notification.
- Changing only active does not notify subscribers for the selected cell unless that cell is
  also affected.
- `clearSelection()` is a no-op when both fields are already `null`.
- Version starts at `0` and increments once per changed store transaction, including editing
  status/draft changes.
- Selection snapshots stay stable during editing-only updates.

Keyboard navigation is specified in [`keyboard-interaction.md`](keyboard-interaction.md).
It uses stable IDs from `getNavigationOrder()`, clamps at boundaries, and calls
`selectCell()` so active/selected stay synchronized in one transaction. Sorting and
filtering are not implemented; virtualization is only an adapter integration, not a Core
engine. Addresses are already independent of positions, so they remain stable as those
features arrive.

## Data and model changes

The core reads rows and columns supplied by the consumer. Two categories of change are
distinguished:

- **Order/visibility changes** — sorting, filtering, virtualization. These must not change
  a `CellAddress`. A filtered-out or virtualized-out cell remains logically identifed and
  can be restored when visible again. The adapter decides which cells to mount.
- **Removal changes** — a row or column ceases to exist. The store normalizes interaction
  state in one transaction and emits the relevant clear/cancel events.

External data changes during editing do not silently overwrite the draft. The session
keeps its initial and draft values. If the edited row or column is removed, the session is
cancelled.

## Ownership of non-core state

| State                                            | Owner                          |
| ------------------------------------------------ | ------------------------------ |
| Active, selected, editing session, draft         | Core                           |
| DOM focus, roving tabindex, focus-within         | Adapter                        |
| Hover, pressed, drag                             | Adapter                        |
| Scroll position and virtualization window        | Adapter                        |
| IME composition                                  | Adapter                        |
| Editor component instances and local caret state | Adapter/editor                 |
| Application data and commit result               | Consumer                       |
| Validation rules and error values                | Consumer, orchestrated by core |

## Deliberately excluded

- Formula state.
- Sorting/filtering state.
- Aggregation state.
- Hover and drag state.
- Column resizing, pinning, and visibility state.

These are not reserved fields. Add them only with a concrete requirement and a new
decision record.
