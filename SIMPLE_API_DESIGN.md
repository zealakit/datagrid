# Simple API / Developer Experience Design — Zealakit Data Grid

- **Status:** proposal only. No source code was changed.
- **Scope:** architecture audit, public API design, internal composition plan, typing plan, migration plan, implementation phases.
- **Repository state audited:** `bca397c` (`update: finalize v1.0 interactions, context menu, auto-fit, and playground cleanup`), package `@zealakit/datagrid-react@1.0.0`.
- **Decision requested:** approve or reject this design before any implementation phase begins.

---

## Executive summary

The Simple API is feasible **without changing Core** and **without modifying the existing
Advanced API**. The repository already contains the substrate the Simple API needs:

- an adapter-owned instance factory (`createDataGrid`) over one private Core store;
- an atomic `updateView()` path for rows and columns;
- headless composition primitives (`Grid`, `GridHeader`, `GridRow`, `GridCell`, `GridEditor`,
  resize handles, header components);
- granular cell subscriptions (`useDataGridCell`) and a focus manager;
- capability-gated editing, selection, clipboard, history, sizing, headers, and context-menu
  behavior;
- existing editor, keyboard, range, clipboard, and history hooks.

The Simple API should be a **managed facade over those existing pieces**, not a second grid.
The recommended public entry point is a `DataGrid` React component that:

1. creates one `DataGrid` instance with `createDataGrid` on mount;
2. normalizes a developer-friendly column configuration into the existing `DataGridColumn` shape;
3. maps a small feature configuration onto existing capabilities/options;
4. renders the existing `Grid`/`GridCell`/`GridEditor` composition with default renderers and
   editors;
5. synchronizes `rows` and `columns` through `updateView`;
6. exposes the same underlying instance through `onGridReady` and the same hooks.

No Core feature, state system, selection system, editing system, clipboard implementation,
history implementation, sizing engine, or capability system is added. Every Simple capability is
mapped to the existing Advanced API in the reuse matrix (§C.10); Simple code is restricted to
composition, default configuration, presentation, and type-level adapters. No grid behavior is
duplicated.

The two material constraints found in the audit are:

1. **Core capabilities are fixed for an instance's lifetime.** Changing `selection`, `editing`,
   or `clipboard` after mount cannot update the existing instance without a new Core capability
   mutation API. The Simple API should treat those as instance configuration in v1 and require an
   explicit remount (`key`) to change them.
2. **`DataGridColumn` is deliberately minimal** (id, getValue, editor component, width limits,
   clipboard codec). Header, type, options, validation, and default rendering must live in the
   Simple facade's own metadata; Core must not learn about them.

Both are acceptable for a first release. The Simple API remains a thin, explainable layer.

---

## A. Current DX Analysis

### A.1 How a developer creates a working grid today

The current path has four layers:

```text
createDataGrid(options)                 packages/react/src/create-data-grid.ts
        │
        ├── DataGrid wrapper              one private Core store
        ├── useDataGridCell               per-cell identity/subscription/ARIA/focus
        ├── useDataGridContainer          role=grid, counts, focus fallback
        ├── useDataGridKeyboard           DOM normalization → Core commands
        ├── useDataGridRangeSelection     pointer selection and drag range
        └── useDataGridClipboard          ClipboardEvent handling + TSV

Grid / GridHeader / GridRow / GridCell  packages/react/src/components.tsx
        │
        └── GridEditor → DataGridEditor  packages/react/src/data-grid-editor.tsx
```

A minimal working grid still requires all of the following:

1. Define a row type and a stable `getRowId`.
2. Define `DataGridColumn<TRow, TRowId, TColumnId>[]` with `id` and `getValue` per column.
3. Create the instance with `createDataGrid` (outside render, or in a ref).
4. Choose between the hooks API and the Components API.
   - Hooks: manually render the container, header row, body rows, and every cell; call
     `useDataGridCell`, `useDataGridContainer`, `useDataGridKeyboard`; supply row/column indexes
     and counts; render the editor slot.
   - Components: render `<Grid>`, `<GridHeader>`, `<GridHeaderRow>`, `<GridColumnHeader>`,
     `<GridBody>`, `<GridRow>`, `<GridCell>`, `<GridEditor>` and still map the data yourself.
5. Write display logic per cell (`String(column.getValue(row))` or a custom cell).
6. Write and register an editor component per editable column, including focus registration,
   key ownership, error rendering, and `a11y` props.
7. Wire validation and commit callbacks; persist changes in application data.
8. Configure sizing, headers, history, capabilities, and clipboard explicitly when needed.
9. Add context-menu rendering yourself if you use `useDataGridContextMenu`.
10. Select an initial cell if the grid should start with an active cell.
11. Add empty state, styling, and accessibility names.
12. Keep the instance alive across data changes (the current playground still recreates it on
    filter/sort changes; `updateView` is the better path and is already supported).

The existing Components API already removes the most error-prone low-level wiring (focus, ARIA,
keyboard, pointer, clipboard). The Simple API should build on it rather than reimplement it.

### A.2 Measured cost in the current playground

These are measured source line counts (excluding test files):

| Current example             | Files                                                                | Grid-specific lines | What it demonstrates                                                         |
| --------------------------- | -------------------------------------------------------------------- | ------------------: | ---------------------------------------------------------------------------- |
| README quick start          | `packages/react/README.md`                                           |                 ~70 | One basic editable-ish hooks grid                                            |
| Components demo + 2 editors | `components-grid-demo.tsx` + `text-editor.tsx` + `select-editor.tsx` |             **291** | 3 rows × 2 columns, custom editors, clipboard                                |
| Advanced grid wiring        | `advanced-grid-table.tsx` + `create-advanced-grid.ts` + `model.ts`   |           **1,183** | 100 rows × 10 columns, custom layout, sizing, frozen panes, editors          |
| Full Advanced showcase      | `advanced-grid/**` (21 files, no tests)                              |           **3,937** | Featured example with toolbar, filtering/sorting, context menu, frozen panes |

The full showcase is intentionally a showcase, not a minimum. Even the smallest Components demo
is **291 lines** for two editable columns because each editor reimplements focus registration, key
handling, and error markup.

### A.3 Genuine complexity vs. avoidable setup boilerplate

| Area            | Genuine complexity (must remain)                             | Avoidable boilerplate in current DX                                                             |
| --------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Identity        | Stable `getRowId`; column IDs; `{rowId, columnId}` addresses | None — keep `getRowId` required                                                                 |
| Data ownership  | App owns rows; commits must write data                       | Manual `validateEdit`/`commitEdit` plumbing for every ordinary column                           |
| Markup          | Advanced users need full DOM/layout control                  | Every simple grid repeats container/header/body/row/cell wiring                                 |
| Cell display    | Custom renderers are a real need                             | Every column repeats `String(getValue(row))` or a display component                             |
| Column metadata | Advanced API intentionally keeps columns minimal             | Header, type, options, format, and validation must be kept outside the grid                     |
| Editors         | Explicit focus/key/validation contract is real               | Ordinary text/number/select/date editors are reimplemented per app                              |
| Selection/focus | One state machine, roving focus, ARIA                        | Manual initial selection, indices, counts, and focus target registration                        |
| Features        | Explicit capability policy is real                           | Every capability is configured separately; no grouped simple configuration                      |
| Context menu    | Action availability and execution are real                   | Menu DOM, positioning, keyboard, outside-click, and focus restore are app-owned                 |
| Layout          | Advanced layout is a real need                               | Empty state, column widths, resize handles, and table structure are repeated                    |
| TypeScript      | Generic instance types are real                              | `GridCell<Person, number, string>` and `GridColumnHeader<...>` are repeated at every usage site |

The biggest avoidable costs are **display/header/edit metadata**, **default editors**, **initial
selection/focus setup**, and **repeated generic annotations** — not the Core engine.

### A.4 Architectural constraints discovered in the source

These constraints shape the Simple API:

1. **`createDataGrid` captures options at creation.** `getRowId`, `validateEdit`, `commitEdit`,
   `validateCellChange`, `commitCellChanges`, `history`, `sizing`, `headers`, and `capabilities`
   are passed into `createGridStore` once. There is no option-update method.
   See `packages/react/src/create-data-grid.ts`.
2. **`updateView` is the supported dynamic path.** It atomically replaces rows/columns, preserves
   or clamps selection, preserves/cancels editing, prunes sizing, and notifies only affected cells.
   The Simple API should use it; it must not recreate the instance on data changes.
3. **Capabilities are immutable for the instance lifetime.** `resolveCapabilities` runs at store
   creation (`packages/core/src/store.ts`). There is no `updateCapabilities`.
4. **`DataGridColumn` has no header/type/options/validation/format fields.** It has `id`,
   `getValue`, `component`/`editor`, `minWidth`, `maxWidth`, and `clipboardCodec`.
5. **There is no default renderer or default editor.** `GridCell` renders its children;
   `DataGridEditor` returns `null` unless the column has `component`/`editor`.
6. **Editor component resolution is adapter-owned.** `DataGridEditor` resolves
   `column.component ?? column.editor` by `columnId`; Core has no editor knowledge.
7. **`Grid` already wires keyboard, pointer range selection, and clipboard** based on resolved
   capabilities, and accepts `onClipboardResult` and `keyboardOptions`.
8. **Context menu is deliberately headless.** `useDataGridContextMenu` provides state/actions/
   props/execute/close, but no menu DOM, positioning, outside-click, or Escape handling.
9. **No `react-dom` peer dependency.** The React adapter only depends on `react`; a Simple default
   menu must not import `react-dom` (no `createPortal`) unless the package metadata changes.
10. **SSR is supported; hydration is not verified.** Managed instance creation must be SSR-safe,
    and default rendering must be deterministic (no locale-dependent formatting by default).
11. **The `DataGrid` name is currently a type, not a value.** TypeScript permits a value and a type
    with the same name (verified locally), so a `DataGrid` component can be added without renaming
    the instance type. API Extractor must be checked in Phase 1.
12. **Existing `Grid` components use internal React context for the instance/metadata.** The
    Simple API can reuse that context; it should not add a second state/provider layer.

### A.5 DX target

The target is not “less power”. It is:

- one import and four required props for a usable grid;
- zero manual editor registration for text, number, select, date, and boolean;
- zero repeated generic parameters in normal usage;
- one opt-in `features` object instead of a flat boolean list;
- explicit escape hatches (custom cell/editor/header, toolbar, context menu actions, instance
  access) without leaving the component;
- the same instance and hooks available when the developer outgrows the facade.

---

## B. Proposed Public API

Legend:

- **EXISTING** — already exported and implemented in the audited repository.
- **NEW** — proposed; does not exist yet.
- **UNCHANGED** — existing API that must not change.

All examples below use the proposed names. Examples are illustrative TypeScript, not compiled
source; implementation must be gated by the Phase 1 type fixtures.

### B.1 Basic Grid (NEW)

```tsx
import { DataGrid } from "@zealakit/datagrid-react"; // NEW value export
import type { DataGridColumns } from "@zealakit/datagrid-react"; // NEW

type User = {
  id: number;
  name: string;
  age: number;
  status: "Active" | "Inactive";
};

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text" },
  { id: "age", header: "Age", accessorKey: "age", type: "number" },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: ["Active", "Inactive"],
  },
] satisfies DataGridColumns<User>;

export function UsersGrid({ users }: { readonly users: readonly User[] }) {
  return <DataGrid rows={users} columns={columns} getRowId={(row) => row.id} aria-label="Users" />;
}
```

