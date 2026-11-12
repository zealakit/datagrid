# Examples

**English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/examples.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/zh/examples.md)

[Introduction](https://github.com/zealakit/datagrid/blob/main/packages/react/README.md) · [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · **Examples** · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)

Each example uses only public root imports from Zealakit Data Grid (Zealagrid). Start with the
Prebuilt example and move down only as you need more control.

## 1. Basic DataGrid

```tsx
import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text" },
] satisfies DataGridColumns<Person>;

export function BasicGrid() {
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

## 2. Custom cell and editor

```tsx
import { useEffect, useRef, useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type {
  DataGridCellChange,
  DataGridColumnEditorProps,
  DataGridColumns,
} from "@zealakit/datagrid-react";

type User = { id: number; name: string; status: "active" | "inactive" };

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
  {
    id: "name",
    header: "Name",
    accessorKey: "name",
    type: "text",
    editable: true,
    editor: NameEditor,
    validate: ({ value }) => (String(value ?? "").trim() ? true : "Name is required"),
  },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: ["active", "inactive"] as const,
    cell: ({ value }) => <span className={`status status-${String(value)}`}>{String(value)}</span>,
  },
] satisfies DataGridColumns<User>;

export function CustomCellGrid() {
  const [rows, setRows] = useState<User[]>([
    { id: 1, name: "Ada", status: "active" },
    { id: 2, name: "Grace", status: "inactive" },
  ]);

  const applyChange = (change: DataGridCellChange<User, number, string>) => {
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
      aria-label="Users"
    />
  );
}
```

## 3. Custom layout with Base Components

```tsx
import {
  createDataGrid,
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
} from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const rows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const grid = createDataGrid<Person, number, string>({
  rows,
  columns: [
    { id: "name", getValue: (row) => row.name },
    { id: "role", getValue: (row) => row.role },
  ],
  getRowId: (row) => row.id,
});

export function BaseLayout() {
  return (
    <Grid
      instance={grid}
      as="table"
      rowCount={rows.length + 1}
      columnCount={grid.columns.length}
      aria-label="People"
    >
      <GridHeader as="thead">
        <GridHeaderRow as="tr" rowIndex={1}>
          {grid.columns.map((column, index) => (
            <GridColumnHeader
              key={column.id}
              as="th"
              columnId={column.id}
              columnIndex={index + 1}
              scope="col"
            >
              {String(column.id)}
            </GridColumnHeader>
          ))}
        </GridHeaderRow>
      </GridHeader>
      <GridBody as="tbody">
        {rows.map((row, rowIndex) => (
          <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
            {grid.columns.map((column, columnIndex) => (
              <GridCell key={column.id} as="td" columnId={column.id} columnIndex={columnIndex + 1}>
                {({ value, editing }) => (editing ? <GridEditor /> : String(value))}
              </GridCell>
            ))}
          </GridRow>
        ))}
      </GridBody>
    </Grid>
  );
}
```

## 4. Selection UI with Base Components and hooks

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
type PersonGrid = DataGrid<Person, number, string>;

const grid = createDataGrid<Person, number, string>({
  rows: [
    { id: 1, name: "Ada" },
    { id: 2, name: "Grace" },
  ],
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

function SelectionPanel({ grid }: { grid: PersonGrid }) {
  const { activeCell, selectedCell, range } = useDataGridSelection(grid);
  return (
    <p>
      Active: {activeCell ? `${activeCell.rowId}/${activeCell.columnId}` : "none"} · Selected:{" "}
      {selectedCell ? `${selectedCell.rowId}/${selectedCell.columnId}` : "none"} · Range:{" "}
      {range ? "yes" : "no"}
    </p>
  );
}

export function SelectionGrid() {
  return (
    <>
      <SelectionPanel grid={grid} />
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

## 5. Toolbar with hooks and instance commands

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
    <div>
      <button type="button" disabled={!history.canUndo} onClick={() => void grid.undo()}>
        Undo
      </button>
      <button type="button" disabled={!history.canRedo} onClick={() => void grid.redo()}>
        Redo
      </button>
      <button type="button" onClick={() => void copy()}>
        Copy
      </button>
    </div>
  );
}
```

## Playground examples

The repository playground contains larger, runnable versions:

- [Basic Prebuilt grid](https://github.com/zealakit/datagrid/blob/main/examples/playground-react/src/app/features/simple-grid/simple-grid-example.tsx)
- [Prebuilt customization](https://github.com/zealakit/datagrid/blob/main/examples/playground-react/src/app/features/simple-grid/simple-grid-customization-example.tsx)
- [Prebuilt editors](https://github.com/zealakit/datagrid/blob/main/examples/playground-react/src/app/features/simple-grid/simple-grid-editors-example.tsx)
- [Base Components layout](https://github.com/zealakit/datagrid/blob/main/examples/playground-react/src/app/features/grid-demo/components-grid-demo.tsx)
- [Advanced grid example](https://github.com/zealakit/datagrid/blob/main/examples/playground-react/src/app/features/advanced-grid/advanced-grid-example.tsx)
