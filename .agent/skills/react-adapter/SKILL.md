---

name: react-adapter
description: >-
Rules for maintaining the public React adapter: the DataGrid wrapper, adapter-owned
public types, external-store hooks, granular cell subscriptions, custom editor slot,
focus/portal behavior, virtualization registration and pending focus, range/pointer
selection, browser keyboard normalization, IME handling, accessibility props, Strict Mode,
and React test conventions.
Use when changing packages/react, the playground's grid demos, or React-facing docs/tests.
---

# React adapter

This skill applies to `packages/react` and the React-facing parts of
`apps/playground`. Core remains framework- and DOM-free; all React/DOM integration lives
here.

## Read first

- `docs/architecture/react-adapter.md`
- `docs/architecture/editor-contract.md`
- `docs/architecture/keyboard-interaction.md`
- `docs/architecture/virtualization.md`
- `docs/architecture/accessibility.md`
- `docs/architecture/range-selection.md`
- `docs/architecture/clipboard.md`
- `docs/architecture/history.md`
- `docs/architecture/performance.md`
- `docs/architecture/event-flow.md`
- `docs/architecture/typescript-contracts.md`
- `docs/architecture/decisions/0009-react-adapter-boundary.md`
- `docs/architecture/decisions/0010-virtualization-integration.md`
- `docs/architecture/decisions/0011-accessibility-and-focus-model.md`
- `docs/architecture/decisions/0012-range-selection-model.md`
- `docs/architecture/decisions/0013-clipboard-and-batch-updates.md`
- `docs/architecture/decisions/0014-operation-history.md`
- `docs/architecture/decisions/0006-editor-layer-placement.md` (still open)

## Current phase guard

Phase 13 is v1.0.0-beta.1 release validation: the React adapter surface is frozen for release
verification and consumer checks. Do not add product features,
Vue/Svelte adapters, a built-in virtualization engine, a floating editor layer, a
disabled/read-only permission system, a fill handle, HTML/rich/Excel clipboard formats,
collaborative/persistent/time-travel history, or Phase 14+ work without an explicit request.
Do not add blanket memo/useMemo/useCallback or context rewrites without benchmark evidence.
The `DataGridEditor` slot is intentionally layer-neutral; the playground's per-cell slot is a
demonstration, not a final ADR-0006 decision.

## Boundary rules

1. **Never expose the private Core store in public types.** `DataGrid` is an adapter-owned
   wrapper. Public types live in `packages/react/src/types.ts`.
2. **No Core imports in public declarations.** Public signatures use adapter types. Build
   declarations with `dts: { bundle: true }` (API Extractor), then verify:
   `grep -R "@zealamic/data-grid-core" packages/react/dist --include='*.d.ts'`.
3. **Core bundled, React external.** Core is a devDependency; React/JSX runtimes are peer
   externals.
4. **One instance, no provider.** Applications create one grid outside React renders and
   pass it explicitly. Do not add a context/provider or per-render store creation.
5. **Headless.** No built-in table, editor library, popover system, or styling. The app owns
   markup, data, styles, and editor components.
6. **No second state store.** React integration subscribes to Core; it must not duplicate
   active/selected/editing state.

## Public surface

Public exports are intentionally small:

- `createDataGrid`
- `useDataGridState`, `useDataGridSelection`, `useDataGridEditing`
- `useDataGridCell`
- `useDataGridKeyboard`
- `DataGridEditor`
- adapter-owned types (`DataGrid`, `DataGridOptions`, `DataGridColumn`,
  `DataGridEditorProps`, results/sessions/errors, etc.)

Do not add a hook/component unless a concrete application need requires it. If the React API
becomes substantially more complex than Core, review the boundary rather than adding
wrappers.

## Subscriptions and Strict Mode

- Use `useSyncExternalStore` for Core subscriptions.
- Subscribe broadly only for truly broad state. Cell components use `subscribeCell` through
  `useDataGridCell`; unrelated cells must not rerender.
- Snapshots must be stable: cache derived objects and reuse them when values are unchanged.
  Never return a fresh object from `getSnapshot` on every call.
- Subscribe/unsubscribe callbacks and cell focus refs must be stable across renders.
- Cell refs unregister on unmount and identity changes by stable IDs, never array indices.
- Do not add effects that mutate sessions on unmount. Strict Mode must not duplicate stores,
  sessions, subscriptions, commit/cancel, or editor mounts.
- The instance lives outside React; React does not create or dispose it implicitly.

## Editor lifecycle and focus

- A column can carry an optional `editor` React component.
- `DataGridEditor` mounts only for the active editing cell. It first uses a cell
  subscription, then mounts the full editor child; do not make every cell slot subscribe to
  broad editing state.
