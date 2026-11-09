# @zealamic/data-grid-react v1.0.0-beta.1

First public beta pre-release.

## Highlights

- Headless React data grid: the application owns markup, styles, data, and editors.
- Functions, Hooks, and Components API branches share one Core-backed grid instance.
- Editor components receive `initialValue`, draft `value`, and typed commit/cancel results.
- Columns use `component` for the React editor; `editor` remains a deprecated compatibility alias.
- First-class Components API (`Grid`, `GridHeader`, `GridBody`, `GridRow`, `GridCell`,
  `GridColumnHeader`, `GridEditor`) with consumer-controlled markup and render props.
- Stable `{ rowId, columnId }` identity and granular cell subscriptions.
- Single-cell and rectangular range selection, including Shift+Arrow and pointer drag.
- Editing sessions with explicit commit/cancel, custom editors, async validation, stale-result
  guards, and editor accessibility props.
- App-owned virtualization/focus integration with pending focus and editor remount recovery.
- TSV clipboard copy/cut/paste through browser ClipboardEvents and application-owned batch
  writes.
- Operation-based undo/redo with current-value conflict checks, configurable limits, and
  editor-safe Ctrl/Cmd shortcuts.
- Benchmarked large-range notification and data-only cell rerender behavior.

## Install

```bash
pnpm add @zealamic/data-grid-react@beta react
```

This is a beta pre-release. It is published under the `beta` dist-tag; `latest` is not
claimed until a stable release is authorized.

React is a peer dependency (`^18.0.0 || ^19.0.0`). The private Core is bundled; do not install
`@zealamic/data-grid-core`.

## Core API concepts

- Create one `DataGrid` outside React renders with `createDataGrid(options)`.
- Use `useDataGridCell` for per-cell rendering and `useDataGridContainer`/row/header utilities
  for ARIA semantics.
- Render `<DataGridEditor grid={grid} cell={cell} />` only in the editing cell.
- Editors call `registerFocusTarget`, `setValue`, then explicit `commit`/`cancel`.
- `commitEdit` applies single edits; `commitCellChanges` applies clipboard/history batches.
- `useDataGridClipboard` provides copy/cut/paste handlers.
- `useDataGridHistory` exposes canUndo/canRedo; Ctrl/Cmd+Z and redo shortcuts are built in.
- `useDataGridKeyboard` handles navigation, editing keys, range extension, and history
  shortcuts.

## Compatibility

- React: tested with React 19.3.1 (client and E2E) and React 18.3.1 (client runtime and SSR).
- TypeScript: tested with TypeScript 7.0.2 and TypeScript 5.9.3 with NodeNext resolution.
- ESM-only package; NodeNext/Bundler module resolution verified from a packed consumer.
- Browser tests: Chromium via Playwright 1.65. Firefox/WebKit and real IME behavior are not
  verified.
- Repository tooling: Node 22.12+ and pnpm 12.14.0.
- The package is client-oriented; SSR rendering works but `useLayoutEffect` warnings are
  expected and hydration is not part of the tested contract.

## Release-candidate validation fix

The packed ESM build now imports the external `react/jsx-runtime` instead of emitting
`React.createElement` without a React binding. The tarball was re-tested under React 19 and
React 18 after the fix.

## Breaking changes

None. This is the first public release.

## Migration

None. This is the first public release.

## Known limitations

- No read-only/disabled capability.
- Tab/Shift+Tab are grid-navigation keys and do not exit the grid.
- Clipboard is TSV/text-only; no HTML, Excel, formula, or rich formats.
- Undo/redo is operation-based, non-persistent, non-collaborative, and does not revalidate.
- History requires `commitCellChanges`.
- Undo/redo execution is keyboard-only; there is no public programmatic undo/redo action.
- Virtualization, measurement, scroll containers, and row heights are app-owned.
- Pointer range drag does not auto-scroll or select unmounted cells.
- No screen-reader range/clipboard/history announcements; app-owned status is required.
- Firefox/WebKit and real OS/browser IME behavior are not verified.
- No production-build timing or heap guarantee; benchmark results are local guidance.
- No Vue/Svelte/TanStack adapter is public.

## Package integrity

- ESM output and bundled `dist/index.d.ts`.
- React externalized as a peer.
- Private Core bundled into the adapter.
- No runtime dependencies.
- No source/tests/dev files in the tarball.
- License: MIT.

See [README](README.md), [getting started](docs/getting-started.md), and
[release readiness](RELEASE_READINESS.md).
