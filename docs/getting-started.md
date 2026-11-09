# Getting started

## Requirements

- React `^18.0.0 || ^19.0.0` as a peer dependency.
- Tested with React 19.3.1 (client/E2E) and React 18.3.1 (client and SSR), TypeScript 7.0.2
  and 5.9.3, and Node 22.12+ repository tooling.
- Browser verification uses Chromium via Playwright 1.65. Firefox/WebKit and real IME behavior
  are not currently verified.
- The adapter is ESM-only and client-oriented. SSR rendering works but hydration is not part
  of the tested contract.

## Install

```bash
pnpm add @zealamic/data-grid-react@beta react
```

`@zealamic/data-grid-core` is private and bundled into the adapter. Do not install it.

## Minimal working example

The application owns the table markup, data, styles, and editor component.

```tsx
import { useEffect, useRef } from "react";
import {
  DataGridEditor,
  createDataGrid,
  getDataGridColumnHeaderProps,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealamic/data-grid-react";
import type { DataGridColumn, DataGridEditorProps } from "@zealamic/data-grid-react";

type Person = {
  id: number;
  name: string;
  role: string;
};

const rows: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

function TextEditor(props: DataGridEditorProps<Person, number, string>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { registerFocusTarget, setValue, commit, cancel, value, error, a11y } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        aria-label={`Edit ${String(props.column.id)}`}
        value={String(value ?? "")}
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
      {error && a11y.errorProps ? <div {...a11y.errorProps}>{String(error.cause)}</div> : null}
    </>
  );
}

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: TextEditor },
  { id: "role", getValue: (row) => row.role, component: TextEditor },
];

const grid = createDataGrid<Person, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit: (context) =>
    String(context.value ?? "").trim()
      ? { valid: true }
      : { valid: false, error: `${String(context.column.id)} is required` },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
});

function Cell({ row, column }: { row: Person; column: DataGridColumn<Person, number, string> }) {
  const cell = { rowId: row.id, columnId: column.id };
  const { editing, cellProps } = useDataGridCell(grid, cell);

  return (
    <td {...cellProps}>
      {editing ? <DataGridEditor grid={grid} cell={cell} /> : String(column.getValue(row))}
    </td>
  );
}

export function PeopleGrid() {
  const onKeyDown = useDataGridKeyboard(grid);
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: rows.length + 1,
    columnCount: columns.length,
  });

  return (
    <table {...gridProps} aria-label="People" onKeyDown={onKeyDown}>
      <thead>
        <tr {...getDataGridRowProps({ rowIndex: 1 })}>
          {columns.map((column, index) => (
            <th
              {...getDataGridColumnHeaderProps({ columnIndex: index + 1 })}
              key={String(column.id)}
            >
              {String(column.id)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr {...getDataGridRowProps({ rowIndex: index + 2 })} key={row.id}>
            {columns.map((column) => (
              <Cell key={String(column.id)} row={row} column={column} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

Create the grid once outside React renders. Call `grid.dispose()` when the instance is no
longer needed.

## What the example does not include

- Styling, table layout, toolbars, or buttons.
- A virtualization engine.
- Read-only/disabled behavior.
- Clipboard UI or history buttons.
- A provider/context; pass the grid instance explicitly.

## Next steps

- [Core concepts](core-concepts.md)
- [API reference](api-reference.md)
- [Components API](components-api.md)
- [Custom editors](guides/custom-editors.md)
- [Async validation](guides/async-validation.md)
- [Virtualized grids](guides/virtualization.md)
- [Clipboard and batch updates](guides/clipboard-and-history.md)
