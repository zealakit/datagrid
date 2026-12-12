# AGENTS.md

This is the entry point for AI coding agents.

Read these before making changes:

1. [`.agent/SKILL.md`](https://github.com/zealakit/datagrid/blob/main/.agent/SKILL.md) — repository structure, naming, boundaries,
   verification.
2. [`.agent/skills/core-development/SKILL.md`](https://github.com/zealakit/datagrid/blob/main/.agent/skills/core-development/SKILL.md)
   — rules for implementing `packages/core`.
3. [`.agent/skills/react-adapter/SKILL.md`](https://github.com/zealakit/datagrid/blob/main/.agent/skills/react-adapter/SKILL.md)
   — React boundary, hooks, editor/focus, keyboard/IME, testing.
4. [`.agent/skills/testing/SKILL.md`](https://github.com/zealakit/datagrid/blob/main/.agent/skills/testing/SKILL.md) — required test
   coverage and placement.
5. [`docs/packages/core/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) — engine contract, invariants, and
   design decisions; [`docs/packages/react/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) — adapter guide.

> `.cursor` is a symlink to `.agent`. Edit `.agent/`, never `.cursor/`.

## Project in one paragraph

Zealakit Data Grid (`zealakit-datagrid`) is a pnpm workspace for a headless data grid. A private, framework-agnostic core
is bundled into framework adapters through a private, framework-free DOM layer. React, Vue, Svelte, and Vanilla
are public adapters (`1.0.0-beta.4`); `@zealakit/datagrid` Core is public (`1.0.0-beta.4`) while `@zealakit/datagrid-dom` remains private and vendored. Live demos ship in `examples/*`.

**Current phase: Phase 13 — v1.0.0-beta.4 release-candidate validation.** Identity, immutable store
snapshots, selection, editing, clipboard, history, row/column pipelines, virtualization, server data-source,
performance work, and the adapters are implemented and documented. This phase covers release-candidate validation,
external consumer verification, compatibility checks, final regression, and the release decision. It does not
add product features or publish packages. Rich/Excel-only clipboard formats, multi-range selection,
collaborative/persistent/time-travel history, a separate disabled-state ARIA capability model, a floating
editor layer, and Phase 14+ work are not implemented. Do not begin them without an explicit request.

## Non-negotiable conventions

- **Kebab-case** for all source files and folders, including `.tsx`.
- **PascalCase** React identifiers; **camelCase** hooks/functions.
- **TypeScript only** — no new `.js` / `.mjs` source. Scripts are `.ts`.
- **`type` aliases**, not `interface` (except ambient declaration merging).
- Use `import type` for type-only imports.
- Package entry points are `src/index.ts`. Tests live in `packages/<pkg>/tests/`: core `*.test.ts`,
  React `*.test.tsx` with the jsdom docblock, shared helpers in `tests/support/`.
- Core stays private, framework-agnostic, and DOM-free; adapters may depend on it.
- Core is organized by domain folders (`foundation`, `view`, `store`, `headers`, `sizing`, `selection`,
  `editing`, `history`, `clipboard`, `keyboard`, `grid`), each with an `index.ts`. Core exposes them as
  private subpaths (`@zealakit/datagrid/<domain>`); the React adapter imports core only through
  those. `pnpm check:domains` enforces the per-folder import direction in both packages.
- Keep React external in the React build.
- Public React declarations must not reference the private core. This is checked on the packed
  tarball (no `@zealakit/datagrid`/`-dom` specifier may remain) and on the api-extractor rollup
  (`pnpm api:check`).
- Use logical cell identity, never array indices, for persistent state.
## Package boundaries

| Package                           | Rule                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------- |
| `packages/core`                   | Private, framework-agnostic, DOM-free; built with tsc, vendored into the adapter tarball          |
| `packages/react`                  | Public ESM adapter; React peer/external; core + dom vendored at pack time                         |
| `packages/dom`                    | Private, framework-free runtime + types shared by adapters; built with tsc, vendored at pack time |
| `packages/vue`, `packages/svelte`, `packages/vanilla` | Public ESM adapters (`1.0.0-beta.4`); pass the shared conformance suite |

Core and dom are **devDependencies** of the React package, not runtime dependencies. At pack time
`scripts/vendor-private-packages.ts` copies their `dist` into `dist/vendor/{core,dom}` and rewrites
imports to relative paths. Dependency direction is adapter → dom → core; never the reverse.

## Architecture guardrails

### Layers

- `core → dom → {react, vue, svelte}`. `dom` holds the grid instance runtime (`createDataGrid`, focus manager,
  clipboard/fill/sizing methods, announcements), the framework-neutral public types, the shared keyboard bridge
  (`handleGridKeyDown`), the cell-state reader, `attachGridInteractions` (pointer/clipboard/keyboard wiring for
  Vue/Svelte/plain DOM) and the TanStack interop. It imports Core only. No adapter imports another adapter;
  `pnpm check:domains` enforces it.
- The public API snapshot of every adapter is the api-extractor rollup with `core` and `dom` inlined; it
  never mentions `dom` or `core`. A runtime function from `dom` that an adapter exports must still be wrapped
  in the adapter's own source file so the snapshot stays declaration-only and tree-shakeable.
- All adapters must pass `packages/dom/tests/conformance` (roving tabindex, arrow/Shift+Arrow focus + minimal
  re-renders, editor lifecycle across unmount, paste validation failure). Add a scenario there before adding
  adapter-specific behavior.
- TanStack Table: interop helper only (`fromTanStackTable(table).sync()`); pick one row model, never install the
  grid's row-model modules next to TanStack's.

### Core

- Cell identity is `{ rowId, columnId }`, sourced from stable `getRowId` and column IDs;
  duplicate row/column IDs are rejected.
- At most one active cell, one selected cell, one raw range, and one editing session.
- The store is per-instance, transactional, and provides per-cell subscriptions.
- `clearSelection()` resets active, selected, and range when not editing; setters also accept
  `null`. Selection/range changes throw while an editing session is active.
- Editing keeps `initialValue` and `draftValue` on the session; drafts never mutate rows.
- Value equality is `Object.is` (reference equality for objects, no deep cloning).
- Validation runs before the optional commit callback; change events are returned only on
  successful commit results.
- Async validation/commit results are guarded by session ID and draft revision.
- Keyboard input is normalized (`KeyboardInput`); Core has no DOM event, focus, or editor
  claim knowledge. Editor-claimed and composing input is ignored.
- Navigation uses `getNavigationOrder()` IDs, clamps at boundaries, and updates active and
  selected atomically via `selectCell()`.
- Tab/Enter commit before navigating and only navigate on committed/unchanged results;
  printable type-to-edit seeds the draft atomically via `beginEdit` options.
- Store updates are no-ops when values do not change, and re-entrant selection commands are
  deferred until the current notification pass completes. Range commands are not re-entrant.
- Range state is raw stable `{ anchor, focus }`; resolved bounds/directions are derived from
  navigation order. Range changes notify only observed cells whose membership changed.
- Listener errors are isolated per listener (`onListenerError` option); clipboard plans validate
  against `GridState.dataVersion` (selection-only changes never invalidate them) and are marked
  applied only after a successful commit.
- Capabilities and the editability resolver change at runtime through `setCapabilities` /
  `setCellEditabilityResolver` (kernel fields are read as `k.capabilities`, never destructured). The
  Prebuilt grid applies `features` that way and recreates the instance only for history or the
  batch-writer callbacks.
- Core throws `GridError` / `GridRangeError` with stable `DG####` codes; IDs live in `details`, not
  in messages. Feature modules use the restricted `ModuleKernel`; stage order is canonical.
- Cell range state is a bit-flag diff (membership, anchor, edges) over observed cells.
- Copied text is formula-guarded (`formulaGuard`; Prebuilt defaults to `prefix-quote`), clipboard
  copy/cut/paste are bounded by `maxCells`, and validators/commit handlers receive an abort signal.
  No grid component accepts `dangerouslySetInnerHTML`.
- Sorting, filtering, search, tree and pagination are modules over a row pipeline that owns the
  source rows and applies only the displayed rows to Core (one selection model). Stages are
  memoized by input identity, model version and the columns they read; the edited row is pinned
  until the edit ends. Module APIs live in `modules`; no feature code in `createGridStore`.
- Grouping injects synthetic group/footer rows with interned `GroupRowId`s and wraps columns for
  their values. Synthetic rows are never editable, skipped by paste/cut, and never passed to
  application row callbacks; read displayed values through `store.getCellValue`.
- Column layout (visibility, order, pinning, groups) is a column stage in the pipeline: Core sees only
  displayed columns, source columns stay with the host, and a move re-derives the view once without notifying cell
  subscribers (values are unchanged). Flex widths need `setContainerWidth`; drag uses temporary window listeners.
- Row features (`rows` module): checked-row selection is separate from the cell range (include/exclude
  sets, per-row subscriptions); pinned rows are a final `pin` stage; detail panels are not navigation rows;
  insert/delete/duplicate/move only call `commitRowChanges` and keep their own conflict-checked undo stack.
- Grouped writes (transaction, fill, replace, range edit) share one path in the `fill` domain: one commit, one
  history operation, validation like paste; the fill handle, HTML `<table>` clipboard (DOM-free parser) and tiling
  paste are implemented; Ctrl+D/R/F/H stay opt-in.
- Server rows (`data-source` domain): a DOM-free block cache owns loading, LRU eviction (never the active/
  editing row's block), abort-on-model-change and stale-response guards, and interned placeholder IDs
  `{kind:'placeholder', index}`. The React adapter feeds its row array to the one store via `updateView`;
  placeholders are navigable, never editable, copy empty. Writes are `commitEdit`/`commitCellChanges` wrappers
  with an optional optimistic overlay; history records only after the commit promise (the server) resolved.
- Serialization (`serialization` domain): CSV reuses the clipboard codec with a delimiter (RFC 4180 quoting,
  empty cell vs `""`, BOM optional); layout state is untrusted input validated by `sanitizeLayoutState` (never
  throws, caps sizes, drops `__proto__`-style keys, version-tagged). The adapter applies only differing sections, so
  restoring `getDataGridLayoutState()` is a no-op with zero notifications. Import goes through `pasteText`
  (validation, editability, one history operation); XLSX is the app's job via `getDataGridExportMatrix`.
- Clipboard data is tagged `{kind:'value'|'empty'}`; TSV is the only external format. Core owns
  planning/serialization but never system clipboard access or row mutation.
- Cut/paste use the narrow `commitCellChanges` batch callback; paste uses optional
  `validateCellChange`. Plans carry IDs/versions and reject stale/duplicate/in-flight work.
- Successful clipboard batches increment `version` and notify only changed cells; unchanged
  values are omitted. Cut clearing is not validated; do not simulate cut with edit sessions.
- Core has no DOM, focus, browser IME/clipboard listener, portal, pointer, or editor-component
  knowledge.

### React adapter

- The root `@zealakit/datagrid-react` entry exposes three layers over one instance:
  **Hooks & Functions** (`createDataGrid`, `useDataGrid*`, prop helpers), **Base Components**
  (`Grid*`, `DataGridEditor`; root `Grid` takes `instance`), and
  **Prebuilt Components** (`DataGrid`; managed `features`/aliases or external `instance`).
  Do not add required `/headless`, `/components`, or `/prebuilt` subpaths.
- Dependency direction: Core → Hooks & Functions; hooks → Base Components; Hooks/Base →
  Prebuilt Components. Hooks and Base must not import Prebuilt; implementation modules import
  direct modules, never the root barrel. Prebuilt may compose Base and call hooks, but must
  reuse the same instance/engine and must not duplicate state or interaction logic.
- `createDataGrid` returns an adapter-owned `DataGrid` wrapper around one private Core store;
  never re-export the Core store or Core types.
- Create one instance outside React renders; no provider/context and no store creation in
  render.
- Use `useSyncExternalStore`; broad state for broad consumers, `subscribeCell` for cell
  state. Do not rerender every cell for an unrelated update.
- Snapshots must be stable/cached; never return a fresh object from `getSnapshot`.
- `DataGridEditor` mounts only for the active editing cell. Editors explicitly call
  `registerFocusTarget`; commit/cancel are explicit. No commit-on-blur or commit-on-unmount;
  virtualized unmount/remount keeps the Core session and restores editor focus.
- Editor focus registration supports portals/popovers; the adapter does not implement a
  focus trap, outside-click policy, or anchoring.
- The keyboard bridge normalizes DOM events but leaves command resolution to Core. Use
  explicit `preventDefault`/`stopPropagation` for editor ownership; do not infer it from DOM
  focus. `preventDefault` only for grid-claimed keys.
- Composition uses `nativeEvent.isComposing` plus `keyCode === 229`; do not claim full real
  IME compatibility without browser/OS verification.
- Virtualization is optional. App-owned virtualizers use `scrollToCell({ cell, reason })` (called only
  for unmounted targets; `focusTimeoutMs` bounds waiting). The built-in, dependency-free
  `useDataGridVirtualizer` (Fenwick index over Core sizing) registers itself as that handler through
  the focus manager and is also used by Prebuilt `features.virtualization` (automatic above 1000 rows).
  Do not add a virtualizer dependency or a second active-cell/size store. Drag auto-scroll is opt-in
  via `useDataGridAutoScroll`.
- Cell registration is by stable `{ rowId, columnId }`, duplicate-safe, and cleans up stale
  elements. Pending focus is latest-request-wins and checks the current active cell.
- The public API snapshot is the api-extractor rollup at `packages/react/.api/index.d.ts`
  (`pnpm api:check`). It must contain no `@zealakit/datagrid` import/path.
- Accessibility is headless and composable: use `useDataGridContainer`,
  `getDataGridRowProps`, `getDataGridColumnHeaderProps`, and `useDataGridCell`; do not invent
  labels, counts, row/column positions, disabled states, or `aria-activedescendant`.
- The focus model is real focus + roving tabIndex. The container is `tabIndex=-1` fallback.
  Editor `a11y` provides `aria-invalid`/`aria-busy`/`aria-describedby`; labels/messages remain
  app-owned.
- Focused cells/editors must not drop focus to body on unmount; layout cleanup focuses a
  duplicate, or the registered container only after focus falls to body. Do not steal focus
  from a newer target.
- Tab/Shift+Tab remain grid navigation keys and clamp by default (documented tradeoff). The opt-in
  `keyboard.tabBehavior: "exit"` leaves Tab to the browser while not editing; Prebuilt keeps `navigate`.
  ArrowLeft/Right swap in RTL (`direction`, default `"auto"` from computed style) before Core sees them.
- Prebuilt user-facing text lives only in `components/prebuilt/messages` (`messages` prop, EN/vi/zh-CN
  packs). Hooks and Base never import it; the context-menu hook keeps English defaults overridable by
  `labels`.
- Editability/read-only capabilities (`aria-readonly`) are implemented; a separate disabled-state ARIA model is deferred.
- Range selection extends the existing selection snapshot with `{ anchor, focus }`; never add
  a second range store or use indices as identity. Resolve bounds against navigation order.
- Shift+Arrow extends a range; normal arrows and Tab/Shift+Tab clear it through existing
  navigation. Shift+Arrow while editing is a no-op. Clipboard uses browser events; do not add
  fill shortcuts.
- Range changes notify only observed cells whose membership changed. Range commands throw
  while editing and are not re-entrant during notification.
- Pointer selection uses one `onPointerDown` prop plus temporary window listeners only during
  a drag; clean up on up/cancel/unmount. Do not add a competing click selection path.
- Range extent/count announcements and clipboard/history feedback remain app-owned; no
  styled overlay/clipboard/history UI is provided.
- `useDataGridClipboard` handles browser ClipboardEvents and an adapter-local typed cache.
  Do not add a second clipboard store, use `navigator.clipboard` as the primary path, or
  intercept editor-owned copy/cut/paste. Prevent default only after handling.
- HTML `<table>` clipboard and the fill handle exist; no rich/Excel-only formats or multi-range selection.
- History stores only affected-cell previous/new values; no full-grid snapshots. Record one
  operation per successful edit/cut/paste and never record failed/no-op/cancelled work.
- Undo/redo apply inverse batches through `commitCellChanges`, move stacks only after success,
  and conflict-check current values before overwriting. They do not revalidate.
- History state is a separate Core snapshot/subscription, not `GridState`. Default limit 100,
  explicit clear, and no persistent/collaborative/time-travel history.
- Ctrl/Cmd+Z / Shift+Z / Ctrl+Y live in React; skip editor-owned targets and never interrupt
  native text undo.
- Performance changes require a reproducible benchmark. Never replace the store with a
  reactive framework or add blanket memoization speculatively.
- Affected-cell deduplication is linear and order-preserving; never use `Array.some` in
  notification hot paths. Per-cell data versions invalidate only data-changed cells.

## Open decisions

- Editor layer placement remains open (see the decision table in `docs/packages/core/overview.en-US.md`).
  `DataGridEditor` is layer-neutral; docs demos show one placement option.
- A first-release TanStack Table adapter remains deferred.

## Commands

```bash
pnpm install
pnpm dev
pnpm lint
pnpm lint:fix
pnpm format
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
pnpm build:docs
pnpm validate:package
pnpm validate:tree-shaking
pnpm check:domains
pnpm test:coverage
pnpm test:browser
pnpm api:check
pnpm size:check
pnpm compat --react 19 --typescript 5.9
pnpm bench
pnpm clean
```

`pnpm lint` / `pnpm lint:fix` run oxlint (`.oxlintrc.json`). `pnpm format` / `pnpm format:check`
run oxfmt (`.oxfmtrc.json`). A suppression needs a reason and the rule name:
`// oxlint-disable-next-line <rule> -- why`. Unused suppressions fail the lint.
`apps/**` is ignored by both tools until a separate docs formatting pass.

Install Playwright browsers once before browser tests/benchmarks: `pnpm exec playwright install chromium`
(`BROWSER=firefox|webkit pnpm test:browser` for the others). After an intended public type change run
`pnpm build && pnpm api:update`; after an intended size change run `pnpm size:update`.

## Before finishing

1. Run `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm check:domains`.
2. Run `pnpm build:docs` when docs demos or guides change.
3. Confirm the packed tarball contains `dist/vendor/core` and `dist/vendor/dom`, and no
   `@zealakit/datagrid`/`-dom` specifier (`pnpm validate:package`).
4. Confirm the api-extractor rollup (`.api/index.d.ts`) contains no private import and that
   `dist/index.js` imports React as an external.
5. Verify a packed React tarball can be consumed without installing the private Core or a
   virtualization package.
6. Verify accessibility relationships, focus fallback, range membership/notifications,
   pointer cleanup, and clipboard validation/events.
7. Verify range state survives virtualized mount cycles and does not rerender unrelated
   cells.
8. Verify clipboard TSV round-trips, cut captures before clearing, failed batches preserve
   source data, and Core contains no system clipboard/DOM access.
9. Verify edits/cut/paste create one history operation, failed/no-op operations record none,
   conflicts preserve history/data, and undo/redo stacks move only after success.
10. Run Core/browser benchmarks when changing hot paths; verify single-cell updates render no
    unrelated cells and draft-only notifications do not rerender cells.
11. Run `pnpm lint`, `pnpm validate:package`, and `pnpm validate:tree-shaking` when exports,
    imports, or build configuration change; inspect the release-readiness checklist.
12. Report files changed and verification results.

Engine details are in [`docs/packages/core/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md); the React guide is
[`docs/packages/react/overview.en-US.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md).
