# Public API review

- **Scope:** `@zealamic/data-grid-react`
- **Phase:** v1.0.0-beta.1 release candidate validation
- **Verdict:** coherent for first release; no breaking changes made in this phase

## Reviewed surface

The public entry point exports:

- factories/component: `createDataGrid`, `DataGridEditor`
- hooks: `useDataGridState`, `useDataGridSelection`, `useDataGridEditing`,
  `useDataGridCell`, `useDataGridRange`, `useDataGridRangeSelection`,
  `useDataGridKeyboard`, `useDataGridClipboard`, `useDataGridHistory`,
  `useDataGridContainer`
- prop utilities: `getDataGridRowProps`, `getDataGridColumnHeaderProps`
- components: `Grid`, `GridHeader`, `GridHeaderRow`, `GridBody`, `GridRow`,
  `GridColumnHeader`, `GridCell`, `GridEditor`
- the adapter-owned `DataGrid` instance type and the type families documented in
  [`api-reference.md`](api-reference.md)

The private Core store, `getInternal`, focus manager, cell version, clipboard plans, and
history plan/apply internals are not exported.

## Findings

| Check                        | Result                                                                            |
| ---------------------------- | --------------------------------------------------------------------------------- |
| Naming consistency           | Pass: `DataGrid*` types; `useDataGrid*` hooks                                     |
| Generic inference            | Pass: `createDataGrid` and hooks infer row/row-ID/column-ID                       |
| Required vs optional options | Pass: rows/columns/getRowId required; adapters/validation/history optional        |
| Callback signatures          | Pass: edit validator/commit and batch validator/commit are distinct               |
| Editing result types         | Pass: committed/unchanged/validation/commit failures are discriminated            |
| Editor customization         | Pass: column `editor` + `DataGridEditor` slot + documented props                  |
| Selection/range APIs         | Pass: stable addresses, resolved ranges, no indices                               |
| Clipboard/batch contract     | Pass: one app-owned batch callback; Core never mutates rows                       |
| Undo/redo APIs               | Partial by design: state hook + keyboard + `clearHistory`; no programmatic action |
| Subscriptions/lifecycle      | Pass: stable snapshots, granular cell subscriptions, dispose                      |
| Error handling               | Pass: editing/range/clipboard/history results are discriminated                   |
| Declaration isolation        | Pass: bundled d.ts has no private Core path                                       |

## Intentional low-level exports

- `DataGrid.subscribe` and `subscribeCell` let application code integrate custom rendering
  outside the provided hooks.
- `DataGridCellProps['data-data-grid-cell']` is an internal pointer-selection marker, documented
  as internal; it is required on cell elements for pointer range selection.
- `DataGridEditorSlotProps` is public because `DataGridEditor` accepts it.
- `DataGridFocusReason`/`scrollToCell` types are public because virtualization is app-owned.

## Known API gaps

1. **Programmatic undo/redo.** Applications can read `canUndo`/`canRedo` and use keyboard
   shortcuts, but cannot trigger undo/redo from an app-owned toolbar. This is documented as a
   limitation; adding actions would require a new public result/error contract.
2. **Read-only/disabled cells.** No capability model or ARIA state. Apps must not start edits and
   must avoid emitting unsupported ARIA.
3. **Programmatic clipboard.** Clipboard is browser-event driven; there is no async
   Clipboard-API/read/write method. This avoids permission and permission-error complexity.
4. **Components API typing.** Row/column render props use explicit generic parameters where
   context cannot infer consumer data types; the hooks API remains the typed low-level path.

No public API was removed or renamed. `package.json` metadata and documentation were updated;
the package is versioned 1.0.0-beta.1 with a generated changelog. Publishing remains a separate
authorized action.
