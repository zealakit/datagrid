# @zealamic/data-grid-react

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
