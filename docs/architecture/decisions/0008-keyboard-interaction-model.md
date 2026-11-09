# ADR-0008: Keyboard interaction model

- **Status:** Accepted; Core in Phase 4, React DOM bridge in Phase 5. Shift+Arrow clause superseded by ADR-0012 (Phase 8).
- **Date:** 2026-11-08
- **Related:** [`keyboard-interaction.md`](../keyboard-interaction.md), [`state-model.md`](../state-model.md), [`editing-lifecycle.md`](../editing-lifecycle.md)

## Context

The core had no keyboard decision engine. The Phase 1–3 architecture deliberately left
DOM keyboard handling to adapters, but did not define normalized keyboard input, navigation
boundaries, Enter behavior, arrows while editing, printable seeding, or editor ownership.
Those gaps were resolved with explicit product decisions before implementation.

## Decision

### Normalized input, not DOM events

Core accepts `KeyboardInput` with key, modifiers, printable/composition flags, and
`editorClaimsKey`. Adapters translate browser events and focus state into this shape. Core
never imports DOM or framework types. The Phase 5 React adapter normalizes `KeyboardEvent`,
legacy `keyCode === 229`, `isComposing`, and `defaultPrevented` editor claims, and applies
focus after results.

### Navigation order and selection

- Add `GridStore.getNavigationOrder()` returning cached stable `rowIds`/`columnIds`.
  Navigation searches by stable ID, never by position as identity.
- Add `GridStore.selectCell(cell)` to set active and selected atomically.
- Navigation does not add a second state store.

### Approved command behavior

- **Arrows:** navigate one row/column. Clamp at boundaries; no wrap.
- **Tab/Shift+Tab:** navigate next/previous column; while editing, commit first, then
  navigate only on `committed`/`unchanged`. At boundaries, commit and stay.
- **Enter/Shift+Enter:** start editing when not editing. While editing, commit then move
  down/up. At boundaries, commit and stay.
- **Escape:** cancel the active session; no-op otherwise; commit-in-progress is rejected.
- **F2:** start editing the active cell.
- **Printable:** start editing with the character as the entire draft (replace, not append),
  preserving the original as `initialValue`.
- **Arrows while editing:** ignored for grid navigation; editor-owned arrows are ignored by
  the grid, unclaimed arrows return `noop`/`editing-active`.
- **Modifiers:** Ctrl/Alt/Meta input is ignored; Shift is used for Tab/Shift+Tab/Enter and
  Shift+printable. Shift+Arrow was ignored in Phase 4; Phase 8 supersedes that clause with
  range extension (ADR-0012).

### Editor ownership and IME

- Adapter sets `editorClaimsKey`; editor-owned input produces `ignored`/`editor-owned`.
- `isComposing` produces `ignored`/`composing`; no type-to-edit or navigation.
- Printable type-to-edit is seeded atomically through
  `beginEdit(cell, { initialDraftValue })`; the result exposes `initialCharacter` as a
  handoff hint, and the session draft is authoritative.
- No event bus, plugin registry, or DOM focus inspection.

### Editing integration

Tab/Enter call the existing `commitEdit` and never duplicate lifecycle logic. Only
`committed`/`unchanged` results navigate. Validation/commit failures, invalid/superseded
sessions, and in-progress commits return `commit-blocked` and do not navigate. Async commits
are awaited.

## Consequences

### Positive

- Keyboard semantics are testable in Node with normalized input.
- Adapters retain responsibility for DOM/focus/IME event capture.
- Navigation uses stable IDs and can later follow a sorted/filtered order behind
  `getNavigationOrder`.
- Atomic selection and seeded edit start avoid intermediate inconsistent snapshots.
- IME and editor claims cannot accidentally trigger grid editing.

### Negative

- Home/End/Page keys and wrapping are not supported in Phase 4; Shift+Arrow is supported
  from Phase 8 (ADR-0012).
- `getNavigationOrder` currently reflects initial model order only; sorting/filtering must
  update it later.
- Adapters must correctly normalize keys, printable-ness, composition, and editor claims.
- Printable replacement semantics may not suit every editor; adapters can handle text
  after the session starts.

## Alternatives

- **Core reads DOM KeyboardEvent:** rejected; breaks framework/DOM independence.
- **Adapter owns all keyboard decisions:** rejected; would duplicate navigation/commit
  coordination across React/Vue/Svelte.
- **Wrap navigation by default:** rejected for Phase 4; clamp is predictable and preserves
  boundary state.
- **Commit/navigate on unclaimed arrows while editing:** rejected; implicit commit/cancel
  from an unclaimed arrow is surprising and risks data loss.
- **Append printable text:** rejected; spreadsheet-style replace is the agreed behavior.
- **Event bus/plugin key claims:** rejected; the adapter-provided boolean is sufficient.
