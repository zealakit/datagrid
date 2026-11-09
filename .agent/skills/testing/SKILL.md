---

name: testing
description: >-
Testing requirements for the data-grid monorepo: core unit tests, stable cell
identity under reorder/filter/virtualization, subscription isolation, editing
races, keyboard behavior, virtualized focus/editing, range selection, clipboard
serialization/planning, operation history, performance stress/benchmarks, and browser
focus/IME/range/clipboard/history/rendering coverage.
Use when adding or changing tests, repositories, stores, editing, or adapters.
---

# Testing

This skill covers test placement, required coverage, and what must not be tested before it
exists. Read `docs/architecture/overview.md` and the relevant architecture document first.

## Current phase guard

Phase 13 is v1.0.0-beta.1 release validation. The test surface is frozen except for release-blocking
fixes. Current core tests live in:

- `packages/core/src/identity.test.ts`
- `packages/core/src/store.test.ts`
- `packages/core/src/editing.test.ts`
- `packages/core/src/keyboard.test.ts`
- `packages/core/src/range.test.ts`
- `packages/core/src/clipboard.test.ts`
- `packages/core/src/history.test.ts`
- `packages/core/src/stress.test.ts`
- `packages/core/src/index.test.ts`

The React adapter tests live in:

- `packages/react/src/hooks.test.tsx`
- `packages/react/src/editor.test.tsx`
- `packages/react/src/keyboard.test.tsx`
- `packages/react/src/focus-manager.test.ts`
- `packages/react/src/virtualized.test.tsx`
- `packages/react/src/a11y.test.tsx`
- `packages/react/src/range.test.tsx`
- `packages/react/src/clipboard.test.tsx`
- `packages/react/src/history.test.tsx`

Core tests cover identity, selection, store transactions, subscription isolation, editing
sessions, draft equality, validation, async races, commit/cancel, keyboard navigation,
editing coordination, editor claims, IME policy, re-entrancy, disposal, and package exports.
React tests cover hooks, granular cell rerenders, editor lifecycle/focus/validation/portal
focus, keyboard normalization, preventDefault policy, composition guards, async commit focus,
Strict Mode, ARIA cell props, stable-ID registration, duplicate/stale elements, pending
focus, timeouts, virtualized navigation, container focus fallback, editor unmount/remount,
ARIA prop composition, editor invalid/busy/describedby relationships, stable IDs, range-only
subscriptions, range membership/rerender isolation, pointer drag/cleanup, virtualized range
state, browser clipboard events, typed internal paste, TSV external paste, validation, and
clipboard default/editor behavior, history-state subscriptions, undo/redo shortcuts, and
native editor undo. Benchmark and stress coverage lives in `benchmarks/`; do not add
Vue/Svelte tests until those adapters exist.

## Test layers

| Layer        | Tool                     | Environment  | Scope                                                        |
| ------------ | ------------------------ | ------------ | ------------------------------------------------------------ |
| Core unit    | Vitest                   | Node, no DOM | Identity, selection, store, subscriptions, editing, keyboard |
| Adapter unit | Vitest + Testing Library | jsdom        | Hooks/components, focus, editing, keyboard normalization     |
| Browser      | Playwright               | Chromium     | Real DOM keyboard, focus, commit/cancel, validation          |

Commands:

```bash
pnpm test
pnpm typecheck
pnpm e2e
```

Playwright needs Chromium installed once:

```bash
pnpm exec playwright install chromium
```

## Placement and naming

- Unit tests live beside the source: `packages/<package>/src/<module>.test.ts`.
- Use kebab-case and `.test.ts`; React component/hook tests use `.test.tsx`.
- React test files start with `// @vitest-environment jsdom`; core tests stay in Node.
- Shared React fixtures live in `packages/react/src/test-utils.tsx` and are excluded from
  the package build.
- Browser tests live in `e2e/<area>.spec.ts`.
- Keep core tests framework-free; no React/Vue/Svelte imports.
- Prefer behavior-level assertions over internal implementation details.

