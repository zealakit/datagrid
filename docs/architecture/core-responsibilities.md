# Core responsibilities and boundaries

- **Status:** v1.0.0-beta.1 release candidate; implementation through Phase 11. Vue/Svelte remain future work.
- **Depends on:** [`overview.md`](overview.md), [`state-model.md`](state-model.md)

## Responsibility split

### Core owns

- Logical row, column, and cell identity.
- Read-only data and column access needed for commands.
- Active, selected, and stable-ID range selection state.
- Clipboard value model, TSV codec, copy/cut/paste planning, target resolution, and stale/
  duplicate guards.
- Operation-based history, undo/redo stacks, inverse changes, conflict checks, and limits.
- Per-cell data versions for data-only update invalidation.
- Store transactions, immutable snapshots, subscriptions, and disposal.
- One editing session, draft state, validation, and optional async commit orchestration.
- Commit result and change-event delivery through the result; no event bus.
- Normalized keyboard command resolution, logical navigation, editor-key ownership, and IME
  composition policy.
- Cached navigation order and atomic active/selected updates for navigation.

### Adapter owns

- Rendering cells, headers, selection visuals, and editor surfaces.
- Mapping DOM nodes and events to logical `CellAddress` values.
- Focus management, roving tabindex, and scroll-into-view.
- DOM keyboard event interpretation, focus tracking, and IME composition listeners.
- Translating DOM events into normalized keyboard input and editor claims.
- React editor slot, custom editor component resolution, and editor mounting.
- React external-store hooks and granular cell subscriptions.
- Stable-ID cell registration, pending focus requests, and optional application scroll-to-cell
  coordination.
- ARIA prop composition, stable generated IDs, editor validation relationships, and container
  focus fallback.
- React range hooks and pointer range selection using the existing store.
- Browser clipboard event integration, system clipboard read/write through events, and the
  internal typed clipboard cache.
- History-state hook and conventional undo/redo keyboard integration.
- Portals, popovers, positioning, outside-click behavior, and focus scopes.
- Framework-specific state subscription hooks.
- Bridging consumer callbacks for data commits and validation.

### Consumer owns

- The application's row data and the source of truth for changes.
- Stable row IDs through `getRowId` and stable column IDs through column definitions.
- The actual commit operation that writes to application state or a server, including
  clipboard batch validation/commit, undo/redo inverse application, and atomicity policy.
- Validation rules and their error values.
- Editor components registered with the adapter.

Phase 4 implemented the core identity, selection, store, subscriptions, headless editing
engine, and normalized keyboard command resolution. Phase 5 implemented the React adapter's
hooks, DOM keyboard bridge, focus management, editor slot, gridcell ARIA props, and
playground. Phase 6 added virtualization-aware pending focus/scroll coordination and
editor unmount/remount behavior. Phase 7 added composable ARIA props, stable IDs, editor
validation relationships, and focus fallback. Phase 8 added stable-ID range selection,
Shift+Arrow extension, range notifications, and pointer integration. Phase 9 added clipboard
planning/TSV, browser clipboard events, a typed internal clipboard cache, and an
application-owned batch callback for cut/paste. Phase 10 added operation-based history,
inverse batch undo/redo, external-value conflict checks, and history shortcuts. Phase 11 adds
benchmarked linear affected-cell deduplication and per-cell data versions; no product feature
was added. Core never accesses the system clipboard or mutates rows; Vue/Svelte adapters and a
global event bus remain out of scope.

## Data ownership

The core reads rows and columns but does not own application data. It must never mutate a
row object or replace the consumer's data store on its own.

An editing commit is coordinated as follows:

1. The core validates the draft.
2. The core invokes the optional adapter/consumer-provided commit callback with an
   immutable context.
3. The consumer applies the change to its data source.
4. The core ends the session and returns the `EditChange` in the successful commit result.

The current core has no model-update command. The React adapter exposes the application's
row/column references and the playground applies commits to those application-owned row
objects in place. Replacing the whole row set or rows by new object identity requires a
future model-update design; Phase 6 does not invent one.

The application persists the change; the core does not broadcast an event bus.

The core itself never mutates rows. The current React adapter exposes the initial rows and
has no model-update command, so wholesale row replacement is future work; identity still
comes from `getRowId` when it is added. Virtualization only changes which cell DOM nodes are
mounted; it does not change Core data or identity.

