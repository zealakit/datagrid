# Keyboard interaction

- **Status:** Phase 4 Core resolution, Phase 5 React bridge, Phase 6 virtualized focus, Phase 7 accessibility/focus polish, Phase 8 range extension, Phase 9 browser clipboard integration, and Phase 10 undo/redo shortcuts implemented
- **Decision record:** [`ADR-0008`](decisions/0008-keyboard-interaction-model.md)
- **Depends on:** [`state-model.md`](state-model.md), [`editing-lifecycle.md`](editing-lifecycle.md), [`store-and-subscriptions.md`](store-and-subscriptions.md)

## Principles

1. Core receives normalized keyboard input, never DOM events.
2. Core coordinates the existing store/edit APIs; it does not own a second navigation or
   editing state.
3. Navigation is based on stable row/column IDs and the order exposed by the store.
4. Keyboard commands are deterministic and return discriminated results.
5. Editor-owned keys and IME composition never trigger grid commands.
6. DOM translation, focus, composition listeners, and shortcut detection belong to adapters.

## Normalized input

```ts
type KeyboardInput = {
  readonly key: string; // 'ArrowUp' | 'Tab' | 'Enter' | 'Escape' | 'F2' | printable char
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
  readonly isPrintable: boolean;
  readonly isComposing: boolean;
  readonly editorClaimsKey: boolean;
};
```

The adapter is responsible for:

- normalizing key values,
- deciding whether the key is printable,
- tracking composition state,
- asking the active editor whether it claims the key,
- translating browser shortcuts before calling Core.

The React bridge uses `event.key`, modifier flags, `nativeEvent.isComposing` plus the
legacy `keyCode === 229` fallback, and `defaultPrevented` as the explicit editor claim.
It calls `preventDefault()` only when the grid will claim the key, and marks the native
event so bubbling cannot execute a command twice.

After a result, focus is requested through the adapter focus coordinator. Mounted targets
focus immediately; unmounted targets may call the application's `scrollToCell` callback and
wait for registration. Only the latest request that is still the current active cell may
focus. A timeout fails without changing Core state. If a focused cell or editor unmounts,
layout cleanup detects focus loss; a duplicate is focused, or the container is focused after
focus falls to `document.body`. A new focus target is not stolen.

Core never imports `KeyboardEvent`, DOM elements, or framework types.

## Resolution precedence

Input is processed in this order:

1. **Composition** — `isComposing` wins; no grid command and no type-to-edit.
2. **Editor ownership** — `editorClaimsKey` wins; no grid command.
3. **Modifiers** — Ctrl/Alt/Meta input is ignored by the grid.
4. **Supported key command** — Arrow/Tab/Enter/Escape/F2 or printable type-to-edit.

A higher-priority rule always produces `{ status: 'ignored', reason }` without touching
selection or editing state.

## Navigation order contract

`GridStore.getNavigationOrder()` returns a stable:

```ts
type GridNavigationOrder<TRowId, TColumnId> = {
  readonly rowIds: readonly TRowId[];
  readonly columnIds: readonly TColumnId[];
};
```

- The current implementation derives it from the model's initial row/column order.
- Navigation searches by ID using SameValueZero, never by position as persistent identity.
- Future sorting/filtering can replace the order behind this method without adding a second
  navigation store.
- `GridStore.selectCell(cell)` atomically sets active and selected.

## Commands

| Input               | Behavior                                                                 |
| ------------------- | ------------------------------------------------------------------------ |
| Arrow keys          | Navigate one row/column in that direction; collapse any range.           |
| Shift+Arrow         | Extend a range from the current focus; preserve the anchor.              |
| Tab                 | Navigate to the next column.                                             |
| Shift+Tab           | Navigate to the previous column.                                         |
| Enter               | Start editing when not editing; when editing, commit and then move down. |
| Shift+Enter         | Start editing when not editing; when editing, commit and then move up.   |
| Escape              | Cancel the active editing session; no-op without one.                    |
| F2                  | Start editing the active cell.                                           |
| Printable character | Start editing with that character as the entire initial draft.           |