This is a read-only grid by default: focus, keyboard navigation, cell selection, headers, empty
state, and default rendering. `editable` is not enabled unless the app provides a data writer and
marks columns editable.

### B.2 Editable Grid (NEW)

```tsx
import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type User = { id: number; name: string; age: number; status: "Active" | "Inactive" };

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "age", header: "Age", accessorKey: "age", type: "number", editable: true },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: ["Active", "Inactive"],
    editable: true,
  },
] satisfies DataGridColumns<User>;

function applyChange(rows: readonly User[], change: DataGridCellChange<User, number, string>) {
  return rows.map((row) =>
    row.id === change.rowId ? ({ ...row, [change.cell.columnId]: change.value } as User) : row,
  );
}

export function EditableUsersGrid({ initialUsers }: { readonly initialUsers: User[] }) {
  const [users, setUsers] = useState(initialUsers);

  return (
    <DataGrid
      rows={users}
      columns={columns}
      getRowId={(row) => row.id}
      onCellChange={(change) => setUsers((current) => applyChange(current, change))}
      aria-label="Users"
    />
  );
}
```

The one app-owned detail is data persistence: the library never mutates `rows`. `onCellChange`
runs only after validation and successful commit. Editing is automatically enabled because a
writer exists and editable columns exist; `features={{ editing: false }}` overrides it.

### B.3 Configurable Grid (NEW)

```tsx
import { DataGrid } from "@zealakit/datagrid-react";
import type {
  DataGridCellChange,
  DataGridColumns,
  DataGridContextMenuAction,
} from "@zealakit/datagrid-react";

const archiveAction: DataGridContextMenuAction<User, number, string> = {
  id: "archive",
  label: "Archive user",
  order: 200,
  onSelect: async ({ grid, state }) => {
    await archiveUser(state.cell.rowId);
    grid.clearSelectedCells();
  },
};

export function UsersWorkbench({ users, setUsers }: UsersWorkbenchProps) {
  const applyChanges = (changes: readonly DataGridCellChange<User, number, string>[]) =>
    setUsers((current) => changes.reduce(applyOneChange, current));

  return (
    <DataGrid
      rows={users}
      columns={columns}
      getRowId={(row) => row.id}
      features={{
        selection: "range",
        editing: true,
        clipboard: true,
        history: { limit: 100 },
        columnResizing: true,
        contextMenu: { actions: [archiveAction] },
        announcements: true,
      }}
      onCellChange={(change) => setUsers((current) => applyOneChange(current, change))}
      onCellsChange={applyChanges}
      onSelectionChange={(selection) => setSelection(selection)}
      onClipboardResult={(result) => setClipboardStatus(result)}
      aria-label="Users"
    />
  );
}

function applyOneChange(
  rows: readonly User[],
  change: DataGridCellChange<User, number, string>,
): readonly User[] {
  return rows.map((row) =>
    row.id === change.rowId ? ({ ...row, [change.cell.columnId]: change.value } as User) : row,
  );
}
```

`onCellsChange` is the atomic batch writer used by cut/paste/clear/undo/redo. If only
`onCellChange` is supplied, single edits work but batch features (cut, paste, history) are
disabled, because the facade cannot guarantee application-level atomicity.

Application helpers such as `archiveUser`, `setSelection`, `setClipboardStatus`, and the data
reducers are intentionally omitted; they are app-owned business logic, not library API.

### B.4 Custom cell renderer (NEW column field)

```tsx
const columns = [
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: ["Active", "Inactive"],
    cell: ({ value, row }) => (
      <span className={`status status--${value.toLowerCase()}`} title={row.name}>
        {value}
      </span>
    ),
  },
] satisfies DataGridColumns<User>;
```

`value` is inferred as `"Active" | "Inactive"` from `accessorKey: "status"` when the column is
contextually typed by `DataGridColumns<User>`. The renderer is bypassed while the cell is editing.

### B.5 Custom editor (NEW typed editor props)

```tsx
import { useEffect, useRef } from "react";
import type { DataGridColumnEditorProps } from "@zealakit/datagrid-react";

function AgeEditor({
  value,
  setValue,
  commit,
  cancel,
  a11y,
  error,
  registerFocusTarget,
}: DataGridColumnEditorProps<User, number>) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        type="number"
        value={Number.isFinite(value) ? value : ""}
        onChange={(event) => setValue(event.target.valueAsNumber)}
        onKeyDown={(event) => {
          // Keep Tab available to the grid's commit-and-navigate path.
          if (event.key !== "Tab") {
            event.stopPropagation();
          }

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
    </div>
  );
}

const columns = [
  {
    id: "age",
    header: "Age",
    accessorKey: "age",
    type: "number",
    editable: true,
    editor: AgeEditor,
  },
] satisfies DataGridColumns<User>;
```

The runtime editor contract is the existing one: `value`, `initialValue`, `session`, `row`,
`column`, `error`, `a11y`, `setValue`, `commit`, `cancel`, `registerFocusTarget`. The Simple
column editor narrows only the draft value type. It intentionally does **not** add a second
editor lifecycle. Existing Advanced editors can be reused where their prop types are compatible;
see §D.5.

### B.6 Custom context-menu action (NEW feature field; EXISTING action type)

```tsx
import type { DataGridContextMenuAction } from "@zealakit/datagrid-react";

const duplicateAction: DataGridContextMenuAction<User, number, string> = {
  id: "duplicate",
  label: "Duplicate row",
  order: 200,
  shortcut: "Ctrl/Cmd+D",
  onSelect: async ({ grid, state, close }) => {
    await duplicateRow(state.cell.rowId);
    close({ restoreFocus: true });
    grid.selectCell(state.cell);
  },
};

<DataGrid
  rows={users}
  columns={columns}
  getRowId={(row) => row.id}
  features={{
    contextMenu: {
      actions: [duplicateAction],
      onResult: (result) => setMenuStatus(result),
    },
  }}
  aria-label="Users"
/>;
```

Built-in actions (copy, paste, cut, clear, select all), capability checks, disabled states,
execution, and focus restoration come from the existing `useDataGridContextMenu`. The Simple
component only supplies a minimal default menu and an optional render escape hatch.

### B.7 Accessing the underlying instance (NEW prop; EXISTING instance/hooks)

```tsx
import { useState } from "react";
import { DataGrid, useDataGridHistory } from "@zealakit/datagrid-react";
import type { DataGrid as DataGridInstance } from "@zealakit/datagrid-react";

export function UsersScreen() {
  const [grid, setGrid] = useState<DataGridInstance<User, number, string> | null>(null);

  return (
    <>
      {grid ? <HistoryToolbar grid={grid} /> : null}
      <DataGrid
        rows={users}
        columns={columns}
        getRowId={(row) => row.id}
        onGridReady={setGrid}
        aria-label="Users"
      />
    </>
  );
}

function HistoryToolbar({ grid }: { grid: DataGridInstance<User, number, string> }) {
  const history = useDataGridHistory(grid);
  return (
    <button type="button" disabled={!history.canUndo} onClick={() => void grid.undo()}>
      Undo
    </button>
  );
}
```

`onGridReady` receives the same adapter-owned `DataGrid` instance that `createDataGrid` returns.
There is no second instance type. The same `useDataGridState`, `useDataGridSelection`,
`useDataGridHistory`, `useDataGridClipboard`, and command methods work unchanged.

### B.8 Advanced API composition (EXISTING, unchanged)

```tsx
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
  createDataGrid,
} from "@zealakit/datagrid-react";
import type { DataGridColumn } from "@zealakit/datagrid-react";

const columns: readonly DataGridColumn<User, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: NameEditor },
  { id: "age", getValue: (row) => row.age, component: AgeEditor },
];

const grid = createDataGrid<User, number, string>({
  rows: users,
  columns,
  getRowId: (row) => row.id,
  validateEdit: (context) => validateName(context),
  commitEdit: (context) => persistCell(context),
  commitCellChanges: (changes) => persistBatch(changes),
  history: { limit: 100 },
  sizing: { defaultColumnWidth: 160, defaultRowHeight: 36 },
});

<Grid grid={grid} as="table" rowCount={users.length + 1} columnCount={2} aria-label="Users">
  <GridHeader as="thead">
    <GridHeaderRow as="tr" rowIndex={1}>
      <GridColumnHeader as="th" columnId="name" columnIndex={1} scope="col">
        Name
      </GridColumnHeader>
      <GridColumnHeader as="th" columnId="age" columnIndex={2} scope="col">
        Age
      </GridColumnHeader>
    </GridHeaderRow>
  </GridHeader>
  <GridBody as="tbody">
    {users.map((row, rowIndex) => (
      <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
        <GridCell as="td" columnId="name" columnIndex={1}>
          {({ value, editing }) => (editing ? <GridEditor /> : String(value))}
        </GridCell>
        <GridCell as="td" columnId="age" columnIndex={2}>
          {({ value, editing }) => (editing ? <GridEditor /> : String(value))}
        </GridCell>
      </GridRow>
    ))}
  </GridBody>
</Grid>;
```

This remains the full-control path. It is not deprecated, re-exported through the Simple
component, or forced to adopt the Simple metadata.

### B.9 DX comparison

| Dimension                | Simple Basic (A)                     | Simple Configurable (B)         | Advanced composition (C)                                                 |
| ------------------------ | ------------------------------------ | ------------------------------- | ------------------------------------------------------------------------ |
| Imports                  | `DataGrid` + `DataGridColumns` type  | + editor/action/result types    | `createDataGrid` + 8 `Grid*` components + column/result types            |
| Core concepts            | rows, columns, `getRowId`            | + `features`, writers, slots    | instance, composition, hooks, capabilities, editor slot, sizing, headers |
| Required props           | 3                                    | 5–7                             | options object plus full markup                                          |
| TypeScript               | no generics; accessor value inferred | typed editor/action callbacks   | explicit `DataGridColumn<Row, Id, Col>`; repeated component generics     |
| Compact equivalent lines | ~25–30 total (~10 component lines)   | ~50–90 including app helpers    | ~60–90 for a compact 2-column grid; 291–1,183+ for production demos      |
| Flexibility              | defaults + content slots             | features + content/action slots | full DOM, layout, lifecycle control                                      |
| Escape route             | `onGridReady` / Advanced             | `onGridReady` / Advanced        | n/a                                                                      |

The line counts are for grid-specific code and are not a like-for-like feature comparison: the
Advanced examples include app-owned editors, layout, filtering/sorting, and context-menu markup.
They show the setup cost, not a reduction in capability.

### B.10 Defaults and opt-ins

Proposed defaults:

| Behavior                                            | Default                                                                                | Rationale                                                  |
| --------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Default rendering, headers, empty state             | **on**                                                                                 | Minimum usable grid                                        |
| Focus, roving tab stop, keyboard navigation         | **on**                                                                                 | Fundamental grid behavior                                  |
| Single-cell selection                               | **on** (`features.selection: "cell"`)                                                  | Fundamental for keyboard/editing                           |
| Range selection                                     | **off**; `"range"` opt-in                                                              | Changes pointer/arrow semantics; not required to be usable |
| Editing                                             | **auto**: on when a writer exists and at least one column is `editable`; otherwise off | Never pretend an edit can be persisted                     |
| Default editors for text/number/select/date/boolean | **available whenever editing is on**                                                   | Remove per-app editor boilerplate                          |
| Clipboard                                           | **off**                                                                                | Needs explicit data-write policy and user feedback         |
| History                                             | **off**                                                                                | Needs a batch writer; memory policy is app-relevant        |
| Column resizing                                     | **off**                                                                                | Not needed for a usable grid; opt-in capability            |
| Row resizing                                        | **off**                                                                                | Rare; also needs a row-header affordance                   |
| Context menu                                        | **off**                                                                                | Adds a menu UI and application actions                     |
| Row headers                                         | **off**                                                                                | Adds a gutter and selection semantics                      |
| Live announcements                                  | **on** (invisible region)                                                              | Accessibility default; can be disabled                     |
| Column headers                                      | **on**                                                                                 | Default headers are part of the Simple promise             |

