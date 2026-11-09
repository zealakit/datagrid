# Clipboard, batch updates, and undo/redo

Core plans clipboard/history operations; the application applies data writes.

## Batch writer

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateCellChange: (change) =>
    String(change.value ?? "").trim() ? { valid: true } : { valid: false, error: "Required" },
  commitCellChanges: (changes) => {
    for (const change of changes) {
      (change.row as unknown as Record<string, unknown>)[String(change.column.id)] = change.value;
    }
  },
  history: { limit: 100 },
});
```

- `validateCellChange` runs for every changed paste cell. Cut clearing is not validated.
- `commitCellChanges` receives the whole batch once. The application owns atomicity and
  rollback policy.
- Core never mutates rows.
- Unchanged values are omitted.
- Successful batches bump the store version and record one history operation.

## Clipboard hook

```tsx
const { clipboardProps } = useDataGridClipboard(grid, {
  onResult: (result) => setStatus(result),
});

<div {...gridProps} {...clipboardProps} onKeyDown={onKeyDown}>
```

Use the browser's platform shortcut: `Cmd+C/X/V` on macOS and `Ctrl+C/X/V` elsewhere.
`Ctrl+C` is not a browser copy shortcut on macOS and does not update the system clipboard.

- Copy/cut write `text/plain` TSV synchronously.
- Cut writes the payload before applying the batch clear.
- Paste prefers internal structured data and otherwise parses external TSV.
- Out-of-bounds paste targets are rejected without shifting data.
- Editor-owned clipboard events remain native.
- No HTML/rich/Excel clipboard formats are supported.

## History

```tsx
const history = useDataGridHistory(grid);
```

- One operation per successful edit/cut/paste.
- Undo/redo apply inverse changes through `commitCellChanges`.
- A current-value mismatch returns a conflict; history/data are preserved.
- Ctrl/Cmd+Z undo; Ctrl/Cmd+Shift+Z or Ctrl+Y redo.
- Editor-owned undo remains native.
- `grid.clearHistory()` after external refreshes.
- Undo/redo do not revalidate; they restore previously committed values.
- No persistent, collaborative, or time-travel history.

See [clipboard](../architecture/clipboard.md) and [history](../architecture/history.md) for
formats, conflict policy, and limits.
