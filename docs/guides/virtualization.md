# Virtualized grids

Virtualization is application-owned. The adapter only asks the app to reveal an unmounted
target and waits for its stable cell registration.

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  virtualization: {
    scrollToCell: ({ cell, reason }) => {
      appWindow.scrollToRow(cell.rowId, reason);
    },
    focusTimeoutMs: 1000,
  },
});
```

## Contract

- `scrollToCell` is called only when a target cell is not registered/mounted.
- `focusTimeoutMs` defaults to 1000 ms. A timeout does not change active/editing state.
- Cells register by stable `{ rowId, columnId }`.
- Pending focus is latest-request-wins and rechecks the active cell.
- Editing sessions survive unmount/remount; the remounted editor restores draft/focus.
- The app owns scroll container, measurement, row heights, alignment, and window rendering.
- No virtualization package is a dependency.

## App checklist

- Render only the current window but keep the full model/count available.
- Register visible cells through `useDataGridCell`.
- Implement `scrollToCell` by changing the rendered window/scroll position.
- Avoid remounting the entire grid on scroll; stable component keys/identity are required.
- Keep the active cell/editor address intact when its row leaves the window.
- Provide an accessible fallback if virtualized rows are not all in the DOM; screen readers
  cannot browse unmounted rows.
- Pointer range drag does not auto-scroll or select unmounted cells.
- Clipboard and history can target unmounted rows because they use stable IDs; affected mounted
  cells rerender when the batch completes.

See [virtualization architecture](../architecture/virtualization.md) for the complete lifecycle.
