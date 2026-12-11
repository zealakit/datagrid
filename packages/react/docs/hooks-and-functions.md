# Hooks & Functions

**English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/hooks-and-functions.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md)

[Introduction](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) · [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · **Hooks & Functions** · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)

This page explains the Hooks & Functions layer of Zealakit Data Grid (Zealagrid).

## What this layer provides

Hooks expose reactive grid state and subscriptions. Functions create instances, produce reusable
ARIA props, and support imperative operations. Both can be used independently of Prebuilt
Components.

```tsx
import { createDataGrid, useDataGridState } from "@zealakit/datagrid-react";

const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
});

function Status() {
  const state = useDataGridState(grid);
  return <span>{state.activeCell ? String(state.activeCell.columnId) : "none"}</span>;
}
```

Create one instance outside React renders. It can be shared by hooks, Base Components, and
Prebuilt Components.

## Hooks reference

### State, view, and cells

| Hook                   | Returns                                                 | Typical use                    |
| ---------------------- | ------------------------------------------------------- | ------------------------------ |
| `useDataGridState`     | Active/selected cell, range, editing session, version   | Status bars and broad UI state |
| `useDataGridSelection` | Active cell, selected cell, range                       | Custom selection UI            |
| `useDataGridEditing`   | Active editing session or `null`                        | Custom editing UI              |
| `useDataGridRange`     | Resolved range bounds/directions or `null`              | Range-aware UI                 |
| `useDataGridView`      | Current rows, columns, IDs, and version                 | Rendering the current view     |
| `useDataGridCell`      | Active/selected/editing/editable state plus `cellProps` | Custom cell markup             |

`useDataGridCell` is the granular subscription for cells. It does not subscribe to unrelated
cells.

### Interaction

| Hook                         | Returns                                                      | Typical use                         |
| ---------------------------- | ------------------------------------------------------------ | ----------------------------------- |
| `useDataGridKeyboard`        | `onKeyDown` handler                                          | Connect keyboard navigation/editing |
| `useDataGridRangeSelection`  | `selectionProps` (`onPointerDown`/`onDoubleClick`)           | Pointer selection and drag ranges   |
| `useDataGridClipboard`       | `clipboardProps` (`onCopy`/`onCut`/`onPaste`)                | Browser clipboard integration       |
| `useDataGridHistory`         | `{ enabled, limit, canUndo, canRedo, undoDepth, redoDepth }` | Undo/redo buttons                   |
| `useDataGridContextMenu`     | Menu state, actions, execute, close, native props            | Application-owned context menu      |
| `useDataGridEditInteraction` | `{ onDoubleClick }` plus configured dismiss policy           | Custom grid edit composition        |

### Sizing and resizing

| Hook                       | Returns                          | Typical use               |
| -------------------------- | -------------------------------- | ------------------------- |
| `useDataGridSizing`        | Sizing snapshot                  | Sizing status or controls |
| `useDataGridResizeSession` | Active resize session or `null`  | Custom resize UI          |
| `useDataGridColumnSize`    | Column width/min/max/resizing    | Column layout             |
| `useDataGridRowSize`       | Row height/min/max/resizing      | Row layout                |
| `useDataGridColumnResize`  | Column handle props and commands | Custom column handles     |
| `useDataGridRowResize`     | Row handle props and commands    | Custom row handles        |

### Editor utilities

| Hook                           | Returns                           | Typical use                                  |
| ------------------------------ | --------------------------------- | -------------------------------------------- |
| `useDataGridEditorFocusTarget` | Nothing (registers `ref.current`) | Mounted editor and portal focus registration |
| `useDataGridEditorKeyboard`    | `onKeyDown` handler               | IME-safe Enter/Escape while keeping Tab      |

### Headers, accessibility, and layout

