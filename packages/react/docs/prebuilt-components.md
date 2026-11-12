# Prebuilt Components

**English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/prebuilt-components.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/prebuilt-components.md)

[Introduction](https://github.com/zealakit/datagrid/blob/main/packages/react/README.md) · **Prebuilt Components** · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)

This page explains the Prebuilt Components layer of Zealakit Data Grid (Zealagrid).

## Why start here

`DataGrid` is the ready-to-use layer. It renders a complete grid, installs the standard
interactions, provides default editors, and exposes the underlying grid instance when you need
more control.

It is a composition layer, not a separate engine:

- It uses the same `DataGrid` instance and Core engine as Base Components and hooks.
- It composes Base Components for the table, rows, cells, headers, editors, and resize handles.
- It reuses the existing editing, selection, keyboard, clipboard, history, sizing, and focus
  behavior.
- Custom cells, headers, editors, row props, and empty states remain available.

## Quick example

```tsx
import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text" },
] satisfies DataGridColumns<Person>;

export function PeopleGrid() {
  const [rows, setRows] = useState<Person[]>([
    { id: 1, name: "Ada", role: "Engineer" },
    { id: 2, name: "Grace", role: "Admiral" },
  ]);

  const applyChange = (change: DataGridCellChange<Person, number, string>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId ? { ...row, name: String(change.value) } : row,
      ),
    );
  };

  return (
    <DataGrid
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
      onCellChange={applyChange}
      aria-label="People"
    />
  );
}
```

Editing is enabled automatically when an editable column and a writer such as `onCellChange`
are present. Add `features={{ editing: false }}` or `editable={false}` to keep the grid read-only.

## Configuration

| Option                               | Description                                                                         |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| `rows`                               | Controlled row data. The grid never mutates it.                                     |
| `columns`                            | Column definitions (see below).                                                     |
| `getRowId`                           | Returns a stable, unique row ID. Required in managed mode.                          |
| `features`                           | Enables selection, editing, clipboard, history, and presentation features.          |
| `editingBehavior`                    | Opt-in double-click editing and outside/cell-click dismiss policies.                |
| `contextMenu`                        | Opt-in Prebuilt context-menu composition; the app renders the menu content.         |
| `frozenLayout`                       | Opt-in sticky leading rows/columns, headers, and row-header gutter.                 |
| `editable`                           | Convenience alias for `features.editing`. Explicit `features` wins if both are set. |
| `clipboard`                          | Convenience alias for `features.clipboard`.                                         |
| `history`                            | Convenience alias for `features.history`.                                           |
| `onCellChange`                       | Writes one committed edit to application data.                                      |
| `onCellsChange`                      | Writes an atomic batch for cut, paste, clear, undo, and redo.                       |
| `onGridReady`                        | Receives the underlying grid instance once per instance.                            |
| `defaultActiveCell`                  | Initial active cell, or `"first"`. Applied once.                                    |
| `rowProps`                           | Safe attributes for each data row.                                                  |
| `getRowHeader`                       | Custom visible row-header content; the element remains grid-managed.                |
| `emptyState`                         | Custom empty content, or the default "No rows"/"No columns".                        |
| `instance`                           | Render an externally created instance; see [External instance](#external-instance). |
| `className`/`style`/table attributes | Presentation and accessible attributes. Grid-managed table ARIA wins.               |

Rows and columns are controlled. Replace them immutably; the grid applies `updateView` after an
active editing session closes.

### Editing behavior

`editingBehavior` is opt-in. It can start editing on double-click and dismiss an active session
when the pointer leaves the editor or lands on another cell. It never commits on scroll or
unmount, and a rejected commit keeps both the draft and the selection.

```tsx
<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  editingBehavior={{
    startOnDoubleClick: true,
    dismiss: {
      outsideClick: "commit",
      cellClick: "commit",
    },
  }}
/>;
```

Dismiss policies are `"none"` (default), `"commit"`, or `"cancel"`. `cellClick: "commit"` moves
selection to the clicked cell only after the commit succeeds. Editor roots marked with
`data-datagrid-editor` are exempt from dismissal; custom portals can be exempted through
`dismiss.isExempt(target)`. Page-level form controls (for example a toolbar search input) are not
exempt.

Custom editors should add `data-datagrid-editor` to their root and to any portal that belongs to the
editor, or provide `isExempt`. The editor keyboard/focus utilities below remove the remaining
boilerplate.

### Context menu

`contextMenu` is opt-in and builds on the existing `useDataGridContextMenu` controller. The adapter
owns pointer and keyboard opening (Shift+F10 / ContextMenu), positioning, outside dismissal, focus,
capability checks, built-in actions, and execution. The application owns the rendered menu content.

```tsx
const contextMenu = {
  label: "Cell actions",
  actions: [
    {
      id: "edit-cell",
      label: "Edit cell",
      onSelect: ({ grid, state }) => grid.beginEdit(state.cell),
    },
  ],
  render: ({ items, getItemProps }) => (
    <div className="my-menu">
      {items.map((action) => (
        <button key={action.id} type="button" {...getItemProps(action)}>
          {action.label}
        </button>
      ))}
    </div>
  ),
} satisfies DataGridContextMenuConfig<Person, number, string>;

<DataGrid contextMenu={contextMenu} ... />;
```

`render` is required because menu visuals stay application-owned. Use `getItemProps` on every item
so roles, disabled state, and execution stay wired. Built-in Copy/Cut/Paste/Clear/Select all actions
and custom actions are preserved; `onResult` is the application notification hook. The same
configuration works with an external instance.

### Frozen layout

`frozenLayout` opts into sticky leading rows and columns. The adapter reads the current visible
view and sizing, so offsets follow column resizing, reordering, and hidden columns. It applies
sticky positioning and stacking to header cells, data cells, the row-header gutter, and the corner;
it does not add backgrounds, borders, shadows, or a scroll container.

```tsx
<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  frozenLayout={{ frozenColumns: 1 }}
  ...
/>
```

`frozenRows` counts leading data rows; `frozenColumns` counts leading visible data columns. The
row-header gutter is accounted for when present. `rowHeaderWidth` and `columnHeaderHeight` override
the grid header defaults for custom markup. Custom hooks report layout metadata through
`getCellLayout`, `getHeaderCellLayout`, and `getRowHeaderLayout`, including region, offset, and
z-index.

Prebuilt frozen elements expose `data-frozen-column`, `data-frozen-row`, `data-frozen-region`, and
`data-frozen-gutter` markers for application CSS. Keep backgrounds, separators, hover/selected
states, shadows, and responsive decisions in the application.

## Column definitions

`DataGridColumns<TRow>` accepts either accessor columns (`accessorKey`) or computed columns
(`getValue`).

| Type      | Value                   | Default display/editor                 |
| --------- | ----------------------- | -------------------------------------- |
| `text`    | `string`                | Text input                             |
| `number`  | `number`                | Numeric input                          |
| `select`  | Actual option value     | Native select; use `options`           |
| `date`    | ISO `YYYY-MM-DD` string | Date input; no timezone conversion     |
| `boolean` | `boolean`               | Checkbox                               |
| `custom`  | Any                     | Requires a custom `editor` for editing |

Supported column options include:

- `header` — string or render function of `{ column, columnIndex }`.
- `cell` — custom cell renderer.
- `formatValue` — display formatter.
- `editor` — custom editor component.
- `editable` — column-level boolean or predicate.
- `validate` — column validator, synchronous or asynchronous.
- `options` — values or `{ value, label, disabled? }` objects for select columns.
- `cellProps` / `headerProps` — safe attributes or functions of the render context.
- `width`, `minWidth`, `maxWidth` — initial sizing values.
- `clipboardCodec` — optional TSV serialize/parse functions.
- `meta` — application-owned metadata that the grid never reads.

```tsx
type User = {
  id: string;
  name: string;
  age: number;
  status: "active" | "inactive";
  joined: string;
  active: boolean;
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
  { id: "active", header: "Active", accessorKey: "active", type: "boolean", editable: true },
] satisfies DataGridColumns<User>;
```

## Customization

The snippets in this section are fragments: they assume the `User` type and `columns` setup from
the preceding examples, plus the usual `rows` and `saveCell`/`saveBatch` writers in scope.

### Cells and headers

```tsx
const columns = [
  {
    id: "status",
    header: ({ columnIndex }) => <span>Status ({columnIndex})</span>,
    accessorKey: "status",
    type: "select",
    options: ["active", "inactive"] as const,
    cell: ({ value }) => <span className={`status status-${String(value)}`}>{String(value)}</span>,
    headerProps: { className: "status-header" },
    cellProps: ({ selected }) => ({ className: selected ? "is-selected" : "" }),
  },
] satisfies DataGridColumns<User>;
```

The grid owns the cell/header element, identity, selection, focus, and resize behavior. Custom
`cell` and `header` content replaces only the visible content. Managed ARIA, roles, tab stops, and
identity props cannot be replaced through `cellProps` or `headerProps`.

### Custom editor

```tsx
import { useEffect, useRef } from "react";
import type { DataGridColumnEditorProps } from "@zealakit/datagrid-react";

function NameEditor({
  value,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
  a11y,
  error,
}: DataGridColumnEditorProps<User, string>) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        value={value ?? ""}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? <span {...a11y.errorProps}>{String(error.cause)}</span> : null}
    </>
  );
}

const columns = [
  { id: "name", accessorKey: "name", type: "text", editable: true, editor: NameEditor },
] satisfies DataGridColumns<User>;
```

Editors commit and cancel explicitly. The library does not commit on blur, unmount, or scroll.
Keep Tab available for grid navigation; stop propagation only for keys the editor owns. Mark the
editor root with `data-datagrid-editor` (and any portal) when using `editingBehavior` dismissal, or
use the `useDataGridEditorFocusTarget` and `useDataGridEditorKeyboard` utilities.

### Validation and formatters

```tsx
const columns = [
  {
    id: "name",
    accessorKey: "name",
    type: "text",
    editable: true,
    formatValue: (value) => value.toUpperCase(),
    validate: ({ value }) => (String(value ?? "").trim() ? true : "Name is required"),
  },
] satisfies DataGridColumns<User>;
```

`validate` runs after built-in type validation and before commit. It may return a boolean, a
string error, `{ valid, error }`, or a promise.

### Rows and empty state

```tsx
<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  rowProps={({ rowIndex }) => ({ className: rowIndex % 2 ? "row-odd" : "row-even" })}
  getRowHeader={({ row }) => <strong>{row.name}</strong>}
  emptyState={<span>No people yet</span>}
  aria-label="People"
/>;
```

## Data updates and callbacks

- Keep application data in React state or another store; render the current rows into `DataGrid`.
- `onCellChange(change)` handles one committed edit.
- `onCellsChange(changes)` handles an atomic batch for cut, paste, clear, undo, and redo.
- Update rows immutably. The managed grid applies `updateView` after the session closes.
- While an editing session is open, row/column updates are deferred so the draft is not
  invalidated by an immutable row replacement.
- Capability-backed feature changes recreate the managed instance after the active edit ends.
  History is not migrated across recreation.
- `onGridReady` exposes the same instance type returned by `createDataGrid`.

## Features

| Feature          | Default                                          | Requirements                                                       |
| ---------------- | ------------------------------------------------ | ------------------------------------------------------------------ |
| `selection`      | `"cell"`                                         | —                                                                  |
| `editing`        | enabled when an editable column and writer exist | `onCellChange` or `onCellsChange`                                  |
| `clipboard`      | disabled                                         | selection; cut/paste additionally need editing and `onCellsChange` |
| `history`        | disabled                                         | `onCellsChange`; `limit: 0` disables                               |
| `columnResizing` | disabled                                         | drag a header’s right edge or any cell’s right edge                |
| `rowResizing`    | disabled                                         | implies row headers; drag a cell or row-head bottom edge           |
| `rowHeaders`     | `false` unless row resizing                      | —                                                                  |

```tsx
<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  features={{ selection: "range", clipboard: true, history: true, columnResizing: true }}
  onCellChange={saveCell}
  onCellsChange={saveBatch}
/>;
```

`editable`, `clipboard`, and `history` are concise aliases for the corresponding `features`
fields. If both forms are present, explicit `features` values win.

Capability-backed features (`selection`, `editing`, `clipboard`, `history`) are fixed for an
instance. Presentation-only features (`columnResizing`, `rowResizing`, `rowHeaders`) update
without recreation.

## External instance

This snippet assumes `rows`, `columns`, and `NameEditor` are in scope.

Use `instance` when the application owns the grid lifecycle:

```tsx
const grid = createDataGrid({
  rows,
  columns: [
    { id: "name", getValue: (row) => row.name, component: NameEditor },
    { id: "role", getValue: (row) => row.role },
  ],
  getRowId: (row) => row.id,
  history: { limit: 100 },
});

<DataGrid instance={grid} features={{ columnResizing: true }} aria-label="People" />;
```

External mode rules:

- The application owns creation and disposal. `DataGrid` never disposes the instance.
- The instance owns rows, columns, capabilities, editing, history, and data updates.
- `features` accepts only presentation features (`columnResizing`, `rowResizing`, `rowHeaders`).
- `onCellChange`, `onCellsChange`, `getRowId`, `rows`, `columns`, `defaultActiveCell`, and the
  managed feature aliases are not valid in external mode.
- `editingBehavior`, `contextMenu`, and `frozenLayout` compose Prebuilt interaction around the
  external instance without replacing its store or capabilities.
- External mode renders the instance's core columns with humanized headers and instance editors.
  For custom external cells or headers, use [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md).

## When to move beyond Prebuilt

Move to [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) when you need a different DOM structure or want
to replace rows, cells, headers, or the table root. Move to
[Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) when the UI is entirely custom or when you are
building toolbars, menus, editors, or integrations around the same instance.

You do not have to migrate data or create a different instance: `DataGrid` exposes the same
instance through `onGridReady`, and external mode uses the same `createDataGrid` contract.
