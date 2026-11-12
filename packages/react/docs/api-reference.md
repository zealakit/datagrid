# API Reference

**English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md)

[Introduction](https://github.com/zealakit/datagrid/blob/main/packages/react/README.md) · [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · **API Reference**

This page is the API reference for the React adapter of Zealakit Data Grid (Zealagrid). All
symbols on this page are exported from `@zealakit/datagrid-react`. The package root is the only
public entry point.

## `createDataGrid` options

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId,
});
```

| Option               | Description                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `rows`               | Application-owned row data.                                                                                         |
| `columns`            | Adapter-owned column definitions with `id` and `getValue` (plus optional component, sizing, and clipboard options). |
| `getRowId`           | Stable, unique row identity.                                                                                        |
| `validateEdit`       | Validates a single edit; sync or async.                                                                             |
| `commitEdit`         | Writes one committed value to application data; sync or async.                                                      |
| `validateCellChange` | Per-cell validation for paste operations.                                                                           |
| `commitCellChanges`  | Atomic batch writer for cut, paste, clear, undo, and redo.                                                          |
| `history`            | `{ enabled?: boolean; limit?: number }`.                                                                            |
| `sizing`             | Sizes, constraints, resize callbacks, and optional auto-fit measurement hooks.                                      |
| `headers`            | Header visibility, widths, and labels.                                                                              |
| `capabilities`       | `{ editable?, selectable?, rangeSelectable?, clipboard? }`.                                                         |
| `cellActivationMode` | `"single-click"` (default) or `"double-click"`.                                                                     |
| `isCellEditable`     | Per-cell editability resolver.                                                                                      |
| `virtualization`     | `{ scrollToCell?, focusTimeoutMs? }` for app-owned virtual windows.                                                 |

## Instance methods

### State and view

| Member                            | Description                                     |
| --------------------------------- | ----------------------------------------------- |
| `getState()`                      | Current active/selected/range/editing snapshot. |
| `subscribe(listener)`             | Broad state subscription.                       |
| `subscribeCell(cell, listener)`   | Granular cell subscription.                     |
| `getCapabilities()`               | Resolved capability flags.                      |
| `getCellActivationMode()`         | Configured activation mode.                     |
| `isCellEditable(cell)`            | Current per-cell editability.                   |
| `getView()`                       | Current rows, columns, IDs, and version.        |
| `subscribeView(listener)`         | View subscription.                              |
| `updateView({ rows?, columns? })` | Atomic row/column view update.                  |
| `rows` / `columns`                | Live view getters.                              |

### Selection and ranges

`selectCell(cell | null)`, `getRange()`, `setRange(anchor, focus)`, `extendRange(cell)`,
`replaceRange(range)`, `collapseRange()`, `clearRange()`, `isCellInRange(cell)`,
`selectRow(rowId)`, `selectRows(anchorRowId, focusRowId)`, `selectColumn(columnId)`,
`selectColumns(anchorColumnId, focusColumnId)`, `selectAll()`, `isRowSelected(rowId)`,
`isColumnSelected(columnId)`, `isAllSelected()`, `subscribeRowSelection(rowId, listener)`,
`subscribeColumnSelection(columnId, listener)`.

Range commands throw while an editing session is active. Range state uses stable cell IDs.

### Editing

`beginEdit(cell, options?)`, `updateDraft(sessionId, value)`, `commitEdit(sessionId)`,
`cancelEdit(sessionId)`.

Editing results are discriminated unions. Validation runs before commit; async results are
guarded by session ID and draft revision. A no-op commit closes the session without writing.

### Headers and sizing

`getHeaderConfig()`, `getRowHeaderLabel(rowId)`, `getColumnHeaderLabel(columnId)`.

Sizing: `getSizingState()`, `getColumnWidth(columnId)`, `getRowHeight(rowId)`,
`getColumnSize(columnId)`, `getRowSize(rowId)`, `setColumnWidth(columnId, width)`,
`setRowHeight(rowId, height)`, `resetColumnWidth(columnId)`, `resetRowHeight(rowId)`,
`startColumnResize`, `updateColumnResize`, `commitColumnResize`, `cancelColumnResize`,
`startRowResize`, `updateRowResize`, `commitRowResize`, `cancelRowResize`,
`subscribeSizing`, `subscribeColumnSize`, `subscribeRowSize`.

### Clipboard and history

`copySelection()` returns a synchronous result (`copied`, `no-selection`, or `failed`).
`cutSelection()`, `pasteText(text)`, and `clearSelectedCells()` resolve after the application batch
callback. Clipboard data is TSV text; the application owns row mutation.

`undo()`, `redo()`, and `clearHistory()` use the existing operation history. Undo/redo apply
inverse batches through `commitCellChanges`, move stacks only after success, and conflict-check
current values. They do not revalidate. History stores affected-cell previous/new values only.

### Lifecycle

`dispose()` clears focus, subscriptions, history, and the internal registry. Only the owner of the
instance should dispose it.

## Editor contract

A custom editor receives `DataGridEditorProps`:

| Field                    | Description                                                                 |
| ------------------------ | --------------------------------------------------------------------------- |
| `value` / `initialValue` | Current draft and initial value.                                            |
| `session`                | Editing session identity and state.                                         |
| `row` / `column`         | Current application row and column definition.                              |
| `error`                  | Validation/commit error, when present.                                      |
| `a11y`                   | `editorProps` and `errorProps` for accessible editor markup.                |
| `setValue`               | Updates the draft.                                                          |
| `commit` / `cancel`      | Explicit completion.                                                        |
| `registerFocusTarget`    | Registers the element that should receive focus; supports portals/popovers. |

Editors must call `commit` or `cancel` explicitly. Do not commit on blur, unmount, or scroll. Keep
Tab available for grid navigation; stop propagation only for keys the editor owns. `a11y.editorProps`
provides invalid/busy/describedby relationships; labels and error text remain application-owned.

The public `useDataGridEditorFocusTarget(ref, registerFocusTarget)` utility registers an editor or
portal element. `useDataGridEditorKeyboard({ commit, cancel, onKeyDown? })` returns an IME-safe
handler where Tab stays with grid navigation, Enter commits, and Escape cancels.

## Prebuilt interaction options

`DataGrid` accepts two opt-in configuration objects:

```ts
type DataGridEditDismissAction = "none" | "commit" | "cancel";