## Core unit testing requirements

### Cell identity (implemented)

Current tests cover:

- immutable address creation and inference,
- separately created addresses with the same IDs compare equal,
- different rows/columns compare unequal,
- `null` handling,
- `NaN`/`-0` SameValueZero edge cases,
- symbol IDs,
- object IDs by reference,
- duplicate row/column ID rejection at store creation,
- active/selected behavior independent of row positions.

### Store and subscriptions (implemented)

Subscription isolation is a correctness requirement. Current tests cover:

- initial state and version zero,
- active-only and selected-only updates,
- clearing individual fields with `null`,
- `clearSelection()` clearing both fields,
- repeated/no-op updates preserving state references and version,
- independent stores,
- stable state/selection snapshots and row/column references,
- invalid address rejection,
- object ID identity,
- state subscriber counts and payloads,
- unrelated cell subscriber isolation,
- multiple subscribers to one cell,
- per-transaction cell deduplication,
- no-op cell notification prevention,
- repeated distinct updates,
- idempotent unsubscribe,
- subscribers added during a transaction not receiving it,
- re-entrant commands deferred until after notification,
- disposal clearing listeners and rejecting further use,
- safe unsubscribe after disposal.

### Identity/store edge cases to preserve

- Addresses survive row reordering; never key state by array index.
- A filtered-out or virtualized-out cell can still be addressed; only row/column removal
  should invalidate it.
- Do not concatenate IDs into a string key.
- Duplicate IDs must fail at construction rather than silently collide.
- A no-op update must not change `version` or snapshots.
- A cell listener must not fire when only an unrelated cell's state changes.

### Editing lifecycle (implemented)

Current editing tests cover:

- session start, session ID uniqueness, initial/draft values, duplicate-session rejection,
  and invalid target cells;
- draft updates preserving initial value/application rows;
- identical draft updates producing no state/notification;
- invalid-session draft updates;
- object/reference value semantics and no deep cloning;
- `Object.is` edge cases (`NaN` no-op);
- successful commit and frozen `EditChange` payload;
- no-op commit closing the session without validation/commit orchestration;
- synchronous and asynchronous validation success/failure;
- thrown and rejected validators becoming validation failures;
- validation context shape, frozen context, and validation-before-commit order;
- commit failure preserving the draft and allowing retry;
- duplicate/concurrent commit results (`commit-in-progress`);
- stale validation after draft change (`superseded`);
- stale validation after cancel/new session (`invalid-session`);
- expired sessions after success/cancel;
- cancellation, repeated cancellation, cancel during validation, cancel during commit;
- selection changes rejected while editing;
- editing-cell subscriptions, unrelated-cell isolation, no-op suppression, unsubscribe;
- state status transitions and stable selection snapshots during editing-only updates;
- disposal ignoring pending validation/commit results.

Use controlled deferred promises for async validation/commit races, not timers.

### Keyboard engine (implemented)

Core tests use normalized `KeyboardInput`, never DOM events. Current coverage includes:

- arrow navigation and active/selected synchronization;
- Tab/Shift+Tab navigation and clamping;
- Enter edit-start and commit-down/up behavior;
- boundary clamping and unavailable navigation order;
- stable row/column ID navigation;
- F2 editing start and no duplicate session;
- Escape cancellation and no-session no-op;
- printable type-to-edit replacing the draft with the exact character once;
- printable while editing not starting a second session;
- editor-claimed keys ignored without state corruption;
- IME composition ignored and exact-character handoff after composition;
- Ctrl/Alt/Meta shortcuts ignored; unsupported named keys ignored;
- Shift+Arrow range extension, boundary no-op, and editing-active no-op;
- Tab/Enter commit success, no-op commit, sync/async validation failure, async commit
  success/failure, duplicate commit, commit failure, and commit-in-progress blocking
  navigation;