Fundamental vs optional vs custom:

- **Fundamental:** rendering, headers, empty state, focus, keyboard, cell selection, editor
  lifecycle (when editing is enabled), validation, commit/cancel, accessibility relationships.
- **Optional capabilities:** range selection, clipboard, history, column/row resizing, row
  headers, context menu, announcements.
- **Custom extensions:** cell renderer, header content, editor, toolbar, empty state, context
  menu actions/menu renderer, event handlers, instance access.

There is no general plugin architecture. “Features” maps to existing options; “custom” means
existing render/editor/action slots.

**Custom layout is intentionally not a Simple slot.** `classNames`, `style`, documented data
attributes, and the content slots cover presentation. A different DOM structure (frozen panes,
card layout, virtualized body, external UI integration) is the explicit reason to move to
Advanced `Grid` composition. Adding a structural render prop here would create a second layout
API and undermine the Advanced boundary.

---

## C. Internal Architecture Proposal

### C.1 Composition

```text
<DataGrid rows columns getRowId features onCellChange onCellsChange onGridReady ...>
        │
        ├── useManagedDataGrid
        │     ├── createDataGrid(...) once (lazy, SSR-safe)
        │     ├── updateView({ rows, columns }) when controlled inputs change
        │     └── deferred dispose on unmount (Strict Mode safe)
        │
        ├── normalizeSimpleColumns(columns)
        │     ├── DataGridColumn[] for the existing instance
        │     └── WeakMap<DataGridColumn, SimpleColumnMeta> (header/type/options/renderers)
        │
        ├── mapFeaturesToOptions(features, writers)
        │     ├── capabilities.selectable/rangeSelectable
        │     ├── capabilities.editable + isCellEditable
        │     ├── capabilities.clipboard
        │     ├── history options
        │     ├── sizing options
        │     └── header options
        │
        └── render
              <Grid grid as="table" ...contextMenuProps onClipboardResult>
                <colgroup> width columns </colgroup>
                <GridHeader>
                  <GridHeaderRow>
                    <GridColumnHeader> header + resize handle
                <GridBody>
                  <GridRow>
                    <GridCell>
                      editing ? <GridEditor /> : default/custom cell
                <SimpleContextMenu /> (only when enabled)
                <SimpleAnnouncements /> (leaf live region)
                <SimpleStateBridge /> (optional callbacks, returns null)
```

The Simple component renders **the existing components**; it does not render Core state itself.

### C.1.1 Reuse contract (mandatory)

The Simple API is governed by these rules. They are architectural constraints, not review
preferences.

1. **One source of truth per behavior.** Selection, editing, keyboard, clipboard, history,
   sizing, capabilities, focus, ARIA, validation orchestration, and state subscriptions already
   live in Advanced/Core. Simple code must call them, not reproduce them.
2. **No parallel state.** Simple adds no store, no selection/editing/clipboard/history state, no
   draft copy, no sizing cache, no capabilities resolver, and no action registry.
3. **No forked components.** Simple composes `Grid`, `GridHeader`, `GridHeaderRow`, `GridBody`,
   `GridRow`, `GridCell`, `GridEditor`, `GridColumnHeader`, `GridRowHeader`,
   `GridCornerHeader`, `GridColumnResizeHandle`, and `GridRowResizeHandle`. It must not copy their
   behavior into lookalike components.
4. **No parallel command paths.** Simple calls `grid.selectCell`, `setRange`, `extendRange`,
   `beginEdit`, `commitEdit`, `cancelEdit`, `undo`, `redo`, `copySelection`, `pasteText`,
   `setColumnWidth`, and the other existing commands. It does not add a second command layer.
5. **No duplicated enforcement.** Simple may configure capabilities at instance creation and may
   read `getCapabilities()`/`isCellEditable()` for presentation. It must not pre-apply or
   re-check mutations; Core and the existing hooks remain authoritative.
6. **No duplicated validation.** Column/default validators are composed into the existing
   `validateEdit`/`validateCellChange` callbacks passed to `createDataGrid`. Core still owns
   validation order, async guards, session revisions, and commit blocking.
7. **No direct Core use for behavior.** Simple modules consume the adapter's existing public
   APIs/hooks. Any `getInternal` use is limited to existing adapter needs (for example, reading
   the normalized view or registering metadata), never to bypass a public behavior path.
8. **No behavior fix in Simple.** If a behavior is wrong, fix the shared Advanced/Core module.
   A fix must automatically affect both entry points. Tests must not encode a Simple-only
   workaround for shared behavior.
9. **If an Advanced API is missing, stop and propose the smallest additive extension.** Do not
   implement a parallel mechanism. Default editor/renderer/menu UI is the only allowed new
   implementation area because the Advanced API is intentionally headless.
10. **Default-only additions must be identifiable.** Every new Simple module must declare whether
    it is (a) composition, (b) default configuration/policy, (c) presentation, or (d) a required
    type-level adapter. It must not contain (e) grid behavior.

### C.2 Managed instance lifecycle

This is the only new lifecycle mechanism.

- Create one instance lazily with `useState(() => createDataGrid(...))` or an equivalent
  once-only ref. Never create during a normal render pass.
- The instance is created with the initial rows/columns/options. `createDataGrid` is SSR-safe: it
  does not touch `document`, `window`, or focus targets at construction.
- Synchronize controlled `rows` and normalized `columns` in
  `useIsomorphicLayoutEffect` via `grid.updateView({ rows, columns })`. This preserves selection
  and editing where possible, as already tested.
- Render from the live `grid` view (`useDataGridView`), not directly from possibly-stale props, so
  the post-update subscription rerenders the grid. The root subscribes to **view** changes only;
  cell updates continue through `GridCell`/`useDataGridCell`.
- All subscriptions use the existing `useSyncExternalStore`-backed hooks. The Simple API adds no
  store, no context, and no additional snapshot cache.
- Keep every user callback and `getRowId` in a ref, and pass stable wrapper functions to
  `createDataGrid`/`updateView`. This prevents stale closures without recreating the instance.
- Treat `getRowId` as stable instance configuration. If its reference changes, warn in
  development; the wrapper can continue using the latest function, but identity semantics are the
  app's responsibility.
- Dispose on unmount. To survive React Strict Mode’s mount → cleanup → mount sequence, schedule
  disposal in a microtask and cancel it if the instance is re-attached before the microtask runs.
  Do not call `dispose()` synchronously in the first Strict Mode cleanup.
- `onGridReady` is called once per live instance (layout effect). It exposes the existing
  `DataGrid` type; it does not transfer ownership. The component still disposes the instance.
- If the developer needs to own the instance across mounts, they should use
  `createDataGrid` + Advanced composition. The Simple component is a managed component.

Controlled/uncontrolled decision:

- **Rows are controlled.** The component never mutates them.
- **Interaction state is uncontrolled.** Selection, range, editing, and history live in Core.
  `defaultActiveCell` seeds selection after mount; it does not make selection controlled.
- `onSelectionChange` / `onEditingChange` are observations, not controlled setters.
- No controlled-selection props in v1. A controlled selection would require an effect-based sync
  path and risks fighting Core’s transaction/re-entrancy rules; it is not justified by the DX
  goal.

### C.3 Column normalization and metadata

Inputs: `DataGridColumns<TRow>`.

For each column:

- Resolve the value getter:
  - `accessorKey` → `(row) => row[accessorKey]`;
  - `getValue` → the supplied function.
- Produce the existing `DataGridColumn<TRow, TRowId, string>`:
  - `id`;
  - `getValue` (normalized);
  - `component` = the stable `SimpleEditorSlot` when the column is editable and has a default or
    custom editor;
  - `minWidth` / `maxWidth`;
  - `clipboardCodec` (custom or type default).
- Store Simple-only metadata in a module-private
  `WeakMap<DataGridColumn, SimpleColumnMeta>`:
  - original column definition (header, type, options, renderers, validation, meta);
  - resolved default formatter;
  - resolved editor kind (built-in type or custom component);
  - resolved `editable` predicate.
- Use the WeakMap, not a new React context and not public fields on `DataGridColumn`. It is
  metadata associated with column objects, not interaction state.
- Build the metadata before calling `updateView`, so an editor mounted by the update can resolve
  its column immediately.

Why a stable editor slot instead of one wrapper component per column:

- A per-render wrapper component changes component identity and remounts an open editor, dropping
  focus and violating the editor lifecycle.
- A single stable `SimpleEditorSlot` reads the current column (and its WeakMap metadata) from the
  existing editor props. It selects the built-in editor by `type` or renders the custom editor.
- The slot narrows `value` to the column's `TValue` at this boundary. The column contract
  (`getValue`/`accessorKey` and default editor coercion) makes this sound; custom editors must call
  `setValue` with `TValue`. Runtime drafts remain Core-owned.

Default column widths:

- Build a `ReadonlyMap<string, number>` from column `width` values and pass it as
  `sizing.columnWidths`.
- Defaults: `defaultColumnWidth: 160`, `defaultRowHeight: 36`, `minimumColumnWidth: 80`,
  `maximumColumnWidth: 600`, `minimumRowHeight: 28`, `maximumRowHeight: 160`.
- Column `width` is an **initial** width. Once the user resizes, the instance keeps the live size;
  a later change to the `width` prop does not silently override a user resize. Use
  `onSizingChange`/the instance for persistence.

### C.4 Default renderers

No default rendering exists today. These are adapter-level defaults, not Core behavior.

- Header:
  - `column.header` if supplied (node or render function);
  - otherwise a deterministic humanized `id` (`firstName` → “First Name”, `first_name` →
    “First Name”). `id` remains the stable identity; the header is presentation only.
- Display value by type:
  - `text` → `String(value ?? "")`;
  - `number` → `String(value ?? "")` (no locale formatting by default, to keep SSR
    deterministic; use `formatValue` for locale);
  - `boolean` → `value === true ? "Yes" : value === false ? "No" : ""`;
  - `select` → the matching option `label` (fallback to `String(value ?? "")`);
  - `date` → `String(value ?? "")` (default convention: ISO `YYYY-MM-DD` string; use
    `formatValue` for locale/Date objects);
  - `custom` → `String(value ?? "")` unless `cell`/`formatValue` is supplied.
- `formatValue` wins over the type default; `cell` wins over both for rendering.
- Custom `cell` is bypassed while the cell is editing; the editor slot owns the content.
- Empty state: a single row/cell spanning the rendered columns, with default text “No rows” and a
  slot for custom content. Render it inside the existing `GridBody`, use `getDataGridRowProps`
  for the row, and keep the existing `Grid`/container counts. Do not hand-roll grid roles or
  counts. The row count includes this row while empty.
