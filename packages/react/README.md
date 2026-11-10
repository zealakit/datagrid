# @zealakit/data-grid-react

> **English** · [Tiếng Việt](https://github.com/zealakit/data-grid/blob/main/packages/react/README_VI.md) · [中文](https://github.com/zealakit/data-grid/blob/main/packages/react/README_CN.md)

Headless data grid for React. You write the table and the editors; the library handles state,
keyboard navigation, editing, selection, clipboard and undo/redo.

- **Version:** `1.0.0-beta.1` (beta)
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
pnpm add @zealakit/data-grid-react@beta react
```

The private core (`@zealakit/data-grid-core`) is bundled inside this package. Do not install
it yourself.

## 3. Quick start (a working grid)

```tsx
import {
  createDataGrid,
  getDataGridColumnHeaderProps,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/data-grid-react";
import type { DataGridColumn } from "@zealakit/data-grid-react";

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
import type { DataGridEditorProps } from "@zealakit/data-grid-react";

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

## 6. Selection and ranges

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
- Range commands throw while an edit is open. There is no auto-scroll or overlay: rendering the
  range highlight is your job (`cellProps["aria-selected"]` is already correct).

## 7. Clipboard (copy / cut / paste)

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

## 8. Undo / redo

```ts
const grid = createDataGrid({ /* ... */ history: { enabled: true, limit: 100 } });
```

`useDataGridKeyboard` already maps `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` and `Ctrl+Y`. Show the state
with:

```ts
const { canUndo, canRedo, undoDepth, redoDepth } = useDataGridHistory(grid);
```

One successful edit, cut, or paste = one history entry. Failed, cancelled and no-op operations
are not recorded. Undo/redo go through `commitCellChanges` and **do not revalidate**; if the
value changed outside the grid, the operation is refused instead of overwriting it. History is
in memory only, and there are no programmatic `undo()` / `redo()` actions — `grid.clearHistory()`
is the only history command.

## 9. Keyboard reference

| Key                                 | Action                                         |
| ----------------------------------- | ---------------------------------------------- |
| Arrows                              | Move the active cell (clamps at the edges)     |
| `Tab` / `Shift+Tab`                 | Commit, then move right/left (clamps)          |
| `Enter` / `Shift+Enter`             | Start editing, or commit and move down/up      |
| `F2`                                | Start editing                                  |
| Printable character                 | Start editing with that character as the draft |
| `Escape`                            | Cancel the edit                                |
| `Shift` + arrows                    | Extend the range                               |
| `Ctrl/Cmd+Z` / `Shift+Z` / `Ctrl+Y` | Undo / redo                                    |

`Tab` deliberately stays inside the grid. That is an accessibility tradeoff — document it, or
provide an explicit "exit grid" control if your users need one.

## 10. Accessibility

The hooks emit the ARIA attributes; you supply names and structure:

```tsx
const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount }); // role="grid", tabIndex=-1
<tr {...getDataGridRowProps({ rowIndex })} />                                // role="row"
<th {...getDataGridColumnHeaderProps({ columnIndex })} />                    // role="columnheader"
<td {...cellProps} />                                                        // role="gridcell", aria-selected, tabIndex
```

- Focus is **real DOM focus with a roving tab index** — not `aria-activedescendant`. The active
  cell has `tabIndex=0`; the grid is a programmatic fallback only.
- Give the grid an `aria-label`; pass `rowCount`/`columnCount` only when you know them (they
  include the header row/column).
- Editors get `a11y.editorProps` (invalid/busy/describedby) and `a11y.errorProps` for the error
  message. Labels and messages stay yours.
- No `aria-disabled` / `aria-readonly` is emitted: there is no capability model yet.
- When a focused cell unmounts (virtualization), the adapter restores focus to a duplicate or
  to the grid container.

## 11. Virtualization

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

## 12. Components API (optional)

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
subtree. Other components: `GridRowHeader`, `GridSelectableColumnHeader`, `GridCornerHeader`,
`GridColumnResizeHandle`, `GridRowResizeHandle`.

## 13. API cheatsheet

### `DataGrid` (returned by `createDataGrid`)

| Group     | Members                                                                                                                             |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| State     | `getState()`, `subscribe()`, `subscribeCell()`                                                                                      |
| Selection | `selectCell()`, `getRange()`, `setRange()`, `extendRange()`, `replaceRange()`, `collapseRange()`, `clearRange()`, `isCellInRange()` |
| Editing   | `beginEdit()`, `updateDraft()`, `commitEdit()`, `cancelEdit()`                                                                      |
| Rows/cols | `selectRow()`, `selectRows()`, `selectColumn()`, `selectColumns()`, `selectAll()`                                                   |
| Headers   | `getHeaderConfig()`, `getRowHeaderLabel()`, `getColumnHeaderLabel()`                                                                |
| Sizing    | `getColumnSize()`, `getRowSize()`, `setColumnWidth()`, `setRowHeight()`, resize sessions                                            |
| History   | `clearHistory()`                                                                                                                    |
| Lifecycle | `dispose()`                                                                                                                         |

### Hooks

| Hook                            | Returns                                                      |
| ------------------------------- | ------------------------------------------------------------ |
| `useDataGridState`              | `{ activeCell, selectedCell, range, editing, version }`      |
| `useDataGridSelection`          | `{ activeCell, selectedCell, range }`                        |
| `useDataGridEditing`            | the editing session or `null`                                |
| `useDataGridCell`               | `{ active, selected, editing, cellProps }`                   |
| `useDataGridRange`              | resolved range or `null`                                     |
| `useDataGridKeyboard`           | `onKeyDown` handler                                          |
| `useDataGridRangeSelection`     | `{ selectionProps }`                                         |
| `useDataGridClipboard`          | `{ clipboardProps }`                                         |
| `useDataGridHistory`            | `{ enabled, limit, canUndo, canRedo, undoDepth, redoDepth }` |
| `useDataGridColumnSize/RowSize` | `{ width/height, minWidth, maxWidth, resizing }`             |
| `useDataGridHeaderConfig`       | `{ showRowHeaders, showColumnHeaders, rowHeaderWidth, … }`   |

### `createDataGrid` options

| Option               | Required | Purpose                                              |
| -------------------- | -------- | ---------------------------------------------------- |
| `rows`               | yes      | Application-owned rows                               |
| `columns`            | yes      | `{ id, getValue, component?, minWidth?, maxWidth? }` |
| `getRowId`           | yes      | Stable, unique row id                                |
| `validateEdit`       | no       | Runs before commit (sync or async)                   |
| `commitEdit`         | no       | Writes one committed value                           |
| `validateCellChange` | no       | Per-cell validation for pasted/cut data              |
| `commitCellChanges`  | no       | One atomic batch write for clipboard and undo/redo   |
| `history`            | no       | `{ enabled, limit }`                                 |
| `virtualization`     | no       | `{ scrollToCell, focusTimeoutMs }`                   |
| `sizing`             | no       | Default/initial sizes, constraints, change callbacks |
| `headers`            | no       | Row/column header labels and sizes                   |

### Editor props (`DataGridEditorProps`)

`value`, `initialValue`, `session`, `row`, `column`, `error`, `a11y`, `setValue`, `commit`,
`cancel`, `registerFocusTarget`.

## 14. Common mistakes

| Symptom                           | Cause                                                       |
| --------------------------------- | ----------------------------------------------------------- |
| Selection lost after filtering    | Rows re-keyed by index — use stable `getRowId`              |
| Grid rerenders on every keystroke | Broad `useDataGridState` in cells — use `useDataGridCell`   |
| Editor closes but nothing saves   | No `commitEdit` callback, or it does not write the row      |
| `Escape` closes the whole dialog  | Editor does not call `stopPropagation()`                    |
| Tab jumps out of the grid layout  | Editor calls `preventDefault()` on Tab — let Tab through    |
| Paste does nothing                | `commitCellChanges` is missing (paste cannot write for you) |
| Two grids fight over focus        | One instance rendered in two places — create one per screen |

## 15. Not included (by design)

Fill handle, rich/HTML/Excel clipboard, sorting/filtering (data stays yours), formula engine,
built-in virtualizer, styled components, read-only/disabled capability model, collaborative or
persistent history, Vue/Svelte adapters (planned).

## 16. Development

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
