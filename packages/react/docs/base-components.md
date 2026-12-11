# Base Components

**English** · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/base-components.md) · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md)

[Introduction](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) · [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · **Base Components** · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)

This page explains the Base Components layer of Zealakit Data Grid (Zealagrid).

## What Base Components provide

Base Components are small, headless React primitives that connect a grid instance to your DOM.
They provide structure, ARIA, focus, keyboard, pointer, clipboard, and resize integration without
imposing a table layout or visual design.

- The application owns markup, CSS, and surrounding UI.
- Components can be combined with [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md).
- They use the same `DataGrid` instance and Core engine as Prebuilt Components.
- They do not create a second state store or interaction implementation.

## Component reference

| Component                    | Description                                                                                                | Common usage              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------- |
| `Grid`                       | Root container; installs keyboard, pointer range, and clipboard integration and provides the grid context. | Root of a grid.           |
| `GridHeader`                 | Header row group.                                                                                          | Column headers.           |
| `GridHeaderRow`              | Header row with row ARIA props.                                                                            | Header layout.            |
| `GridBody`                   | Body row group.                                                                                            | Data rows.                |
| `GridRow`                    | Data row with row lookup, size state, and render state.                                                    | Row composition.          |
| `GridCell`                   | Cell with identity, selection, editing, focus, and ARIA state.                                             | Cell rendering.           |
| `GridColumnHeader`           | Column header with column lookup and size state.                                                           | Header cells.             |
| `GridSelectableColumnHeader` | Column header with column-selection interaction.                                                           | Spreadsheet headers.      |
| `GridRowHeader`              | Row header with row selection and optional resize affordance.                                              | Row gutter.               |
| `GridCornerHeader`           | Corner/select-all header.                                                                                  | Row-header gutter header. |
| `GridColumnResizeHandle`     | Headless column resize handle.                                                                             | Custom column resizing.   |
| `GridRowResizeHandle`        | Headless row resize handle.                                                                                | Custom row resizing.      |
| `GridEditor`                 | Mounts the active editor for the nearest cell, or an explicit cell.                                        | Editor slot.              |
| `DataGridEditor`             | Standalone active-editor slot for a specific cell.                                                         | Custom editor overlays.   |

All Base Components are public and exported from the package root. Internal contexts and helpers
are not public API.

## Composition example

```tsx
import {
  createDataGrid,
  Grid,
  GridHeader,
  GridHeaderRow,
  GridColumnHeader,
  GridBody,
  GridRow,
  GridCell,
  GridEditor,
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

export function BaseGrid() {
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

`Grid` registers the container and installs the interaction bridges. Descendants read the same
instance from the internal component context; no provider or global singleton is required.

## Custom UI

- Use `as` to choose table elements (`table`, `tr`, `td`, `th`, etc.) or `div` elements with the
  appropriate ARIA structure.
- Use render-function children on `GridRow`, `GridColumnHeader`, `GridCell`, and `GridRowHeader`
  to render custom content from the current state.
- Use `customProps` on `GridCell` for state-aware attributes. Managed identity, role, tab stop,
  selection/readonly ARIA, `id`, and the cell marker cannot be overridden.
- Use `className` and `style` for presentation. The grid does not ship required CSS or a design
  system.
- Components forward refs on React 18 and React 19. `Grid` and `GridCell` compose user refs with
  their internal container/cell refs.

```tsx
<GridCell columnId="status">
  {({ value, active, editing }) =>
    editing ? <GridEditor /> : <StatusBadge value={value} active={active} />
  }
</GridCell>;
```

### Prop precedence

1. Managed behavior wins: identity, roles, tab stops, selection/readonly ARIA, indices, cell
   markers, resize ARIA, and managed handlers.
2. User event handlers run first; managed handlers run afterwards unless `preventDefault()` is
   called.
3. `className` and `style` merge; user style declarations win on conflicting properties.
4. User refs compose with internal refs.
5. Other safe DOM attributes (`aria-label`, `aria-describedby`, `data-*`, etc.) are forwarded.
6. Component-only props such as `as`, `rowId`, `columnId`, `columnIndex`, and `customProps` are
   not forwarded to the DOM.

## Combining with hooks

Use hooks in the same tree or anywhere else that needs the instance:

```tsx
import { useDataGridSelection } from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type Person = { id: number; name: string };

function SelectionSummary({ grid }: { grid: DataGrid<Person, number, string> }) {
  const { activeCell, selectedCell } = useDataGridSelection(grid);
  return (
    <p>
      Active: {activeCell ? `${activeCell.rowId}/${activeCell.columnId}` : "none"} · Selected:{" "}
      {selectedCell ? `${selectedCell.rowId}/${selectedCell.columnId}` : "none"}
    </p>
  );
}
```

See [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) for the full reference and the
[examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) for complete compositions.

## Moving from Prebuilt

Prebuilt `DataGrid` is itself composed from these components. Move to Base Components when you
need to replace the table root, row structure, header layout, cell content, or editor placement.
The instance contract stays the same; you can also mix Prebuilt and Base UI by sharing the instance
from `onGridReady`.
