---
"@zealakit/datagrid-react": minor
---

The cell editor and the default context menu now take part in `@zealakit/ui-engine`'s layer order:

- Escape closes whatever is open above the editor first (for example a dropdown), then cancels the
  edit, then reaches a dialog around the grid. The context menu closes before that dialog too.
- Inside `DataGridEditor`, Escape is handled by the engine: a custom editor that does not handle
  Escape itself now has its edit cancelled by it. Call `preventDefault()` to keep Escape.
- Outside-press rules, menu closing on scroll and resize, and keyboard navigation are unchanged.
