# @zealakit/datagrid-react

> **English** · [Tiếng Việt](https://github.com/zealakit/data-grid/blob/main/packages/react/README_VI.md) · [中文](https://github.com/zealakit/data-grid/blob/main/packages/react/README_CN.md)

The headless React adapter for Zealakit Data Grid. You write the table and the editors; the library handles state,
keyboard navigation, configurable click activation, editing, selection, clipboard, context menu and undo/redo.

- **Version:** `1.0.0`
- **Peer dependency:** React `^18.0.0 || ^19.0.0`
- **Bundle:** ESM only, TypeScript declarations included, no runtime dependencies

---

## 1. What is a "headless" grid?

There is no `<DataGrid />` component that renders a table for you. Instead you get:

| You own                                          | The library owns                                         |
| ------------------------------------------------ | -------------------------------------------------------- |
| `<table>`, `<tr>`, `<td>`, CSS, scroll container | Which cell is active, selected, or being edited          |
| Row data and where it is stored                  | Keyboard navigation and focus movement                   |
| Editor components (input, select, date…)         | The editing lifecycle (start → validate → commit/cancel) |
| Saving committed values                          | Selection, ranges, clipboard plans, undo/redo stacks     |

That is why a grid can look like a spreadsheet in one app and like a plain data table in
another, while behaving the same.

## 2. Install

```bash
npm install @zealakit/datagrid-react
```

The private core (`@zealakit/datagrid-core`) is bundled inside this package, so install only the
adapter. React is a peer dependency (`^18 || ^19`) — your app already has it.

## 3. Quick start (a working grid)

```tsx
import {
  createDataGrid,
  getDataGridColumnHeaderProps,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/datagrid-react";
import type { DataGridColumn } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const rows: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns: DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

// Create ONE instance for the lifetime of the screen — not inside render.
const grid = createDataGrid<Person, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
});

function Cell({ row, column }: { row: Person; column: DataGridColumn<Person, number, string> }) {
  const { cellProps } = useDataGridCell(grid, { rowId: row.id, columnId: column.id });

  return <td {...cellProps}>{String(column.getValue(row))}</td>;
}

export function PeopleGrid() {
  const onKeyDown = useDataGridKeyboard(grid);
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: rows.length + 1, // + header row
    columnCount: columns.length,
  });

  return (
    <table {...gridProps} aria-label="People" onKeyDown={onKeyDown}>
      <thead>
        <tr {...getDataGridRowProps({ rowIndex: 1 })}>
          {columns.map((column, index) => (
            <th
              key={column.id}
              {...getDataGridColumnHeaderProps({ columnIndex: index + 1 })}
              scope="col"
            >
              {column.id}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.id} {...getDataGridRowProps({ rowIndex: index + 2 })}>
            {columns.map((column) => (
              <Cell key={column.id} row={row} column={column} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

Click a cell, then use the arrow keys. The active cell is the only tab stop in the grid.

## 3.1 Simple API (managed `DataGrid`)

The managed `DataGrid` component composes the same Advanced instance, Components API, editors,
selection, keyboard, clipboard, history, and sizing. It is the fastest entry point; the hooks and
composition APIs above remain available.

| Choose the Simple API when…                                                                                  | Choose the Advanced API when…                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| You want managed row/column setup, default editors, feature flags, and `onGridReady` access to the instance. | You need to own instance creation, render a custom row structure, integrate an app-owned virtual window, add a toolbar/context-menu UI, or control capability policy directly. |
| The grid can render the controlled `rows` it receives.                                                       | Rows are windowed/unmounted by an application virtualizer or a custom data source.                                                                                             |

```tsx
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type User = {
  id: string;
  name: string;
  age: number;
  status: "active" | "inactive";
  joined: string;
};

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "age", header: "Age", accessorKey: "age", type: "number", editable: true },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: ["active", "inactive"] as const,
    editable: true,
  },
  { id: "joined", header: "Joined", accessorKey: "joined", type: "date", editable: true },
] satisfies DataGridColumns<User>;

export function UsersGrid({ users }: { readonly users: readonly User[] }) {
  const apply = (change: DataGridCellChange<User, string, string>) => {
    // Update application data immutably, then render the new rows.
  };

  return (
    <DataGrid
      rows={users}
      columns={columns}
      getRowId={(row) => row.id}
      features={{
        selection: "range",
        clipboard: true,
        history: true,
        columnResizing: true,
        rowResizing: false,
      }}
      onCellChange={apply}
      onCellsChange={(changes) => {
        // Atomic batch write for cut/paste/clear/undo/redo.
      }}
      onGridReady={(grid) => {
        // Same Advanced instance and hooks; no second instance type.
      }}
    />
  );
}
```

### Column types and editors

| Type      | Display         | Default editor           | Value contract          |
| --------- | --------------- | ------------------------ | ----------------------- |
| `text`    | String          | Text input               | `string`                |
| `number`  | String          | Numeric input            | `number`                |
| `select`  | Option label    | Native select            | Actual option value     |
| `date`    | ISO date        | Date input               | ISO `YYYY-MM-DD` string |
| `boolean` | Yes/No          | Checkbox                 | `boolean`               |
| `custom`  | String fallback | Custom `editor` required | Any                     |

Select options may be plain values or `{ value, label, disabled? }` objects; the actual value is
stored and the label is displayed. `date` uses ISO strings and does not perform timezone
conversion. Use a custom formatter/editor for `Date` objects. A custom `cell` renderer,
`formatValue`, `editor`, or `validate` overrides or extends the default behavior. Set `editable: false` (or omit `editable`) for read-only columns in
an otherwise editable grid; their cells stay inert while other columns edit.

Custom editors receive typed `value`, `initialValue`, and `setValue` through
`DataGridColumnEditorProps<TRow, TValue>` and still use the existing session lifecycle.

### Rendering customization

Use the column render functions for content and the `*Props` hooks for safe attributes.
Content replaces only the visible cell/header body; the grid still owns the cell/header element,
identity, selection, focus, and resize affordances.

```tsx
const columns = [
  {
    id: "status",
    accessorKey: "status",
    header: ({ columnIndex }) => <span>Status ({columnIndex})</span>,
    headerProps: { "data-column": "status", className: "status-header" },
    cell: ({ value, row }) => <StatusBadge status={value} owner={row.owner} />,
    cellProps: ({ selected, value }) => ({
      ...(selected ? { className: "is-selected" } : {}),
      "data-status": value,
      "aria-label": `Status: ${value}`,
    }),
  },
] satisfies DataGridColumns<User>;

