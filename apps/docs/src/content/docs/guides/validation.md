---
title: Validation
description: Sync and async edit validation before commit.
---

## Edit validation

```ts
validateEdit: async (context) => {
  if (!String(context.value ?? "").trim()) {
    return { valid: false, error: "Required" };
  }
  return { valid: true };
},
```

- Runs **before** the optional commit callback.
- Async results are guarded by session ID and draft revision.
- On failure, the session stays open; no row write occurs.

## Batch / paste validation

```ts
validateCellChange: (change) =>
  change.value == null ? { valid: false, error: "Empty" } : { valid: true },
```

Used for paste (and similar batches). Cut clearing is not validated.

## Prebuilt columns

Column `validate` runs after built-in type checks (`text`, `number`, `date`, `select`, …).

Return `true`, `false`, a string message, or `{ valid, error }`.

## UX tip

To allow outfocus while keeping an error state, record the message in app state and still return
`{ valid: true }` from `validateEdit` — see the [custom editors example](../examples/custom-editors/).