| Hook                       | Returns                                     | Typical use                 |
| -------------------------- | ------------------------------------------- | --------------------------- |
| `useDataGridContainer`     | Container ARIA and focus registration props | Root container              |
| `useDataGridHeaderConfig`  | Header configuration                        | Custom header layout        |
| `useDataGridColumnHeader`  | Column header props, label, selection       | Column headers              |
| `useDataGridRowHeader`     | Row header props, label, selection          | Row headers                 |
| `useDataGridCornerHeader`  | Corner header props                         | Select-all corner           |
| `useDataGridAnnouncements` | Announcements to the page region               | Screen-reader announcements |
| `useDataGridFrozenLayout`  | Sticky styles + region/offset/z-index       | Frozen rows/columns         |

There is deliberately no `aria-activedescendant` model. Base Components and hooks use real DOM
focus with a roving `tabIndex`.

## Functions reference

| Function                       | Description                                  | Typical use               |
| ------------------------------ | -------------------------------------------- | ------------------------- |
| `createDataGrid`               | Creates the adapter-owned grid instance.     | Initialize any API level. |
| `getDataGridRowProps`          | Returns composable row ARIA props.           | Custom row markup.        |
| `getDataGridColumnHeaderProps` | Returns composable column-header ARIA props. | Custom header markup.     |
| `getDataGridColumnLabel`       | Returns a one-based column label.            | Simple generated labels.  |

