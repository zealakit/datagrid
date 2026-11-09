# Range selection

- **Status:** Phase 8 implemented
- **Decision record:** [`ADR-0012`](decisions/0012-range-selection-model.md)
- **Related:** [`state-model.md`](state-model.md), [`store-and-subscriptions.md`](store-and-subscriptions.md), [`keyboard-interaction.md`](keyboard-interaction.md), [`react-adapter.md`](react-adapter.md), [`accessibility.md`](accessibility.md)

## Model

A range is stored as two stable cell addresses:

```ts
type CellRange<TRowId, TColumnId> = {
  readonly anchor: CellAddress<TRowId, TColumnId>;
  readonly focus: CellAddress<TRowId, TColumnId>;
};
```

The store extends the existing selection snapshot with this raw range. There is no second
selection store. `anchor` stays fixed while `focus` moves; active and selected cells are the
focus end during range operations.

A resolved range is derived against the current navigation order:

```ts
type ResolvedCellRange<TRowId, TColumnId> = {
  readonly anchor: CellAddress<TRowId, TColumnId>;
  readonly focus: CellAddress<TRowId, TColumnId>;
  readonly rowStart: TRowId;
  readonly rowEnd: TRowId;
  readonly columnStart: TColumnId;
  readonly columnEnd: TColumnId;
  readonly rowDirection: "forward" | "backward" | "none";
  readonly columnDirection: "forward" | "backward" | "none";
};
```

- Boundaries are stable IDs sorted by navigation order, not array positions.
- Direction describes focus relative to anchor on each axis.
- A single-cell range has equal anchor/focus and `none` directions.
- Membership is a rectangular range over the current row/column order. It does not assume a
  dense matrix or synthesize missing rows/columns.
- Active cell is independent of the anchor; it is the focus end during range operations.
- `selectedCell` remains the single-cell/focus selection for compatibility; cells are selected
  when they are `selectedCell` or inside `range`.

## Store operations

```ts
setRange(anchor, focus); // set/replace a range
extendRange(focus); // preserve anchor, move focus + active/selected
replaceRange(range); // replace with another range
collapseRange(); // range -> active/focus cell
clearRange(); // remove range, keep active, clear selectedCell
isCellInRange(cell); // O(1) membership query
getRange(); // resolved range or null
subscribeRange(listener); // range-only notification channel
```

Behavior:

- Invalid anchor/focus returns `{ status: 'invalid-cell', cell }` and leaves state unchanged.
- Identical range/active/selected updates return `unchanged` without notifying.
- `extendRange` without a range uses the active (or selected) cell as the anchor; with no
  anchor it returns `no-anchor`.
- `collapseRange` keeps the active/focus cell and selects it.
- `clearRange` keeps the active cell but clears `selectedCell`; this distinguishes it from
  collapse.
- `setRange`, `extendRange`, `replaceRange`, `collapseRange`, and `clearRange` throw while
  editing, consistent with existing selection mutations.
- Range commands are not re-entrant during store notification; they throw rather than return
  an ambiguous deferred result.
- `selectCell`, `setActiveCell`, `setSelectedCell`, `clearSelection`, and `beginEdit` clear
  the range.
- Range changes increment the store version once and notify state subscribers once.
- Range subscriber notifications occur only when the raw range changes.
- Cell subscribers are notified only for observed cells whose membership actually changes.
  Unrelated cells are not notified.

No model-update API exists as of Phase 9. If rows/columns are added/removed later, the store
must clear or revalidate range endpoints in that model-update transaction. Until then,
invalid endpoints are rejected at set time, and querying unknown cells returns `false`.

## Keyboard integration

Shift+Arrow is the only new keyboard behavior:

| Input              | Behavior                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| Arrow              | Existing navigation; collapses/clears the range.                                                  |
| Shift+Arrow        | Extends from the current focus; preserves the anchor. At a boundary, no range is created/changed. |
| Tab                | Existing next-column navigation; clears the range.                                                |
| Shift+Tab          | Existing previous-column navigation; clears the range.                                            |
| Enter/F2/printable | Existing editing behavior; starting an edit clears the range.                                     |
| Escape             | Existing editing cancellation; no range command.                                                  |