- Editor props: value, session, row, column, error, `setValue`, `commit`, `cancel`,
  `registerFocusTarget`.
- Editors call `registerFocusTarget` for their primary control on mount. The adapter focuses
  it. For popovers/portals, the editor registers the popover control when focus moves there
  and the editor control when focus returns.
- Do not infer editor completion from blur, focus movement, or unmount. No commit-on-blur or
  commit-on-unmount. Editors explicitly call `commit`/`cancel`.
- Editor unmount must not mutate the session.
- Successful commit/cancel through editor actions restores focus to the edited cell when
  mounted. External session termination does not automatically restore focus.
- Focus lookup uses mounted cell registrations by stable ID; never `querySelector` or array
  positions.
- The adapter does not implement a focus trap, outside-click policy, or anchoring. The
  editor/application owns those concerns.
- ADR-0006 remains open; do not encode a per-cell-versus-floating decision into Core or the
  public editor contract.

## Accessibility and focus model

- Use **real DOM focus + roving tabIndex**, not `aria-activedescendant`.
  - active cell: `tabIndex=0`
  - other rendered cells: `-1`
  - grid container: `tabIndex=-1` programmatic fallback only
- `useDataGridContainer` returns `role="grid"`, optional counts, `tabIndex=-1`, and a ref that
  registers the container. Use it; do not invent counts.
- `getDataGridRowProps`/`getDataGridColumnHeaderProps` emit roles and optional one-based
  indices. The app supplies reliable positions only.
- Cell props include a stable `useId` ID, `role="gridcell"`, `aria-selected`, roving tabIndex,
  and the focus ref. Do not add `aria-activedescendant`.
- If a focused cell or editor unmounts, layout cleanup detects focus loss. Focus a duplicate
  immediately, or the registered container after focus falls to `document.body`; never steal
  a newer target. Preserve this fallback when editing focus logic.
- Editor `a11y`:
  - spread `a11y.editorProps` on the primary control;
  - spread `a11y.errorProps` on the editor-owned error element;
  - `aria-invalid` only for validation failures;
  - `aria-busy` while validating/committing;
  - `aria-describedby` points to the stable error ID only when an error exists.
- Labels, headers, descriptions, counts, positions, and error text remain app-owned.
- Do not emit `aria-disabled`/`aria-readonly` without a capability model.
- Tab/Shift+Tab remain grid navigation/commit keys and clamp; this is a documented tradeoff,
  not a standard Tab-exit model. Do not silently redesign it in an accessibility change.
- No new keyboard shortcuts without docs.

## Range selection

- Core stores `{ anchor, focus }` plus derived resolved bounds. Do not create an adapter range
  store or use indices as identity.
- `useDataGridRange` subscribes only to range changes; `useDataGridRangeSelection` owns
  pointer interaction.
- `useDataGridCell.selected` / `aria-selected` are true for `selectedCell` or range membership.
  The container emits `aria-multiselectable`.
- Shift+Arrow extends the range; normal arrows and Tab/Shift+Tab clear it through established
  navigation. Do not add new range shortcuts without docs.
- Pointer:
  - `selectionProps` provides `onPointerDown`; window move/up/cancel listeners exist only
    during a drag and are cleaned up on finish/unmount.
  - Resolve cells through registered cell elements/stable IDs, never indices or coordinates.
  - Skip interactive content and editing state.
  - Do not add a competing cell click selection that clears a drag.
  - No auto-scroll, unmounted virtualized drag selection, CSS, or overlay.
- Virtualized ranges are store-level; remounted cells derive membership.
- Accessibility: range extent/count narration remains app-owned; keyboard selection is the
  accessible path.

## Clipboard integration

- `useDataGridClipboard(grid, { onResult? })` returns `clipboardProps`
  (`onCopy`/`onCut`/`onPaste`). Do not add a second clipboard store.
- Use ClipboardEvent `clipboardData`; no async Clipboard API/permission dependency.
- Copy/cut write `text/plain` synchronously. Cut then applies the Core cut plan
  asynchronously; if the batch fails, source data remains and the clipboard payload is kept.
- Paste prefers the last structured internal payload when text matches; otherwise parse TSV.
- Skip editor-owned inputs/contenteditable/select/textbox targets and already-prevented events.
  Never interrupt an active editor.
- Prevent default only after writing a payload or accepting a paste plan. Missing/denied data,
  malformed/oversized payloads, and invalid targets do not prevent default.
- `validateCellChange`/`commitCellChanges` map to Core; the app owns row mutation/atomicity.
  Surface validation errors/status through `onResult`.