### Boundaries

- Arrows and Shift+Arrow clamp at the edges: no movement, no range/state change.
- Tab/Shift+Tab clamp at the first/last column.
- If editing, Tab/Shift+Tab commit first and then navigate; at a boundary they commit and
  stay on the cell.
- Enter/Shift+Enter commit and then navigate; at a boundary they commit and stay.
- A clamped navigation is returned explicitly (`navigation.status === 'clamped'`).

### Arrows while editing

Arrows are not grid-navigation commands while an editing session is active:

- If the editor claims the key, Core returns `ignored` / `editor-owned`.
- If unclaimed, Core returns `noop` / `editing-active` and does not commit or move.

This prevents accidental navigation while an editor handles text.

### Clipboard shortcuts

The browser's platform clipboard shortcuts (`Cmd+C/X/V` on macOS, `Ctrl+C/X/V` elsewhere)
are ClipboardEvents handled by the React adapter, not Core keyboard commands. On macOS,
`Ctrl+C` does not trigger the browser copy event. The adapter ignores editor-owned targets and avoids preventDefault unless it writes
a payload or accepts a paste plan. Core remains independent of browser clipboard APIs. No new
Core keyboard command or shortcut is added in Phase 9.

### Undo/redo shortcuts

- Ctrl/Cmd+Z: undo.
- Ctrl/Cmd+Shift+Z: redo.
- Ctrl+Y: redo.
- The React keyboard bridge handles these only when history is available and the event is not
  already prevented.
- Editor inputs, textareas, selects, contenteditable regions, and textbox roles keep native
  text undo; the grid does not intercept it.
- Active Core editor sessions are not interrupted.
- No Core `KeyboardInput` command is added; Core history is invoked separately by the adapter.

### Range extension

- Shift+Arrow extends a range and moves active/selected/focus to the new focus end.
- The anchor is preserved; a single-cell range is valid.
- At a boundary, no range is created or changed; the result still reports the clamped
  navigation.
- While editing, Shift+Arrow remains a no-op owned by the editor.
- Normal arrows collapse the range through existing navigation/`selectCell` behavior.
- Tab/Shift+Tab keep their established navigation/commit behavior and clear the range.
- Ctrl/Alt/Meta combinations are ignored to avoid stealing application shortcuts.
- Unknown named keys are ignored as unsupported.
- Printable characters do not start editing while an edit session is active; the editor
  owns text input at that point.

## Editing and navigation coordination

Tab/Enter commit path:

1. Call the existing `commitEdit(sessionId)`.
2. If the result is `committed` or `unchanged`, perform navigation.
3. If the result is `validation-failed`, `commit-failed`, `invalid-session`,
   `superseded`, or `commit-in-progress`, do **not** navigate.
4. Preserve the existing commit result for the adapter/consumer.

Consequences:

- Validation failure keeps the session, draft, active cell, and selected cell.
- Async validation/commit delays navigation until the commit resolves.
- Duplicate Tab/Enter while a commit is pending returns `commit-in-progress` and does not
  navigate twice.
- No-op commit closes the session and still navigates.
- Commit failure leaves the draft and session available for retry.

## Printable character handoff

A printable character starts editing with a single atomic operation:

```ts
store.beginEdit(activeCell, { initialDraftValue: input.key });
```

- `initialValue` remains the original cell value.
- `draftValue` becomes exactly the typed character (replacement, not append).
- Session `revision` starts at `0`; no separate `updateDraft` call is made.
- The keyboard result includes `initialCharacter` and the session. The session's
  `draftValue` is authoritative. The adapter must not apply the character a second time.
- If the character equals the existing value, the draft still equals the original; a later
  commit follows normal no-op semantics.

Vietnamese/multi-code-unit characters are preserved as the exact `key` string.

## Editor key ownership

The adapter decides whether the active editor claims the key and passes
`editorClaimsKey: true`.