<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  rowProps={({ row, rowIndex }) => ({
    className: rowIndex % 2 === 0 ? "row-even" : "row-odd",
    "data-owner": row.owner,
  })}
  getRowHeader={({ label, row }) => (
    <span>
      {label} · {row.owner}
    </span>
  )}
/>;
```

| Hook           | Context                                                           | Purpose                               |
| -------------- | ----------------------------------------------------------------- | ------------------------------------- |
| `cell`         | row, rowIndex, column, value, active, selected, editing, editable | Custom cell body                      |
| `cellProps`    | same as `cell`                                                    | Safe cell attributes/classes/styles   |
| `header`       | column, one-based columnIndex                                     | Custom header body                    |
| `headerProps`  | column, one-based columnIndex                                     | Safe header attributes/classes/styles |
| `rowProps`     | row, rowId, zero-based rowIndex                                   | Safe row attributes/classes/styles    |
| `getRowHeader` | row, rowId, zero-based rowIndex, label, selected                  | Custom visible row-header content     |

#### Composition precedence

1. **Grid-managed behavior wins.** Cell/row/header identity, role, `aria-selected`,
   `aria-readonly`, indices, roving tab index, focus ref, `data-data-grid-cell`, header
   selection/resize handlers, and row height stay grid-owned. Attempts to set those through the
   Simple `*Props` hooks are rejected by TypeScript and ignored by the runtime merge.
2. **Default Simple markup/classes and required styles** remain. `className` and `style` merge
   with custom values; required positioning/height wins conflicts.
3. **Column/grid customization applies last** for safe attributes, `className`, `style`, and
   `data-*`. `cell`/`header` content replaces the default body but not the element or its
   interactions. `getRowHeader` replaces the visible label only; the row resize handle remains.
4. **Custom editor wins over the built-in editor** and keeps the same draft, validation,
   commit/cancel, focus, and error contract. Editor-specific configuration can be passed by
   closing over it in the editor component or by creating a configured editor component.

Cell and row event handlers are normal application handlers; because the grid's pointer,
keyboard, and clipboard listeners live on the grid root, they still run unless the application
explicitly stops propagation. Header event handlers are intentionally not exposed through
`headerProps`; put interactive controls in the header content instead.

`cellProps`/`headerProps` can be objects or functions of the documented context. Row/cell
structural replacement (a render function for the whole row) is not exposed; use the Advanced
Components API when the row element itself must be replaced.

### Features

| Feature          | Default                                         | Requires                                                   |
| ---------------- | ----------------------------------------------- | ---------------------------------------------------------- |
| `selection`      | `"cell"`                                        | —                                                          |
| `editing`        | enabled when a writer and editable column exist | `onCellChange` or `onCellsChange`                          |
| `clipboard`      | disabled                                        | selection; cut/paste also need editing and `onCellsChange` |
| `history`        | disabled                                        | `onCellsChange` for undo/redo writes; limit `0` disables   |
| `columnResizing` | disabled                                        | existing sizing defaults                                   |
| `rowResizing`    | disabled                                        | row headers are enabled automatically                      |
| `rowHeaders`     | `false` (or implied by `rowResizing`)           | —                                                          |

Capability-backed features (`selection`, `editing`, `clipboard`, `history`) are fixed for an
instance. Changing them after mount recreates the managed instance safely; an active edit is kept
open until it commits or cancels, and is never cancelled implicitly. The new instance restores
selection when its IDs still exist. Resizing and row headers are presentation-only and update
without recreation. History uses the existing operation stack with committed-value recording for
immutable React updates.

Clipboard copy works with selection alone. Cut/paste and undo/redo also need `onCellsChange`
because the grid never mutates application rows:

```tsx
const applyChanges = (changes: readonly DataGridCellChange<User, string, string>[]) =>
  setRows((current) => changes.reduce((rows, change) => applyOne(rows, change), current));

<DataGrid
  // ...
  features={{ selection: "range", clipboard: true, history: true }}
  onCellChange={(change) => setRows((current) => applyOne(current, change))}
  onCellsChange={applyChanges}