- arrows while editing (unclaimed no-op, claimed ignored) and Enter at a boundary;
- navigation/editing subscription isolation and no-op behavior;
- composition/editor-claim precedence.

Do not simulate DOM key events in Core tests. Browser translation, focus, IME listeners, and
editor UI belong in the React adapter tests.

## React adapter unit requirements

Use Testing Library + jsdom for component/hook behavior:

- broad state, selection, and editing hook updates;
- stable snapshots and no-op state changes;
- granular cell subscriptions: unrelated cells do not rerender;
- gridcell role, `aria-selected`, roving `tabIndex`, and focus refs;
- only the active editing cell mounts an editor;
- editor draft updates, commit, cancel, validation error, and focus restoration;
- editor unmount does not commit or cancel;
- portal/popover focus moves without ending editing;
- keyboard navigation, Tab/Shift+Tab, Enter/F2/Escape, printable seeding;
- editor-owned keys and `preventDefault` policy;
- bubbling deduplication;
- async commit delaying navigation/focus;
- composition and legacy `keyCode === 229` guards;
- Strict Mode: no duplicate stores, sessions, subscriptions, editors, or commits;
- cell registration: duplicate mounts, unregister/fallback, stale disconnected elements,
  idempotent cleanup, and repeated mount/unmount cycles;
- virtualized focus: mounted vs unmounted targets, scroll callback, focus after
  registration, timeout, active-cell guard, latest-request wins, and no state corruption;
- virtualized editing: session/draft survives unmount, no commit/cancel on unmount, same
  session on remount, editor refocus, and expired editor callbacks cannot mutate state;
- accessibility: grid/row/header roles and optional indices, stable cell IDs, container
  tabIndex/focus fallback, no `aria-activedescendant`, no unsupported disabled/read-only
  attrs, editor `aria-invalid`/`aria-busy`/`aria-describedby`, valid ID targets, and stable
  IDs across unrelated updates;
- range selection: single/multi-cell, forward/reverse/horizontal/vertical, anchor stability,
  extend/replace/collapse/clear, membership, invalid/no-op results, granular notifications,
  editing guards, Shift+Arrow, normal-arrow/Tab collapse, and range state across
  virtualized mount cycles;
- pointer: single click/drag, cleanup after up/cancel/unmount, interactive/editor exclusion,
  focus-follows-focus-end, and no listener leaks;
- clipboard serialization: tagged empty/value rows, trailing empty cells, quotes/tabs/
  newlines, ragged normalization, CRLF/trailing newline, malformed/unclosed quotes, bounds,
  and Unicode/Vietnamese text;
- copy/cut/paste: single/range copy, stable ordering, cut capture-before-clear, commit
  success/failure/partial failure, duplicate/in-flight control, target bounds/no target,
  empty/unchanged values, sync/async validation, stale plans, batch notification isolation,
  and editing-active guards;
- React clipboard: copy/cut/paste events, system text, internal typed payload preference,
  invalid/oversized TSV, missing/denied clipboard data, editor-owned targets, default
  prevention, validation failures, and app batch callbacks;
- history: one edit/cut/paste operation, no-op/failed/cancelled exclusion, undo/redo stack
  movement only after success, external conflicts, concurrent requests, limit/clear/disable,
  redo clearing, and history-only notifications;
- React history: canUndo/canRedo subscription, Ctrl/Cmd+Z, Shift+Z, Ctrl+Y, editor-native undo,
  no-history default behavior, and nested-handler deduplication;
- performance: large subscriber/range/paste/navigation stress; single-cell update must render
  target and zero unrelated cells; draft-only updates must not rerender cells; data-only
  clipboard/history updates must refresh affected cells.

React tests may use `fireEvent` for keyboard/IME normalization and `waitFor` for Core
async results. Keep focus assertions against `document.activeElement`; no jest-dom needed.

## Browser testing requirements

Playwright covers the playground in real Chromium:

- **Focus restoration:** commit and cancel return focus to the originating/active cell when
  appropriate; focus is not stolen if it moved elsewhere.
