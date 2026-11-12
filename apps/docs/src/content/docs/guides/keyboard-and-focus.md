---
title: Keyboard and focus
description: Roving tabIndex, navigation, and editor key ownership.
---

## Focus model

- Real DOM focus + roving `tabIndex`.
- No `aria-activedescendant`.
- Grid container is `tabIndex={-1}` as a focus fallback only.

## Navigation

| Key | Behavior |
| --- | --- |
| Arrows | Move active/selected; clamp at edges |
| Tab / Shift+Tab | Grid navigation (does not leave the grid) |
| Enter / F2 | Begin edit |
| Printable | Type-to-edit (seeds draft once) |
| Escape | Cancel edit |

Tab/Enter commit **before** navigating, and only navigate on committed/unchanged results.

## Editor ownership

Editors must claim keys explicitly (`preventDefault` / `stopPropagation`).

- Do not infer ownership from DOM focus alone.
- IME: ignore input while `isComposing` or legacy `keyCode === 229`.

## Virtualized remount

Unmounting an editing cell must not commit/cancel. Core keeps the session; remount restores draft and focus.
