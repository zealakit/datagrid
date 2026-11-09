# Virtualization and focus restoration

- **Status:** Phase 6 implemented; accessibility/focus fallback refined in Phase 7; range state preserved across mount cycles in Phase 8; clipboard/history targets resolved by stable IDs in Phase 9–10
- **Decision record:** [`ADR-0010`](decisions/0010-virtualization-integration.md)
- **Related:** [`react-adapter.md`](react-adapter.md), [`editor-contract.md`](editor-contract.md), [`keyboard-interaction.md`](keyboard-interaction.md)

## Boundary

The adapter does **not** own virtualization. It integrates with an
application-provided windowing/scrolling system.

| Concern                       | Core                      | React adapter                      | Application                 |
| ----------------------------- | ------------------------- | ---------------------------------- | --------------------------- |
| Cell identity                 | Owns stable IDs/addresses | Uses IDs for registration          | Supplies row/column IDs     |
| Active/selected/editing state | Owns                      | Subscribes                         | Renders/uses                |
| Navigation target             | Owns                      | Requests focus for result          | —                           |
| Mounted cell elements         | Never stores              | Tracks by stable ID                | Mounts/unmounts             |
| Virtualization window         | Never owns                | Never owns                         | Owns strategy/measurement   |
| Scroll container              | Never owns                | Never queries                      | Owns                        |
| Scroll alignment              | Never owns                | Calls optional callback            | Implements                  |
| Focus                         | Never owns DOM            | Applies focus/wait policy          | May move focus deliberately |
| Editing session               | Owns                      | Mounts editor when cell is mounted | Supplies editor component   |

No Core change is required for Phase 6. Core can already hold an active cell or editing
session whose DOM cell is not mounted.

## Cell registration

`useDataGridCell` registers its element with the adapter's focus manager:

- registration is keyed by `{ rowId, columnId }`, never by index;
- a nested `Map` stores a `Set` of elements per cell, so duplicate mounts are safe;
- the most recently registered connected element is used for focus;
- unregistering one duplicate does not discard the others;
- disconnected elements are pruned before focus;
- registration and cleanup are ref-based and do not use React state, so they do not cause
  grid-wide rerenders;
- cleanup is idempotent and works with Strict Mode;
- no DOM element is stored in Core.

The stable-ID registry is internal. It is not part of the public API.

## Application integration contract

`createDataGrid` accepts an optional `virtualization` object:

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId,
  virtualization: {
    scrollToCell: ({ cell, reason }) => {
      virtualizer.scrollToIndex(rowIndexById(cell.rowId), {
        align: "auto",
      });
    },
    focusTimeoutMs: 1000,
  },
});
```

### `scrollToCell`

- Optional. If omitted, the adapter still waits for the target to mount naturally.
- Called only when the target cell is not mounted. Mounted cells focus immediately and do
  not request a scroll.
- Receives `{ cell, reason }`; `reason` is `'navigation'` or `'restore'`.
- May return `void` or a promise. Rejection/throw settles the focus request as failed.
- The application controls alignment, windowing, and scroll container behavior.
- The callback may synchronously or asynchronously cause the target to mount.

### `focusTimeoutMs`

- Optional; defaults to 1000ms.
- Bounds waiting for a target that never registers.
- Timeout resolves the focus request as failed without rolling back the Core active cell.
- It is not an error channel and does not commit/cancel editing.

### Why no alignment parameter

The adapter has no scroll container or measurement API. Passing an alignment string would
imply ownership it does not have. The application's callback already has the row/column
indices and virtualization API needed to choose alignment.

## Focus request lifecycle

```mermaid
sequenceDiagram
  autonumber
  participant Core
  participant Keyboard as React keyboard bridge
  participant Focus as Adapter focus manager
  participant App as Application
  participant React as React window

  Keyboard->>Core: handleKeyboardInput(...)
  Core-->>Keyboard: navigated { to }
  Keyboard->>Focus: requestFocus(to, 'navigation')
  alt target mounted
    Focus->>Focus: focus element immediately
  else target unmounted
    Focus->>Focus: create pending request
    Focus->>App: scrollToCell({ cell, reason })
    App->>React: render target window
    React->>Focus: registerCell(cell, element)
    Focus->>Focus: verify active cell + latest request
    Focus->>Focus: focus element
  end