/>;
```

### Lifecycle and interoperability

- One instance per mounted `DataGrid`; ordinary rerenders and row/column updates do not recreate it.
- `onGridReady` receives the same `DataGrid` instance type used by `createDataGrid`; all existing
  hooks and commands work on it.
- Rows remain controlled. `onCellChange` handles a single edit; `onCellsChange` handles atomic
  batches. Update rows immutably; the managed grid applies `updateView` after the session closes.
- When an editing session is open, external row/column updates are deferred until it closes, so a
  commit is not invalidated by an immutable row replacement.
- Existing Advanced exports, `createDataGrid`, and the composition components are unchanged.

### Large data and virtualization

The managed grid is not a virtualizer: it renders every row passed in `rows`. If you need an
application-owned window over a larger dataset, use the Advanced `createDataGrid` + `Grid`
composition described in [Virtualization](#17-virtualization) and pass
`virtualization.scrollToCell`; the Simple component has no windowing prop and does not duplicate
that integration. `onGridReady` exposes the instance, but exposing it does not add windowing.

### Simple API limits

- No default toolbar or context-menu UI; use the Advanced context-menu hook and your own markup.
- The Simple grid renders every row passed in `rows`. It does not expose a virtualizer or a
  row-windowing prop. For large/app-owned virtualized datasets, use the Advanced
  `createDataGrid` + `Grid` composition with `virtualization.scrollToCell` (see the virtualized
  playground example).
- The table root's `role`, `tabIndex`, `aria-rowcount`, `aria-colcount`,
  `aria-multiselectable`, and `aria-readonly` are grid-managed. Pass `aria-label`,
  `aria-describedby`, `className`, `style`, `id`, `data-*`, and composed root event handlers as
  needed. If you need to replace those table-level semantics, use the Advanced `Grid`
  component directly.
- `date` uses ISO strings; `Date` objects require a custom formatter/editor.
- Computed `getValue` columns expose `unknown` renderer values; accessor columns infer values.
- Batch features require `onCellsChange`; a single writer alone supports editing but not cut/paste
  or undo/redo.
- Capability changes recreate the managed instance and do not migrate history contents.

## 4. Mental model (read this once)

1. **One instance.** `createDataGrid(...)` returns a `DataGrid` object. Create it once, outside
   React renders (module scope or a long-lived container), and pass it down. There is no
   provider and no context.
2. **Cells have identity.** A cell is `{ rowId, columnId }`. `rowId` comes from `getRowId`.
   Never use array indexes for state — rows can be filtered, sorted, or unmounted.
3. **One of each.** A grid has at most one active cell, one selected cell, one range and one
   editing session. Selection changes throw while an edit is open: commit or cancel first.
4. **Drafts are not data.** Editing keeps `initialValue` and `draftValue` on the session. Your
   rows change only inside `commitEdit` / `commitCellChanges`.
5. **Subscribe, don't poll.** `useDataGridCell` subscribes to one cell, so an edit rerenders
   that cell only. `useDataGridState` is for toolbars and status bars.

## 5. Editing

### 5.1 Wire the callbacks

```ts
const grid = createDataGrid<Person, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit: ({ column, value }) =>
    String(value ?? "").trim()
      ? { valid: true }
      : { valid: false, error: `${column.id} is required` },
  commitEdit: ({ row, column, value }) => {
    // Your data, your rules. Mutate the row or replace state — the grid does not care.
    (row as Record<string, unknown>)[String(column.id)] = value;
  },
});
```

`validateEdit` may return a promise; the session shows `validating` / `committing` while it
resolves. `commitEdit` may also be async. Results are discarded if the session changed
meanwhile (`superseded`) or was cancelled.

### 5.2 Mount the editor

`DataGridEditor` renders the column's editor only for the editing cell:

```tsx
<td {...cellProps} onDoubleClick={() => grid.beginEdit({ rowId, columnId })}>
  {editing ? <DataGridEditor grid={grid} cell={{ rowId, columnId }} /> : value}
</td>;
```

Or, with the Components API, `<GridEditor />` inside `<GridCell>` (no props needed).

### 5.3 Write a custom editor

An editor is a normal React component that receives a fixed contract:

```tsx
import { useEffect, useRef } from "react";
import type { DataGridEditorProps } from "@zealakit/datagrid-react";

export function TextEditor({
  value,
  a11y,
  error,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
}: DataGridEditorProps<Person, number, string>) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Tell the adapter which element should get focus (works for portals too).
  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <>
      <input
        {...a11y.editorProps} // aria-invalid / aria-busy / aria-describedby
        ref={inputRef}
        value={String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") event.stopPropagation(); // Tab stays a grid key
          if (event.key === "Enter") {
            event.preventDefault();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? <span {...a11y.errorProps}>{String(error.cause)}</span> : null}
    </>
  );
}
```

Rules that keep the contract simple:

- Call `registerFocusTarget` with your primary control; call it again when focus moves into a
  popover, and back when it returns.
- Commit and cancel **explicitly**. The library never commits on blur, on unmount, or because a
  virtualized cell scrolled away.
- Stop propagation for keys you handle; **let Tab through** so commit-and-move still works.
- For IME, do not call `preventDefault()` on Enter while composing
  (`event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229`).

Attach it per column with `component`:

```ts
const columns: DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: TextEditor },
];
```

## 6. Capabilities and read-only mode

Every capability defaults to enabled, so existing applications keep their current behavior.

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  capabilities: {
    editable: false, // read-only grid
    selectable: true, // cells can still be selected
    rangeSelectable: false, // no Shift+Arrow / drag ranges
    clipboard: { copy: true, cut: false, paste: false },
  },
  isCellEditable: ({ row, rowId, columnId }) => row.ownerId === currentUserId,
});
```

Read the resolved values at runtime:

```ts
const capabilities = grid.getCapabilities();
// { editable, selectable, rangeSelectable, clipboard: { copy, cut, paste } }

grid.isCellEditable({ rowId, columnId });
```

Rules:

- `editable: false` blocks `beginEdit`, keyboard editing (Enter/F2/type-to-edit), draft
  updates, commits, cut, paste, clear, and undo/redo. Navigation, selection, and copy remain
  available.
- `isCellEditable` runs only when `editable` is true. It receives the current `row`, `rowId`,
  and `columnId`; a thrown resolver is treated as non-editable. No permission result is cached.
- `selectable: false` blocks pointer/keyboard selection, range commands, and header selection.
  Programmatic editing is still governed by `editable`.
- `rangeSelectable: false` keeps single-cell selection but blocks range extension, pointer
  drags, Shift+Click ranges, and row/column select-all commands.
- Clipboard flags are independent. `copy` never implies edit permission; a read-only grid can
  still copy.
- Blocked mutations return explicit results (`not-editable`, `disabled`, etc.). Mixed
  editable/read-only paste or cut targets block the whole batch; no partial write occurs.
- Undo/redo are blocked when the grid is read-only or any target cell is not editable; history
  stacks are unchanged.