- Column headers are always rendered by default; `features.columnHeaders: false` hides them.
- When column resizing is enabled, render headers through the existing
  `GridSelectableColumnHeader` (even when column selection is not enabled) so the resize handle
  is reachable by keyboard focus. Do not leave keyboard resizing dependent on pointer focus.
- Row resizing requires a row-header affordance. If `features.rowResizing` is true and
  `features.rowHeaders` is false, enable row headers automatically or warn and keep row resizing
  off. Do not render an unreachable handle.
- No built-in sorting, filtering, pagination, grouping, or virtualization. Those remain
  application-owned and are a reason to move to Advanced composition.

### C.5 Default editors

All editors live in the React adapter; Core remains component-free.

- `text`: `<input type="text">`, value as string.
- `number`: `<input type="number" inputMode="decimal">`; `""` → `null`; finite numbers are
  committed; non-finite/invalid input is prevented or left for validation (implementation choice
  must be verified in Phase 2; do not silently write `NaN`).
- `select`: `<select>` built from `options`; commit on change (matching the existing advanced
  select editor behavior); Escape cancels.
- `date`: `<input type="date">`; default value convention is the ISO date string.
- `boolean`: checkbox; commit on change.
- `custom`: no default editor; requires `editor`. A column marked `editable` without an editor is
  treated as non-editable and should warn in development.

Double-click-to-edit is a convenience wiring of the existing `beginEdit` command. It must not
alter `cellActivationMode`, pointer range selection, or the keyboard editing path; it only starts
the same Core session. A failed `beginEdit` (for example, `not-editable`) is left to Core.

All default editors:

- call `registerFocusTarget` on their primary control and clear it on unmount;
- use `a11y.editorProps` and render `a11y.errorProps` when an error exists;
- stop grid propagation for non-Tab keys, leave Tab to the grid’s commit-and-navigate path;
- ignore IME composition (`isComposing` / legacy `keyCode === 229`) for commit/cancel shortcuts;
- commit on Enter (and select/boolean on change), cancel on Escape;
- never commit on blur or unmount.

Default validation by type:

- `number`: finite number or `null`;
- `date`: valid ISO date string or `null`/empty;
- `select`: an option value or empty;
- `text`/`custom`: no built-in validation.

A column `validate` runs in addition to the built-in type validator. It receives the raw draft
(`unknown`), row, column ID, and previous value; it may return `true`, a string error, a
`DataGridEditValidationResult`, or a promise. The existing `validateEdit`/`validateCellChange`
props remain escape hatches at the grid level.

### C.6 Feature mapping

`features` is a grouped, predictable config. It does not introduce a new capability system.

| Simple feature                          | Maps to existing API                                                         | Mutability after mount                                      |
| --------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `selection: false \| "cell" \| "range"` | `capabilities.selectable`, `capabilities.rangeSelectable`                    | **Static** (Core capability)                                |
| `editing: boolean`                      | `capabilities.editable`, `isCellEditable`, `commitEdit`, `commitCellChanges` | **Static** (Core capability); column editability is dynamic |
| `clipboard: boolean \| {...}`           | `capabilities.clipboard.{copy,cut,paste}`                                    | **Static** (Core capability)                                |
| `history: boolean \| { limit }`         | `DataGridOptions.history`                                                    | **Static** (instance option)                                |
| `columnResizing: boolean`               | `sizing` options + header/cell resize handles                                | Dynamic UI (handles can appear/disappear)                   |
| `rowResizing: boolean`                  | `sizing` options + row resize handles/row headers                            | Dynamic UI                                                  |
| `columnHeaders: boolean`                | header rendering + `headers.showColumnHeaders`                               | Dynamic UI                                                  |
| `rowHeaders: boolean`                   | header rendering + `headers.showRowHeaders`                                  | Dynamic UI                                                  |
| `contextMenu: boolean \| options`       | `useDataGridContextMenu` options                                             | Dynamic (existing hook is reactive)                         |
| `announcements: boolean \| options`     | `useDataGridAnnouncements` options                                           | Dynamic (existing hook is reactive)                         |

Rules:

- `selection`, `editing`, `clipboard`, and `history` are read once. Changing them after mount
  cannot update the Core instance. In development, warn and keep the original capability. To
  change them, remount with a new React `key`. This is a deliberate trade-off, not hidden
  recreation.
- `rows`, `columns`, per-column `editable` predicates, validation, options, headers, cell
  renderers, and editor selection update through `updateView`/metadata.
- `getRowId` is instance configuration and must be stable.
- `cellActivationMode` remains the existing instance option and is fixed at creation.
- `rowResizing: true` requires row headers; enable them or warn and disable row resizing.
- `columnResizing: true` must use focusable header cells so keyboard resize is reachable.
- Clipboard cut/paste and history require `onCellsChange` (the atomic batch writer). If it is
  absent, those capabilities are disabled and the default menu shows disabled actions. Copy may
  remain enabled because it does not write data.
- Editing requires at least one writer (`onCellChange` or `onCellsChange`) and at least one
  editable column. If the writer is absent, editing is disabled even if columns say
  `editable: true`; warn in development.
- `onCellChange` handles single commits. If only `onCellsChange` is supplied, a single edit is
  passed as a one-element batch. If only `onCellChange` is supplied, batch features are disabled.

### C.7 Context menu and announcements

Context menu:

- Use the existing `useDataGridContextMenu` hook for state, built-in actions, custom actions,
  capability-aware disabled states, execution, and focus restore.
- Spread `contextMenuProps` on the existing `Grid` root.
- `features.contextMenu === false` disables the hook (`enabled: false`); no menu props are spread.
- The default menu must render `action.disabled`/`action.hidden` and call `execute`; it must not
  recompute capability/editability checks or reimplement built-in actions. The hook is the single
  source of action availability and execution.
- Default presentation (proposed, Phase 4): a minimal inline-positioned `role="menu"` list at
  `clientX/clientY`, with buttons/menuitems, disabled states, Escape/outside-click close, and
  initial focus. It must **not** import `react-dom` (no portal) because `react-dom` is not a
  dependency/peer of the React package. A `renderContextMenu` slot can portal or fully replace it.
- The default menu is a thin renderer over existing actions; it is not a new context-menu system.

Announcements:

- Use `useDataGridAnnouncements` in a leaf `SimpleAnnouncements` component so its broad
  subscription and message state do not rerender the grid body.
- Render the returned `regionProps` on a visually hidden element; render `message`.
- Default on (`features.announcements: true`), using the existing default formatter; apps can
  supply `{ enabled, politeness, clearDelayMs, rangeDelayMs, format }`.
- Do not invent meaningful labels. The app can format with its own headers/data.

### C.8 State/observation bridges

To support `onSelectionChange`, `onEditingChange`, and `onSizingChange` without rerendering the
whole grid:

- Implement each as a tiny leaf component returning `null` that subscribes with the existing hook
  (`useDataGridSelection`, `useDataGridEditing`, `useDataGridSizing`), compares the relevant
  fields, and invokes the callback from an effect/ref.
- Do not call broad state hooks in the `DataGrid` root. The root should subscribe to the view only
  (`useDataGridView`) so data/view changes rerender rows, and individual edits remain cell-local.
- `onCellChange`/`onCellsChange` are data callbacks passed to the instance wrappers, not state
  subscriptions.
- `onClipboardResult` is passed directly to `Grid`.

### C.9 Modules that remain unchanged

The implementation must not modify Core or the existing Advanced behavior. Expected unchanged:

- All of `packages/core/src` (identity, types, store, editing, keyboard, clipboard, history,
  headers, sizing).
- `packages/react/src/create-data-grid.ts`.
- `packages/react/src/types.ts` (existing Advanced types).
- `packages/react/src/components.tsx`, `component-types.ts`.
- `packages/react/src/data-grid-editor.tsx`.
- `packages/react/src/hooks.ts`, `a11y.ts`, `keyboard.ts`, `range-selection.ts`, `clipboard.ts`,
  `history.ts`, `sizing.ts`, `headers.ts`, `context-menu.ts`, `announcements.ts`, `focus-manager.ts`,
  `internal.ts`, `auto-fit.ts`, `frozen-layout.ts`, `commands.ts`, `editor-target.ts`,
  `use-isomorphic-layout-effect.ts`.
- Existing public exports and names.

Expected changes:

- New Simple modules (names are proposals; kebab-case):
  - `simple-types.ts`
  - `simple-columns.ts`
  - `simple-renderers.tsx`
  - `simple-editors.tsx`
  - `simple-features.ts`
  - `simple-data-grid.tsx`
  - `simple-context-menu.tsx` (Phase 4)
  - `simple-lifecycle.ts` (or an internal hook inside `simple-data-grid.tsx`)
- Add exports to `packages/react/src/index.ts`.
- Add colocated tests and a type fixture.
- Add playground examples, README documentation, a Changeset, and E2E coverage in later phases.

No new package, no new public instance type, no new state store, no new plugin registry.

### C.10 Reuse matrix

