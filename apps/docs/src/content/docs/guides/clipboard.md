---
title: Clipboard
description: Copy, cut, and paste with TSV and app-owned batch writes.
---

## Ownership

| Layer | Responsibility |
| --- | --- |
| Core | Tagged cell data, TSV serialization, cut/paste plans |
| React | `ClipboardEvent`s, typed cache, preventDefault after handling |
| App | `commitCellChanges` / `onCellsChange` — actual row updates |

Core never touches `navigator.clipboard` or the DOM.

## Format

External format is **TSV text** only. HTML / rich / Excel formats are out of scope for this release.

Columns may supply a `clipboardCodec` for typed serialize/parse.

## Behavior

- Copy / cut capture selection before clearing.
- Paste validates with optional `validateCellChange`, then commits as one batch.
- Plans carry IDs/versions; stale, duplicate, or in-flight work is rejected.
- Successful batches bump `version` and notify changed cells only.
- Editor-owned copy/cut/paste is not intercepted.

## Hook / commands

```tsx
const { clipboardProps } = useDataGridClipboard(grid);
// or: grid.copySelection() / cutSelection() / pasteText(tsv)
```