`createDataGrid` is configured with `rows`, `columns`, and `getRowId`. Optional options include
editing callbacks, validation, batch writes, history, sizing, headers, capabilities, keyboard
page size, virtualization focus integration, and activation mode. See the
[API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md#createdatagrid-options).

## Example: hooks with Base Components

```tsx
import {
  createDataGrid,
  Grid,
  GridBody,
  GridCell,
  GridRow,
  useDataGridSelection,
} from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type Person = { id: number; name: string };

const grid = createDataGrid<Person, number, string>({
  rows: [
    { id: 1, name: "Ada" },
    { id: 2, name: "Grace" },
  ],
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

function SelectionStatus({ grid }: { grid: DataGrid<Person, number, string> }) {
  const { activeCell, selectedCell } = useDataGridSelection(grid);
  return (
    <p>
      Active: {activeCell ? `${activeCell.rowId}/${activeCell.columnId}` : "none"} · Selected:{" "}
      {selectedCell ? `${selectedCell.rowId}/${selectedCell.columnId}` : "none"}
    </p>
  );
}

export function App() {
  return (
    <>
      <SelectionStatus grid={grid} />
      <Grid instance={grid} aria-label="People">
        <GridBody>
          {grid.rows.map((row) => (
            <GridRow key={row.id} rowId={row.id}>
              <GridCell columnId="name">{row.name}</GridCell>
            </GridRow>
          ))}
        </GridBody>
      </Grid>
    </>
  );
}
```

## Example: custom behavior with functions

```tsx
import { useDataGridHistory } from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type Person = { id: number; name: string };

function Toolbar({ grid }: { grid: DataGrid<Person, number, string> }) {
  const history = useDataGridHistory(grid);

  const copy = async () => {
    const result = grid.copySelection();
    if (result.status === "copied") {
      await navigator.clipboard.writeText(result.text);
    }
  };

  return (
    <>
      <button type="button" onClick={() => void grid.undo()} disabled={!history.canUndo}>
        Undo
      </button>
      <button type="button" onClick={() => void grid.redo()} disabled={!history.canRedo}>
        Redo
      </button>
      <button type="button" onClick={() => void copy()}>
        Copy
      </button>
    </>
  );
}
```

`copySelection` is synchronous. If you use `cutSelection` or `pasteText`, they resolve after
your application batch callback finishes.

## Feature notes

### Editing

`createDataGrid` accepts `validateEdit` and `commitEdit`. `validateEdit` may return a promise;
`commitEdit` may be async. Results are guarded by session ID and draft revision. Commit and cancel
are explicit; the grid never commits on blur, unmount, or scroll. Custom editors receive the
editor contract documented in the [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md#editor-contract).

### Runtime capabilities, cell state and modules

- `grid.setCapabilities(next)` and `grid.setCellEditabilityResolver(fn | null)` change behavior
  without recreating the instance; selection, history and sizing survive. The Prebuilt `DataGrid`
  applies its `features` this way.
- `useDataGridCell` also returns `isSelectedCell`, `inRange`, `isRangeAnchor` and `rangeEdges`, and
  its `cellProps` add `data-range-edge="top right"` / `data-range-anchor` for CSS-only range styling.
- `createDataGrid({ modules })` composes feature modules; read one with `grid.getModule(name)` or
  `useDataGridModule(grid, name)`.
- `useDataGridKeyboard(grid, { bindings })` rebinds or disables key chords. Delete/Backspace,
  Ctrl/Cmd+arrows, Shift+Space, Ctrl/Cmd+Space and Ctrl/Cmd+A are on by default.
- `isDataGridSuccess(result)`, `isDataGridNoop(result)` and `isDataGridError(error)` classify
  command results and thrown `DG####` errors. In development, the adapter warns (once) about an
  unstable `getRowId`, a columns array that changes identity every render, history without
  `commitCellChanges`, paste without `commitCellChanges`, and focus on an unmounted cell without
  `scrollToCell`.

### Sorting, filtering, search, tree and pagination

Install modules once: `createDataGrid({ modules: [sorting(), filtering(), search(), tree({ getParentId }), pagination()] })`.

- `useDataGridSorting(grid)`, `getDataGridSortHeaderProps(grid, columnId)` (`aria-sort`, click with
  Shift for multi-sort, Enter/Space, `data-sort`, `data-sort-index`).
- `useDataGridFilters(grid)`, `useDataGridColumnFilter(grid, columnId)`,
  `getDataGridFilterInputProps(grid, columnId)`; filter helpers (`includesText`, `equals`,
  `between`, ...) and comparators (`compareText`, ...) are named exports.
- `useDataGridSearch(grid)`: `setQuery`, `next`/`previous` (focuses the match); cells expose
  `searchMatch` / `searchCurrent` and `data-search-match`.
- `useDataGridTree(grid)`, `getDataGridTreeRowProps(grid, rowId)` (`aria-level`, `aria-expanded`,
  `aria-setsize`, `aria-posinset`), `flattenSubRows` for nested data; the container becomes a
  `treegrid`, ArrowRight/ArrowLeft expand/collapse/move to the parent on the first column.
- `useDataGridPagination(grid)`.
- Prebuilt: `features={{ sorting, filtering, tree, pagination }}` with plain-markup defaults and
  app-owned labels. Row data is never mutated; hidden rows are not rendered.

### Grouping and aggregation

`createDataGrid({ modules: [grouping({ initial: ['region', 'city'], footer: true })] })` (not with
`tree`). Columns opt in with `aggregate` (`"sum" | "avg" | "min" | "max" | "count" |
"countDistinct"` or a function) and `group.value`. Group headers and the footer are synthetic
rows: `rowId`s from the view can be `DataGridGroupRowId`s, they are never editable, paste and cut
skip them, and your row callbacks (`rowProps`, `cell`, `getRowHeader`) only see data rows. Hooks:
`useDataGridGrouping`, `getDataGridGroupRowProps` (`aria-level`, `aria-expanded`, `aria-setsize`,
`aria-posinset`, `data-row-kind`), `useDataGridAggregate`. Prebuilt: `features.grouping`
(`columns`, `defaultExpanded`, `footer`, `toggleLabel`, `groupLabel`). The container becomes a
`treegrid` and ArrowRight/ArrowLeft expand, collapse or move to the parent on the first column.

### Column layout

`createDataGrid({ modules: [columnLayout({ initial: { hidden, order, pinned }, groups, onChange })] })`
or Prebuilt `features.columns`. Hidden columns are not rendered and leave the navigation order; the
last visible column cannot be hidden (`last-visible`). Pinned columns are placed first/last and get
`data-pinned`/`data-pinned-edge`; `useDataGridPinnedOffsets` returns sticky styles to apply.
`groups` build multi-level headers (`useDataGridHeaderRows`); a group header spans
`aria-colspan` columns and clicking it selects that span. Hooks: `useDataGridColumnLayout`,
`useDataGridColumnVisibility` (data for an app-owned columns menu),
`getDataGridColumnDragProps` (pointer drag with temporary window listeners cleaned up on
up/cancel/blur, plus Ctrl/Cmd+Shift+Arrow), `useDataGridColumnDragState`,
`useDataGridContainerWidth` (measures the body so columns with `flex` fill it; a user resize makes a
column fixed again). Column definitions accept `hideable`, `reorderable` and `flex`. Move and
visibility announcements stay app-owned (`onMove` receives the command status).

### Row features

`createDataGrid({ modules: [rows({ selection, detail, pinnedRows, commitRowChanges, createRow, cloneRow })] })`
or Prebuilt `features.rowSelection`, `rowDetail`, `pinnedRows`, `rowOperations`. Row selection (checked rows) is
separate from the cell range; select-all is O(1). Hooks: `useDataGridRows` (summary, commands),
`useDataGridRowChecked` / `useDataGridRowCheckbox` (only that row re-renders), `getDataGridRowCheckboxProps`
(Shift+click range), `useDataGridSelectAllCheckbox` (`indeterminate`, `aria-checked="mixed"`),
`useDataGridRowDetail` (`buttonProps`, `panelProps`), `useDataGridPinnedRowOffsets`,
`getDataGridRowDragHandleProps` + `useDataGridRowDragState` (pointer drag with cleanup, Alt+Shift+Arrow).
The grid never mutates rows: `commitRowChanges` receives `insert` / `delete` / `move` operations and `undoRows` /
`redoRows` replay their inverses with conflict checks. Labels, counts and result announcements stay app-owned. In
Prebuilt the controls column sits after the row header and shifts `aria-colindex`; the detail panel is a plain row
without `aria-rowindex`.

### Spreadsheet editing

`grid.transaction(tx => { tx.set(cell, value) }, { label })`, `grid.planFill` / `grid.applyFill`,
`grid.fillSelection("down" | "right")` and `grid.commitEditToRange(sessionId)` return `DataGridWriteResult`-style
results. Prebuilt `features.fillHandle` renders a handle on the range corner; headless apps use
`getDataGridFillHandleProps(grid, { mode, onResult })` (pointer drag with temporary window listeners removed on
up/cancel/blur) and `useDataGridFillPreview(grid)` to draw the target outline. `useDataGridCellError(grid, cell)`
returns the last validation error of a failed paste/fill/replace. `useDataGridSearch` gained `replaceCurrent` and
`replaceAll`. Keyboard: `enterDirection`, and opt-in `bindings: { "fill-down": [{ key: "d", mod: true }] }`
(Ctrl+D/Ctrl+R/Ctrl+F/Ctrl+H stay unbound so browser shortcuts keep working). Clipboard: `formats: ["text", "html"]`
writes and reads HTML tables (Prebuilt default), and `pasteFill: "tile"` repeats a pasted block over a larger range
(Prebuilt default). Not implemented: multi-range selection, `onPasteParse`, rich/Excel-only formats, auto-scroll
during a fill drag (range drag auto-scroll is available through `useDataGridAutoScroll`).

### Capabilities and read-only mode

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  capabilities: {
    editable: false,
    selectable: true,
    rangeSelectable: false,
    clipboard: { copy: true, cut: false, paste: false },
  },
  isCellEditable: ({ columnId }) => columnId !== "id",
});
```

Capabilities are fixed for the instance. Read-only cells emit `aria-readonly`; no disabled
capability model is implemented.

### Clipboard

Use `useDataGridClipboard` for browser copy/cut/paste events, or call `grid.copySelection()`,
`grid.cutSelection()`, `grid.pasteText(text)`, and `grid.clearSelectedCells()` from a toolbar.
The external format is TSV text. Paste uses `validateCellChange` and `commitCellChanges`; the grid
never mutates rows itself. Columns may provide a `clipboardCodec` for typed serialization/parsing.

### History

Configure `history: { enabled: true, limit?: number }`. `useDataGridHistory` exposes availability,
and `grid.undo()` / `grid.redo()` perform writes through `commitCellChanges`. History stores
affected-cell previous/new values only, not full-grid snapshots.

### Sizing and auto-fit

Sizing is configured through `sizing` and can be controlled with `setColumnWidth`,
`setRowHeight`, reset methods, and resize hooks. Auto-fit is user-triggered; virtualized grids can
provide `sizing.autoFit.measureColumn`/`measureRow` to measure off-window content. Resize history
is not implemented.

### Context menu

`useDataGridContextMenu` returns state, built-in/custom actions, execution, close, and native
context-menu props (`onContextMenu` and `onKeyDown`). The keyboard prop opens the menu for the
focused cell with Shift+F10 or the ContextMenu key. Menu DOM, CSS, positioning, icons, keyboard
roving, Escape handling, and outside-click behavior remain application-owned when using the hook
directly; the Prebuilt `contextMenu` option composes those mechanics for you. Built-in clipboard
actions require `navigator.clipboard`; permission failures are returned as failed results.

### Editing interaction

`useDataGridEditInteraction(grid, behavior)` returns `{ onDoubleClick }` and installs the configured
dismiss listener. Attach the handler to the grid root. Policies never commit on scroll or unmount,
and `cellClick: "commit"` does not move selection when validation rejects the commit.

### Editor utilities

`useDataGridEditorFocusTarget(ref, registerFocusTarget)` registers the mounted element and clears it
on unmount. `useDataGridEditorKeyboard({ commit, cancel, onKeyDown? })` returns an IME-safe handler:
Tab stays with grid navigation, Enter commits, Escape cancels, and a custom `onKeyDown` can opt out
with `preventDefault`. These utilities do not add blur/unmount commits.

### Announcements and frozen layout

`useDataGridAnnouncements` announces grid activity to screen readers through the page-wide live region of
`@zealakit/ui-engine`. You render nothing for it; it returns `announce` for messages of your own, and
labels and messages remain application-owned.

`useDataGridFrozenLayout(grid, { frozenRows, frozenColumns: idOrIndex[], … })` — pin headers and key columns in custom markup
returns sticky style helpers plus deterministic metadata. It supports multiple leading columns,
frozen rows, row-header gutters, and header/row intersections. Offsets recalculate on sizing and
view changes, so resizing, reordering, and hidden columns are reflected automatically.

| Result                                                                         | Use                                                                                        |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `getCellLayout(cell)`                                                          | `region` (`frozen-row`, `frozen-column`, `intersection`), `top`, `left`, `zIndex`, `style` |
| `getHeaderCellLayout(columnId)`                                                | Header sticky style, frozen-column offset, and z-index                                     |
| `getRowHeaderLayout(rowId)`                                                    | Row-header gutter style, frozen-row top, and z-index                                       |
| `getRowLayout(rowId)`                                                          | Frozen row style and offset                                                                |
| `getCellStyle` / `getHeaderCellStyle` / `getRowHeaderStyle` / `getCornerStyle` | Style-only compatibility helpers                                                           |

The hook never renders markup and adds no colors, backgrounds, or shadows. The application owns the
scroll container, DOM structure, visual styling, and whether a row header exists. Prebuilt
`frozenLayout` composes the same helper and adds `data-frozen-*` markers for application CSS.

### Virtualization

Two options, both keeping cell registration by stable `{ rowId, columnId }` identity (remounting a
cell or editor restores the session and focus; unmounting never commits or cancels).

**Built-in (optional, no dependency).** `useDataGridVirtualizer(grid, { scrollElementRef, axis?, overscan?,
columnOverscan?, keepRowIds?, keepColumnIds?, maxScrollSize? })` returns `{ rowItems, columnItems, totalHeight,
totalWidth, rowScale, columnScale, scrollToCell, measureRow, measureRowRef }`.

- Sizes come from Core sizing; a Fenwick prefix-sum index per axis makes one resize O(log n).
- It registers as the grid's `scrollToCell` handler while mounted (restoring the previous one on unmount), so
  pending focus, `focusTimeoutMs` and latest-request-wins work unchanged.
- `measureRow` / `measureRowRef(rowId)` (ResizeObserver) write measured heights into Core sizing; when a row
  above the viewport changes size the scroll position is kept stable.
- `axis: "both"` also windows columns; `keepRowIds` / `keepColumnIds` keep (pinned) items mounted.
- Content taller than `maxScrollSize` (default 10,000,000 px) scrolls through a scale factor; `item.start` is
  already translated to DOM coordinates.
- `useDataGridAutoScroll({ scrollElementRef })` scrolls on `requestAnimationFrame` while a drag is near or past
  an edge. Pass it as `autoScroll` to `Grid` (or to `useDataGridRangeSelection(grid, { autoScroll })`) and the
  range keeps extending while the container scrolls.
- Prebuilt: `features.virtualization: true | false | { overscan?, height? }` windows rows inside an owned scroll
  viewport (`height`, default 480px). It is automatic above 1000 rows; pass `false` to render every row.
  Spacer `<tr data-data-grid-spacer>` rows keep offsets and `aria-rowcount`/`aria-rowindex` use the full position.

**App-owned.** Use TanStack Virtual / react-window and `virtualization.scrollToCell` plus `focusTimeoutMs` for
unmounted focus targets. Prefer the built-in hook when you do not already have a virtualizer.

### Accessibility, RTL, touch and messages

- **State markers.** Cells carry `data-active`, `data-selected` (the single selected cell), `data-in-range` and
  `data-editing` next to `data-range-edge`/`data-range-anchor`, so high-contrast CSS can target every state:

  ```css
  @media (forced-colors: active) {
    [data-active] { outline: 2px solid Highlight; }
    [data-in-range] { background: Highlight; color: HighlightText; forced-color-adjust: none; }
    [data-editing] { outline: 2px solid CanvasText; }
  }
  ```

- **ARIA selection pattern** (APG grid): cells carry `aria-selected` for the selected cell and the range; row
  selection (checkbox column) is separate state, so rows are not given `aria-selected` by the headless layers.
- **Tab.** `keyboardOptions.tabBehavior: "navigate"` (default) keeps Tab/Shift+Tab as grid navigation;
  `"exit"` leaves them to the browser while not editing. Prebuilt keeps `navigate`.
- **RTL.** `keyboardOptions.direction` (`"auto"` reads the computed `direction`) swaps ArrowLeft/ArrowRight before
  Core sees them; Home/End stay logical. Column resize deltas and keys flip in RTL, handles and the fill handle use
  logical insets, and `useDataGridPinnedOffsets(grid, { direction: "rtl" })` swaps the physical sticky side
  (`start`/`end` map aliases mirror `left`/`right`). `data-range-edge` sides are in displayed (logical) order.
- **Touch and pen.** A tap selects; pressing and holding for `longPressMs` (default 500, `Grid` prop /
  `useDataGridRangeSelection(grid, { longPressMs })`) starts a range that extends as you drag. Moving first leaves
  the gesture to native panning, and `touch-action: none` is set on the grid only while the range drag runs.
  Give resize handles a 24 px hit target on coarse pointers with `@media (pointer: coarse)`.
- **Messages (Prebuilt only).** `<DataGrid messages={dataGridMessagesVi} />` or a partial override
  (`messages={{ noRows: "Nothing here" }}`) replaces every Prebuilt string: empty states, row/group/detail labels,
  pager, filters, resize labels, editor labels, Yes/No, context-menu labels and built-in validation errors.
  `dataGridMessagesEn`, `dataGridMessagesVi` and `dataGridMessagesZhCN` are separate root exports. The
  context-menu hook accepts `labels` for its built-in actions; Hooks and Base add no new strings.

### Server-side data

```ts
const grid = createDataGrid<Row, number, string>({
  dataSource: {
    async getRows({ start, end, sorting, filters, signal }) {
      const res = await fetch(`/api/rows?${toQuery({ start, end, sorting, filters })}`, { signal });
      const body = await res.json();
      return { rows: body.rows, rowCount: body.total }; // omit rowCount for infinite mode
    },
  },
  rowCount: "unknown", // or the known total
  blockSize: 100,
  maxBlocksInCache: 50,
  columns,
  getRowId: (row) => row.id,
  modules: [sorting({ manual: true }), filtering({ manual: true })],
  writes: "optimistic",
  commitEdit: ({ cell, value }) => save(cell, value), // reject to roll back
  onWriteError: ({ cells, error }) => toast(error),
  applyCellChange: (row, columnId, value) => ({ ...row, [columnId]: value }), // else the block refetches
});
```

- Rows load in blocks; unloaded positions are placeholder rows with IDs `{ kind: "placeholder", index }`
  (`grid.server.isPlaceholder(id)`). They are navigable, never editable, copy as empty and cells expose
  `loading` / `data-loading` for skeletons. When a block loads, an active cell on a placeholder moves to the real
  row at the same position (positions are a placeholder's only identity).
- Changing the sorting/filter model aborts in-flight requests (`signal`), clears the cache and requests the visible
  range again; stale or out-of-order responses are discarded. The active/editing row's block is never evicted.
- `grid.server`: `ensureRange`, `getLoadingState`/`useDataGridLoading(grid)`, `retryBlock`, `refresh({ purge })`,
  `getRowCount`, `getPendingWrites`/`useDataGridPendingWrites(grid)`. `useDataGridVirtualizer` requests the blocks
  under its window automatically.
- **Writes.** `commitEdit`/`commitCellChanges` stay yours. `writes: "optimistic"` shows the written value through a
  per-cell overlay while the call is in flight. A rejected call drops the overlay, calls `onWriteError` and is a
  failed commit for Core, so nothing is recorded in history. The commit resolves only after the server did, so
  an edit stays open until then; a confirmed write patches the cache (`applyCellChange`) or refetches the block
  and keeps the overlay until the server row arrives.
- **Recipes.** REST: put `start/end/sorting/filters` in the query string and forward `signal`. GraphQL cursor
  pagination: keep a `cursor` per block index in the source and fetch sequentially for `start`. TanStack Query:
  call `queryClient.fetchQuery({ queryKey: [..., start, end, sorting, filters], queryFn })` inside `getRows` and
  invalidate with `grid.server.refresh()`.
- Limits: find/search covers loaded rows only; copy of unloaded rows copies empty cells; select-all uses the rows
  module's exclude mode; rows beyond the loaded ones cannot be pasted into (placeholders are not editable). Do not
  replace columns with `updateView({ columns })` in server mode (the wrapped accessors would be lost).

### Layout persistence, CSV export/import, print

```ts
// Save the user's layout (debounced; Core notifies synchronously).
useDataGridLayoutState(grid, {
  debounceMs: 300,
  onChange: (state) => localStorage.setItem("grid", JSON.stringify(state)),
});