| Simple capability                         | Existing Advanced API / module                                                                                       | How Simple reuses it                                                                | New code required                           | Kind                                     |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------- |
| Instance and store                        | `createDataGrid`, private Core store                                                                                 | Creates once, calls `updateView`, `dispose`                                         | Managed lifecycle hook only                 | Composition                              |
| Rows/columns updates                      | `grid.updateView`, `subscribeView`                                                                                   | Calls `updateView`; does not diff, clamp, or rewrite state                          | Sync effect only                            | Composition                              |
| Table/header/body/row/cell markup         | `Grid`, `GridHeader`, `GridHeaderRow`, `GridBody`, `GridRow`, `GridCell`                                             | Renders the existing primitives; no fork                                            | Default JSX/layout                          | Presentation                             |
| Cell state, roving focus, cell ARIA       | `GridCell`, `useDataGridCell`, `a11y.ts`                                                                             | Uses `GridCell` and its returned props                                              | None                                        | Reuse                                    |
| Cell/range selection                      | Core selection commands via `grid.selectCell`, `setRange`, `extendRange`, `Grid` pointer hook, `useDataGridKeyboard` | Configures capabilities and renders `Grid`; no selection implementation             | Feature mapping only                        | Config                                   |
| Keyboard navigation and history shortcuts | `Grid` + `useDataGridKeyboard`                                                                                       | Attaches the existing keyboard bridge at the root                                   | None                                        | Reuse                                    |
| Editing lifecycle                         | `grid.beginEdit`, `updateDraft`, `commitEdit`, `cancelEdit`, `GridEditor`                                            | Calls existing commands; no draft/session copy                                      | Double-click-to-edit handler                | Composition                              |
| Editor mounting, focus, a11y              | `DataGridEditor`, `registerFocusTarget`, existing editor props                                                       | Mounts through the existing editor slot; default editors call `registerFocusTarget` | Default editor UI                           | Default UI                               |
| Validation                                | `createDataGrid` `validateEdit`/`validateCellChange`; Core orchestration                                             | Composes column/default rules into those existing callbacks                         | Default type validators                     | Default policy                           |
| Default editors                           | Existing `DataGridEditorProps` contract                                                                              | Implements controls against the same props/lifecycle                                | Shared default editor components            | Default UI                               |
| Custom editors                            | `DataGridEditorProps`, `DataGridEditorComponent`, `column.component`                                                 | Mounts through the same slot; narrows only value types                              | Type-level editor props                     | Type-only + UI                           |
| Clipboard                                 | `Grid` + `useDataGridClipboard`, Core copy/cut/paste plans, `commitCellChanges`                                      | Enables capabilities, supplies the batch writer, lets `Grid` handle browser events  | Default type codecs                         | Config                                   |
| History                                   | `createDataGrid` `history`, `grid.undo`/`redo`, `useDataGridKeyboard` shortcuts, `useDataGridHistory`                | Passes the option and uses existing commands/state; no stack                        | None                                        | Reuse + Config                           |
| Context-menu actions/execution            | `useDataGridContextMenu` action registry, `execute`, `close`, built-in actions                                       | Uses the hook's actions and execution directly; no parallel registry                | Default menu presentation only              | Presentation                             |
| Context-menu dismissal/focus              | Existing `close({ restoreFocus })`; no public menu UI                                                                | Default menu calls `close`; does not implement focus restore itself                 | Escape/outside-click menu shell             | Presentation (new single implementation) |
| Column resizing                           | `GridColumnResizeHandle`, `useDataGridColumnResize`, sizing commands                                                 | Renders the existing handle; no resize math                                         | Handle placement, labels                    | Presentation                             |
| Row resizing                              | `GridRowResizeHandle`, `useDataGridRowResize`, sizing commands                                                       | Renders the existing handle; no resize math                                         | Handle placement, labels, row-header policy | Presentation                             |
| Column width/state                        | `createDataGrid.sizing`, `useDataGridColumnSize`, `getColumnWidth`, `setColumnWidth`                                 | Maps `width` into initial sizing and reads live sizes for `<col>`                   | Mapping only                                | Config                                   |
| Capability enforcement                    | Core capabilities, `getCapabilities`, `isCellEditable`, explicit command results                                     | Configures capabilities at creation and reads state for UI only                     | Writer/feature mapping                      | Config; enforcement stays Core           |
| Focus and fallback                        | Focus manager, `Grid`, `useDataGridCell`, `registerFocusTarget`                                                      | Uses existing registration/fallback; no focus code                                  | None                                        | Reuse                                    |
| Container/row/header ARIA                 | `Grid`, `useDataGridContainer`, header components                                                                    | Uses existing roles/counts/indices                                                  | Table semantics and app labels              | Presentation                             |
| Announcements                             | `useDataGridAnnouncements`                                                                                           | Uses the existing hook in a leaf component                                          | Hidden live-region shell                    | Presentation                             |
| Clipboard/history feedback                | `Grid.onClipboardResult`, `useDataGridHistory`                                                                       | Passes results through; no derived state                                            | Convenience callbacks                       | Composition                              |
| State observation                         | `useDataGridSelection`, `useDataGridEditing`, `useDataGridSizing`                                                    | Leaf bridges subscribe with existing hooks                                          | Bridge components returning `null`          | Composition                              |
| Instance access and interop               | Existing `DataGrid` type, hooks, commands                                                                            | `onGridReady` exposes the same instance                                             | Callback prop only                          | Composition                              |
| Empty state                               | No existing empty-state UI                                                                                           | Renders a default row inside the existing `GridBody`                                | Default empty-state UI                      | Presentation                             |
| Toolbar                                   | No existing toolbar UI                                                                                               | Renders an app-provided node/render prop above `Grid`                               | Slot only                                   | Presentation                             |
| Default headers/display formatting        | No existing display metadata/default renderer                                                                        | Derives presentation from `DataGridColumns` metadata                                | Humanized headers, type formatters          | Presentation                             |
| Initial selection                         | `grid.selectCell`                                                                                                    | Calls the existing command after mount                                              | `defaultActiveCell` handler                 | Composition                              |
| View subscription                         | `useDataGridView`, `subscribeView`                                                                                   | Uses the existing subscription; no root broad-state subscription                    | None                                        | Reuse                                    |
| Feature configuration                     | Existing capabilities, `history`, `sizing`, headers, context-menu/announcement hooks                                 | Maps grouped features onto existing options                                         | Mapper only                                 | Config                                   |

### C.11 New code and duplication declaration

**There is no unavoidable duplication of grid behavior.** The only new implementations are in
areas where the Advanced API is deliberately headless and exposes no default:

| New code                                        | Why it cannot be an existing Advanced API                                                   | Boundary                                                                                                                           |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Default text/number/select/date/boolean editors | Advanced exposes the editor contract and slot, but no default editor components             | One shared internal editor shell; uses `DataGridEditor`, `registerFocusTarget`, `a11y`, `setValue`/`commit`/`cancel`; no lifecycle |
| Default context-menu presentation and dismissal | Advanced exposes state/actions/execute/close, but no menu DOM or Escape/outside-click shell | Consumes the existing actions and `close`; no action registry, no execution logic, no capability re-check                          |
| Default renderers/header formatting/empty state | Advanced is headless; there is no default display or empty component                        | Pure presentation from column metadata; no grid behavior                                                                           |
| Default type validators/codecs                  | Advanced exposes validation/clipboard callbacks but no per-type presets                     | Rules composed into existing callbacks; Core still owns validation order and clipboard planning                                    |
| Managed instance lifecycle                      | Advanced expects the app to create/own the instance; there is no managed component          | Calls `createDataGrid`, `updateView`, `dispose`; no store                                                                          |
| Column/feature normalization                    | Advanced has no simple column/feature config                                                | Maps to existing `DataGridColumn`, capabilities, and options; no behavior                                                          |
| Typed editor props wrapper                      | Advanced's editor value is `unknown`                                                        | Type-level narrowing only; runtime uses the existing editor slot                                                                   |
| State/observation bridges and live-region shell | Advanced exposes hooks but no managed callbacks/DOM shell                                   | Subscribes with existing hooks; no state copy                                                                                      |
| Double-click edit/default selection handlers    | Advanced exposes commands but the app wires the events                                      | Calls `beginEdit`/`selectCell`; no editing/selection logic                                                                         |

The default editor key handling and the default menu's Escape/outside-click shell are **new
default-UI behavior**, not copies of an existing Advanced implementation: no public Advanced
default editor or menu exists. They are single-source within the Simple layer, must call the
existing editor/context-menu APIs for all lifecycle/action semantics, and must be deleted in
favor of an Advanced implementation if one is added later. This is the only sense in which
"unavoidable duplication" applies; there is no duplicated grid behavior.

**Missing Advanced APIs / smallest extension decision:**

| Missing piece                       | Smallest possible extension                                                          | Decision for v1                                                                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Default editor components           | A public default-editor module in the adapter, built on `DataGridEditorProps`        | Add it in the Simple layer only; it is explicitly a default, not a second lifecycle                                                  |
| Default menu presentation/dismissal | A public menu shell/helper over `useDataGridContextMenu` state/actions/execute/close | Add it in the Simple layer only; no new registry or execution path. Future Advanced users can extract it if they need the same shell |
| Default display/empty/table layout  | A default presentation component over `Grid` primitives                              | Add it in the Simple layer; no behavior                                                                                              |
| Managed instance lifecycle          | A managed component over `createDataGrid`/`updateView`/`dispose`                     | Add it in the Simple layer; Advanced still owns explicit instances                                                                   |
| Typed computed-column inference     | A column helper or tuple-generic prop                                                | Deferred; computed columns use `unknown` render values in v1 (documented in §D.3)                                                    |

No extension to Core or to the existing Advanced behavior is required for v1. The new modules are
the default/presentation/lifecycle layer that the product direction explicitly asks for.

No new implementation is allowed for:

- selection, ranges, or pointer drag semantics;
- editing sessions, drafts, validation order, commit/cancel;
- keyboard normalization or command resolution;
- clipboard planning, serialization, events, or batch writes;
- history stacks, undo/redo, or conflict checks;
- resize math, constraints, or sizing state;
- capability enforcement;
- focus registration, pending focus, or fallback;
- ARIA roles/counts/indices;
- state subscriptions or snapshots;
- context-menu action availability or execution.

### C.12 Reuse verification gates

Every implementation phase must pass these gates:

- **Static audit:** Simple modules import existing adapter modules, not Core behavior. No
  `createGridStore`, no new selection/editing/clipboard/history/sizing state, no second action
  registry, no copied keyboard/pointer handling.
- **State audit:** no `useState`/`useReducer` in Simple modules for interaction state; only
  presentation/lifecycle bookkeeping. The only new `useState`-like state is the managed instance
  identity and default-menu open state.
- **Behavior audit:** each Simple capability calls the same Advanced command/hook listed in
  §C.10. A review comment in each new module names the reused API.
- **Test parity:** shared behavior tests exercise both entry points where practical. A change to
  a shared Advanced/Core behavior must pass both. Do not add a Simple-only regression test for a
  shared bug; fix the shared module.
- **No fork check:** grep for copied component markup/logic from `components.tsx`,
  `data-grid-editor.tsx`, `keyboard.ts`, `range-selection.ts`, `clipboard.ts`, `history.ts`,
  `sizing.ts`, `headers.ts`, or `context-menu.ts`. Default presentation is allowed to be new;
  behavior is not.
- **Interop check:** `onGridReady` exposes the same instance; a developer can use every existing
  hook/command on it without conversion.

---

## D. TypeScript API Design

### D.1 Design goals

- `TRow` inferred from `rows`; `TRowId` inferred from `getRowId`.
- Column value types inferred from `accessorKey` in inline/reusable arrays.
- Cell renderer `value` typed from the accessor.
- Custom editor `value`/`setValue` typed from the column.
- Callbacks receive typed `row`, `rowId`, and cell identity.
- Normal usage needs **zero** explicit generics.
- Reusable columns can be declared once with a single `satisfies DataGridColumns<Row>` annotation.
- No `any`; use `unknown` where Core intentionally treats values as opaque.
- Use `type` aliases, not `interface`.

### D.2 Public type sketch (NEW unless marked EXISTING)

