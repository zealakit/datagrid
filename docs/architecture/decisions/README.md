# Architecture decision records

| ADR                                                 | Title                                                  | Status                                                        |
| --------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------- |
| [0001](0001-stable-cell-identity.md)                | Stable cell identity                                   | Accepted; implemented                                         |
| [0002](0002-store-and-subscriptions.md)             | Store and subscription strategy                        | Accepted; implemented                                         |
| [0003](0003-editing-session-model.md)               | Editing session model                                  | Accepted; implemented                                         |
| [0004](0004-core-adapter-responsibilities.md)       | Core and adapter responsibilities                      | Accepted; Core + React adapter implemented; Vue/Svelte future |
| [0005](0005-core-bundling-and-public-types.md)      | Core bundling and public type boundary                 | Accepted; implemented; React declarations bundled             |
| [0006](0006-editor-layer-placement.md)              | Editor layer placement                                 | Proposed / open                                               |
| [0007](0007-tanstack-table-adapter.md)              | TanStack Table adapter                                 | Deferred / open                                               |
| [0008](0008-keyboard-interaction-model.md)          | Keyboard interaction model                             | Accepted; Core + React bridge implemented                     |
| [0009](0009-react-adapter-boundary.md)              | React adapter boundary and integration                 | Accepted; implemented                                         |
| [0010](0010-virtualization-integration.md)          | Virtualization integration and async focus restoration | Accepted; implemented                                         |
| [0011](0011-accessibility-and-focus-model.md)       | Accessibility semantics and focus fallback             | Accepted; implemented                                         |
| [0012](0012-range-selection-model.md)               | Range selection model and Shift+Arrow                  | Accepted; implemented                                         |
| [0013](0013-clipboard-and-batch-updates.md)         | Clipboard data, batch updates, and browser integration | Accepted; implemented                                         |
| [0014](0014-operation-history.md)                   | Operation-based undo/redo                              | Accepted; implemented                                         |
| [0015](0015-performance-and-cell-data-revisions.md) | Evidence-based performance and cell data revisions     | Accepted; implemented                                         |

## Status meanings

- **Accepted; implemented** — the current code follows this decision.
- **Accepted; design only** — the decision is approved, but the behavior is not
  implemented yet.
- **Accepted; Core + React adapter implemented** — the boundary and the React integration
  are implemented; Vue/Svelte remain future work.
- **Accepted; Core + React bridge implemented** — Core command resolution and the React DOM
  bridge are implemented; Vue/Svelte bridges remain future work.
- **Proposed / open** — analyzed, with a recommendation, but not finalized.
- **Deferred / open** — not part of the first release; may be revisited.

ADRs record decisions and trade-offs; they do not implement behavior. If an accepted
decision changes, supersede it with a new ADR rather than silently rewriting history.