- Capabilities are fixed for the lifetime of the instance. Per-cell editability is re-evaluated
  against the current view; `updateView` cancels an editing session whose cell becomes
  non-editable.
- Read-only cells emit `aria-readonly`; they are not marked `aria-disabled`. The grid container
  also emits `aria-readonly` when `editable` is false.

### Examples

Read-only grid with selection and copy:

```ts
createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  capabilities: { editable: false, clipboard: { copy: true, cut: false, paste: false } },
});
```

Only some columns editable:

```ts
createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  isCellEditable: ({ columnId }) => columnId !== "id" && columnId !== "createdAt",
});
```

Per-cell / mixed editable rows:

```ts
createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  isCellEditable: ({ row }) => row.locked !== true,
});
```

## 7. Selection and ranges

```ts
grid.selectCell({ rowId: 1, columnId: "name" }); // active + selected
grid.selectCell(null); // clear
grid.setRange(anchor, focus); // rectangular range
grid.extendRange(cell); // grow from the anchor
grid.clearRange();
```

- **Keyboard:** `Shift` + arrows extends a range; plain arrows and `Tab` collapse it.
- **Pointer:** `useDataGridRangeSelection(grid)` returns `selectionProps.onPointerDown` — spread
  it on the same element as the keyboard handler to enable drag selection.
- **Read it:** `useDataGridRange(grid)` returns the resolved range
  (`rowStart`, `rowEnd`, `columnStart`, `columnEnd`, directions) or `null`.
- Range commands throw while an edit is open. Rendering the range highlight is your job
  (`cellProps["aria-selected"]` is already correct).
- Pointer drag auto-scroll is **not implemented**. The adapter does not assume a scroll
  container or virtualizer; applications that need it can scroll their container from pointer
  move/drag handlers and rely on the existing `scrollToCell` focus contract for off-window cells.

### 7.1 Cell activation: single-click vs double-click

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  cellActivationMode: "double-click", // default: "single-click"
});
```

- `single-click` preserves the original behavior: pointer-down activates the cell and
  starts a range.
- `double-click` leaves an unmodified single click inert: active cell, selection, range, and
  DOM focus do not change. Native browser `dblclick` activates the clicked cell.
- Activation is not editing. A double-click does not open the editor; use `F2`, `Enter`,
  type-to-edit, or your own explicit editor entry.
- Keyboard navigation is independent of this option and always works.
- Clicking the already-active cell is state-neutral in double-click mode.
- Interactive descendants (`input`, `button`, `a`, editable content, etc.) are ignored.
- Shift+Click remains an immediate range extension because it is an explicit modifier action.
- Drag selection in double-click mode starts only when the pointer enters another cell; a
  click without movement does not activate. A double-click is not combined with range drag.
- The mode is fixed when the grid is created. Recreate the instance to change it.
- Native double-click timing is browser/OS-defined; the adapter uses no timer, global listener,
  or custom timing constant.

## 8. Dynamic data view (rows and columns)

The grid instance is long-lived. When your data changes, update the view instead of
recreating the grid:

```ts
const result = grid.updateView({ rows: visibleRows });
// {
//   status: "updated" | "unchanged",
//   selection: "preserved" | "clamped" | "cleared",
//   editing: "preserved" | "cancelled",
//   version: number
// }
```

Update rows only, columns only, or both. Omitted dimensions are preserved. Duplicate row or
column IDs throw before any state changes, so an invalid update never partially mutates the
grid.

Render the current view without a second data store:

```tsx
const { rows, columns } = useDataGridView(grid);

return rows.map((row) => (
  <tr key={row.id}>
    {columns.map((column) => (
      <Cell key={String(column.id)} row={row} column={column} />
    ))}
  </tr>
));
```

`grid.rows` and `grid.columns` are live getters. `useDataGridView` subscribes only to view
changes, not selection or drafts, so it is safe to use at the screen level.

Call `updateView` before React renders the next row list (an event handler, a data-layer
callback, or markup sourced from `useDataGridView`). Rendering a row/column set that has not
been applied to the instance yet is invalid by design: cell/row lookups are stable-ID based.

State rules:

- Active and selected cells are preserved while their IDs exist. If the active cell is
  removed, it is clamped to the nearest surviving row/column and the result reports
  `clamped`; an empty view reports `cleared`.
- A range survives only while both endpoints exist. Otherwise it collapses to `null`; bounds
  are recomputed from the new order.
- A valid editing session keeps its session id and draft across row replacement and reorder.
  Removing the editing row/column cancels it. The grid never auto-commits because of a view
  update.
- Changed cells receive a new data version; unchanged cells do not rerender. Removed cells
  release their subscriptions and new cells are subscribable immediately.

Filtering and sorting remain application responsibilities:

```ts
const visibleRows = rows.filter(matchesSearch).sort(compareRows);

grid.updateView({ rows: visibleRows });
```

Column visibility and order are just a new column list:

```ts
grid.updateView({
  columns: allColumns.filter((column) => column.visible).map(toDataGridColumn),
});
```

The React adapter never filters or sorts for you; it applies the view atomically and keeps
cell identity stable.

## 9. Row and column sizing

Sizing is optional and uses stable row/column IDs:

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  sizing: {
    defaultColumnWidth: 160,
    defaultRowHeight: 36,
    minimumColumnWidth: 48,
    maximumColumnWidth: 1200,
    rowSizing: (row) => ({ minHeight: row.wrap ? 64 : 32 }),
    onColumnWidthsChange: (widths) => persist(widths),
    onRowHeightsChange: (heights) => persist(heights),
  },
});
```

Use the handles or the instance API:

```tsx
<th style={{ width: grid.getColumnSize("name")?.width }}>
  Name
  <GridColumnResizeHandle aria-label="Resize name column" />
</th>;
```

```ts
grid.setColumnWidth("name", 220);
grid.setRowHeight(row.id, 52);
grid.resetColumnWidth("name");
grid.resetRowHeight(row.id);
```