type DataGridEditingBehavior = {
  readonly startOnDoubleClick?: boolean;
  readonly dismiss?: {
    readonly outsideClick?: DataGridEditDismissAction;
    readonly cellClick?: DataGridEditDismissAction;
    readonly isExempt?: (target: Element) => boolean;
  };
};

type DataGridContextMenuConfig<TRow, TRowId, TColumnId> = {
  readonly enabled?: boolean;
  readonly label?: string;
  readonly actions?: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[];
  readonly shouldOpen?: DataGridContextMenuOptions<TRow, TRowId, TColumnId>["shouldOpen"];
  readonly onOpen?: (state: DataGridContextMenuState<TRowId, TColumnId>) => void;
  readonly onClose?: (state: DataGridContextMenuState<TRowId, TColumnId>) => void;
  readonly onResult?: (result: DataGridContextMenuActionResult) => void;
  readonly render: (props: DataGridContextMenuRenderProps<TRow, TRowId, TColumnId>) => ReactNode;
};
```

`editingBehavior` defaults to no double-click editing and no dismissal. `cellClick: "commit"` only
moves selection after a successful commit. Elements marked with `data-datagrid-editor` are exempt
from dismissal; `isExempt` extends that policy to custom portals. Page-level form controls are not
exempt. Neither policy commits on scroll or unmount.

`contextMenu` is opt-in and reuses `useDataGridContextMenu`. The adapter owns mouse/keyboard opening,
positioning, focus, outside dismissal, capability checks, built-in actions, and execution. The
application renders menu content through `render` and must spread `getItemProps(action)` onto each
item. `onResult` reports action outcomes for app-owned notifications.

## Frozen layout helpers

`useDataGridFrozenLayout` is the public helper for applications that render custom frozen
markup; Prebuilt `frozenLayout` composes it.

```ts
type DataGridFrozenLayoutOptions = {
  readonly frozenRows?: number;
  readonly frozenColumns?: number;
  readonly rowHeaderWidth?: number;
  readonly columnHeaderHeight?: number;
};

