# @zealakit/datagrid-react

## 1.0.0

### Minor Changes

- Refactor the React public API into three layers exported from the single package root:
  Hooks & Functions, Base Components, and Prebuilt Components. `Grid` and external
  `DataGrid` accept `instance` while preserving the deprecated `grid` alias. Managed
  `DataGrid` supports `editable`, `clipboard`, and `history` convenience aliases alongside
  `features`. Base Components forward refs on React 18 and React 19, protect managed
  ARIA/identity props, and compose user classes, styles, and event handlers consistently.
- Add repeatable production consumer validation for the three API levels, public root
  exports, declarations, and tree-shaking.
- Add double-click auto-fit for column widths and row heights, with DOM content
  measurement, min/max constraint enforcement, no-op notification suppression, and optional
  full-data measurement hooks for virtualized/custom content.
- Add an extensible headless right-click context menu with Copy, Paste, Cut, Clear contents,
  and Select all built-ins, custom action registration, capability-aware availability,
  browser clipboard integration, deterministic ordering/duplicate handling, and async result
  reporting.
- Add configurable `cellActivationMode`: `"single-click"` (default) or `"double-click"`.
  Double-click mode keeps unmodified single clicks inert, uses native browser double-click
  activation, preserves keyboard navigation and drag range selection, and does not start
  editing.
- Add programmatic command APIs and focus/keyboard improvements: `undo`, `redo`,
  `copySelection`, `cutSelection`, `pasteText`, and `clearSelectedCells` on the
  `DataGrid` instance; `onResult`/`onCommitBlocked` keyboard callbacks; Shift+Click
  range extension; shared Core keyboard intent; O(1) navigation lookups; bounded
  clipboard plan retention; and a roving header/container tab order with
  keyboard-only grid entry.
- Add atomic dynamic data view updates. `grid.updateView({ rows?, columns? })`
  replaces the row/column model without recreating the instance, preserves stable
  identity and valid selection/editing sessions, recomputes navigation, range
  bounds, headers, and sizing, and versions only cells whose effective values
  change. Add `useDataGridView`, `getView`, `subscribeView`, live `rows`/`columns`
  getters, and documented history/selection/invalidations semantics.
- Add a capability model with grid-level `editable`, `selectable`,
  `rangeSelectable`, and independent clipboard flags, plus a per-cell
  `isCellEditable` resolver. Editing, cut/paste/clear, undo/redo, selection, range
  selection, pointer drag, keyboard commands, clipboard events, and `Grid`
  handlers are capability-gated in Core. Read-only cells/grids emit
  `aria-readonly`; cell hooks expose `editable`. Per-cell permissions are
  re-evaluated against the current data view and can revoke an active editor after
  `updateView`.
- Add spreadsheet navigation commands (Home/End, Ctrl/Cmd boundaries,
  PageUp/PageDown with adapter-provided page size, and Shift range variants) with
  consistent Ctrl/Meta handling. Add optional per-column `clipboardCodec`
  serialize/parse support so copy/cut text and pasted values preserve column types,
  with explicit codec-failure results and atomic paste semantics. Default TSV/string
  behavior is unchanged.
- Add optional live-region announcements for active cells, ranges, editing,
  validation failures, clipboard/clear results, and undo/redo, with custom
  formatters and polite/assertive configuration. Add composable sticky frozen
  row/column/header layout helpers backed by sizing and dynamic view state.
  Document the grid focus model, resize-handle labels, and pointer-drag
  auto-scroll limitation.

## 1.0.0-beta.1

### Major Changes

- First public v1.0.0-beta.1 pre-release of the headless React data grid adapter.
  The ESM build uses the external automatic `react/jsx-runtime`, verified from a packed
  consumer.
  - First-class headless Components API with consumer-owned markup, render props, and editor slots.
  - Columns accept `component` as the preferred React editor property; `editor` remains a
    deprecated compatibility alias.
  - Editor components expose `initialValue` and discriminated commit/cancel results while Core
    remains the sole owner of draft, validation, and commit lifecycle.
  - Stable `{ rowId, columnId }` identity, single-cell and range selection, Shift+Arrow
    extension, pointer range selection, and roving real DOM focus.
  - Editing sessions with explicit commit/cancel, custom editor registration, sync/async
    validation, stale-result guards, and editor accessibility relationships.
  - Granular cell subscriptions; data-only paste/cut/undo updates rerender only affected cells.
  - Application-owned virtualization/focus integration with pending focus and remount recovery.
  - TSV clipboard copy/cut/paste using browser ClipboardEvents and an application-owned batch
    update contract.
  - Operation-based undo/redo with conflict detection, configurable history limits, explicit
    invalidation, and editor-safe shortcuts.
  - Core/React benchmarks and documented performance characteristics.

### Minor Changes

- Add operation-based undo/redo with history state, inverse batch application, external-value
  conflict checks, configurable limits, and editor-safe Ctrl/Cmd shortcuts.
- Add stable-ID clipboard support: typed internal copy/cut/paste, TSV external interchange,
  application-owned batch validation/commit, and browser ClipboardEvent integration.

### Patch Changes

- Optimize large-range/cell notification deduplication and add per-cell data revisions so
  paste/cut/undo data changes rerender only affected cells without draft-only cell rerenders.
