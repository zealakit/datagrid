# CLAUDE.md

@AGENTS.md

The imported instructions are authoritative. Read these before changing the repository:

- [`.agent/SKILL.md`](https://github.com/zealakit/datagrid/blob/main/.agent/SKILL.md) — structure, naming, package boundaries, verification.
- [`.agent/skills/core-development/SKILL.md`](https://github.com/zealakit/datagrid/blob/main/.agent/skills/core-development/SKILL.md) —
  framework-agnostic core rules.
- [`.agent/skills/react-adapter/SKILL.md`](https://github.com/zealakit/datagrid/blob/main/.agent/skills/react-adapter/SKILL.md) — React
  adapter boundary, subscriptions, editors/focus, keyboard/IME, testing.
- [`.agent/skills/testing/SKILL.md`](https://github.com/zealakit/datagrid/blob/main/.agent/skills/testing/SKILL.md) — test coverage and
  placement.
- [`docs/packages/core/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) — engine contract and invariants;
  [`docs/packages/react/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) — adapter guide and API.

## Current phase

Phase 13 is v1.0.0-beta.1 release-candidate validation. The package is versioned 1.0.0-beta.1 with a
generated changelog, built/validated from a packed tarball, and tested under React 19 and
React 18 plus TypeScript 7 and 5.9. Nothing is published. Public APIs, docs, examples,
package metadata, and validation commands are release-critical.

Rich/Excel-only clipboard formats, multi-range selection, collaborative/persistent/time-travel history,
a disabled/read-only capability system, publishing the Vue/Svelte adapters, a
floating editor layer, and Phase 14+ work are not implemented. Do not start them without an
explicit request. Editor layer placement and the TanStack Table adapter remain open decisions.

## Key reminders

- Kebab-case source files/folders, PascalCase React components, TypeScript only.
- Keep `@zealakit/datagrid` private, framework-agnostic, and DOM-free.
- Use `{ rowId, columnId }` identity; duplicate row/column IDs are rejected.
- Selection changes throw while editing; commit or cancel first.
- Edit drafts use `Object.is` equality and are never written into rows.
- Validation precedes commit; async results are guarded by session ID and revision.
- A successful commit returns an `EditChange`; there is no event bus.
- Keyboard input is normalized; editor-claimed and composing input is ignored.
- Navigation clamps at boundaries; Tab/Enter commit before navigating and never navigate on
  validation/commit failure.
- Printable type-to-edit seeds the draft once via `beginEdit` options.
- Cell subscriptions must not notify unrelated cells; no-op updates must not notify.
- React is a peer dependency and must stay external in the React adapter build.
- One root entry exposes Hooks & Functions, Base Components, and Prebuilt Components. Keep the
  dependency direction one-way (Core → hooks → Base → Prebuilt) and never import the root
  barrel from implementation modules; Prebuilt must reuse the same instance/engine.
- Public React declarations must not reference the private core; they are bundled into one
  `dist/index.d.ts`.
- Virtualization is optional and app-owned: use `scrollToCell` only for unmounted targets,
  register by stable IDs, and keep pending focus latest-request-wins with a timeout.
- A virtualized cell unmount must not commit/cancel; Core keeps the session and the remounted
  editor restores draft/focus.
- Use real focus + roving tabIndex; no `aria-activedescendant`. Container `tabIndex=-1` is a
  focus fallback only.
- Emit only app-supplied counts/positions; never invent labels, counts, or disabled states.
- Editor `a11y` associates validation errors via stable IDs; labels/messages remain app-owned.
- Tab remains a grid-navigation key by default; `tabBehavior: "exit"` is opt-in. Arrow keys swap in RTL.
  Prebuilt text comes only from `messages`; Hooks/Base ship no new strings. Touch/pen long-press
  starts a range; mouse behavior is unchanged.
- Range uses `{anchor, focus}` in the existing selection snapshot; resolve bounds from
  navigation order, never indices. Shift+Arrow extends; normal arrows/Tab clear.
- Range notifications are membership-only for observed cells; no second range store.
- Pointer drag uses temporary window listeners with cleanup; no competing click selection.
  Edge auto-scroll is opt-in (`useDataGridAutoScroll`, rAF, stops on up/cancel/blur/unmount).
- Server data: `createDataGrid({ dataSource })` (manual sorting/filtering modules send their models); placeholder
  rows are never editable; failed optimistic writes drop the overlay and record no history.
- Export/import/layout are headless helpers (`exportDataGridCsv`, `importDataGridCsv`, `getDataGridLayoutState`,
  `setDataGridLayoutState`); exported text is formula-guarded (`prefix-quote`) by default; no XLSX dependency.
- Clipboard Core owns tagged data/TSV/planning; React owns ClipboardEvents and the typed cache.
- Cut/paste use `commitCellChanges`; paste uses optional `validateCellChange`. Never mutate
  rows in Core or simulate cut with per-cell edit sessions.
- Clipboard plans carry IDs/versions; reject stale/duplicate/in-flight work. Successful
  batches bump `version` and notify changed cells only. Cut clearing is not validated.
- Do not intercept editor-owned copy/cut/paste. HTML `<table>` clipboard and the fill handle exist; rich/Excel-only formats do not.
- History is operation-based: stable cell IDs + previous/new values only, never full-grid
  snapshots. One successful edit/cut/paste is one operation; failed/no-op/cancelled work is
  never recorded.
- Undo/redo use `commitCellChanges`, move stacks only after success, and conflict-check current
  values before overwriting. They do not revalidate. History state is separate from GridState.
- Ctrl/Cmd+Z, Shift+Z, and Ctrl+Y are adapter shortcuts; skip editor inputs and never interrupt
  native text undo. No persistent/collaborative/time-travel history.
- Measure before optimizing. Core benchmark: `pnpm bench:core`; browser: `pnpm bench:react`.
- No blanket memoization or reactive-framework rewrite. Affected-cell dedupe is linear;
  per-cell data versions drive data-only rerenders; timing is not a CI gate.
- React adapter stores must be created once outside React; no provider/context by default.
- React cell state uses `subscribeCell`; do not rerender every cell for unrelated updates.
- Editor completion is explicit: no commit on blur or unmount. Editors call
  `registerFocusTarget`; portals/popovers use the same registration.
- Editor key ownership is explicit (`preventDefault`/`stopPropagation`), not inferred from
  DOM focus. IME uses `isComposing` + legacy `keyCode === 229`.
- Verify with `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm check:domains`, `pnpm build:docs`,
  and `pnpm validate:package` when runtime UI or docs demos change. Verify no virtualization
  dependency was added and accessibility/focus-fallback, range/pointer, clipboard, history,
  and performance render invariants pass. Run benchmarks when hot paths change.
