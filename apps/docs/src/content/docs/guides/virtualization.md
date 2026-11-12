---
title: Virtualization
description: App-owned windowing with stable IDs and pending focus.
---

## App-owned

There is **no** built-in virtualizer. You render a window of rows/cells.

```ts
virtualization: {
  scrollToCell: ({ cell, reason }) => { /* scroll your window */ },
  focusTimeoutMs: 250,
}
```

## Rules

- Register cells by stable `{ rowId, columnId }`.
- Call `scrollToCell` only for **unmounted** targets.
- Pending focus is latest-request-wins, with a timeout.
- Unmounting an editing cell must **not** commit or cancel — Core keeps the session.

## Performance notes

- Per-cell data versions drive data-only rerenders.
- Draft-only notifications must not rerender cells.
- Measure before optimizing (`pnpm bench:core` / `pnpm bench:react`).