- Shift+Arrow while editing is a no-op (`editing-active`); the editor owns text keys.
- Ctrl/Alt/Meta still suppress commands.
- A moved Shift+Arrow returns `range-extended` with the resolved range and navigation. A
  clamped Shift+Arrow returns `range-extended` with the current (possibly null) range.
- Active and selected cells move with the focus end; the anchor remains fixed.
- Normal navigation after a range uses the existing `selectCell` path, so the range collapses.

## React adapter

```tsx
const range = useDataGridRange(grid); // resolved range | null, range-only subscription

const { selectionProps } = useDataGridRangeSelection(grid);
<div {...gridProps} {...selectionProps} onKeyDown={onKeyDown}>
  ...
</div>;
```

- `useDataGridRange` subscribes through `subscribeRange` and does not rerender for
  active-only/editing changes.
- `useDataGridCell` continues to expose `selected`; it now means selected by `selectedCell`
  or membership in the range. `aria-selected` follows it.
- `useDataGridRangeSelection` returns only `onPointerDown`; a window-level move/up/cancel
  listener exists only during an active drag and is removed on completion or unmount.
- Cell elements carry an internal stable-ID data attribute used to resolve pointer targets
  through the registered focus manager. No indices are used.
- Pointer-down starts a single-cell range; move extends; up/cancel finishes. Interactive
  content (`input`, `textarea`, `select`, `button`, `a`, contenteditable, textbox/button roles)
  is ignored, and pointer selection is disabled while editing.
- Pointer selection focuses the range focus cell. This is adapter behavior, not selection
  state.
- The adapter adds no click selection handler; applications should not attach a competing
  cell click that calls `selectCell`, or it will clear a drag range.
- Pointer dragging does not auto-scroll or select virtualized cells that are not mounted.
- No CSS, class names, colors, or overlay are supplied. The app renders selection from
  `selected`, range state, and its own styles.

## Accessibility

- The container emits `aria-multiselectable="true"`.
- Every in-range cell (and the single selected cell) has `aria-selected="true"`.
- The active/focus cell remains the roving `tabIndex=0` focus target; other cells are `-1`.
- Shift+Arrow extension keeps focus on the moving focus end and the anchor fixed; the app can
  expose anchor/focus/range bounds in its own live status.
- The adapter does not announce the range extent or selection count to screen readers.
  Applications should provide a status region/description if that context is needed.
- The Phase 7 focus model (real focus + roving tabIndex, no `aria-activedescendant`) is
  unchanged.
- Pointer selection is supplementary; keyboard range selection remains the accessible path.

## Rendering contract

Applications can render:

- selected cells via `useDataGridCell(...).selected` / `cellProps['aria-selected']`;
- active cell via `active` / `tabIndex`;
- range bounds, anchor, focus, and directions via `useDataGridRange(grid)` or
  `grid.getRange()`;
- selection status in application-owned UI.

Clipboard copy/cut/paste and history consume stable cell identities without exposing internal
DOM or store details (see [`clipboard.md`](clipboard.md) and [`history.md`](history.md)).

## Tests

- `packages/core/src/range.test.ts`: range model, forward/reverse axes, stable anchor,
  extension, replace, collapse/clear, invalid/no-op results, membership, notifications,
  editing rejection, and keyboard collapse.
- `packages/core/src/keyboard.test.ts`: Shift+Arrow extension, boundary behavior, editing
  no-op, and existing Tab/Enter/navigation behavior.
- `packages/react/src/range.test.tsx`: range-only subscriptions, range cell membership,
  unrelated-cell rerender isolation, pointer drag, pointer cleanup, editor pointer exclusion,
  and multi-select ARIA.
- `packages/react/src/virtualized.test.tsx`: range state/membership across window
  unmount/remount.
- `e2e/playground.spec.ts`: Shift+Arrow range, normal-arrow collapse, pointer drag, and
  active/selected accessibility state.

## Limitations

- No dynamic model add/remove API, so range endpoint pruning on later model changes is not
  exercised yet.
- No sorting/filtering/navigation-order mutation.
- No pointer auto-scroll or virtualized-out drag selection.
- No fill handle or styled overlay; clipboard/history are documented separately.
- No screen-reader range-extent announcement; app-owned status is recommended.
- Tab/Shift+Tab retain the established Phase 4 navigation policy rather than standard Tab
  exit semantics.
- Range commands are not re-entrant during notification.