```ts
// EXISTING, unchanged
export type DataGrid<TRow, TRowId, TColumnId> = {
  /* instance */
};
export type DataGridCellChange<TRow, TRowId, TColumnId> = {
  /* ... */
};
export type DataGridEditorProps<TRow, TRowId, TColumnId> = {
  /* ... */
};
export type DataGridContextMenuAction<TRow, TRowId, TColumnId> = {
  /* ... */
};
export type DataGridContextMenuOptions<TRow, TRowId, TColumnId> = {
  /* ... */
};
export type DataGridHistoryOptions = {
  /* ... */
};
export type DataGridSelectionState<TRowId, TColumnId> = {
  /* ... */
};
export type DataGridEditingSession<TRowId, TColumnId> = {
  /* ... */
};
export type DataGridSizingState<TRowId, TColumnId> = {
  /* ... */
};
export type DataGridAnnouncementsOptions<TRowId, TColumnId> = {
  /* ... */
};

// NEW
export type DataGridColumnType = "text" | "number" | "select" | "date" | "boolean" | "custom";

export type DataGridSelectOption<TValue> =
  | TValue
  | {
      readonly value: TValue;
      readonly label: ReactNode;
      readonly disabled?: boolean;
    };

// Column-scoped editor props deliberately use an unknown row ID: a reusable
// column array must be independent of the instance's getRowId. Data callbacks
// (onCellChange/onCellsChange) still receive the exact TRowId.
export type DataGridColumnEditorProps<TRow, TValue> = Omit<
  DataGridEditorProps<TRow, unknown, string>,
  "value" | "initialValue" | "setValue"
> & {
  readonly value: TValue;
  readonly initialValue: TValue;
  readonly setValue: (value: TValue) => void;
};

export type DataGridColumnEditorComponent<TRow, TValue> = ComponentType<
  DataGridColumnEditorProps<TRow, TValue>
>;

export type DataGridColumnEditableContext<TRow> = {
  readonly row: TRow;
  readonly columnId: string;
};

export type DataGridColumnValidationContext<TRow> = {
  readonly row: TRow;
  readonly columnId: string;
  readonly value: unknown;
  readonly previousValue: unknown;
};

export type DataGridColumnValidationResult = boolean | string | DataGridEditValidationResult;

export type DataGridColumnValidator<TRow> = (
  context: DataGridColumnValidationContext<TRow>,
) => DataGridColumnValidationResult | Promise<DataGridColumnValidationResult>;

export type DataGridCellRenderContext<TRow, TValue> = {
  readonly row: TRow;
  readonly rowIndex: number;
  readonly column: DataGridResolvedColumn<TRow, TValue, string>;
  readonly columnId: string;
  readonly value: TValue;
  readonly active: boolean;
  readonly selected: boolean;
  readonly editing: boolean;
  readonly editable: boolean;
};

export type DataGridColumnHeaderContext<TRow, TValue> = {
  readonly column: DataGridResolvedColumn<TRow, TValue, string>;
  readonly columnIndex: number;
};

export type DataGridColumnBase<TRow, TValue, TColumnId extends string> = {
  readonly id: TColumnId;
  readonly header?: ReactNode | ((context: DataGridColumnHeaderContext<TRow, TValue>) => ReactNode);
  /** Defaults to "select" when options is present, otherwise "text". */
  readonly type?: DataGridColumnType;
  readonly editable?: boolean | ((context: DataGridColumnEditableContext<TRow>) => boolean);
  readonly width?: number;
  readonly minWidth?: number;
  readonly maxWidth?: number;
  readonly formatValue?: (value: TValue, row: TRow) => ReactNode;
  readonly cell?: (context: DataGridCellRenderContext<TRow, TValue>) => ReactNode;
  /**
   * The typed Simple editor, or an existing Advanced editor whose row ID is
   * unknown. Editors with a concrete row ID need a type re-annotation; the
   * runtime contract is identical.
   */
  readonly editor?:
    | DataGridColumnEditorComponent<TRow, TValue>
    | DataGridEditorComponent<TRow, unknown, string>;
  readonly validate?: DataGridColumnValidator<TRow>;
  readonly options?: readonly DataGridSelectOption<TValue>[];
  readonly clipboardCodec?: DataGridClipboardCodec;
  readonly meta?: unknown;
};

export type DataGridAccessorColumnDef<
  TRow,
  TKey extends keyof TRow & string,
  TColumnId extends string = string,
> = DataGridColumnBase<TRow, TRow[TKey], TColumnId> & {
  readonly accessorKey: TKey;
  readonly getValue?: never;
};

/**
 * A computed-value column. The renderer value is unknown by default: without an
 * accessor key there is no reliable inference point for TValue. Use
 * `formatValue`/`cell` with a narrowing guard, or prefer accessorKey when
 * typed value inference matters.
 */
export type DataGridValueColumnDef<TRow, TColumnId extends string = string> = DataGridColumnBase<
  TRow,
  unknown,
  TColumnId
> & {
  readonly getValue: (row: TRow) => unknown;
  readonly accessorKey?: never;
};

/**
 * The normalized column view used by renderers and header render functions.
 * It always has a value getter; input columns may use accessorKey instead.
 */
export type DataGridResolvedColumn<
  TRow,
  TValue,
  TColumnId extends string = string,
> = DataGridColumnBase<TRow, TValue, TColumnId> & {
  readonly getValue: (row: TRow) => TValue;
};

/**
 * Convenience alias for a computed-value column (getValue form). Use
 * DataGridColumns for the array accepted by <DataGrid>; a single accessor
 * column uses DataGridAccessorColumnDef.
 */
export type DataGridColumnDef<TRow, TColumnId extends string = string> = DataGridValueColumnDef<
  TRow,
  TColumnId
>;

/**
 * The column array accepted by <DataGrid>. The mapped accessor union preserves
 * each accessor column's value type. Row identity is intentionally not a
 * column generic: reusable column arrays must be independent of the instance's
 * getRowId.
 */
export type DataGridColumns<TRow, TColumnId extends string = string> = readonly (
  | {
      [TKey in keyof TRow & string]: DataGridAccessorColumnDef<TRow, TKey, TColumnId>;
    }[keyof TRow & string]
  | DataGridValueColumnDef<TRow, TColumnId>
)[];

export type DataGridClipboardFeatures = {
  readonly copy?: boolean;
  readonly cut?: boolean;
  readonly paste?: boolean;
};

export type DataGridContextMenuFeature<TRow, TRowId> = Omit<
  DataGridContextMenuOptions<TRow, TRowId, string>,
  "enabled"
> & {
  readonly render?: (context: DataGridContextMenuResult<TRow, TRowId, string>) => ReactNode;
};

export type DataGridFeatures<TRow, TRowId> = {
  readonly selection?: false | "cell" | "range";
  readonly editing?: boolean;
  readonly clipboard?: boolean | DataGridClipboardFeatures;
  readonly history?: boolean | DataGridHistoryOptions;
  readonly columnResizing?: boolean;
  readonly rowResizing?: boolean;
  readonly columnHeaders?: boolean;
  readonly rowHeaders?: boolean;
  readonly contextMenu?: boolean | DataGridContextMenuFeature<TRow, TRowId>;
  readonly announcements?: boolean | DataGridAnnouncementsOptions<TRowId, string>;
};

export type DataGridClassNames = {
  readonly root?: string;
  readonly table?: string;
  readonly header?: string;
  readonly headerRow?: string;
  readonly headerCell?: string;
  readonly body?: string;
  readonly row?: string;
  readonly cell?: string;
  readonly cellContent?: string;
  readonly editor?: string;
  readonly empty?: string;
  readonly toolbar?: string;
  readonly contextMenu?: string;
  readonly resizeHandle?: string;
};

export type DataGridEmptyStateContext<TRow, TRowId> = {
  readonly grid: DataGrid<TRow, TRowId, string>;
  readonly rowCount: number;
  readonly columnCount: number;
};

export type DataGridToolbarContext<TRow, TRowId> = {
  readonly grid: DataGrid<TRow, TRowId, string>;
};

export type DataGridRowHeaderContext<TRow, TRowId> = {
  readonly row: TRow;
  readonly rowId: TRowId;
  readonly rowIndex: number;
};

export type DataGridProps<TRow, TRowId> = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  readonly rows: readonly TRow[];
  readonly columns: DataGridColumns<TRow>;
  readonly getRowId: (row: TRow, index: number) => TRowId;

  readonly features?: DataGridFeatures<TRow, TRowId>;

  /** Single-cell commit writer. Runs after validation and successful commit. */
  readonly onCellChange?: (
    change: DataGridCellChange<TRow, TRowId, string>,
  ) => void | Promise<void>;
  /** Atomic batch writer used by cut/paste/clear/undo/redo. */
  readonly onCellsChange?: (
    changes: readonly DataGridCellChange<TRow, TRowId, string>[],
  ) => void | Promise<void>;

  readonly onSelectionChange?: (state: DataGridSelectionState<TRowId, string>) => void;
  readonly onEditingChange?: (session: DataGridEditingSession<TRowId, string> | null) => void;
  readonly onSizingChange?: (state: DataGridSizingState<TRowId, string>) => void;
  readonly onClipboardResult?: (result: DataGridClipboardOperationResult<TRowId, string>) => void;

  /** The same adapter-owned instance returned by createDataGrid. */
  readonly onGridReady?: (grid: DataGrid<TRow, TRowId, string>) => void;

  readonly cellActivationMode?: CellActivationMode;
  readonly defaultActiveCell?: DataGridCellAddress<TRowId, string> | "first" | null;
  readonly pageRowCount?: number;

  readonly emptyState?:
    | ReactNode
    | ((context: DataGridEmptyStateContext<TRow, TRowId>) => ReactNode);
  readonly toolbar?: ReactNode | ((context: DataGridToolbarContext<TRow, TRowId>) => ReactNode);
  readonly getRowHeader?: (context: DataGridRowHeaderContext<TRow, TRowId>) => ReactNode;

  readonly classNames?: DataGridClassNames;

  /** Advanced escape hatches; compose with column-level validation. */
  readonly validateEdit?: DataGridValidator<TRow, TRowId, string>;
  readonly validateCellChange?: DataGridCellChangeValidator<TRow, TRowId, string>;
};
```

### D.3 Inference strategy

The component signature is:

```ts
export function DataGrid<TRow, TRowId>(props: DataGridProps<TRow, TRowId>): ReactElement;
```

- `TRow` is inferred from `rows`.
- `TRowId` is inferred from `getRowId`’s return type.
- `columns` is contextually typed by `DataGridColumns<TRow>`, so inline accessor columns
  infer `TValue = TRow[TKey]`.
- Reusable columns use:

  ```ts
  const columns = [ ... ] satisfies DataGridColumns<User>;
  ```

  One annotation supplies the row type and each accessor column's value type. Row ID typing is
  intentionally not part of columns; data callbacks still receive the exact `TRowId`.
- A computed `getValue` column has `unknown` renderer value in v1. There is no reliable
  row-type-independent inference point for its value type without a generic column-array tuple or
  a column helper. Prefer `accessorKey` when typed value inference matters; for computed columns,
  narrow inside `cell` or use a typed accessor. This is a documented trade-off, not a hidden
  `any`.
- Empty `rows={[]}` cannot infer `TRow`. Use `DataGrid<User, number>` or type the rows variable.
  This is a normal TypeScript limitation, documented in the guide.

Type-safety boundaries:

- **Cell renderers** are typed by accessor value.
- **Custom editors** are typed by accessor value; the runtime bridge narrows at the column
  boundary.
- **`onCellChange`** keeps the existing `DataGridCellChange` contract: `row` and IDs are typed,
  `value` is `unknown` because Core treats committed values as opaque and a custom clipboard codec
  or validator can transform them. Apps narrow by column ID. This is consistent with the existing
  Advanced API and avoids pretending drafts are typed.
- **Draft state** remains `unknown` in the Core session. The typed editor contract is an adapter
  convenience, not a Core value generic.

### D.4 Type fixtures (mandatory in Phase 1)

Because the accessor inference uses a mapped union, it must be proven, not assumed. Add a fixture
compiled by `pnpm typecheck` that asserts:

1. `rows` infers `TRow` without explicit generics.
2. `getRowId` infers `TRowId`.
3. `accessorKey: "status"` gives `value: "Active" | "Inactive"` in `cell`.
4. `accessorKey: "age"` gives `value: number` in `cell` and custom editor props.
5. A wrong `accessorKey` is a type error.
6. A column with neither `accessorKey` nor `getValue` is a type error.
7. A reusable array declared with `satisfies DataGridColumns<User>` is accepted by
   `<DataGrid<User, number>>`. Row ID is not a column generic, so this must hold without extra
   annotations.
8. A custom editor typed with `DataGridColumnEditorProps<User, number>` is accepted and receives
   `value: number`.
9. An existing Advanced editor typed with `DataGridEditorProps<User, unknown, string>` is
   accepted through the editor union; a concrete-row-ID editor (`DataGridEditorProps<User,
   number, string>`) requires type re-annotation or a wrapper.
10. An empty-state/toolbar render prop receives the typed instance.

