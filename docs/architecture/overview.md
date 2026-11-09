# Core architecture overview

- **Status:** v1.0.0-beta.1 release candidate — validation and release preparation; no new product
  features. Vue/Svelte, collaborative/persistent history, and floating editor layers remain
  future work.
- **Scope:** internal framework-agnostic core and the React adapter boundary
- **Audience:** core implementers, adapter authors, reviewers
- **Implementation:** cell identity, `GridState`, `GridStore`, selection, subscriptions,
  editing sessions, validation, commit orchestration, cancellation, and normalized keyboard
  command resolution exist in `packages/core/src`. React hooks, the browser keyboard bridge,
  editor integration, focus management, virtualization-aware pending focus/scroll
  integration, composable accessibility props, editor validation relationships, container
  focus fallback, range selection, pointer range selection, clipboard planning/TSV, browser
  clipboard integration, operation history, undo/redo shortcuts, performance benchmarks, and
  the playground exist in `packages/react`, `apps/playground`, and `benchmarks`.

## Implemented subset (Phases 2–10)

| File                                      | Contents                                                                                                                                                 |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core/src/identity.ts`           | `CellAddress`, `createCellAddress`, `cellAddressesEqual`                                                                                                 |
| `packages/core/src/types.ts`              | Grid options/state/store contracts, editing sessions, validation, commit results, change event, navigation order                                         |
| `packages/core/src/editing.ts`            | `Object.is` value semantics, immutable session transitions, change-event creation                                                                        |
| `packages/core/src/keyboard.ts`           | Normalized keyboard input/result contracts and command resolution                                                                                        |
| `packages/core/src/clipboard.ts`          | Tagged clipboard model, quoted TSV codec, parsing limits                                                                                                 |
| `packages/core/src/store.ts`              | `createGridStore`: validation, snapshots, single/range selection, clipboard planning/apply, editing lifecycle, navigation order, subscriptions, disposal |
| `packages/core/src/range.test.ts`         | Range model, operations, notifications, editing guards, and keyboard integration tests                                                                   |
| `packages/core/src/clipboard.test.ts`     | TSV, copy/cut/paste, batch validation, async/stale/duplicate guards, notifications                                                                       |
| `packages/core/src/history.test.ts`       | Operation recording, undo/redo, conflicts, concurrency, limits, disabled history                                                                         |
| `packages/react/src/create-data-grid.ts`  | Public wrapper around one private Core store; adapter-owned types and result surface                                                                     |
| `packages/react/src/hooks.ts`             | State/selection/editing/range hooks, granular `useDataGridCell` with ARIA props and cell focus registration                                              |
| `packages/react/src/keyboard.ts`          | DOM keyboard normalization, composition handling, editor claims, preventDefault policy, focus after Core results                                         |
| `packages/react/src/data-grid-editor.tsx` | Active-cell editor slot, custom editor props, commit/cancel and focus restoration                                                                        |
| `packages/react/src/focus-manager.ts`     | Stable-ID cell registry, pending focus requests, optional scroll callback, timeout, and latest-request guards                                            |
| `packages/react/src/a11y.ts`              | Composable container/row/header props, optional counts/indices, container registration                                                                   |
| `packages/react/src/range-selection.ts`   | Pointer range selection with temporary drag listeners and stable-ID cell resolution                                                                      |
| `packages/react/src/clipboard.ts`         | Browser clipboard events, structured cache, TSV fallback, result reporting                                                                               |
| `packages/react/src/history.ts`           | History-state subscription hook                                                                                                                          |
| `packages/react/src/types.ts`             | Adapter-owned public types including virtualization, accessibility, range, clipboard, history, and batch contracts; no private Core imports              |

Implemented behavior:

- stable logical cell identity with arbitrary generic row/column IDs,
- duplicate row/column ID rejection and address validation,
- per-instance store with immutable snapshots and `version`,
- `setActiveCell`, `setSelectedCell`, `clearSelection`, `getState`,
  `getSelectionState`,
- global subscriptions and per-cell subscriptions with isolation,
- no-op selection updates do not notify and do not change snapshots,
- re-entrant selection commands are deferred until the current notification pass ends,
- one editing session per instance with unique IDs,
- `beginEdit`, `updateDraft`, `commitEdit`, `cancelEdit`,
- draft isolation with `Object.is` value semantics and no deep cloning,
- sync/async validation and optional async commit orchestration,
- explicit commit results and change event on success only,
- selection changes rejected while editing,
- pending async results ignored after cancel, disposal, or draft changes,
- normalized keyboard command resolution for arrows, Tab/Shift+Tab, Enter/Shift+Enter,
  Escape, F2, and printable type-to-edit,
- clamping navigation boundaries and stable-ID navigation order,
- editor ownership and IME composition short-circuits,
- idempotent unsubscribe and `dispose`,
- a providerless React adapter with one externally created instance,
- `useSyncExternalStore`-based broad and granular cell subscriptions,
- custom React editor components per column, mounted only for the editing cell,
- explicit editor focus-target registration, portal/popover-compatible focus,
- browser keyboard normalization with editor claims and IME/legacy composition handling,
- focus restoration after keyboard navigation and successful commit/cancel,
- headless gridcell ARIA props and roving tabindex,
- bundled public declarations with no private Core path,
- virtualization-aware cell registration with duplicate-safe sets and disconnected-element
  pruning,
- pending focus after an application scroll/render request, with a timeout,
- latest-request and active-cell guards that prevent stale focus,
- editing sessions that survive cell unmount/remount and refocus the remounted editor,
- composable grid/row/column-header props with no invented counts or positions,
- stable `useId` cell/editor IDs and tested `aria-describedby` relationships,
- editor `aria-invalid`/`aria-busy` state and alert error props,
- container focus fallback when a focused cell or editor unmounts,
- no unsupported `aria-disabled`/`aria-readonly` announcements,
- stable-ID raw/resolved ranges with single-cell support and derived directions,
- `setRange`, `extendRange`, `replaceRange`, `collapseRange`, `clearRange`, membership
  queries, and range-only subscriptions,
- Shift+Arrow extension with anchor preservation and normal-navigation collapse,
- granular range membership notifications for observed cells,
- React `useDataGridRange` and `useDataGridRangeSelection`,
- pointer drag selection with temporary listeners, editor/interactive-content exclusion,
  and cleanup,
- `aria-multiselectable` and range-wide `aria-selected` semantics,
- tagged clipboard cells that distinguish empty cells from empty-string values,
- quoted TSV serialization/parsing with rectangular normalization and bounded input,
- copy of single cells and rectangular ranges in navigation order,
- cut plans that capture the payload before one application batch clear,
- paste plans that resolve stable target cells and reject out-of-bounds targets without
  shifting data,
- application-owned `validateCellChange`/`commitCellChanges` batch contracts,
- synchronous and asynchronous paste validation, stale-plan protection, and duplicate/
  in-flight guards,
- granular post-clipboard notifications and unchanged-value suppression,
- React `useDataGridClipboard` with browser copy/cut/paste events and internal typed
  clipboard caching,
- editor-owned clipboard-event exclusion and default-prevention discipline,
- playground copy/cut/paste status and app-owned data updates,
- operation history with stable cell identities, previous/new values, and `Object.is`
  semantics,
- undo/redo stacks with a default 100-operation limit, explicit clearing, disabling, and
  reference-releasing eviction,
- one logical history entry for an edit, cut, or multi-cell paste,
- inverse batch application through the existing `commitCellChanges` contract,
- external value-conflict detection that refuses to overwrite newer data,
- shared batch locking, duplicate/stale guards, and history state separate from `GridState`,
- React `useDataGridHistory` and Ctrl/Cmd+Z / Shift+Z / Ctrl+Y shortcuts,
- native editor undo preserved by ignoring editor-owned shortcut targets,
- playground undo/redo status and demonstration flows,
- linear, order-preserving affected-cell deduplication for large range/paste notifications,
- per-cell data versions that rerender only data-changed cells without broad context updates,
- reproducible Core and browser benchmarks with render-count regression invariants.

The editor-contract document now records the React implementation while retaining the
layer-placement decision.

## Purpose

The core is the framework-independent part of the data grid. It owns logical cell
identity, minimal interaction state, editing sessions, command handling, and granular
subscriptions. Framework adapters own rendering, DOM events, focus, IME, portals, and
editor components.

The core must remain usable from React, Vue, and Svelte without importing any of them. It
also must not depend on the DOM, so the same logic can run in unit tests, workers, or
non-browser hosts.

## Goals

- Stable logical cell identity independent of array positions and mounted DOM.
- A single active cell, a single selected cell, and at most one editing session.
- A small framework-independent store with per-instance state and per-cell subscriptions.
- Draft editing that never mutates application data before commit.
- Validation and asynchronous commits with predictable, identifiable events.
- A clean adapter boundary for editors, focus, keyboard ownership, and portals.
- TypeScript types that preserve row/column inference without exposing internals publicly.
- No external state-management, DOM, or framework dependency in the core.

## Non-goals for the release candidate

- Vue and Svelte adapters.
- A built-in table component, editor library, popover system, or styling.
- A disabled/read-only capability or permission system.
- An `aria-activedescendant` focus model.
- A built-in virtualization engine, mandatory TanStack Virtual/React Window integration,
  row/column measurement, scroll-container ownership, or a global editor layer decision.
- Full browser/OS IME compatibility claims.
- Home/End/PageUp/PageDown, wrapping navigation, sorting, filtering, aggregation, formulas,
  a fill handle, HTML/rich/Excel clipboard formats, collaborative/persistent history, or
  time-travel debugging.
- Data update methods; the store accepts an initial model and updates interaction state.
- Application data persistence inside the core.
- Dynamic model add/remove APIs or sorting/filtering.
- Finalizing the Vue/Svelte APIs or a universal editor API.
- Choosing a floating editor layer versus per-cell editor placement.
- Committing to a TanStack Table adapter in the first release.
- Adding product features in the performance phase.

## System context

```mermaid
flowchart LR
  Consumer[Consumer application data] --> Adapter[Framework adapter]
  Adapter -->|commands| Core[Private framework-agnostic core]
  Core -->|snapshots, cell updates, events| Adapter
  Adapter -->|renders| UI[Grid UI and editor components]
  Adapter -. peer dependency .-> Framework[React / Vue / Svelte]
  Adapter -. build-time bundle .-> Core