If the consumer's commit fails, the session remains editable with the error surfaced; the
core cannot roll back an application change that the consumer may have partially applied.
This limitation is documented in [`editing-lifecycle.md`](editing-lifecycle.md).

## Core module layout

The core stays flat and has no speculative empty directories:

```text
packages/core/src/
├── index.ts              # Adapter-facing internal exports (not a public package API)
├── identity.ts           # CellAddress, createCellAddress, cellAddressesEqual
├── types.ts              # Options, state, store, editing, navigation, listener contracts
├── editing.ts            # Object.is equality, session transitions, change event
├── keyboard.ts           # Normalized keyboard input/results and command resolution
├── store.ts              # createGridStore, selection, clipboard/history, editing, subscriptions
├── identity.test.ts
├── store.test.ts
├── editing.test.ts
├── keyboard.test.ts
├── range.test.ts
├── clipboard.ts
├── clipboard.test.ts
├── history.test.ts
├── stress.test.ts
└── index.test.ts
```

The React adapter is a separate flat module set:

```text
packages/react/src/
├── index.ts                 # Public exports
├── types.ts                 # Adapter-owned public types
├── create-data-grid.ts      # One private Core store wrapped by the public DataGrid
├── hooks.ts                 # External-store hooks and cell ARIA/focus registration
├── keyboard.ts              # Browser normalization + Core command bridge
├── data-grid-editor.tsx     # Active-cell editor slot
├── focus-manager.ts         # Stable-ID cell focus registry/pending focus/fallback
├── a11y.ts                  # Composable grid/row/header props and container registration
├── range-selection.ts       # Pointer range selection lifecycle
├── clipboard.ts             # Browser clipboard events and typed cache
├── history.ts               # History-state hook
├── focus-manager.test.ts
├── a11y.test.tsx
├── test-utils.tsx
├── hooks.test.tsx
├── editor.test.tsx
├── keyboard.test.tsx
├── range.test.tsx
├── clipboard.test.tsx
├── history.test.tsx
└── virtualized.test.tsx
```

Performance tooling lives outside package source:

```text
benchmarks/
├── core.bench.ts
├── vitest.config.ts
└── react/
    └── benchmark.spec.ts
```

Split modules further only where real code warrants it. `index.ts` remains the only package
entry point; internal modules are not imported through package subpaths.

## Import rules

Allowed:

```text
adapter -> core
adapter -> framework peer dependency
playground -> adapter
```

Forbidden:

```text
core -> adapter
core -> React/Vue/Svelte
core -> DOM APIs or DOM event types
adapter A -> adapter B internals
playground -> core internals beyond the adapter's public surface
```

The core package must be testable in a Node test environment with no DOM shim. The React
adapter uses DOM APIs, but that code remains outside `packages/core`.

## Multiple instances

`createGridStore` / the React `createDataGrid` wrapper return an independent instance with
its own:

- store and state snapshot,
- row/column ID maps,
- editing session sequence,
- subscriber registry.

No mutable module-level state is permitted. Module-level constants (package name, error
codes) are fine. Two grids on one page must not observe each other's active cell, editing
session, or subscriptions.

## Lifecycle and disposal

Instances expose `dispose()`. The Core store clears state and subscribers and guards pending
async results; the React wrapper also clears its cell focus registry and unregisters the
internal association. Dispose after unmounting React consumers. There are no Core event
listeners.

## What does not belong in core

- `document`, `window`, `HTMLElement`, `KeyboardEvent`, `FocusEvent`, or `CompositionEvent`.
- ARIA roles/attributes, `useId` IDs, accessible labels, or focus fallback elements.
- React hooks, Vue refs, Svelte stores, or framework component types.
- Editor component implementations or JSX.
- Scroll position, virtualization windows, or row heights.
- Hover state, pointer position, or drag state.
- Sorting, filtering, or aggregation engines.
- Public package declarations. Adapter packages own their public API and declarations.

## Circular dependency check

The intended graph is acyclic:

```text
playground -> react -> core
vue --------^     (future)
svelte -----^     (future)
```

`core` imports nothing from `packages/react`, `packages/vue`, `packages/svelte`, or
`apps/playground`. `react` imports `core` and its peer `react`. The playground imports
`react`. No reverse edges are allowed.