- `useDataGridColumnSize` / `useDataGridRowSize` subscribe to one dimension.
- `useDataGridColumnResize` / `useDataGridRowResize` expose resize sessions and handle props.
- `useDataGridSizing` exposes the current sizing snapshot.
- Handles are keyboard-operable when focused; focused headers support `Shift+Arrow` resizing.
- Min/max constraints apply to pointer and keyboard resizing alike.
- Resizing does not enter history, does not alter selection, and does not commit an editor.
- Sizing is preserved by ID across reorder; removed IDs are pruned and new IDs use defaults.
- Resize history is not implemented; auto-fit is user-triggered only.

### 9.1 Auto-fit columns and rows

Double-click a column resize boundary to auto-fit its width, or a row bottom
boundary to auto-fit its height. The calculated dimension is applied through the
existing sizing command, so min/max constraints and sizing snapshots remain the
source of truth. Manual drag resizing is unchanged.

The adapter measures mounted header/cell DOM content, including padding and
borders. It considers the column header, cells, line wrapping at the current
column widths, and custom rendered content. Empty content falls back to the
configured minimum. A second auto-fit that resolves to the current size does not
notify sizing subscribers.

Virtualized grids have a deliberate extension point for full-data measurement:

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  sizing: {
    autoFit: {
      // Return a final width in pixels, or undefined to use mounted DOM.
      measureColumn: ({ columnId, elements }) => measureAllRowsForColumn(columnId, elements),
      measureRow: ({ rowId, elements }) => measureAllCellsForRow(rowId, elements),
    },
  },
});
```

`elements` contains the mounted header/cells for the target column or row. The
callback is the supported way to include rows outside the virtual window or to
measure content that is not represented by its mounted DOM. Returning
`undefined` falls back to mounted DOM measurement; invalid/non-finite values or
a thrown error leave the current size unchanged. Without a callback, auto-fit
measures only currently mounted cells; it never mounts every row.

Only native double-click is used: no click timer or global double-click
detector. The handle handles the event before header/cell activation, so
double-clicking header content or cell content does not auto-fit. Auto-fit is
user-triggered only; it is not a continuous auto-sizing mode.

## 10. Clipboard (copy / cut / paste)

```tsx
const { clipboardProps } = useDataGridClipboard(grid, {
  onResult: (result) => setStatus(result.status), // "copied" | "cut" | "pasted" | "failed"
});

<table {...gridProps} {...clipboardProps} onKeyDown={onKeyDown} />;
```

Paste needs one more callback, because only you can write rows:

```ts
const grid = createDataGrid({
  /* ... */
  validateCellChange: (change) => ({ valid: true }), // optional, per pasted cell
  commitCellChanges: (changes) => {
    // All changes in one batch — keep it atomic in your store.
    for (const change of changes) apply(change.row, change.column.id, change.value);
  },
});
```

Notes: the format is TSV text (`text/plain`); cut captures the payload first, then clears the
source in one batch; empty pasted cells arrive as `null`; copy/cut/paste inside an editor are
left to the browser.

### 9.1 Toolbar and context-menu commands

Browser events are optional. The same core commands are available on the instance, so a
toolbar or context menu does not need to synthesize key events:

```ts
const copied = grid.copySelection(); // { status: "copied", text, rows, columns } | no-selection
if (copied.status === "copied") await navigator.clipboard.writeText(copied.text);

const cut = await grid.cutSelection(); // copies + clears; text is returned even on failure
const pasted = await grid.pasteText(tsvText); // parses, validates, one batch write
const cleared = await grid.clearSelectedCells(); // one history operation
```

Every result is a discriminated union. Failures carry an explicit `status: "failed"` with a
reason (`no-target`, `validation-failed`, `commit-failed`, `codec-failed`, …), so a toolbar must
not treat a rejected operation as success. `copySelection()` is synchronous; the others resolve
after the application batch callback completes. The adapter never writes to the system
clipboard.

### 9.2 Typed columns with a clipboard codec

Columns may provide an optional codec. Without one, values use the existing `String(value)`
serialization and pasted text remains a string.

```ts
const columns: DataGridColumn<Row, number, string>[] = [
  {
    id: "salary",
    getValue: (row) => row.salary,
    clipboardCodec: {
      serialize: (value) => String(value), // copy/cut text
      parse: (text) => Number(text), // pasted text → number
    },
  },
  {
    id: "active",
    getValue: (row) => row.active,
    clipboardCodec: {
      serialize: (value) => (value ? "yes" : "no"),
      parse: (text) => text === "yes",
    },
  },
];
```

Semantics:

- `serialize` affects copy/cut TSV text only. The internal typed cache keeps the raw value.
- `parse` runs on pasted external text **before** validation and commit. A value that was
  already serialized internally (the cached cell carries `text`) is not parsed again.
- Empty clipboard cells remain clear operations (`null`) and are **not** parsed.
- A serializer that throws or returns a non-string fails copy/cut with `codec-failed`; no
  clipboard payload is produced.
- A parser that throws fails the entire paste plan with `codec-failed`; nothing is committed.
- Parsed values still go through `validateCellChange` and the atomic `commitCellChanges` batch.
- If one cell fails to parse, the whole paste fails; there is no partial write.
- Read-only/non-editable cells remain blocked before parsing.

The external format is still TSV (`text/plain`); no HTML/rich/Excel format is added.

## 11. Right-click context menu (optional)

```tsx
const contextMenu = useDataGridContextMenu(grid, {
  actions: [
    {
      id: "inspect-cell",
      label: "Inspect cell",
      group: "custom",
      order: 200,
      onSelect: ({ cell }) => console.log("inspect", cell),
    },
  ],
});

<Grid grid={grid} {...contextMenu.contextMenuProps}>
  {/* ... */}
</Grid>;