```

The arrow from adapter to core is both a runtime call path and a build-time bundling
relationship. Core never imports an adapter or a framework.

## Package and dependency direction

```text
apps/playground ──> packages/react ──> packages/core
packages/vue ─────> packages/core        (future)
packages/svelte ──> packages/core        (future)
packages/react ───> react (peer, external)
```

- `packages/core` is private, source-only, and has no runtime dependencies.
- `packages/react` is public, ESM-only, and bundles core at build time.
- `packages/vue` and `packages/svelte` are private skeletons until implemented.
- `apps/playground` is a private consumer of the React adapter.
- There is no dependency from core to an adapter or from an adapter back into the
  playground.

## Core at a glance

| Concern           | Core owns                                              | Adapter owns                                                       |
| ----------------- | ------------------------------------------------------ | ------------------------------------------------------------------ |
| Cell identity     | Logical `CellAddress` values, row/column lookup        | DOM keys, cell elements, mounted state                             |
| Interaction state | Active, selected, editing                              | Visual focus, highlight classes, scroll                            |
| Data access       | Read-only row/column model and value access            | Providing rows/columns and committing changes                      |
| Store             | State snapshots, transactions, subscriptions           | Framework-specific subscription hooks                              |
| Editing           | Session state, draft, validation orchestration         | Editor rendering, focus, portals                                   |
| Keyboard          | Normalized input, command resolution, navigation order | DOM key events, focus checks, composition listeners, editor claims |
| Results           | Commit/keyboard results and change payloads            | Applying focus/rendering and persisting changes                    |

## Architectural principles

1. **Logical identity, not positional identity.** Array indices are never persistent IDs.
2. **One writer.** Application data changes only through the consumer-provided commit
   callback; the core never mutates rows.
3. **DOM-free core.** No DOM event objects, elements, focus calls, or portal knowledge in
   core.
4. **One instance, one store.** No module-level mutable singletons; multiple grids must be
   independently creatable.
5. **Commit after validation.** Failure and cancellation never silently commit.
6. **Granular by construction.** Cell-level subscribers are notified only for cells whose
   state changed or whose model data was invalidated.
7. **Internal types stay internal.** Adapters own their public surface; public declaration
   files must not import the private core.
8. **Design only what is needed.** Do not add abstractions for general transactions,
   formulas, or hypothetical editor types before a concrete requirement exists.

## Documentation map

| Document                                                   | Purpose                                                                                               |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [`core-responsibilities.md`](core-responsibilities.md)     | Core, adapter, and consumer responsibilities; planned module layout                                   |
| [`state-model.md`](state-model.md)                         | Active, selected, and editing state; invariants and transitions                                       |
| [`store-and-subscriptions.md`](store-and-subscriptions.md) | Store shape, transaction model, subscription strategy                                                 |
| [`editing-lifecycle.md`](editing-lifecycle.md)             | Edit session state machine, async validation and commit                                               |
| [`editor-contract.md`](editor-contract.md)                 | Editor registration, binding, focus, keyboard, portals                                                |
| [`event-flow.md`](event-flow.md)                           | End-to-end interaction sequences                                                                      |
| [`typescript-contracts.md`](typescript-contracts.md)       | Internal type contracts and inference guidance                                                        |
| [`keyboard-interaction.md`](keyboard-interaction.md)       | Normalized keyboard model, command behavior, and adapter bridge responsibilities                      |
| [`react-adapter.md`](react-adapter.md)                     | React boundary, hooks, editor slot, focus, keyboard bridge, IME, accessibility, build                 |
| [`virtualization.md`](virtualization.md)                   | Virtualized registration, scroll/focus contract, pending focus, editing remount, accessibility        |
| [`accessibility.md`](accessibility.md)                     | ARIA utilities, focus model, editor relationships, virtualization accessibility, app responsibilities |
| [`range-selection.md`](range-selection.md)                 | Range model, operations, notifications, keyboard/pointer integration, rendering and accessibility     |
| [`clipboard.md`](clipboard.md)                             | Clipboard data, TSV, copy/cut/paste, batch updates, stale guards, browser integration, security       |
| [`history.md`](history.md)                                 | Operation history, undo/redo, conflict policy, limits, React shortcuts                                |
| [`performance.md`](performance.md)                         | Benchmark methodology/results, budgets, cell data revisions, optimization evidence                    |
| [`decisions/`](decisions/README.md)                        | Architecture decision records                                                                         |

## Open decisions

The following decisions remain open:

1. **Editor layer placement.** A single floating editor layer versus an editor mounted
   inside each cell. See
   [`ADR-0006`](decisions/0006-editor-layer-placement.md). The recommendation is to start
   with a per-cell editor root while allowing popover content to portal, then revisit if
   virtualized editing requires a global layer.
2. **TanStack Table adapter in the first release.** See
   [`ADR-0007`](decisions/0007-tanstack-table-adapter.md). The recommendation is to defer
   it until the core and React adapter stabilize.
3. **Tab-exit policy.** Tab/Shift+Tab remain grid-navigation keys per Phase 4 and do not
   exit the grid. This is an accessibility limitation documented in
   [`accessibility.md`](accessibility.md) and [`ADR-0011`](decisions/0011-accessibility-and-focus-model.md).
4. **Disabled/read-only capability model.** Phase 7 does not add one or emit unsupported
   ARIA states. A minimal future contract is proposed in [`accessibility.md`](accessibility.md).

The React editor _integration_ exists, but a universal/final public editor API and the
per-cell versus floating layer decision are still open. The adapter-owned React types are
documented in [`react-adapter.md`](react-adapter.md).

## Related repository context

- Root conventions and commands: [`../../README.md`](../../README.md)
- Agent skill: [`../../.agent/SKILL.md`](../../.agent/SKILL.md)
- Existing core entry point: `packages/core/src/index.ts`
- Existing React build: `packages/react/rslib.config.ts`
- React adapter guide: [`react-adapter.md`](react-adapter.md)
- Virtualization guide: [`virtualization.md`](virtualization.md)
- Accessibility guide: [`accessibility.md`](accessibility.md)
- Range selection guide: [`range-selection.md`](range-selection.md)
- Clipboard guide: [`clipboard.md`](clipboard.md)
- History guide: [`history.md`](history.md)
- Performance guide: [`performance.md`](performance.md)
