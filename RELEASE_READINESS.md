# Release readiness — Zealakit Data Grid v1.0.0

- **Prepared:** 2026-11-10
- **Package:** `@zealakit/datagrid-react@1.0.0`
- **Private packages:** `@zealakit/datagrid-core`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`
- **Status:** **READY WITH KNOWN LIMITATIONS**
- **Published:** No. This audit does not publish, tag, or deploy.

## Release summary

The React adapter and bundled Core passed the local release gates: typecheck, 580 unit/integration
tests across 41 files, 52 Chromium E2E tests, build, playground build, package validation,
external tarball installation, TypeScript consumption, and SSR rendering with React 18.3.1 and
React 19.3.1.

No release-blocking product defect is open. The remaining gates are external release-process
actions (a GitHub-hosted CI run and maintainer publish authorization) and the manual
screen-reader/hydration checks listed under Known limitations.

The release cycle fixed release blockers and added the requested configurable cell activation
mode before the final audit:

- Repaired five malformed Changesets frontmatter files that made `changeset status` fail.
- Excluded `.changeset/` from Biome so the formatter cannot rewrite Changeset frontmatter.
- Applied the pending Changesets: version `1.0.0` and a generated changelog.
- Added an SSR-safe `useIsomorphicLayoutEffect`; React 18 SSR no longer emits the
  `useLayoutEffect` warning.
- Updated release scripts, README install/version/status text, package metadata, and this report.
- Added a row/column sizing guide and audited the complete public surface.
- Added configurable `cellActivationMode` (`"single-click"` default, `"double-click"` opt-in)
  without changing Core, editing, or keyboard semantics.
- Added a headless, extensible right-click context menu with Copy, Paste, Cut, Clear contents,
  Select all, custom actions, capability-aware availability, and browser clipboard integration.

No Core behavior, public component architecture, or v2 feature was added.

## Public API inventory

All public entries are re-exported by `packages/react/src/index.ts` and bundled into
`dist/index.d.ts`; no public declaration imports `@zealakit/datagrid-core`.

### Instance and composition

- `createDataGrid` → adapter-owned `DataGrid`; `DataGridOptions.cellActivationMode`.
- State/subscriptions: `getState`, `subscribe`, `subscribeCell`, `getCapabilities`,
  `getCellActivationMode`, `isCellEditable`; `cellActivationMode` is configured at creation.
- View: `rows`, `columns`, `updateView`, `getView`, `subscribeView`.
- Selection/range: `selectCell` (accepts `null`), `getRange`, `setRange`, `extendRange`,
  `replaceRange`, `collapseRange`, `clearRange`, `isCellInRange`, `selectRow`, `selectRows`,
  `selectColumn`, `selectColumns`, `selectAll`, `isRowSelected`, `isColumnSelected`,
  `isAllSelected`, `subscribeRowSelection`, `subscribeColumnSelection`.
- Editing: `beginEdit`, `updateDraft`, `commitEdit`, `cancelEdit`.
- Clipboard: `copySelection`, `cutSelection`, `pasteText`, `clearSelectedCells`.
- History: `undo`, `redo`, `clearHistory`; current history state is exposed by
  `useDataGridHistory`.
- Sizing: `getSizingState`, `getColumnWidth`, `getRowHeight`, `getColumnSize`, `getRowSize`,
  `startColumnResize`, `updateColumnResize`, `commitColumnResize`, `cancelColumnResize`,
  `startRowResize`, `updateRowResize`, `commitRowResize`, `cancelRowResize`, `setColumnWidth`,
  `setRowHeight`, `resetColumnWidth`, `resetRowHeight`, `subscribeSizing`,
  `subscribeColumnSize`, `subscribeRowSize`.
- Headers/accessibility: `getHeaderConfig`, `getRowHeaderLabel`, `getColumnHeaderLabel`.
- Lifecycle: `dispose`.

### Hooks

- State: `useDataGridState`, `useDataGridSelection`, `useDataGridEditing`, `useDataGridCell`,
  `useDataGridRange`, `useDataGridView`.
- Interaction: `useDataGridKeyboard`, `useDataGridRangeSelection`, `useDataGridClipboard`,
  `useDataGridHistory`.
- Sizing: `useDataGridSizing`, `useDataGridColumnSize`, `useDataGridRowSize`,
  `useDataGridColumnResize`, `useDataGridRowResize`, `useDataGridResizeSession`.
- Accessibility/layout: `useDataGridAnnouncements`, `useDataGridFrozenLayout`.
- Auto-fit: `DataGridAutoFitMeasurementContext`, `DataGridAutoFitOptions`; configured through
  `sizing.autoFit` and applied by the existing sizing commands.
- Context menu: `useDataGridContextMenu` (state, actions, execute, close, native context-menu
  props); `DataGridContextMenuState`, `DataGridContextMenuAction`,
  `DataGridContextMenuActionContext`, `DataGridContextMenuActionResult`,
  `DataGridContextMenuOptions`, `DataGridContextMenuResult`.
- Headers/container: `useDataGridContainer`, `useDataGridColumnHeader`,
  `useDataGridRowHeader`, `useDataGridCornerHeader`, `useDataGridHeaderConfig`.

### Functions and components

- `getDataGridColumnHeaderProps`, `getDataGridRowProps`, `getDataGridColumnLabel`.
- Components: `Grid`, `GridBody`, `GridCell`, `GridColumnHeader`, `GridCornerHeader`,
  `GridEditor`, `GridHeader`, `GridHeaderRow`, `GridRow`, `GridRowHeader`,
  `GridSelectableColumnHeader`, `DataGridEditor`, `GridColumnResizeHandle`,
  `GridRowResizeHandle`.

### Public types

The declaration bundle exports the adapter-owned types for options, state, selection, ranges,
editing/validation, capabilities, clipboard/codecs, history, sizing/resizing, headers,
keyboard, focus, virtualization, announcements, and frozen layout. The authoritative list is
`packages/react/src/index.ts` / `dist/index.d.ts`; it contains no private Core type.

### Naming and defaults

- `DataGrid*` is the public adapter prefix; `Grid*` names are composed components.
- `useDataGrid*` is the hook prefix.
- Selection/range setters accept `null`/clear operations; editing is explicit.
- Clipboard defaults to TSV/string values; codecs are opt-in per column.
- Announcements and frozen layout are opt-in; focus/tab behavior works without them.
- Sizing defaults and constraints are optional; history is opt-in.

## Core correctness audit

No new Core correctness defect was found in the final audit. Existing regression coverage was
reviewed and re-run:

- **Identity/view:** duplicate IDs rejected; `updateView` is atomic and versioned; navigation
  order is stable; removed active cells/ranges/editors are reconciled; history references are
  guarded; cell subscribers are identity-based.
- **Editing:** drafts are separate from rows; no commit on blur/unmount; stale async
  validation/commit results are rejected by session ID/revision; failed validation/commit
  does not mutate data; capability checks are enforced.
- **Clipboard:** plans carry identity/version; stale/duplicate/in-flight plans are rejected;
  TSV and typed codecs round-trip; parse/validation failure is atomic; limits and capability
  checks are enforced; empty cells remain clears.
- **History:** operation-based previous/new values only; failed/no-op work is not recorded;
  limits and conflict checks are respected; undo/redo move stacks only after a successful
  batch.
- **Subscriptions:** no-op updates preserve state/version; cell notifications are granular;
  re-entrant selection is deferred; disposals clear listeners; unrelated cells are not
  notified.

`DataGridView` gained `rowIds`/`columnIds` in Phase 5 so the frozen-layout helper can use stable
IDs without private access. No Core selection, navigation, or history semantics changed.

## React compatibility and lifecycle

- `useSyncExternalStore` snapshots are cached; cell subscriptions remain granular.
- Strict Mode, editor registration/cleanup, focus restoration, virtualized mount/unmount,
  pending-focus timeout/cancellation, dynamic view updates, and event-listener cleanup are
  covered by the existing React tests.
- No editor remains registered after unmount; disposal and stale-callback paths are tested.
- `useIsomorphicLayoutEffect` now avoids React 18 SSR warnings while preserving client layout
  effects.
- External tarball consumers passed TypeScript, client mount/selection, and SSR on React
  **19.3.1** and **18.3.1**.
- Hydration has not been tested; only server rendering and client mounting are verified.

## SSR and external consumer verification

The final `pnpm pack` artifact was installed outside the workspace, with no private workspace
link:

- Tarball: `zealakit-datagrid-react-1.0.0.tgz` (~148 kB compressed).
- Contents: `dist/index.js`, `dist/index.d.ts`, `dist/index.js.map`, `README.md`, `LICENSE`,
  `package.json`; no source, tests, benchmarks, playground, or workspace files.
- `dependencies`: none. React is a peer dependency (`^18.0.0 || ^19.0.0`).
- TypeScript (`NodeNext`, strict) imports resolve from the tarball.
- Client mount and a selection/subscription update pass in jsdom for both React versions.
- SSR renders both the hooks API and the Components API with expected data.
- React 18 and React 19 SSR both complete without the previous layout-effect warning.

SSR is supported. Hydration is not claimed as verified.

## Performance comparison

Current Core sample (10k rows × 10 cols, local host):

| Benchmark                                          |     Median |
| -------------------------------------------------- | ---------: |
| Create store                                       |   ~2.31 ms |
| Arrow navigation                                   | ~0.0009 ms |
| Home/End navigation                                | ~0.0014 ms |
| Edit commit with 10k subscribers (previous sample) | ~0.0043 ms |
| 10k changed-cell view update (previous sample)     |   ~22.5 ms |

Browser benchmark render invariants remain intact:

- 100 rows: 200 mounted cells, initial render ~16.2 ms; update ~31.1 ms.
- 1,000 non-virtual rows: 2,000 mounted cells, initial render ~75.6 ms.
- 10,000 virtual rows: 120 mounted cells, initial render ~9.1 ms.
- Cell update: 2 target renders, **0 unrelated renders**.
- Range update (51×2): **102** affected cell renders.
- Editor start/commit, undo, redo: **1** render each.
- Virtual window change: **120** cell renders.

Historical audit baseline (before Phases 1–5) was 394 tests/27 files, 64 E2E, and
151.1 kB/23.6 kB gzip. Current is 580 tests/41 files, 52 E2E, and 251.4 kB/39.3 kB gzip.
The size increase is attributable to the Phase 1–5 command, dynamic-view, capability,
codec, announcement, and frozen-layout APIs; it is documented for release review.

## Accessibility audit

- Tab entry, roving tabIndex, header tab stops, container fallback, read-only navigation, and
  capability ARIA are covered by unit/E2E tests.
- Resize handles expose `role="separator"`, orientation, and `aria-valuenow/min/max`; names are
  application-supplied. Keyboard resizing and constraint parity are tested.
- `useDataGridAnnouncements` provides an optional `role="status"` live region with
  configurable politeness, deduplication, range debounce, and custom formatters.
- Default labels are deliberately not invented; consumers provide row/column labels.
- Tab remains a grid-navigation key by design; there is no keyboard trap beyond the documented
  model.
- Manual screen-reader matrix (VoiceOver, NVDA, JAWS) and real IME/browser testing were not
  performed in this environment.

## Documentation status

Updated:

- Root README and translated READMEs: v1.0 status and stable install command.
- React README: version, install, sizing/auto-fit guide, single/double-click activation,
  context menu, announcements, frozen layout, range auto-scroll limitation, resize
  accessibility, API cheatsheet.
- Vietnamese and Chinese React READMEs: version/install plus announcement and frozen-layout
  sections.
- Package changelog: generated `1.0.0` entry.
- Release scripts: stable `release` and `release:beta`.
- CI comment: stable publish path.

The public guide covers installation, quick start, lifecycle, rows/columns, selection,
editing/custom editors, validation, dynamic view, capabilities/read-only, keyboard, clipboard
and codecs, undo/redo, virtualization, sizing, accessibility, frozen layout, API reference, and
limitations. Examples use public imports only.

## Package metadata

| Field                        | Value                                                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name                         | `@zealakit/datagrid-react`                                                                                                                              |
| Version                      | `1.0.0`                                                                                                                                                 |
| Description                  | Zealakit Data Grid React adapter: a headless data grid with editing, dynamic views, capabilities, clipboard, history, sizing, and accessibility helpers |
| License                      | MIT                                                                                                                                                     |
| Repository / homepage / bugs | GitHub `zealakit/data-grid`                                                                                                                             |
| Type                         | ESM (`"type": "module"`)                                                                                                                                |
| Main / module / types        | `dist/index.js`, `dist/index.js`, `dist/index.d.ts`                                                                                                     |
| Exports                      | `types`, `import`, `default`                                                                                                                            |
| Files                        | `dist` only (LICENSE/README/package.json included by npm)                                                                                               |
| Runtime dependencies         | None                                                                                                                                                    |
| React peer                   | `^18.0.0                                                                                                                                                |     | ^19.0.0` |
| Publish access               | public                                                                                                                                                  |
| Changelog                    | `packages/react/CHANGELOG.md` (1.0.0)                                                                                                                   |

Source maps are shipped in `dist` for adapter debugging; they embed bundled Core source content
because Core is bundled. This is intentional, not a runtime dependency.

## CI and release workflow

- `.github/workflows/ci.yml` runs install, lint, format, typecheck, unit tests, build,
  playground build, package validation, and E2E on Chromium.
- The workflow is validation-only and contains no publish step or npm token.
- Release is manual: `pnpm release` for `latest`, `pnpm release:beta` for beta.
- The GitHub-hosted CI run was **not executed in this environment**. The same command sequence
  passed locally.

## Known limitations

- No pointer drag auto-scroll; applications own their scroll container and virtualizer.
- No built-in virtualization; app-owned virtual windows and `scrollToCell` remain the contract.
- No multi-range selection, fill handle, HTML/Excel clipboard, sorting/filtering, aggregation,
  formulas, collaborative/persistent history, or resize history.
- Frozen layout assumes one header row and application-owned sticky CSS/backgrounds; the
  row-header gutter is not modeled.
- Double-click activation uses native browser `dblclick` timing; the mode is fixed at instance
  creation. Shift+Click remains an immediate range extension; drag starts only after the pointer
  enters another cell, and double-click is not combined with drag.
- Context menu presentation (DOM, CSS, positioning, icons, menu keyboard navigation, Escape and
  outside-click handling) remains application-owned. Built-in clipboard actions require
  `navigator.clipboard`; permission failures are returned as failed execution results. Cut is
  implemented as copy → successful clipboard write → atomic clear (one history operation).
- Announcements default to IDs/positions; meaningful labels require a custom formatter.
- Edit completion announcements are generic; precise commit/cancel messages require app
  callbacks.
- Manual screen-reader and real IME/browser matrices are not complete.
- Hydration is not verified; SSR is.
- Source maps include bundled Core source content.
- GitHub CI execution and maintainer publish authorization are external release gates.

## Deferred to v2 or later

Multi-range selection, fill handle/autofill, HTML/rich/Excel clipboard, built-in sorting and
filtering, aggregation/formulas, built-in virtualization, collaborative editing, persistent
history, Vue/Svelte adapters, resize history, and spreadsheet-specific
advanced features remain out of scope.

## Release blockers

No code, package, declaration, consumer-install, SSR, or test blocker remains.

External process gates that must still be satisfied before publishing:

1. A green GitHub-hosted CI run demonstrating the workflow on the release commit.
2. Explicit maintainer authorization to publish/tag v1.0.0.
3. Acknowledgment of the manual accessibility/hydration limitations above.

## Release decision

**READY WITH KNOWN LIMITATIONS.** The v1.0.0 artifact is locally validated and consumable
without the private workspace, but publication remains gated on the external process items
above.
