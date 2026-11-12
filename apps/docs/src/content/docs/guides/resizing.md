---
title: Resizing
description: Column and row size state with headless resize handles.
---

## Configuration

```ts
sizing: {
  defaultColumnWidth: 160,
  defaultRowHeight: 40,
  columnWidths: new Map([["name", 200]]),
}
```

Enable with Prebuilt `features.columnResizing` / `features.rowResizing`, or compose
`GridColumnResizeHandle` / `GridRowResizeHandle` (Base) / resize hooks.

## Rules

- Sizes are positive numbers with optional min/max constraints.
- Duplicate IDs are rejected at creation; size updates are no-ops when unchanged.
- Resize history is not implemented.

## Auto-fit

User-triggered only. Virtualized grids can supply `sizing.autoFit.measureColumn` /
`measureRow` for off-window content.