{
  contextMenu.state ? (
    <div
      role="menu"
      style={{
        position: "fixed",
        left: contextMenu.state.clientX,
        top: contextMenu.state.clientY,
      }}
    >
      {contextMenu.actions.map((action) => (
        <button
          key={action.id}
          role="menuitem"
          aria-label={action.label}
          aria-disabled={action.disabled}
          onClick={() => void contextMenu.execute(action.id)}
        >
          {action.label}
        </button>
      ))}
    </div>
  ) : null;
}
```

Built-in actions: **Copy**, **Paste**, **Cut**, **Clear contents**, **Select all**. They reuse
the existing commands, codecs, validation, atomic batch commits, capabilities, and history.
Copy/cut read or write the system clipboard through `navigator.clipboard`; paste reads it.
Permission failure is returned as a failed execution result and never leaves a partial
mutation. Cut writes the copied payload before clearing the source; the clear is one history
operation.

- Right-click outside the current range activates the clicked cell.
- Right-click inside a range preserves the range.
- Copy, cut, and clear operate on the preserved selection; paste targets the right-clicked cell.
- Right-click does not enter editing and works in both activation modes.
- Active editors, interactive descendants, resize handles, headers, and
  `[data-context-menu-ignore]` targets are excluded.
- `shouldOpen` can opt out for a particular cell/event.
- Custom actions are ordered by `order` and then stable `id`; `group`, `hidden`, `disabled`,
  and `shortcut` are presentation metadata.
- Built-in IDs are reserved. Duplicate custom IDs are ignored deterministically (the built-in
  or first custom action wins).
- `execute` returns a discriminated success/failure/unavailable result, closes the menu, and
  guards against concurrent execution.
- `close({ restoreFocus: false })` lets a menu UI dismiss without stealing focus from an
  outside-click target.
- The menu presentation, CSS, positioning, icons, keyboard roving, and Escape/outside-click
  handling are application-owned. The playground demonstrates one implementation.

Disable or hide an action declaratively:

```ts
const actions = [
  {
    id: "inspect-cell",
    label: "Inspect cell",
    disabled: !canInspect,
    hidden: !rowIsVisible,
    onSelect: ({ cell }) => inspect(cell),
  },
];
```

API ownership: the adapter only exposes state, actions, execution, and close. It does not
render a menu, assign CSS, position popups, or create icons.

## 12. Undo / redo

```ts
const grid = createDataGrid({ /* ... */ history: { enabled: true, limit: 100 } });
```

`useDataGridKeyboard` already maps `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` and `Ctrl+Y`. Show the state
with:

```ts
const { canUndo, canRedo, undoDepth, redoDepth } = useDataGridHistory(grid);
```

One successful edit, cut, paste, or clear = one history entry. Failed, cancelled and no-op
operations are not recorded. Undo/redo go through `commitCellChanges` and **do not revalidate**;
if the value changed outside the grid, the operation is refused instead of overwriting it.

Programmatic commands return explicit results:

```ts
const undone = await grid.undo();
if (undone.status === "conflict") {
  // undone.conflicts lists the cells whose current value no longer matches.
}
await grid.redo();
grid.clearHistory();
```

History is in memory only. `useDataGridHistory` stays state-only; execution lives on the
`DataGrid` instance so keyboard shortcuts and toolbar buttons share one path.

## 13. Keyboard reference

| Key                                 | Action                                         |
| ----------------------------------- | ---------------------------------------------- |
| Arrows                              | Move the active cell (clamps at the edges)     |
| `Tab` / `Shift+Tab`                 | Commit, then move right/left (clamps)          |
| `Enter` / `Shift+Enter`             | Start editing, or commit and move down/up      |
| `F2`                                | Start editing                                  |
| Printable character                 | Start editing with that character as the draft |
| `Escape`                            | Cancel the edit                                |
| `Shift` + arrows                    | Extend the range                               |
| `Home` / `End`                      | First / last column in the current row         |
| `Ctrl/Cmd+Home` / `End`             | First / last navigable cell                    |
| `PageUp` / `PageDown`               | Move by `pageRowCount` rows (default 10)       |
| `Shift+Home` / `End`                | Extend the range to the row edge               |
| `Shift+PageUp` / `PageDown`         | Extend the range by one page                   |
| `Ctrl/Cmd+Shift+Home` / `End`       | Extend the range to the grid edge              |
| `Ctrl/Cmd+Z` / `Shift+Z` / `Ctrl+Y` | Undo / redo                                    |

Page size is adapter-provided:

```ts
const onKeyDown = useDataGridKeyboard(grid, { pageRowCount: visibleRowCount });
```

When omitted or invalid, Core uses a fallback of **10 rows**. Page navigation clamps at the
grid edges. `Ctrl` and `Meta` are treated identically; other modified keys remain browser-owned.

On a focused header: arrows move focus between headers of the same axis, `Enter`/`Space`
selects, and `Shift` + arrow resizes the column or row by 8px. Resize handles stay
pointer-focusable and keyboard-operable but are not page tab stops.

`Tab` deliberately stays inside the grid. That is an accessibility tradeoff — document it, or
provide an explicit "exit grid" control if your users need one.

## 14. Accessibility

The hooks emit the ARIA attributes; you supply names and structure:

```tsx
const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount }); // role="grid"
<tr {...getDataGridRowProps({ rowIndex })} />                                // role="row"
<th {...getDataGridColumnHeaderProps({ columnIndex })} />                    // role="columnheader"
<td {...cellProps} />                                                        // role="gridcell", aria-selected, tabIndex
```

- Focus is **real DOM focus with a roving tab index** — not `aria-activedescendant`.
- Before any cell is active, the container is the single tab stop. Arrow keys, `Enter`, or
  `F2` enter and focus the first cell; `Tab` moves on to the headers. Afterwards the container
  is `tabIndex=-1` and the active cell owns the tab stop.
- Only the first header on each axis is a tab stop. Arrow keys move focus between headers;
  the rest stay out of the page tab order. Resize handles are not tab stops.
- The container remains the programmatic focus fallback when a focused cell unmounts.
- Give the grid an `aria-label`; pass `rowCount`/`columnCount` only when you know them (they
  include the header row/column).
- Editors get `a11y.editorProps` (invalid/busy/describedby) and `a11y.errorProps` for the error
  message. Labels and messages stay yours.
- Read-only cells/grids emit `aria-readonly`; `aria-disabled` is never invented.
- Cell props include `aria-readonly` when `useDataGridCell(...).editable` is false.
- Resize handles use `role="separator"`, `aria-orientation`, and
  `aria-valuenow/min/max`. Provide a meaningful `aria-label` (for example
  `"Resize salary column"`); the adapter does not invent labels. Handles are pointer-focusable,
  not tab stops; focused headers support `Shift+Arrow` resizing.
- When a focused cell unmounts (virtualization), the adapter restores focus to a duplicate or
  to the grid container.

## 15. Live announcements (optional)

```tsx
const { regionProps, message } = useDataGridAnnouncements(grid, {
  politeness: "polite", // or "assertive"
  clearDelayMs: 1000,
  rangeDelayMs: 150, // collapse rapid pointer-drag range updates
  format: (event) => (event.type === "active-cell" ? "Cell selected" : undefined),
});