A scratch strict TypeScript model of this shape was run during this design pass. Inline accessor
inference, reusable `satisfies DataGridColumns<User>` arrays, typed Simple editors, unknown-row-ID
Advanced editors, and computed columns with `unknown` render values all passed. The concrete-row-ID
editor case failed as expected and is documented as a type re-annotation requirement.

If fixture 3 or 7 cannot be made readable in a reasonable type budget, the fallback is:

- use `accessorKey` for value inference only through an optional
  `defineDataGridColumns<TRow>()` helper; or
- require `getValue` for typed renderers and keep `accessorKey` as a convenience with `unknown`
  callbacks.

The design should choose the simpler fallback rather than ship a fragile conditional type. The
public DX promise is “one annotation, strong value inference”, not a specific type-level trick.

### D.5 Editorial/interop note

The new `DataGridColumnEditorProps` is structurally the existing editor contract with a narrowed
`value`, `initialValue`, and `setValue`. It stays inside the same `DataGridEditor` lifecycle and
the same `registerFocusTarget`/commit/cancel semantics.

Column-scoped editor props deliberately use `TRowId = unknown`, because a reusable column array
must not depend on an instance's `getRowId`. Existing Advanced editors typed with
`DataGridEditorProps<TRow, unknown, string>` are accepted through the editor union. Editors typed
with a concrete row ID (`DataGridEditorProps<TRow, number, string>`) need a type-level
re-annotation or a small wrapper; the runtime props are identical. This is a type-only migration
issue, not a second editor runtime. Do not create a parallel editor system to avoid it.

### D.6 Naming

Recommended:

| Concept                    | Name                                                   | Status                                  |
| -------------------------- | ------------------------------------------------------ | --------------------------------------- |
| Managed component          | `DataGrid`                                             | NEW value; existing type name preserved |
| Instance type              | `DataGrid<...>`                                        | EXISTING, unchanged                     |
| Manual factory             | `createDataGrid`                                       | EXISTING                                |
| Low-level composition root | `Grid`                                                 | EXISTING                                |
| Simple column input        | `DataGridAccessorColumnDef` / `DataGridValueColumnDef` | NEW                                     |
| Accessor column            | `DataGridAccessorColumnDef`                            | NEW                                     |
| Computed column            | `DataGridValueColumnDef` / `DataGridColumnDef`         | NEW                                     |
| Column array               | `DataGridColumns`                                      | NEW                                     |
| Renderer column view       | `DataGridResolvedColumn`                               | NEW                                     |
| Feature config             | `DataGridFeatures`                                     | NEW                                     |
| Component props            | `DataGridProps`                                        | NEW                                     |
| Typed editor props         | `DataGridColumnEditorProps`                            | NEW                                     |
| Renderer context           | `DataGridCellRenderContext`                            | NEW                                     |
| Context menu feature       | `DataGridContextMenuFeature`                           | NEW                                     |

`DataGrid` as both a value and a type is legal in TypeScript (verified locally with strict
`tsc`). It is also the most natural name. Keep the existing instance type; do not rename it to
`DataGridInstance` unless the declaration bundle or docs prove confusing (an alias may be added
later, not a rename).

Fallback names if the team rejects the value/type overlap: `SimpleDataGrid` (component) while
keeping `DataGrid` for the instance. Do not name the component `Grid`; that name is already the
composition root.

---

## E. Migration and Compatibility

### E.1 Existing Advanced API users

No changes required:

- No existing export is removed or renamed.
- No existing prop/option changes meaning.
- No deprecation of `createDataGrid`, `Grid`, hooks, `DataGridColumn`, `DataGridEditor`,
  `GridEditor`, sizing/header/clipboard/history/context-menu APIs.
- `DataGrid` remains the instance type; existing type imports continue to work.
- The Advanced Components API remains fully supported.

### E.2 Public exports

`packages/react/src/index.ts` gains the Simple component and types. All existing exports remain.
The generated `dist/index.d.ts` must still contain no `@zealakit/datagrid-core` reference. The
Simple types are adapter-owned and must not expose Core types.

### E.3 Coexistence

Both approaches share:

- the same `createDataGrid` instance creation;
- the same `GridStore`, selection/editing/clipboard/history/sizing/headers/capability behavior;
- the same focus manager and keyboard bridge;
- the same `DataGrid` instance type;
- the same hooks and command methods.

There is no second state store, provider, or instance type. The Simple component is an additional
consumer of the same public/advanced APIs.

### E.4 Transition path

Start Simple:

```tsx
<DataGrid rows={rows} columns={columns} getRowId={getRowId} onCellChange={saveCell} />;
```

Gradually customize:

1. Add `cell`, `formatValue`, `header`, `editor`, `validate`, `options`, `meta` per column.
2. Add `features.clipboard`, `history`, resizing, context menu, toolbar, empty state.
3. Use `onGridReady` and the existing hooks for toolbars/status bars/commands.
4. If structural layout or external UI integration is required, switch to
   `createDataGrid` + `Grid` composition.

What survives the transition:

- row data and `getRowId`;
- column IDs, accessors, validation rules, editor components (with a possible type re-annotation);
- data-write callbacks/business logic;
- feature policy (capabilities/history);
- context-menu action callbacks.

What must be re-expressed in Advanced composition:

- Simple's default table/header/cell/empty-state markup;
- Simple's feature mapping;
- custom layout and slots;
- the managed instance lifecycle (Advanced owns creation/disposal).

That is presentation/lifecycle work, not data-model or business-logic work. The migration guide
must state this honestly.

Optional future helper (not required for v1): a public `toDataGridColumns(columns)` that reuses the
same normalization and returns existing `DataGridColumn` objects. It would reduce the column
mapping step. Do not add it unless migration testing shows it is the dominant friction; it risks
exposing the editor-slot metadata contract.

### E.5 Compatibility concerns

- **Name overlap:** `DataGrid` value + type. Legal, but document imports. If API Extractor or
  consumer tooling degrades, fall back to `SimpleDataGrid` before considering a rename.
- **Bundle size:** default editors/renderers/menu add code. `sideEffects: false` and ESM
  tree-shaking help Advanced-only consumers, but the component and its defaults are in the same
  entry. Measure the min/gzip delta and set a review threshold in Phase 5.
- **Default markup/CSS assumptions:** Simple renders a semantic table with structural inline
  styles only. It must not ship a global stylesheet or theme. Document class/data-attribute hooks.
- **Static capabilities:** changing `selection`/`editing`/`clipboard`/`history` after mount is
  unsupported. Remount with `key`. This is a documented limitation, not silent behavior.
- **Data ownership:** editing requires a writer; rows are never mutated. Development warnings for
  `editable: true` without a writer or editor.
- **SSR/hydration:** instance creation and render are SSR-safe; hydration is still not claimed.
  Default formatting is deterministic (no locale-dependent date/number formatting).
- **Editor type interop:** existing editors may need type re-annotation to use the narrowed Simple
  editor props. No runtime incompatibility.
- **Performance:** Simple must keep granular cell updates. Do not subscribe the root to broad
  state; use leaf bridges and `GridCell`. Verify with the existing browser benchmark invariants.
- **Accessibility:** default table semantics, row/column counts, resize handle labels, empty state,
  and context-menu keyboard behavior need dedicated review. Do not invent labels beyond
  humanized headers and row numbers.

---

## F. Implementation Phases

Each phase is independently reviewable. Do not start a phase until the previous phase’s
acceptance criteria and docs are met.

### Phase 1 — Read-only Simple Grid, types, lifecycle

**Objective:** ship a usable read-only `<DataGrid>` with default rendering/headers/empty state,
selection, focus, keyboard navigation, and a managed instance.

**Packages/modules:**

- `packages/react/src/simple-types.ts`
- `packages/react/src/simple-columns.ts`
- `packages/react/src/simple-renderers.tsx`
- `packages/react/src/simple-data-grid.tsx`
- `packages/react/src/index.ts` (exports)
- colocated `*.test.tsx`; type fixture

**Public API changes (new):**

- `DataGrid` component.
- `DataGridProps`, `DataGridAccessorColumnDef`, `DataGridValueColumnDef`,
  `DataGridColumnDef`, `DataGridResolvedColumn`, `DataGridColumns`, `DataGridColumnBase`,
  `DataGridCellRenderContext`, `DataGridColumnHeaderContext`,
  `DataGridEmptyStateContext`, `DataGridClassNames`.
- `DataGridFeatures` with `selection`, `columnHeaders`, and `rowHeaders` only (later phases add
  fields).
- `onSelectionChange`, `onGridReady`, `defaultActiveCell`, `emptyState`, `classNames`, root HTML
  props.

**Internal changes:**

- Managed instance hook: create once, `updateView` sync, deferred Strict Mode-safe dispose,
  stable callback refs.
- Column normalization + WeakMap metadata.
- Default header/format/empty renderers.
- Existing `Grid` composition and `useDataGridView`.
- Leaf state bridge for `onSelectionChange`.
- No Core changes; no changes to existing Advanced modules.

**Tests:**

- Basic render, headers, custom header/cell, empty state.
- Rows update preserves/clamps selection; columns update reorders/removes.
- Keyboard navigation, focus, roving tab index, container counts.
- Strict Mode creates one live instance and disposes correctly on unmount.
- SSR render does not access DOM; no `useLayoutEffect` warning.
- Type fixture: row/rowId/accessor value inference; wrong key errors; reusable columns accepted.
- No unrelated cell rerender on a single cell update.

**Acceptance criteria:**

- Basic example: ~10 lines of component JSX and ≤ 30 total lines including the row type and
  column configuration.
- No Core or Advanced API change; existing tests pass unchanged.
- `dist/index.d.ts` has no Core reference; package build/pack consumer passes.
- One instance is created per mount; `updateView` is used for data changes.
- Documented limitation: capability features are static.

**Depends on:** none.

---

### Phase 2 — Editing, default editors, validation, data writers

**Objective:** make ordinary text/number/select/date/boolean columns editable with no manual
editor registration, while preserving explicit data ownership.

**Packages/modules:**

- `packages/react/src/simple-editors.tsx`
- `simple-columns.ts` (editability/validation/type defaults)
- `simple-data-grid.tsx` (edit wiring, double-click)
- tests and type fixture

**Public API changes (new):**

- `DataGridColumnEditorProps`, `DataGridColumnEditorComponent`.
- Column fields `type`, `editable`, `editor`, `validate`, `options`, `formatValue`, `cell`, `meta`.
- `onCellChange`, `onCellsChange`.
- `DataGridColumnEditableContext`, `DataGridColumnValidationContext`,
  `DataGridColumnValidator`.
- `features.editing`.

**Internal changes:**

- Stable `SimpleEditorSlot` reading WeakMap metadata.
- Built-in editors with focus registration, key ownership, IME guard, error rendering.
- Built-in type validation + column validation composition.
- `isCellEditable` composition (grid feature + column predicate).
- Double-click-to-edit composed with existing `beginEdit`.
- Writer gating: single vs batch; disable batch features when no batch writer.
- No second editing lifecycle; use existing `DataGridEditor`/`GridEditor`.

**Tests:**

- Each default editor renders, focuses, commits, cancels, validates.
- Text/number/select/date/boolean commit values and error states.
- Async validation and commit failure keep the session open.
- No commit on blur/unmount; Tab commits and moves; Enter commits; Escape cancels.
- Editing disabled without writer/editable column; dev warning.
- Custom typed editor gets typed `value`; existing editor type compatibility.
- Batch writer receives one-element batch for single edit when only `onCellsChange` is supplied.
- Strict Mode does not duplicate sessions/subscriptions/commits.