- Editor-owned input never triggers navigation, commit, cancel, F2, or type-to-edit.
- A claimed printable character does not start a second edit session.
- Ownership is explicit; Core never checks DOM focus or active elements.
- There is no plugin/event-bus registration.

## IME policy

- `isComposing: true` returns `ignored` / `composing` before any command is considered.
- Composition input does not type-to-edit.
- Composition input does not navigate or commit.
- After composition ends, the adapter may send the composed printable character; Core
  starts one edit with that exact character.
- Browser composition listeners and legacy key-code fallbacks remain adapter concerns.

## Result contract

```ts
type KeyboardResult<TRowId, TColumnId> =
  | { status: "ignored"; reason: "composing" | "editor-owned" | "modifier" | "unsupported" }
  | {
      status: "noop";
      reason:
        | "no-active-cell"
        | "editing-active"
        | "no-active-session"
        | "invalid-cell"
        | "commit-in-progress";
    }
  | { status: "navigated"; navigation: KeyboardNavigation }
  | { status: "range-extended"; range: ResolvedCellRange | null; navigation: KeyboardNavigation }
  | { status: "edit-started"; session: EditingSession; initialCharacter: string | null }
  | { status: "edit-cancelled"; sessionId: EditingSessionId; cell: CellAddress }
  | { status: "commit-completed"; commit: CommitResult; navigation: KeyboardNavigation }
  | { status: "commit-blocked"; commit: CommitResult };

type KeyboardNavigation =
  | { status: "moved"; from; to; direction }
  | { status: "clamped"; cell; direction }
  | { status: "unavailable"; cell; direction };
```

- `commit-blocked` includes the existing commit result and never navigates.
- `commit-completed` includes the existing commit result (committed or unchanged) and the
  navigation attempt.
- `navigated` is used when no commit was involved; its nested status reports moved,
  clamped, or unavailable.
- Navigation uses one store transaction per move. Shift+Arrow extension is one store
  transaction and returns `range-extended` with the resolved range (or `null` at a boundary
  when no range exists).

## Accessibility constraints

- The focus model is real focus + roving `tabIndex`; no `aria-activedescendant` model is
  added.
- The grid container is `tabIndex=-1`; only the active cell is a page tab stop.
- Tab/Shift+Tab remain grid navigation/commit keys and clamp at boundaries. Leaving the
  grid via Tab is not supported by this policy; applications must document this tradeoff and
  provide an explicit exit affordance. This is a known accessibility limitation.
- Browser shortcuts (Ctrl/Alt/Meta) remain unclaimed; editor-owned keys are respected.
- No new keyboard shortcut is introduced in Phase 8 beyond Shift+Arrow range extension.

## Out of scope

- Vue/Svelte DOM listeners and framework bridges.
- Full browser/OS IME compatibility guarantees.
- Focus restoration outside keyboard/editor actions.
- Home/End/PageUp/PageDown and other navigation keys.
- Fill handle and pointer auto-scroll.
- A built-in virtualization engine, sorting, filtering, and a TanStack adapter.
- Vue/Svelte editor integrations and a universal editor API.

## Testing

`packages/core/src/keyboard.test.ts` covers navigation, boundaries, Tab/Enter commit
coordination, async validation/commit, duplicate commits, editor claims, IME, printable
seeding, modifiers, stable identity, subscription isolation, and Shift+Arrow range
extension.

`packages/react/src/keyboard.test.tsx` covers DOM normalization, printable transfer,
editor-owned keys, composition/legacy IME guards, `preventDefault` policy, bubbling
deduplication, async commit focus, stable-ID focus, and Strict Mode.
`packages/react/src/focus-manager.test.ts` and `virtualized.test.tsx` cover virtualized
registration, pending focus, timeouts, rapid requests, off-window commit/navigation, focus
fallback, and editor remount. `a11y.test.tsx` covers ARIA/focus semantics and editor error
relationships. `e2e/playground.spec.ts` verifies real Chromium keyboard navigation, editing,
Tab commit, focus restoration, cancel, validation failure, off-window navigation, rapid
navigation, semantics, and editor remount. It does not claim full real-IME coverage.
