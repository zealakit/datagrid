# Core concepts

## Headless architecture

The package does not render a grid. The application renders table semantics, styles, cells,
headers, editors, and feedback. The adapter supplies state, subscriptions, keyboard/editing
coordination, focus integration, ARIA prop utilities, and optional range/clipboard/history
hooks.

## Responsibilities

| Layer         | Owns                                                                                                                                               |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Private Core  | Identity, selection, editing lifecycle, validation/commit orchestration, range, clipboard planning, history, subscriptions, per-cell data versions |
| React adapter | React hooks, external-store subscriptions, DOM keyboard/clipboard events, focus registration, editor mounting, ARIA prop composition               |
| Application   | Data storage, writes, persistence, markup, styles, editors, batch atomicity, feedback, virtualization window                                       |

See [core responsibilities](architecture/core-responsibilities.md).

## Stable identity

Every cell is `{ rowId, columnId }`. Row IDs come from `getRowId`; column IDs come from column
definitions. Duplicate IDs are rejected. Array positions are never persistent identity, so
sorting/filtering can reorder the model without changing addresses.

## State and subscriptions

- `useDataGridState` is the broad state hook.
- `useDataGridSelection`, `useDataGridEditing`, `useDataGridRange`, and `useDataGridHistory`
  expose narrower slices.
- `useDataGridCell` subscribes only to one cell and returns `active`, `selected`, `editing`, and
  cell props.
- Data-only clipboard/undo changes use per-cell data revisions; draft typing does not force a
  cell rerender when its active/selected/editing state is unchanged.
- Do not create a second selection/range/clipboard store.

## Editing lifecycle

`beginEdit` creates one session. Editor components call `setValue`, then explicitly `commit` or
`cancel`; the adapter never commits on blur or unmount. Validation runs before the application
commit callback. Results distinguish committed, unchanged, validation-failed, commit-failed,
superseded, and commit-in-progress. See [editing lifecycle](architecture/editing-lifecycle.md).

## Editors

Columns may provide an `editor` component. `DataGridEditor` mounts only for the active editing
cell. Editors must register their focus target, associate error props, and explicitly complete.
See [custom editors](guides/custom-editors.md) and [editor contract](architecture/editor-contract.md).

## Keyboard and focus

`useDataGridKeyboard` handles arrows, Tab/Shift+Tab, Enter/Shift+Enter, Escape, F2,
type-to-edit, Shift+Arrow range extension, and undo/redo shortcuts. Focus is real DOM focus with
a roving `tabIndex`; the container only provides a programmatic fallback. `aria-activedescendant`
is not used. See [keyboard interaction](architecture/keyboard-interaction.md).

## Virtualization

Virtualization is application-owned. The adapter registers cells by stable ID, requests
`scrollToCell` for unmounted targets, waits for registration with a timeout, and preserves
editing sessions across unmount/remount. See [virtualization guide](guides/virtualization.md).

## Range selection

Shift+Arrow extends a range; normal navigation collapses it. `useDataGridRange` exposes resolved
anchor/focus, bounds, and directions. Pointer selection is available through
`useDataGridRangeSelection`. Rendering remains app-owned. See [range selection](architecture/range-selection.md).

## Clipboard

`useDataGridClipboard` handles browser copy/cut/paste events and TSV. Core plans copy/cut/paste;
the application applies batch changes through `commitCellChanges`, with optional
`validateCellChange`. See [clipboard](architecture/clipboard.md).

## Undo/redo

History records one operation per successful edit/cut/paste using affected stable IDs and
previous/new values. Undo/redo apply inverse batches through `commitCellChanges`, reject
current-value conflicts, and move stacks only after success. History state is separate from grid
state. See [history](architecture/history.md).

## Performance

The benchmark suite covers Core operations and React rendering. Single-cell updates are
granular, and large-range notification is linear. See [performance](architecture/performance.md).