- No HTML/rich clipboard, styled UI, or clipboard announcements. No fill handle or
  persistent/collaborative history.

## Undo/redo integration

- `useDataGridHistory(grid)` returns `{ enabled, limit, canUndo, canRedo, undoDepth,
  redoDepth }` through `subscribeHistory`; do not rerender cells for history-only changes.
- `DataGridOptions.history` maps to Core `{ enabled, limit }`; default limit 100.
- Keyboard bridge handles Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, and Ctrl+Y only when the relevant stack
  is available and the event is not already prevented.
- Never intercept shortcuts from editor inputs/contenteditable/select/textbox targets; native
  text undo must remain functional. Do not interrupt an active Core editor session.
- Use the existing event-bubbling marker to avoid duplicate undo/redo.
- Prevent default only when the grid actually handles the shortcut. No automatic focus
  restoration, built-in buttons, styling, or history announcements.
- History application/conflict results are Core concerns; the app can display history state.

## Rendering performance

- `useDataGridCell` includes the internal per-cell data version in its snapshot cache. Data-only
  paste/cut/undo updates rerender only affected cells; draft-only notifications do not rerender
  the cell when active/selected/editing are unchanged.
- Keep subscriptions granular; do not add broad context/version providers for cell data.
- Benchmark commands: `pnpm bench:core`, `pnpm bench:react`.
- Browser operation timings include a two-frame floor; use render counts and initial-render
  timing as primary evidence.
- Soft budgets: single-cell update target >0, unrelated 0; no draft-only rerender; 51×2 range
  102 renders; 10k virtual initial <100 ms on the reference host.
- Do not add memoization or architectural rewrites without a measured regression.

## Virtualization integration

- The adapter does **not** own virtualization, measurement, window ranges, or scroll
  containers.
- `DataGridOptions.virtualization` is optional:
  - `scrollToCell({ cell, reason })` is called only for unmounted targets;
  - `focusTimeoutMs` defaults to 1000ms.
- Cell registration stays internal and stable-ID based. Use nested maps plus a `Set` per
  cell for duplicate mounts; prune disconnected elements; cleanup must be idempotent.
- Focus requests:
  - mounted target → focus immediately, no scroll call;
  - unmounted target → store one pending request, call `scrollToCell`, then focus when
    registration arrives;
  - only the latest request wins; check the target is still the current active cell;
  - timeout resolves false without changing Core state.
- Do not add a second active-cell state, a generic virtualizer abstraction, or a mandatory
  virtualization dependency.
- Editing:
  - cell unmount must not commit/cancel;
  - Core session/draft must survive;
  - remount gets the same session and calls `registerFocusTarget`;
  - stale editor callbacks are guarded by Core session IDs.
- Accessibility: app owns counts, row/column indices, headers, and any
  `aria-activedescendant` model. Adapter continues to supply gridcell/aria-selected/tabIndex.
- Mounted means available. There is no visibility callback; apps should avoid focusing
  irrelevant overscan or handle it themselves.

## Keyboard bridge

- `useDataGridKeyboard` is attached to the application grid container. It normalizes DOM
  events but does not reimplement command resolution.
- Pass `isComposing` from `nativeEvent.isComposing` plus the legacy `keyCode === 229`
  fallback.
- Determine printable-ness from a single key character (`Array.from(key).length === 1`) and
  exclude composition.
- Explicit editor ownership: an editor calls `preventDefault()` and/or
  `stopPropagation()`. The bridge captures `defaultPrevented` as `editorClaimsKey`; do not
  inspect DOM focus to infer ownership.
- `preventDefault()` only when the grid claims the key. While editing, printable keys and
  unclaimed arrows must reach the editor. Tab/Enter/Escape are grid-claimed when unowned.
- Prevent duplicate command execution from bubbling with a native-event marker.
- Focus after Core results: navigation target for moved, current cell for clamped/unavailable,
  edited cell for cancel, target/current for commit-completed. Do not steal focus on
  `commit-blocked`.
- Do not add composition listeners or claim full real-IME compatibility without browser/OS
  verification.
- The browser bridge must not inspect active elements, DOM focus, or portal parents.

## Accessibility

`useDataGridCell` provides `role="gridcell"`, `aria-selected`, roving `tabIndex`, and the
focus ref. The application owns:

- `role="grid"` / `role="row"` and labels,
- row/column counts and headers,
- editor labels and validation messaging,
- any extra ARIA (`aria-busy`, descriptions, relationships).

Do not hardcode application labels or render a table structure inside the adapter.

## Testing

