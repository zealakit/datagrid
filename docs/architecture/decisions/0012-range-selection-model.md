# ADR-0012: Range selection model and Shift+Arrow

- **Status:** Accepted; implemented in Phase 8
- **Date:** 2026-11-08
- **Related:** [`range-selection.md`](../range-selection.md), [`state-model.md`](../state-model.md), [`keyboard-interaction.md`](../keyboard-interaction.md), [`ADR-0008`](0008-keyboard-interaction-model.md)

## Context

The store had one active cell and one selected cell. Phase 8 required spreadsheet-like range
selection using stable identities without a second selection store. Existing ADR-0008
explicitly ignored Shift+Arrow because range selection was out of scope. That accepted
decision had to change for this phase.

The established Tab/Shift+Tab navigation and commit semantics were not part of the range
request; changing them would break existing keyboard behavior and ADRs.

## Decision

### Range state in the existing selection snapshot

Add a raw `{ anchor, focus }` range to `GridState` and `GridSelectionState`:

- the existing store remains the only selection store;
- boundaries are resolved against navigation order as stable row/column IDs;
- direction is derived (`forward`/`backward`/`none`) and not separately stored;
- `selectedCell` remains the focus/single-cell selection for compatibility;
- active cell moves with focus during range operations and is independent of the preserved
  anchor;
- a single-cell range is valid.

### Operations

Add `setRange`, `extendRange`, `replaceRange`, `collapseRange`, `clearRange`,
`isCellInRange`, `getRange`, and `subscribeRange`.

- Invalid endpoints return `invalid-cell` and do not mutate state.
- No-op operations do not notify.
- `collapseRange` collapses to the active/focus cell and selects it.
- `clearRange` removes the range, keeps active, and clears `selectedCell`.
- Range mutations throw while editing, consistent with existing selection mutation rules.
- Single-cell selection/editing operations clear the range.
- Range commands are not re-entrant during notification (results would otherwise be
  ambiguous).

### Notification strategy

- Range changes increment `version` and notify state subscribers once.
- `subscribeRange` notifies only when the raw range changes.
- Cell subscribers are notified only for observed cells whose range membership changed.
- No second navigation or range state store.

### Keyboard

Shift+Arrow extends a range. This supersedes the Shift+Arrow clause of ADR-0008.

- Active/selected/focus move to the new focus end; anchor stays fixed.
- At a boundary, no range is created or changed.
- While editing, Shift+Arrow remains a no-op owned by the editor.
- Normal Arrow collapses the range through existing navigation/selectCell behavior.
- Tab/Shift+Tab, Enter, F2, Escape, printable input, and modifier policy are unchanged;
  Tab/Shift+Tab clear the range because they use existing `selectCell` navigation.
- A moved/clamped Shift+Arrow returns a new `range-extended` keyboard result.

### React adapter

- `useDataGridRange` subscribes only to range changes and returns the resolved range.
- `useDataGridCell.selected` now means selected by `selectedCell` or by range membership;
  `aria-selected` follows it.
- `useDataGridRangeSelection` provides `onPointerDown`; temporary window move/up/cancel
  listeners exist only during a drag and are cleaned up on completion/unmount.
- Pointer targets resolve through registered cell elements/stable identity; interactive
  content is excluded; pointer selection is disabled while editing.
- No click selection is added by the hook; apps must not attach a competing cell click that
  clears the range.
- No CSS or overlay is supplied.

### Accessibility

- `aria-multiselectable="true"` on the grid container.
- All in-range cells expose `aria-selected="true"`.
- Active/focus remains the real focused cell with roving tabIndex; no `aria-activedescendant`.
- Range extent/screen-reader announcements remain app-owned.

## Consequences

### Positive

- No second selection store or duplicated identity.
- Stable IDs and navigation order define boundaries.
- Range subscribers and cell subscribers stay granular.
- Existing single-cell APIs remain compatible; range is additive.
- Keyboard range selection is predictable and testable.
- Pointer integration is small, library-independent, and cleans up listeners.

### Negative

- Active moves with focus, so the range anchor and active cell can differ.
- Tab/Shift+Tab still clear the range and do not extend it.
- No dynamic model add/remove API to exercise endpoint pruning yet.
- Pointer drag does not auto-scroll or select unmounted virtualized cells.
- No screen-reader range-extent announcement.
- Range commands throw during notification (deliberate).

## Alternatives

- **Separate range store:** rejected; duplicates selection and risks inconsistency.
- **Store resolved row/column arrays:** rejected; redundant derived state and unbounded memory.
- **Anchor as active cell:** rejected; active should remain the focus/navigation cursor.
- **Shift+Tab extends range:** rejected for Phase 8; conflicts with established Tab/commit
  behavior. Documented as unchanged.
- **Only keyboard range, no pointer:** rejected; Phase 8 requires basic pointer selection.
- **Global pointer listeners for the whole interaction lifetime:** rejected; listeners exist
  only during a drag and are cleaned up.
- **Pointer capture:** rejected because captured move events target the container, obscuring
  cell identity; temporary window listeners preserve real targets.
- **aria-activedescendant:** rejected; Phase 7 focus model remains.

## Open issues

- Model update/endpoint pruning when row/column updates exist.
- Navigation-order change/revalidation.
- Pointer auto-scroll under virtualization.
- Range extent screen-reader announcements.
- Copy/paste is intentionally out of scope for Phase 8.