- **Roving focus:** one tab stop, arrow navigation moves logical and DOM focus together,
  including after an off-window target mounts.
- **Virtualization:** off-window navigation requests the target, focuses after mount, and
  rapid requests only focus the latest target. Coverage uses an app-owned window store; do
  not claim a measurement-based virtualization engine.
- **Virtualized editing:** changing the rendered window unmounts the editor but keeps the
  session; returning remounts with the draft and restores focus.
- **Range selection:** Shift+Arrow extension, normal-arrow collapse, pointer drag, and
  range/active accessibility state.
- **Clipboard:** synthetic ClipboardEvent copy/cut/paste with DataTransfer, external TSV,
  cut-then-paste, validation refusal, and app-owned data updates.
- **History:** edit undo/redo, redo clearing after a new operation, multi-cell paste undo, and
  history status in app UI.

Performance commands and results are separate from correctness CI:

```bash
pnpm bench:core
PLAYWRIGHT_BROWSERS_PATH="$PWD/.playwright-browsers" pnpm bench:react
```

Timing must not fail CI. Render-count/correctness invariants may. Browser timings include a
~30 ms two-frame floor; do not treat near-floor deltas as proof.

- **Editor keyboard ownership:** the demo editor owns Enter/Escape; Tab still reaches the
  grid commit/navigation path.
- **IME:** jsdom event-normalization is covered; real composition requires a browser/OS input
  method and must not be claimed from jsdom alone.
- **Portals/popovers:** portal focus is covered in React unit tests; a full focus trap and
  outside-click policy are adapter/application decisions not yet implemented.
- **Accessibility semantics:** grid/row/header roles, accessible names, active-cell attrs,
  editor label, invalid/describedby targets, no invalid references, `aria-multiselectable`,
  and range-wide `aria-selected`.
- **Multiple grids:** future coverage; current adapter instances are independent by design.

Use accessible queries (`getByRole`, `getByLabelText`) where possible. Add `data-testid`
only for status elements that have no semantic role.

## Test isolation and determinism

- No real timers for async editing races; use fake timers or controlled deferred promises.
- ARIA tests assert relationships/targets, not only the presence of attributes.
- Range tests use real mount/unmount and pointer events; do not mock the store or registry.
- Reset stores/instances between tests; never reuse module globals. React tests call
  `cleanup()` in `afterEach` and dispose explicitly created grids when practical.
- Do not depend on test execution order.
- Browser tests must not depend on a previously running dev server; Playwright config starts
  its own or reuses intentionally.
- Clean up editors, portals, listeners, and subscriptions in tests.

## What not to do

- Do not test unimplemented features.
- Do not snapshot large DOM trees or internal store objects without a clear reason.
- Do not assert implementation details such as private field names.
- Do not use `any` or cast away type errors in tests to make them pass.
- Do not put core tests in a DOM environment.
- Do not use browser tests to compensate for missing core unit tests.
- Do not add a second test runner. Testing Library and jsdom are the approved React test
  dependencies; Vitest and Playwright remain the runners.

## When adding a test suite

1. Place it beside the code (unit) or in `e2e/` (browser).
2. Keep it focused on one concern.
3. Add the failure/race case first for editing and subscription work.
4. React tests need the jsdom docblock, Testing Library cleanup, and focus assertions.
5. Run `pnpm test`, `pnpm typecheck`, and the relevant build.
6. For browser behavior, run `pnpm e2e` and report the browser used.

## Related

- `.agent/skills/core-development/SKILL.md`
- `.agent/skills/react-adapter/SKILL.md`
- `docs/architecture/react-adapter.md`
- `docs/architecture/virtualization.md`
- `docs/architecture/accessibility.md`
- `docs/architecture/range-selection.md`
- `docs/architecture/store-and-subscriptions.md`
- `docs/architecture/editing-lifecycle.md`
- `docs/architecture/event-flow.md`
