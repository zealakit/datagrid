# ADR-0009: React adapter boundary and integration

- **Status:** Accepted; implemented in Phase 5, extended with virtualized focus in Phase 6
- **Date:** 2026-11-08
- **Related:** [`react-adapter.md`](../react-adapter.md), [`editor-contract.md`](../editor-contract.md), [`keyboard-interaction.md`](../keyboard-interaction.md), [`ADR-0005`](0005-core-bundling-and-public-types.md)

## Context

Phase 5 required a React adapter foundation: granular subscriptions, active/editing state,
a keyboard event bridge, custom editor rendering, focus management, accessibility utilities,
and a playground. Core already exposed stable identity, a per-instance store, editing
sessions, and normalized keyboard command resolution.

The main design questions were:

- how to expose a Core store without leaking private types,
- how React hooks subscribe without rerendering every cell,
- how a per-column React editor is resolved without adding framework types to Core,
- how editor focus/ports/popovers interact with blur and unmount,
- how browser events, composition, and editor key claims are normalized,
- how the public declaration stays free of the private Core package.

## Decision

### Public wrapper, not the raw Core store

`createDataGrid` returns an adapter-owned `DataGrid` object with an internal WeakMap
association to exactly one Core store. The public object exposes rows/columns, interaction
state, subscriptions, selection, editing commands, and disposal. Public result/session types
are adapter-owned structural mirrors; the private store is not part of the public type.

No Core contract change was needed for the editor: the adapter resolves the React component
from its own column definitions by the session's `columnId`. Core remains framework- and
component-free.

### Providerless, externally created instance

The application creates one instance outside React renders and passes it to hooks/components.
The adapter adds no context/provider layer. Hooks accept the instance explicitly. This keeps
the public API small, avoids a second lifecycle layer, and makes Strict Mode store creation
safe because React does not own store creation.

### External-store hooks with granular cell subscriptions

- Broad interaction state uses `useDataGridState`.
- Selection/editing snapshots use focused hooks.
- Cell components use `useDataGridCell`, which subscribes through `subscribeCell` and caches
  its snapshot by active/selected/editing booleans.
- The editor slot first uses a cell subscription and mounts the full editor only for the
  active editing cell.
- All snapshots are stable between value-identical renders; subscription functions are
  stable across renders.

### Editor contract

A column may provide a React component. `DataGridEditor` mounts it only for the edited cell.
Editor props provide draft value, row/column, session/error, draft updates, commit/cancel,
and `registerFocusTarget`.

- The editor explicitly registers its focus target on mount; the adapter focuses it.
- Popover/portal focus uses the same registration; the adapter does not infer completion
  from blur, focus movement, or unmounting.
- Editor unmount never commits or cancels.
- Commit/cancel through editor actions restore focus to the edited cell on success.
- The editor slot is layer-neutral: it can be rendered per cell or in an
  application-controlled overlay. ADR-0006 remains open.

### Keyboard bridge

`useDataGridKeyboard` owns browser normalization but not command resolution:

- key/modifiers, printable detection, `isComposing` plus legacy `keyCode === 229`,
- `defaultPrevented` as explicit editor ownership,
- `preventDefault` only when the grid will claim the key; printable/arrow keys while editing
  remain available to the editor,
- a native-event marker prevents duplicate command execution from bubbling,
- navigation and commit/cancel results drive cell focus.

### Focus and accessibility

- Mounted cells register DOM elements by stable IDs in an internal focus manager.
- Keyboard navigation and successful commit/cancel focus logical cells.
- Cell hooks return `role="gridcell"`, `aria-selected`, roving `tabIndex`, and the cell ref.
- The application remains responsible for grid/row roles, labels, counts, headers, and
  editor-specific accessibility.

### Build and declarations

- Core remains bundled into the React output through its devDependency.
- React and JSX runtimes remain external peers.
- Public declarations are bundled with API Extractor into one `dist/index.d.ts`.
- No Core package/path appears in the published JavaScript or declaration output.
- A packed tarball was installed into a temporary consumer without Core and imported
  successfully.

## Consequences

### Positive

- Core stays DOM/framework-free and required no Phase 5 contract change.
- Cell subscriptions avoid rendering every cell for unrelated changes.
- Public types are self-contained and safe to publish.
- Editor focus and portal behavior are explicit and testable.
- Browser keyboard behavior is testable in real Chromium; normalized behavior is unit-tested.
- Strict Mode does not duplicate Core stores or sessions.

### Negative

- The adapter duplicates the public shape of some Core results/sessions structurally.
- The editor must call `registerFocusTarget`; a component that does not will not be focused
  by the adapter.
- External session termination does not automatically restore focus.
- Virtualized focus requires stable-ID registration, pending requests, application
  scrolling, and timeouts; it is implemented in Phase 6 (ADR-0010), while the adapter still
  does not own the virtualization engine.
- Real IME behavior is broader than the current automated coverage.

## Alternatives

- **Expose the Core store directly:** rejected; leaks private types and paths.
- **Add a context/provider:** rejected; unnecessary for a single explicitly passed instance.
- **Use `useSyncExternalStore` with a selector for every cell:** rejected; React has no
  selector API, so the adapter uses per-cell subscriptions + cached snapshots.
- **Store `editorId` in Core:** rejected for Phase 5; the adapter can resolve components by
  column ID without expanding Core.
- **Commit on blur/unmount:** rejected; breaks popover editors and can lose or commit data
  unexpectedly.
- **Infer editor key ownership from DOM focus:** rejected; explicit
  `preventDefault`/`stopPropagation` keeps the Core contract boolean-based.
- **Bundle all declarations without a strategy:** rejected; API Extractor provides one clean
  public file and an enforceable no-Core check.

## Open decisions

- Editor layer placement remains open in
  [`ADR-0006`](0006-editor-layer-placement.md); the slot is intentionally layer-neutral.
- TanStack Table integration remains deferred in
  [`ADR-0007`](0007-tanstack-table-adapter.md).
- Virtualized editing and full browser/OS IME compatibility remain future work.