// Restore it. Input is untrusted: it is validated, never throws and reports what it dropped.
const result = setDataGridLayoutState(grid, JSON.parse(localStorage.getItem("grid") ?? "null"));
// { status: "applied" | "unchanged" | "invalid", dropped: ["widths:ghost"], issues: [...] }
```

- `DataGridLayoutState` is version-tagged JSON: `columnView` (order/hidden/pinned), `columnWidths`, `rowHeights`
  (opt-in), `sorting`, `filters`, `grouping`, `expanded` (tree) and `pagination.pageSize`. IDs are stored with
  `serializeId` (default `String`) and matched back against the grid's known columns/rows; unknown ones are dropped
  and listed in `dropped`. `include` limits the sections; `merge: false` resets widths the state does not mention.
  Widths go through the sizing constraints, arrays are capped, `__proto__`-style keys are ignored, and a restore
  that equals the current layout touches nothing (`status: "unchanged"`, no notifications). Group expansion and
  row heights of rows that are not displayed need `parseRowId`.
- **CSV.** `exportDataGridCsv(grid, { scope, delimiter, bom, headers, getHeader, formulaGuard })` (RFC 4180;
  `formulaGuard` defaults to `"prefix-quote"`, numbers are never guarded, `clipboardCodec.serialize` is used).
  Scopes: `"all"` (every displayed row, hidden columns included), `"visible"` (displayed columns) and
  `"selection"` (the range or cell). `exportDataGridCsvChunks` is an async generator for big grids and, with a
  server `dataSource`, loads each block before yielding it. `importDataGridCsv(grid, text, { delimiter: "auto",
  hasHeader, target })` parses with the same codec and pastes through `pasteText`, so editability, validation,
  `commitCellChanges` and history (one operation) all apply. `useDataGridExport(grid)` binds `toCsv`, `getMatrix`,
  `download(filename)` (Blob URL, revoked right away) and `print`.
- **XLSX recipe (no dependency).** `getDataGridExportMatrix(grid, { scope, getHeader })` returns
  `{ headers, rows, columnIds, rowIds, columnWidths }`; with SheetJS:
  `const ws = XLSX.utils.aoa_to_sheet([m.headers, ...m.rows]); ws["!cols"] = m.columnWidths.map((wpx) => ({ wpx }));`.
- **Print.** `getDataGridPrintModel(grid)` (header rows incl. column groups + display text) and
  `printDataGrid(grid, { title, styles })`, which renders an escaped, non-virtualized `<table>` into a hidden
  iframe and calls `print()`.
- **Prebuilt.** `features.export: true | { filename, delimiter, scope }` adds "Export CSV" to the context menu
  (needs `contextMenu`); its label comes from `messages.exportCsv`.

### TanStack Table interop

TanStack Table keeps the row model (sorting, filtering, grouping, pagination) and the column definitions; the grid
adds editing, range selection, clipboard, history and focus. Pick one row model: do not install the grid's
`sorting`/`filtering`/`grouping`/`pagination` modules next to TanStack's.

```ts
const table = useReactTable({ data, columns, state, getCoreRowModel: getCoreRowModel(), /* … */ });
const binding = useMemo(
  () =>
    fromTanStackTable(table, {
      commitCellChanges: (changes) => save(changes),
      columns: { name: { component: NameEditor } }, // editors and codecs by column id
    }),
  [], // create once
);

useEffect(() => binding.sync(), [table.getRowModel().rows, table.getVisibleLeafColumns().length]);
```

`fromTanStackTable(table, options)` returns `{ grid, sync, dispose }`. Row IDs are TanStack row IDs, columns are
`table.getVisibleLeafColumns()` (their `accessorFn` reads the value), and `sync()` calls `updateView`, so the
selection and an active edit survive by ID (a selection on a row that left the page moves onto a displayed
row). Only a structural `TanStackTableLike` is required, so there is no `@tanstack/*` dependency.

## When to use this layer

Use Hooks & Functions when:

- the grid markup is entirely application-owned;
- you are building a toolbar, status bar, context menu, or custom editor;
- you need a custom integration with an app-owned virtual window or data source;
- you want to share the same instance with Prebuilt or Base UI.

For structure, use [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md). For a complete default UI, use
[Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md).
