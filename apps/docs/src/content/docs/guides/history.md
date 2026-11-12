---
title: History
description: Operation-based undo and redo without full-grid snapshots.
---

## Model

History stores **affected-cell previous/new values** only — never full-grid snapshots.

- One successful edit / cut / paste → one operation.
- Failed, no-op, or cancelled work is never recorded.
- Default limit is 100; clear is explicit.

## Undo / redo

```ts
history: { enabled: true, limit: 50 }

await grid.undo();
await grid.redo();
```

- Applies inverse batches through `commitCellChanges`.
- Stacks move only after success.
- Conflict-checks current values before overwriting.
- Does **not** revalidate.

## Shortcuts (React)

Ctrl/Cmd+Z, Shift+Z, Ctrl+Y live in the adapter.

- Skips editor-owned targets so native text undo still works.
- Use `useDataGridHistory` for toolbar buttons (`canUndo` / `canRedo`).