type DataGridFrozenRegion = "frozen-row" | "frozen-column" | "intersection";

type DataGridFrozenCellLayout<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly region: DataGridFrozenRegion;
  readonly frozenRow: boolean;
  readonly frozenColumn: boolean;
  readonly top?: number;
  readonly left?: number;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

type DataGridFrozenRowLayout<TRowId> = {
  readonly rowId: TRowId;
  readonly top: number;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

type DataGridFrozenHeaderCellLayout<TColumnId> = {
  readonly columnId: TColumnId;
  readonly frozen: boolean;
  readonly left?: number;
  readonly top: 0;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

type DataGridFrozenRowHeaderLayout<TRowId> = {
  readonly rowId: TRowId;
  readonly frozenRow: boolean;
  readonly top?: number;
  readonly left: 0;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

type DataGridFrozenLayout<TRowId, TColumnId> = {
  readonly frozenRows: number;
  readonly frozenColumns: number;
  readonly getCellLayout: (
    cell: DataGridCellAddress<TRowId, TColumnId>,
  ) => DataGridFrozenCellLayout<TRowId, TColumnId> | undefined;
  readonly getHeaderCellLayout: (columnId: TColumnId) => DataGridFrozenHeaderCellLayout<TColumnId>;
  readonly getRowHeaderLayout: (rowId: TRowId) => DataGridFrozenRowHeaderLayout<TRowId>;
  readonly getRowLayout: (rowId: TRowId) => DataGridFrozenRowLayout<TRowId> | undefined;
  // Style-only helpers: getCellStyle, getRowStyle, getHeaderCellStyle,
  // getColumnHeaderStyle, getRowHeaderStyle, getHeaderRowStyle, getCornerStyle.
};
```

`frozenRows`/`frozenColumns` count leading **visible** rows/columns and are clamped to the view.
Offsets use current column widths and row heights, so resizing, reordering, and hidden columns are
reflected after the next view/sizing snapshot. Header and row-header intersections receive
deterministic z-index values. The helper is memoized on view, sizing version, and relevant header
dimensions; it does not rerender on selection or editing changes.

The helper owns positioning and metadata only. Applications own the scroll container, backgrounds,
borders, shadows, hover/selected styling, row-header presence, and virtualization. Prebuilt
`frozenLayout` applies the same helper and emits `data-frozen-column`, `data-frozen-row`,
`data-frozen-region`, and `data-frozen-gutter` markers.

## Keyboard reference

| Key                                        | Action                                              |
| ------------------------------------------ | --------------------------------------------------- |
| Arrow keys                                 | Move the active cell; clamps at boundaries.         |
| `Tab` / `Shift+Tab`                        | Commit, then move right/left; clamps.               |
| `Enter` / `Shift+Enter`                    | Start editing, or commit and move down/up.          |
| `F2`                                       | Start editing.                                      |
| Printable character                        | Start editing with that character as the draft.     |
| `Escape`                                   | Cancel editing.                                     |
| `Shift` + arrows                           | Extend the range.                                   |
| `Home` / `End`                             | First/last column in the row.                       |
| `Ctrl/Cmd+Home` / `End`                    | First/last navigable cell.                          |
| `PageUp` / `PageDown`                      | Move by the configured page size (default 10 rows). |
| `Shift+Home` / `End`                       | Extend range to the row edge.                       |
| `Shift+PageUp` / `PageDown`                | Extend range by one page.                           |
| `Ctrl/Cmd+Shift+Home` / `End`              | Extend range to the grid edge.                      |
| `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl+Y` | Undo/redo when history is enabled.                  |
| `Shift+F10` / `ContextMenu`                | Open the configured Prebuilt context menu.          |

On a focused header: arrows move between headers, `Enter`/`Space` selects, and `Shift+Arrow`
resizes. `Tab` stays inside the grid by design.

## Public types

The package exports 46 runtime values and 190 types from the root. The declaration file
`dist/index.d.ts` is the authoritative list. Common groups:

| Area                 | Representative types                                                                                                                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instance and options | `DataGridOptions`, `DataGrid`, `DataGridState`, `DataGridView`, `DataGridCapabilities`                                                                                                                               |
| Columns and cells    | `DataGridColumn`, `DataGridCellAddress`, `DataGridCellState`, `DataGridCellProps`, `DataGridCellValue`                                                                                                               |
| Editing              | `DataGridEditContext`, `DataGridEditChange`, `DataGridEditingSession`, `DataGridCommitResult`, `DataGridCancelResult`, `DataGridEditorProps`                                                                         |
| Selection/ranges     | `DataGridSelectionState`, `DataGridRange`, `DataGridResolvedRange`, `DataGridRangeSelectionResult`                                                                                                                   |
| Clipboard/history    | `DataGridClipboardCodec`, `DataGridClipboardOperationResult`, `DataGridHistoryState`, `DataGridHistoryResult`                                                                                                        |
| Sizing               | `DataGridSizingState`, `DataGridColumnSize`, `DataGridRowSize`, `DataGridResizeSession`                                                                                                                              |
| Headers/a11y         | `DataGridHeaderConfig`, `DataGridHeaderProps`, `DataGridRowProps`, `DataGridColumnHeaderProps`                                                                                                                       |
| Prebuilt             | `DataGridProps`, `DataGridExternalProps`, `DataGridColumns`, `DataGridFeatures`, `DataGridColumnType`, `DataGridEditingBehavior`, `DataGridContextMenuConfig`, `DataGridFrozenLayout`, `DataGridFrozenLayoutOptions` |
| Base Components      | `GridProps`, `GridCellProps`, `GridCellRenderState`, `GridEditorProps`                                                                                                                                               |

`DataGrid` is both the Prebuilt component value and the adapter-owned instance type.

## Tree shaking

The package is ESM with `sideEffects: false`, React and React DOM external, and Core bundled. Importing the
package creates no grid instance, global listener, timer, or DOM resource. Unused layers are
removable in supported production bundlers; verify with your own bundler and production build.

## Accessibility

- Focus is real DOM focus with a roving `tabIndex`; there is no `aria-activedescendant`.
- The active cell is the tab stop; other rendered cells are `tabIndex=-1`. The grid container is a
  programmatic fallback and the initial entry point before a cell is active.
- Only the first header on each axis is a page tab stop; arrows move between headers.
- Tab/Shift+Tab stay inside the grid as navigation keys and clamp at boundaries. This is a
  deliberate tradeoff; provide an explicit exit control if your users need one.
- Managed roles, selection/readonly ARIA, indices, and resize separator ARIA are emitted by the
  grid. Labels, counts, descriptions, and editor error text remain application-owned.
- Read-only cells/grids emit `aria-readonly`; no disabled ARIA is invented.
- Editor `a11y.editorProps` and `a11y.errorProps` provide invalid/busy/describedby relationships.
- `useDataGridAnnouncements` provides an optional live region; presentation and localized messages
  remain application-owned.

## Limitations

- No built-in sorting, filtering, pagination, data fetching, aggregation, or formula engine.
- No built-in virtualizer. Applications own virtual windows and scroll containers.
- Clipboard is TSV text only; HTML/rich/Excel formats are not implemented.
- No fill handle, multi-range selection, resize history, collaborative editing, or persistent
  history.
- Context-menu UI, announcements presentation, frozen-layout CSS, and toolbars are
  application-owned. The library exposes the state and interaction primitives.
- External Prebuilt `DataGrid` renders core instance columns with humanized headers and instance
  editors; custom external cells/headers require Base Components or managed `DataGrid`.
- Manual screen-reader and hydration matrices are not complete for this release.
- Vue and Svelte adapters are not implemented.
- Tree-shaking is verified with Vite/Rolldown production consumers; other bundlers may differ.
