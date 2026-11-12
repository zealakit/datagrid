---
title: Choosing an API
description: Pick Prebuilt, Base Components, or Hooks for the same grid instance.
---

One package entry. One Core engine. Three UI levels — pick the least control you need.

## Prebuilt Components

Use [`DataGrid`](../../guides/prebuilt-components/) when you want a working grid quickly.

- Default editors, features, and table chrome
- Column defs for types, validation, and custom cells
- Still the same instance under the hood

## Base Components

Use [`Grid`, `GridRow`, `GridCell`, …](../../guides/base-components/) when markup must be yours.

- Headless structure + ARIA + focus/keyboard bridges
- You own CSS and surrounding UI
- Compose with hooks for toolbars and status

## Hooks & Functions

Use [hooks](../../guides/hooks-and-functions/react/) when you own every DOM node.

- `createDataGrid` + `useDataGridCell` / clipboard / history / …
- Share the same instance with Prebuilt or Base
- Best for custom sheets, menus, and virtual windows

## Rule of thumb

| Need | Start with |
| --- | --- |
| Spreadsheet-like grid fast | Prebuilt |
| Custom table layout | Base |
| Fully custom UI / integration | Hooks |

You can move between layers without changing Core behavior — reuse the same instance.