React tests live beside source as `*.test.tsx`. Use a `// @vitest-environment jsdom` docblock
and Testing Library (`render`, `renderHook`, `fireEvent`, `waitFor`, `cleanup`). The shared
fixture is `src/test-utils.tsx`.

Required coverage when changing the adapter:

- hook state/selection/editing and stable snapshots,
- granular cell subscription isolation and ARIA props,
- focus registration, pending focus, timeouts, duplicate registrations, focus restoration,
  container fallback, stable IDs, ARIA prop composition, editor error relationships, range
  subscriptions/membership, and pointer cleanup,
- editor-only-active mounting, draft/commit/cancel/validation error, unmount safety,
- popover/portal focus without ending editing,
- keyboard normalization, printable transfer, editor-owned keys, preventDefault policy,
  bubbling deduplication, async commit focus, stable-ID focus,
- composition + legacy key-code guards,
- Strict Mode with no duplicate sessions/subscriptions/commit.
- virtualized windows: off-window navigation, scroll callback, focus after registration,
  rapid/stale requests, editing unmount/remount, draft persistence, stale editor callbacks.
- Playwright for real Chromium keyboard/focus/commit/cancel/validation. Do not claim real
  IME compatibility from jsdom alone.

Run:

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm build:playground
pnpm e2e
```

Install Chromium once with `pnpm exec playwright install chromium`.

## Build and consumer verification

- `packages/react/rslib.config.ts` externalizes `react`, `react/jsx-runtime`,
  `react/jsx-dev-runtime`; core is bundled.
- Public declarations are bundled to `dist/index.d.ts`. No internal module `.d.ts` or Core
  path should be published.
- Verify the JS imports React and contains the bundled Core.
- Verify a packed tarball in a temporary consumer without `@zealamic/data-grid-core`. A
  consumer install needs only React and the adapter.

## Anti-patterns

| Do not                                                  | Do instead                                      |
| ------------------------------------------------------- | ----------------------------------------------- |
| Return the raw Core store                               | Return the adapter-owned `DataGrid` wrapper     |
| Re-export Core types                                    | Define adapter-owned structural types           |
| Create the store in render/useState initializer         | Create once outside React                       |
| Add a context/provider by default                       | Pass the instance explicitly                    |
| Subscribe every cell to full state                      | Use `useDataGridCell` + `subscribeCell`         |
| Return fresh snapshot objects                           | Cache and reuse by value/version                |
| Commit/cancel on blur or unmount                        | Require explicit editor actions                 |
| Query activeElement to decide editor ownership          | Use explicit `preventDefault`/`stopPropagation` |
| Invent row/column counts or positions                   | Emit only app-supplied values                   |
| Add `aria-activedescendant` alongside real cell focus   | Keep roving real focus                          |
| Emit disabled/read-only ARIA without behavior           | Defer capability model                          |
| Let a focused cell unmount drop focus to body           | Use container/duplicate fallback                |
| Add an editor error without describedby                 | Use `a11y.errorProps`/`editorProps`             |
| Add a built-in virtualizer or mandatory virtual library | Use the optional scroll callback                |
| Use array positions for virtualized cell focus          | Register by stable `{ rowId, columnId }`        |
| Focus an older target after rapid navigation            | Latest request + active-cell check              |
| Commit/cancel when a virtualized cell unmounts          | Keep the Core session; remount editor           |
| Focus the active cell on every programmatic select      | Focus after keyboard/editor actions             |
| Render a built-in table/editor                          | Leave markup and editors to the app             |
| Claim full IME support from jsdom                       | Be explicit about browser/OS limitations        |
| Intercept copy/cut/paste inside editor inputs           | Let native editing behavior run                 |
| Use `navigator.clipboard` as the primary path           | Use ClipboardEvent data                         |
| Prevent default before the operation is handled         | Prevent only after payload/plan success         |
| Retain a second structured clipboard store              | Use the adapter hook cache                      |
| Intercept native undo inside editor inputs              | Skip editor-owned shortcut targets              |
| Add built-in undo/redo buttons/styling                  | Expose state; app owns UI                       |
| Add persistent/collaborative history                    | Defer beyond release prep                       |
| Memoize everything speculatively                        | Profile, then change only the measured hot path |
| Add a global data version for cell rerenders            | Use per-cell data versions                      |
| Start Vue/Svelte work                                   | Defer beyond release prep unless asked          |

## Related

- Core rules: `.agent/skills/core-development/SKILL.md`
- Testing rules: `.agent/skills/testing/SKILL.md`
- Root structure: `.agent/SKILL.md`
- React guide: `docs/architecture/react-adapter.md`
- ADR: `docs/architecture/decisions/0009-react-adapter-boundary.md`