**Acceptance criteria:**

- Editable example is ≤ 50 total lines including the app-owned reducer; ≤ 25 lines of grid and
  column configuration.
- No manual editor for ordinary types.
- Same commit/validation/focus behavior as Advanced (shared hooks/tests).
- Existing Advanced editor tests unchanged.

**Depends on:** Phase 1.

---

### Phase 3 — Optional capabilities and feature mapping

**Objective:** add clipboard, history, column/row resizing, row headers, sizing persistence, and
announcements via the grouped `features` object.

**Packages/modules:**

- `packages/react/src/simple-features.ts`
- `simple-data-grid.tsx` (feature mapping, resize handles, row headers)
- `simple-renderers.tsx` (row headers, type clipboard codecs)
- tests

**Public API changes (new):**

- `features.clipboard`, `features.history`, `features.columnResizing`,
  `features.rowResizing`, `features.rowHeaders`, `features.announcements`.
- `DataGridClipboardFeatures`.
- `onClipboardResult`, `onSizingChange`, `getRowHeader`, `DataGridRowHeaderContext`.
- `pageRowCount` passthrough (keyboard options).

**Internal changes:**

- Map features to capabilities/history/sizing/header options.
- Writer gating for cut/paste/history; copy-only when no batch writer.
- Sizing maps from `width`; resize handles with labels; row headers when enabled.
- Default type clipboard codecs (number/date/boolean/select) at the adapter boundary.
- Leaf announcements region.
- Capability-change development warning (static features).
- No new clipboard/history/sizing implementation; reuse existing hooks and Core.

**Tests:**

- Capability gating: disabled clipboard/history/resizing paths are inert.
- Copy/cut/paste through ClipboardEvent with batch writes; failed batch preserves data.
- Undo/redo uses one operation; no-op/failed work records nothing.
- Column/row resize via pointer and keyboard; persisted callbacks.
- Row headers and labels; `columnHeaders: false`.
- Announcements region and formatter; disabled mode.
- Changing static features warns and does not mutate the instance; dynamic UI features update.

**Acceptance criteria:**

- Configurable example is ≤ 90 total lines including app-owned actions/helpers; ≤ 45 lines of
  grid and column configuration.
- Clipboard/history behavior matches existing Advanced tests/invariants.
- No second clipboard/history/sizing store.
- Feature changes that are unsupported are explicit and documented.

**Depends on:** Phase 2.

---

### Phase 4 — Context menu, toolbar, escape hatches

**Objective:** finish the customization surface without prop soup.

**Packages/modules:**

- `packages/react/src/simple-context-menu.tsx`
- `simple-data-grid.tsx` (menu integration, toolbar slot)
- `simple-types.ts`
- tests

**Public API changes (new):**

- `DataGridContextMenuFeature`, `DataGridContextMenuRenderContext` (or reuse
  `DataGridContextMenuResult`).
- `features.contextMenu` with existing `DataGridContextMenuOptions` plus `render`.
- `toolbar` slot.
- No new action system; use existing `DataGridContextMenuAction`.

**Internal changes:**

- Minimal default menu positioned at `clientX/clientY`; role/menuitem semantics; Escape/outside
  click; initial focus; focus restore via existing `close`.
- No `react-dom` import/portal; `render` escape hatch can portal.
- Compose `contextMenuProps` onto `Grid`.
- Custom action merging remains in `useDataGridContextMenu`.

**Tests:**

- Built-in actions present/disabled by capability and target editability.
- Custom action executes and closes; result callback fires.
- Escape/outside click close; focus returns to the active cell.
- `render` replaces the default menu.
- `features.contextMenu: false` attaches no context-menu handler.

**Acceptance criteria:**

- Context-menu example is ≤ 50 lines.
- Existing `useDataGridContextMenu` tests unchanged.
- No new UI system; default menu is a thin renderer with an escape hatch.
- No `react-dom` dependency added.

**Depends on:** Phase 3 (clipboard built-ins).

---

### Phase 5 — DX verification, docs, playground, release gates

**Objective:** prove the DX claim, document migration, and validate the package.

**Packages/modules:**

- `apps/playground-react/src/app/features/` new simple-grid examples (A/B/C); do not restructure
  the playground.
- `packages/react/README.md` Simple API section + migration section.
- `packages/react/src` type fixtures.
- `e2e/simple-grid.spec.ts`.
- `.changeset/*.md` (minor release).
- performance/SSR/package validation updates.

**Public API changes:** none intended beyond type refinements proven by fixtures.

**Internal changes:** none; only documentation/examples/tests unless a failure exposes a design
defect.

**Tests:**

- Playground Example A: basic grid.
- Example B: configurable grid with custom editors, clipboard, resizing, context menu.
- Example C: equivalent Advanced composition.
- E2E: keyboard, edit commit/cancel, validation, clipboard, context menu, resize, focus.
- SSR render of Simple grid; Strict Mode mount/unmount; packed-tarball consumer typecheck.
- Performance: single-cell update rerenders only the target; no draft-only rerender.
- Accessibility: table roles, counts, header/cell indices, names, live region, resize handles.

**Acceptance criteria:**

- Line-count comparison (see §A.2) demonstrates the DX win.
- Advanced examples and APIs unchanged; all existing tests/E2E pass.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:playground`,
  `pnpm validate:package`, `pnpm e2e` pass.
- `packages/react/dist/index.d.ts` contains no `@zealakit/datagrid-core` reference.
- Package tarball consumer needs only React + the adapter.
- Changeset documents the additive minor release.

**Depends on:** Phases 1–4.

---

## G. Final Recommendation

1. **Feasibility: yes, with no Core changes.** The existing `createDataGrid` wrapper,
   `updateView`, `Grid` primitives, `GridCell`/`GridEditor`, hooks, capabilities, sizing,
   history, clipboard, and context-menu hooks are sufficient. The Simple API is a facade over
   them. The only architectural limitation is immutable capabilities; treat those as static
   instance configuration in v1.

2. **Recommended public API shape:**

   ```tsx
   <DataGrid
     rows={rows}
     columns={columns}
     getRowId={(row) => row.id}
     features={{ selection: "range", clipboard: true, history: true, columnResizing: true }}
     onCellChange={saveCell}
     onCellsChange={saveBatch}
     onGridReady={setGrid}
   />
   ```

   with `DataGridColumns<Row>` column configs (`accessorKey`/`getValue`, `header`, `type`,
   `editable`, `options`, `cell`, `editor`, `validate`, `width`, `meta`), default renderers/
   editors, grouped `features`, a small slot set (`cell`, `editor`, `header`, `emptyState`,
   `toolbar`, `renderContextMenu`), and `onGridReady` for the same instance type.

3. **Smallest necessary internal changes:**
   - Add Simple adapter modules for types, column normalization/metadata, renderers, editors,
     feature mapping, managed lifecycle, and a minimal context menu.
   - Add exports to `index.ts`.
   - Add tests/type fixtures/docs/playground examples.
   - Do **not** change Core, `createDataGrid`, existing Advanced components/hooks/types, React
     peer dependencies, or package structure.
   - Enforce the reuse matrix (§C.10) and verification gates (§C.12): no parallel state, command,
     validation, capability, focus, clipboard, history, or sizing implementation.
   - Every new module must name the Advanced API it composes and be classified as composition,
     default configuration, presentation, or type-only. No module may contain grid behavior.

   **Unavoidable duplication:** none for grid behavior. New code exists only for headless
   defaults the Advanced API does not provide (default editors, default menu shell, default
   renderers/empty state) plus managed lifecycle/configuration/type adapters. Those are
   single-source within the Simple layer and must be replaced by a shared Advanced
   implementation if one is added later.

4. **Biggest DX improvements:**
   - Basic grid from ~70 lines (README quick start) to ~25–30 lines including the row type and
     column config; the component itself is ~10 lines.
   - Editable 2-column grid from ~291 lines (components demo plus two editors) to ~40–50 lines
     including the app-owned reducer.
   - No manual editor registration for ordinary types.
   - One column definition carries header, value, type, editor, validation, and renderer.
   - No repeated `GridCell<Person, number, string>` generics.
   - One `features` object instead of separate capability/sizing/history config.
   - Same instance/hook access when the developer needs more control.

5. **Risks and trade-offs:**
   - Static capabilities require remounting to change `selection`/`editing`/`clipboard`/`history`.
   - Data writes remain app-owned; the facade cannot magically persist edits.
   - The typed accessor union must be proven with a fixture; fall back to simpler typing if it is
     fragile. Computed `getValue` columns have `unknown` render values in v1; full typed
     inference for computed columns would require a column helper or tuple-generic prop and is
     deliberately deferred.
   - Managed instance lifecycle needs Strict Mode/SSR/disposal tests.
   - Default editors/menu add bundle size and UI assumptions; keep them minimal and escape-hatchable.
   - The `DataGrid` value/type name overlap needs declaration/doc verification.
   - Two entry points can drift; the implementation must reuse existing modules and tests.

6. **Prioritized roadmap:** Phase 1 (read-only grid + types/lifecycle) → Phase 2 (editing/default
   editors) → Phase 3 (capabilities/features) → Phase 4 (context menu/toolbar/escape hatches) →
   Phase 5 (playground comparison/docs/package gates). Do not implement Phase 1 until this design
   is approved.

**Product principle preserved:** Advanced-first architecture, Simple-first developer experience.
The Advanced API remains fully capable and supported. The Simple API is an additional convenience
layer; it never takes control away from developers who need deep customization.

---

## Appendix — Evidence index

Key files inspected:

- `packages/react/src/index.ts` — current public exports.
- `packages/react/src/create-data-grid.ts` — instance creation, option capture, `updateView`,
  dispose, command surface.
- `packages/react/src/types.ts` — current `DataGrid`, `DataGridOptions`, `DataGridColumn`,
  capabilities, editor, clipboard, history, sizing, context-menu types.
- `packages/react/src/components.tsx` — `Grid`, `GridRow`, `GridCell`, `GridEditor`, resize
  handles, context/menu integration.
- `packages/react/src/hooks.ts` — `useDataGridCell`, state/selection/editing/range/view hooks.
- `packages/react/src/data-grid-editor.tsx` — editor slot and explicit lifecycle.
- `packages/react/src/keyboard.ts` — DOM normalization, history shortcuts, focus results.
- `packages/react/src/range-selection.ts` — pointer selection/drag.
- `packages/react/src/clipboard.ts` — ClipboardEvent integration.
- `packages/react/src/context-menu.ts` — headless action/state/execute hook.
- `packages/react/src/sizing.ts`, `headers.ts`, `announcements.ts`, `a11y.ts`, `focus-manager.ts`.
- `packages/core/src/store.ts`, `packages/core/README.md` — immutable capabilities, updateView,
  editing/clipboard/history invariants.
- `apps/playground-react/src/app/features/advanced-grid/**` — current Advanced DX and line counts.
- `apps/playground-react/src/app/features/grid-demo/**` — current hooks/Components demos.
- `RELEASE_READINESS.md` — public surface, SSR/package/performance/accessibility limitations.
- `.agent/SKILL.md`, `.agent/skills/core-development/SKILL.md`,
  `.agent/skills/react-adapter/SKILL.md`, `.agent/skills/testing/SKILL.md`, `AGENTS.md`,
  `CLAUDE.md` — repository rules and boundaries.
