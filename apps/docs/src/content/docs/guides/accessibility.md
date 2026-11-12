---
title: Accessibility
description: Composable ARIA for grid, rows, headers, cells, and editors.
---

## Principles

- Accessibility is **composable** — use container / row / header / cell helpers.
- Emit only reliable counts and positions the app supplies.
- Never invent labels, counts, or disabled/read-only ARIA without a capability model.
- Focus is real DOM focus + roving `tabIndex` (no `aria-activedescendant`).

## Building blocks

| Helper | Role |
| --- | --- |
| `useDataGridContainer` | Grid root props + focus registration |
| `getDataGridRowProps` | Row ARIA |
| `getDataGridColumnHeaderProps` | Column header ARIA |
| `useDataGridCell` | Cell state + props |
| Editor `a11y` | `aria-invalid` / `aria-busy` / `aria-describedby` |

Labels and error messages stay **app-owned**. Associate errors via stable IDs from `a11y`.

## Announcements

`useDataGridAnnouncements` provides an optional live region. Range extent, clipboard, and history feedback remain application-owned.

## Tradeoff

Tab remains a grid-navigation key and does not exit the grid. Document this for your users.
