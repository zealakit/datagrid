---
title: Core concepts
description: Stable cell identity, drafts, and the one-session editing model.
---

## Cell identity

A cell is always `{ rowId, columnId }` — never a row/column index.

- IDs come from `getRowId` and column `id`.
- Duplicate row or column IDs are rejected.
- Selection, editing, clipboard, and history all key off this address.

## One instance, one session

Each grid instance holds at most:

| Slot | Rule |
| --- | --- |
| Active cell | Focus / keyboard target |
| Selected cell | Single selection highlight |
| Range | Optional `{ anchor, focus }` |
| Editing session | At most one; selection changes throw while editing |

## Drafts are not data

While editing, the session keeps `initialValue` and `draftValue`.

- Drafts use `Object.is` equality.
- Rows change only when your `commitEdit` / `onCellChange` / `onCellsChange` accepts a value.
- Cancel discards the draft; no change event is emitted.

## Explicit completion

The grid does **not** commit on blur, unmount, or scroll.

- Editors call `commit()` / `cancel()` explicitly.
- Virtualized unmount keeps the Core session; remount restores draft and focus.

## App-owned concerns

Keep these outside the library:

- Fetching, sorting, filtering, persistence
- Styling and layout chrome
- Labels, toasts, and live announcements
- Virtualization (optional window + `scrollToCell`)
