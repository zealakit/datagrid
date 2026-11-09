# ADR-0011: Accessibility semantics and focus fallback

- **Status:** Accepted; implemented in Phase 7
- **Date:** 2026-11-08
- **Related:** [`accessibility.md`](../accessibility.md), [`react-adapter.md`](../react-adapter.md), [`editor-contract.md`](../editor-contract.md), [`ADR-0010`](0010-virtualization-integration.md)

## Context

The React adapter already exposed `role="gridcell"`, `aria-selected`, and roving `tabIndex`,
with real DOM focus and virtualization-aware pending focus. Applications owned grid/row/
header roles, labels, counts, and editor labels. Phase 7 needed to:

- provide composable ARIA prop utilities without rendering a table,
- define one focus model,
- preserve focus when virtualized cells/editors unmount,
- associate validation feedback with editors,
- avoid inventing counts/positions or unsupported disabled/read-only states.

The established Phase 4 Tab/Shift+Tab navigation policy also had to be considered against
the standard practice of Tab entering/leaving a grid.

## Decision

### One focus model: real focus + roving tab index

- Active cell: `tabIndex=0`.
- Other rendered cells: `tabIndex=-1`.
- Grid container: `tabIndex=-1` programmatic fallback, not a page tab stop.
- No `aria-activedescendant`; real DOM focus drives navigation and screen-reader context.
- Editor input receives focus; successful commit/cancel restores cell focus.
- Virtualized navigation keeps the existing pending-focus coordinator.

### Container fallback

`useDataGridContainer` registers the application's grid element. When a focused cell or
editor unmounts, layout-effect cleanup focuses:

1. another connected duplicate cell element, if present, otherwise
2. the registered grid container.

Layout cleanup detects focus inside the unmounting subtree before removal. A mounted
duplicate is focused immediately; otherwise a microtask focuses the container only when
focus has actually fallen to `document.body`. If focus already moved to a new target, it is
left alone. The fallback also keeps keyboard events on the grid while a virtualized target
mounts.

### Composable ARIA utilities

- `useDataGridContainer` returns `role="grid"`, optional counts, a container ref, and
  `tabIndex=-1`.
- `getDataGridRowProps({ rowIndex? })` returns `role="row"` and optional `aria-rowindex`.
- `getDataGridColumnHeaderProps({ columnIndex? })` returns `role="columnheader"` and
  optional `aria-colindex`.
- `useDataGridCell` adds a stable `useId`-generated `id` to existing cell props.
- Utilities omit counts/indices when missing or invalid. They never invent values.
- Labels, descriptions, headers, and positions remain app-owned.

### Editor accessibility

Add an `a11y` object to editor props:

- `editorProps`: `aria-invalid`, optional `aria-busy`, optional `aria-describedby`;
- `errorProps`: stable error element `id` + `role="alert"`, or `null`.

`aria-invalid` is for validation failures; transport commit errors do not mark the value
invalid. `aria-describedby` is present only while an error exists. Labels/messages remain
application/editor-owned.

### Disabled/read-only

No capability model was added. The adapter emits no `aria-disabled`/`aria-readonly` without
corresponding interaction behavior. A future minimal capability contract is proposed in the
accessibility document but deferred.

### Tab policy

Keep the established Phase 4 policy: Tab/Shift+Tab navigate/commit and clamp. This is an
intentional non-standard grid interaction and an accessibility tradeoff. Changing Tab to
exit requires a Core keyboard policy change; it is documented rather than silently redesigned
in Phase 7. Applications must provide an appropriate explicit exit affordance for their shell.

## Consequences

### Positive

- Headless apps get consistent, tested ARIA props without a built-in table.
- One focus model; no competing `aria-activedescendant` implementation.
- Stable IDs and tested editor error relationships.
- Virtualized focus is less likely to be lost when cells/editors unmount.
- No fabricated semantics for unsupported disabled/read-only states.

### Negative

- Tab remains a grid-navigation key and does not exit the grid.
- Container fallback focuses the grid container when a focused cell is removed; this is a
  deliberate focus move, not a trap.
- Explicit row/header roles are redundant on native table elements.
- No axe scan or screen-reader certification.
- Disabled/read-only behavior remains unsupported.
- Portal focus scope/outside-click remains app-owned.

## Alternatives

- **`aria-activedescendant` model:** rejected; would compete with real focus and require
  additional active-descendant synchronization under virtualization.
- **Grid container as the only tab stop:** rejected; redesigns the established roving-cell
  model.
- **Renderer component with hardcoded table/roles:** rejected; library is headless.
- **Invent row/column counts:** rejected; would produce incorrect accessibility metadata.
- **Emit `aria-disabled`/`aria-readonly` without behavior:** rejected; announcements would
  contradict interaction.
- **Change Tab to exit immediately:** deferred; requires Core keyboard policy work and
  migration. Documented as a known limitation.

## Open issues

- Tab-exit policy and a possible optional Core/adaptor mode.
- Disabled/read-only capability contract.
- Optional visibility callback for virtualized overscan.
- Focus scope semantics for portaled popovers.
- Manual screen-reader/axe certification.