return (
  <div {...regionProps} className="sr-only">
    {message}
  </div>
);
```

The hook subscribes to semantic changes; Core stays DOM-free:

- Active-cell changes.
- Range changes (debounced by `rangeDelayMs`).
- Edit start/end and validation failures.
- Clipboard copy/cut/paste, clear, and history undo/redo emitted by the adapter.
- Region `role="status"`, `aria-atomic`, and the chosen `aria-live` politeness.
- Default messages use only IDs/positions (`Row 1, column name`); no labels are fabricated.
- Provide `format` for localized labels, or call `announce("...")` for a custom message.
- Messages are deduplicated and cleared after `clearDelayMs` so the same text can be re-announced.

`edit-end` is intentionally generic ("Editing finished") because commit/cancel results are not part
of the state snapshot; use an application callback to announce a more specific message when
needed.

## 16. Frozen rows and columns (optional layout)

```tsx
const layout = useDataGridFrozenLayout(grid, {
  frozenRows: 1,
  frozenColumns: 2,
});

<table>
  <thead style={layout.getHeaderRowStyle()}>
    <tr>
      {grid.columns.map((column) => (
        <th key={column.id} style={layout.getColumnHeaderStyle(column.id)}>
          {column.id}
        </th>
      ))}
    </tr>
  </thead>
  <tbody>
    {grid.rows.map((row) => (
      <tr key={row.id} style={layout.getRowStyle(row.id)}>
        {grid.columns.map((column) => (
          <td key={column.id} style={layout.getCellStyle({ rowId: row.id, columnId: column.id })}>
            {String(column.getValue(row))}
          </td>
        ))}
      </tr>
    ))}
  </tbody>
</table>;
```

- Helper styles are composable CSSProperties using `position: sticky`.
- Frozen rows offset by the configured column-header height; frozen columns offset by the row-header width.
- Frozen row z-index is 2, frozen column 3, intersection 4, header row 6, frozen header cell 7,
  corner 8.
- `getCellStyle` includes both axes for maximum compatibility; `getRowStyle` is optional for
  table markup.
- Counts are clamped to the current view. The hook subscribes to view and sizing changes.
- The application owns the scroll container, stacking context, CSS, and virtualization.
- There is no Core selection/navigation change and no built-in virtualizer.

## 17. Virtualization

The library has no virtualizer. It only coordinates with yours:

```ts
const grid = createDataGrid({
  /* ... */
  virtualization: {
    scrollToCell: ({ cell, reason }) => window.scrollTo(...), // called only for unmounted cells
    focusTimeoutMs: 1000,
  },
});
```

Render a window of rows, key cells by `{ rowId, columnId }`, and let `scrollToCell` reveal a
target before the adapter focuses it. If the edited cell unmounts, the session and draft
survive; remounting the editor restores focus.

## 18. Components API (optional)

Prefer writing markup yourself? Keep doing that. For less boilerplate, the package ships
headless components over the same instance:

```tsx
<Grid grid={grid} as="table" rowCount={rows.length + 1} columnCount={2} aria-label="People">
  <GridHeader as="thead">
    <GridHeaderRow as="tr" rowIndex={1}>
      <GridColumnHeader as="th" columnId="name" columnIndex={1}>
        Name
      </GridColumnHeader>
    </GridHeaderRow>
  </GridHeader>
  <GridBody as="tbody">
    {rows.map((row, index) => (
      <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={index + 2}>
        <GridCell as="td" columnId="name" columnIndex={1}>
          {({ value, editing }) => (editing ? <GridEditor /> : String(value))}
        </GridCell>
      </GridRow>
    ))}
  </GridBody>