```

Rules:

- A mounted target is focused synchronously; no timeout or scroll.
- An unmounted target gets one pending request. Only the latest request survives.
- A newer request resolves the previous request as `false`.
- If a focused cell unmounts, layout cleanup detects it. A duplicate is focused, or the
  container is focused after focus falls to `document.body`; a new focus target is not
  stolen.
- Before focusing, the coordinator checks that the target is still the current Core active
  cell. A stale request cannot steal focus after newer navigation.
- If the target registers but the active cell changed, the pending request resolves false.
- If the target unmounts before focus, registration lookup fails and the request either
  waits for a later registration or times out.
- Timeout clears the pending request and leaves Core state untouched.
- No second active-cell state is introduced.

## Scroll and position coordination

- The adapter never queries the scroll container, measures rows/columns, or changes scroll
  position.
- Applications own scroll containers, window ranges, measurements, overscan, and alignment.
- A mounted cell is treated as available. If an application mounts overscan cells outside
  the viewport, the adapter focuses them without requesting a scroll; the application should
  avoid irrelevant overscan or manage visibility itself.
- Scrolling and focus are separate: `scrollToCell` makes the target available; focus is
  applied only after registration (or immediately when already mounted).

## Editing under unmount/remount

- Core owns the editing session; a DOM unmount never ends it.
- `DataGridEditor` unmounts if its cell leaves the rendered window, but the session/draft
  remains in Core.
- No unmount cleanup commits or cancels.
- When the cell mounts again, the editor remounts with the same session ID and draft.
- Editors call `registerFocusTarget`; the adapter focuses the remounted editor according to
  the existing editor contract.
- Stale editor callbacks still carry the old session ID; Core rejects updates/commits for
  expired sessions.
- One editor slot per edited cell is required; the component mounts only for the active
  editing cell.

A temporary unmount can therefore hide the editor and temporarily lose focus. Returning the
cell remounts and refocuses the editor. External session termination still does not
automatically restore focus; keyboard/editor actions do.

## Accessibility

The focused-cell fallback, stable cell/editor IDs, and ARIA utilities are described in
[`accessibility.md`](accessibility.md). Adapter-provided cell props remain:

- `role="gridcell"`,
- `aria-selected`,
- roving `tabIndex` (`0` for active, `-1` otherwise),
- a stable `useId` cell ID,
- the registered focus ref.

The application remains responsible for:

- `role="grid"` / `role="row"` and accessible names,
- `aria-rowcount` / `aria-colcount` matching its data and header model,
- `aria-rowindex` / `aria-colindex` for dynamically mounted rows/columns,
- headers, descriptions, and editor labels/validation messaging,
- deciding whether its focus model uses real DOM focus (the current model) or
  `aria-activedescendant` (not implemented).

The adapter does not generate active-descendant references. A virtualized-out cell therefore
cannot leave a dangling `aria-activedescendant`. The registered container is a
programmatic focus fallback, not a second tab stop.

When the active cell is outside the rendered window:

- no rendered cell has `tabIndex=0` until the pending target mounts;
- the adapter does not invent a placeholder cell or change the Core active cell;
- a pending focus request focuses the cell once it registers;
- the application may show off-window status separately.

If a focused cell unmounts without a pending request, browser focus may be lost. Applications
should avoid unmounting the focused cell during unrelated scrolling or restore focus through
their own controls. Editor remount is the handled case.

## Example windowing integration

The playground uses a tiny application-owned window store, not a virtualization package:

```ts
const windowStore = {
  getStart,
  subscribe,
  scrollToRow(rowId) {
    setStart(clamp(indexOf(rowId) - WINDOW_SIZE / 2));
  },
};

const grid = createDataGrid({
  rows,
  columns,
  getRowId,
  virtualization: {
    scrollToCell: ({ cell }) => windowStore.scrollToRow(cell.rowId),
  },
});
```

The table renders only `rows.slice(start, start + WINDOW_SIZE)`. Navigation to an unmounted
row invokes `scrollToRow`, React renders the new window, the target registers, and focus is
applied. No library coupling exists in `@zealamic/data-grid-react`.

## Limitations

- No built-in virtualization engine, measurement, overscan policy, or scroll container.
- No mandatory TanStack Virtual, React Window, or other dependency.
- No `isCellVisible` callback; mounted == available. Overscan visibility remains app-owned.
- No focus trap or automatic focus restoration for arbitrary window movements.
- No `aria-activedescendant` focus model.
- No column virtualization-specific behavior beyond the same stable-ID cell registration.

## Tests

- `packages/react/src/focus-manager.test.ts` covers registration, duplicates, stale
  elements, pending requests, timeout, latest-request wins, active-cell checks, scroll
  rejection/throw, cleanup, idempotent unregister, and container/duplicate focus fallback.
- `packages/react/src/virtualized.test.tsx` covers mounted/unmounted navigation, scroll
  requests, focus after registration, rapid requests, timeout, active-state preservation,
  commit+navigate, editor unmount/remount, draft preservation, stale editor callbacks,
  cancellation, and Strict Mode.
- `e2e/playground.spec.ts` covers off-window navigation, rapid navigation, and editor
  remount/focus restoration in Chromium.
