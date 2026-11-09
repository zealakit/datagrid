# Async validation

Validation runs before the application edit commit and may return a promise.

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit: async (context) => {
    const value = String(context.value ?? "");

    if (!value.trim()) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      return { valid: false, error: `${String(context.column.id)} is required` };
    }

    const accepted = await checkServer(value);
    return accepted ? { valid: true } : { valid: false, error: "Rejected" };
  },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
});
```

## Result behavior

- `valid: true` proceeds to the commit handler.
- `valid: false` keeps the editor/session active, stores `error`, and returns
  `validation-failed` from `commitEdit`.
- Validation errors are exposed through the session and `DataGridEditorProps.error`.
- Repeated commits while `validating`/`committing` return `commit-in-progress`.
- A draft changed while validation is pending is `superseded`; the stale result does not commit.
- Cancellation ends the session without validation.
- No commit occurs for an unchanged draft.

## Editor integration

Editors use `a11y.editorProps` for `aria-invalid`/`aria-busy` and render an alert with
`a11y.errorProps`. The adapter links them with `aria-describedby`; labels and error wording
remain app-owned.

## Playground

The basic playground demo delays invalid validation briefly so the async validation state can be
observed. Valid edits proceed without an artificial delay.

## Batch validation

Clipboard paste uses `validateCellChange`, not `validateEdit`. It validates every changed target
before one `commitCellChanges` call; see [clipboard and history](clipboard-and-history.md).