</Grid>;
```

`Grid` also installs the keyboard bridge, pointer range selection and clipboard events for its
subtree, and accepts `keyboardOptions` (for example `{ pageRowCount }`). Other components:
`GridRowHeader`, `GridSelectableColumnHeader`, `GridCornerHeader`, `GridColumnResizeHandle`,
`GridRowResizeHandle`.

`GridCell` accepts `customProps` as an object or a function of
`GridCellRenderState` for state-aware attributes. Custom class names/styles merge with the
cell's props, while grid-managed identity, role, roving `tabIndex`, selection/readonly ARIA,
`id`, and the cell marker cannot be overridden. This is the composition hook used by the
Simple API's `cellProps`.

## 19. API cheatsheet

### `DataGrid` (returned by `createDataGrid`)

| Group      | Members                                                                                                                             |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| State      | `getState()`, `subscribe()`, `subscribeCell()`                                                                                      |
| Capability | `getCapabilities()`, `isCellEditable()`                                                                                             |
| View       | `updateView()`, `getView()`, `subscribeView()`, live `rows`/`columns` getters                                                       |
| Selection  | `selectCell()`, `getRange()`, `setRange()`, `extendRange()`, `replaceRange()`, `collapseRange()`, `clearRange()`, `isCellInRange()` |
| Editing    | `beginEdit()`, `updateDraft()`, `commitEdit()`, `cancelEdit()`                                                                      |
| Rows/cols  | `selectRow()`, `selectRows()`, `selectColumn()`, `selectColumns()`, `selectAll()`                                                   |
| Headers    | `getHeaderConfig()`, `getRowHeaderLabel()`, `getColumnHeaderLabel()`                                                                |
| Sizing     | `getColumnSize()`, `getRowSize()`, `setColumnWidth()`, `setRowHeight()`, resize sessions                                            |
| History    | `undo()`, `redo()`, `clearHistory()`                                                                                                |
| Clipboard  | `copySelection()`, `cutSelection()`, `pasteText()`, `clearSelectedCells()`                                                          |
| Lifecycle  | `dispose()`                                                                                                                         |

### Hooks

| Hook                            | Returns                                                             |
| ------------------------------- | ------------------------------------------------------------------- |
| `useDataGridView`               | `{ rows, columns, version }` for the current view                   |
| `useDataGridState`              | `{ activeCell, selectedCell, range, editing, version }`             |
| `useDataGridSelection`          | `{ activeCell, selectedCell, range }`                               |
| `useDataGridEditing`            | the editing session or `null`                                       |
| `useDataGridCell`               | `{ active, selected, editing, editable, cellProps }`                |
| `useDataGridRange`              | resolved range or `null`                                            |
| `useDataGridKeyboard`           | `onKeyDown`; optional `{ pageRowCount, onResult, onCommitBlocked }` |
| `useDataGridRangeSelection`     | `{ selectionProps }`                                                |
| `useDataGridClipboard`          | `{ clipboardProps }`                                                |
| `useDataGridHistory`            | `{ enabled, limit, canUndo, canRedo, undoDepth, redoDepth }`        |
| `useDataGridColumnSize/RowSize` | `{ width/height, minWidth, maxWidth, resizing }`                    |
| `useDataGridHeaderConfig`       | `{ showRowHeaders, showColumnHeaders, rowHeaderWidth, … }`          |

### `createDataGrid` options

| Option               | Required | Purpose                                                |
| -------------------- | -------- | ------------------------------------------------------ |
| `rows`               | yes      | Application-owned rows                                 |
| `columns`            | yes      | `{ id, getValue, component?, clipboardCodec?, … }`     |
| `getRowId`           | yes      | Stable, unique row id                                  |
| `validateEdit`       | no       | Runs before commit (sync or async)                     |
| `commitEdit`         | no       | Writes one committed value                             |
| `validateCellChange` | no       | Per-cell validation for pasted/cut data                |
| `commitCellChanges`  | no       | One atomic batch write for clipboard and undo/redo     |
| `history`            | no       | `{ enabled, limit }`                                   |
| `virtualization`     | no       | `{ scrollToCell, focusTimeoutMs }`                     |
| `sizing`             | no       | Sizes, constraints, change callbacks, auto-fit hooks   |
| `headers`            | no       | Row/column header labels and sizes                     |
| `capabilities`       | no       | `{ editable, selectable, rangeSelectable, clipboard }` |
| `cellActivationMode` | no       | `"single-click"` (default) or `"double-click"`         |
| `isCellEditable`     | no       | Per-cell editability resolver                          |

### Command results

`undo`/`redo` resolve to `DataGridHistoryResult` (`undone`/`redone`, `empty`, `disabled`,
`editing-active`, `in-progress`, `not-configured`, `conflict`, `invalid-cell`, `commit-failed`,
`not-editable`). `cutSelection` resolves to `DataGridCutSelectionResult`; `pasteText` to
`DataGridPasteTextResult`; `clearSelectedCells` to `DataGridClearCellsResult`. Blocked
capability results use `disabled` or `not-editable` and include the affected `cells` where
available. All failure variants are explicit and include a reason and, where available, the
underlying error.

### Editor props (`DataGridEditorProps`)

`value`, `initialValue`, `session`, `row`, `column`, `error`, `a11y`, `setValue`, `commit`,
`cancel`, `registerFocusTarget`.

## 20. Common mistakes

| Symptom                           | Cause                                                       |
| --------------------------------- | ----------------------------------------------------------- |
| Selection lost after filtering    | Rows re-keyed by index — use stable `getRowId`              |
| Grid rerenders on every keystroke | Broad `useDataGridState` in cells — use `useDataGridCell`   |
| Editor closes but nothing saves   | No `commitEdit` callback, or it does not write the row      |
| `Escape` closes the whole dialog  | Editor does not call `stopPropagation()`                    |
| Tab jumps out of the grid layout  | Editor calls `preventDefault()` on Tab — let Tab through    |
| Paste does nothing                | `commitCellChanges` is missing (paste cannot write for you) |
| Two grids fight over focus        | One instance rendered in two places — create one per screen |

## 21. Not included (by design)

Fill handle, rich/HTML/Excel clipboard, sorting/filtering (data stays yours), formula engine,
built-in virtualizer, styled components, read-only/disabled capability model, collaborative or
persistent history, Vue/Svelte adapters (planned).

## 22. Development

```bash
pnpm install
pnpm test        # Vitest, includes adapter behaviour
pnpm e2e         # Playwright against the development app
pnpm build       # Rslib build + bundled declarations
```

Every feature in this guide is covered by the adapter tests and the browser suite, including
custom editors, range selection, clipboard, history, headers, resizing and an app-owned virtual
window.

## License

MIT
