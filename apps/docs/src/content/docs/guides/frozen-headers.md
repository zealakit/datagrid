---
title: Frozen headers
description: Keep headers and key columns in view while the grid scrolls.
---

## What you can do

With `frozenLayout` you can:

- Keep the column header row visible while scrolling vertically
- Keep a row-number gutter visible while scrolling horizontally
- Pin key columns — first columns, last columns, or both (e.g. code + actions)
- Freeze leading rows so important records stay on screen
- Style pinned cells with your own CSS via `data-frozen-*` markers

## Prebuilt

```tsx
<DataGrid
  features={{ rowHeaders: true }}
  frozenLayout={{ frozenColumns: ["code", "actions"] }}
/>
```

Pass column **ids** or visible **indices** in `frozenColumns`:

```tsx
frozenLayout={{ frozenColumns: [0, 1] }}                 // first two columns
frozenLayout={{ frozenColumns: ["code", "name"] }}       // by id
frozenLayout={{ frozenColumns: ["code", "actions"] }}    // first + last
frozenLayout={{ frozenRows: 1, frozenColumns: ["name"] }} // pin a row + a column
```

`frozenLayout={{}}` alone still sticks the header and row gutter. Pin offsets follow resize and
column reorder. You own backgrounds, borders, and shadows.

## Custom markup

```ts
const frozen = useDataGridFrozenLayout(grid, {
  frozenColumns: ["code", "actions"],
  rowHeaderWidth: 48,
  columnHeaderHeight: 36,
});
```

Apply `getHeaderCellStyle`, `getCellStyle`, `getRowHeaderStyle`, and `getCornerStyle` on your
elements. Layout helpers also expose region/edge metadata when you need finer CSS hooks.
