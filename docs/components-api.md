# Components API

The Components API is the declarative branch of `@zealamic/data-grid-react`. It composes
headless primitives around the same `DataGrid`, Core store, selection, editing, focus,
keyboard, clipboard, history, and virtualization contracts used by the Functions and Hooks
APIs.

All components and types are exported from the package root; subpath exports are not required.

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
} from "@zealamic/data-grid-react";
```

## Three API branches

| API        | Intended use                                                           |
| ---------- | ---------------------------------------------------------------------- |
| Functions  | Imperative operations and direct control of an existing grid instance. |
| Hooks      | Custom React composition and selective state access.                   |
| Components | Declarative, headless grid composition with consumer-owned markup.     |

The branches are independently usable. Components do not replace hooks/functions, and all
three operate on the same grid instance.

## Complete example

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
} from "@zealamic/data-grid-react";
import type { DataGridColumn } from "@zealamic/data-grid-react";
import { TextEditor } from "./text-editor";

type Person = { id: number; name: string; role: string };

const rows: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: TextEditor },
  { id: "role", getValue: (row) => row.role, component: TextEditor },
];

const grid = createDataGrid<Person, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
});

grid.selectCell({ rowId: 1, columnId: "name" });

export function PeopleGrid() {
  return (
    <Grid
      grid={grid}
      as="table"
      aria-label="People"
      rowCount={rows.length + 1}
      columnCount={columns.length}
    >
      <GridHeader as="thead">
        <GridHeaderRow as="tr" rowIndex={1}>
          {columns.map((column, index) => (
            <GridColumnHeader<Person, number, string>
              key={String(column.id)}
              as="th"
              scope="col"
              columnId={column.id}
              columnIndex={index + 1}
            >
              {String(column.id)}
            </GridColumnHeader>
          ))}
        </GridHeaderRow>
      </GridHeader>

      <GridBody as="tbody">
        {rows.map((row, rowIndex) => (
          <GridRow<Person, number> key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
            {columns.map((column, index) => (
              <GridCell<Person, number, string>
                key={String(column.id)}
                as="td"
                columnId={column.id}
                columnIndex={index + 1}
              >
                {({ value, editing }) => (editing ? <GridEditor /> : <span>{String(value)}</span>)}
              </GridCell>
            ))}
          </GridRow>
        ))}
      </GridBody>
    </Grid>
  );
}
```

The `Grid` root attaches the keyboard bridge, pointer range selection, and browser clipboard
handlers for its subtree. The application still owns the table, rows, cells, editor
components, CSS, and all labels/descriptions.

## Components

### `Grid`

`<Grid grid={grid} ...>` is the provider and interaction root.

| Prop                | Type                                | Notes                                                             |
| ------------------- | ----------------------------------- | ----------------------------------------------------------------- |
| `grid`              | `DataGrid<TRow, TRowId, TColumnId>` | Required; create once outside render.                             |
| `as`                | `ElementType`                       | Default `div`; use `table`, `div`, or a ref-forwarding component. |
| `rowCount`          | `number?`                           | Total rows including header rows, for `aria-rowcount`.            |
| `columnCount`       | `number?`                           | Total columns for `aria-colcount`.                                |
| `onClipboardResult` | `(result) => void`                  | Optional clipboard feedback.                                      |
| HTML props          | `HTMLAttributes<HTMLElement>`       | `className`, `style`, `aria-*`, `data-*`, and event handlers.     |
| `children`          | `ReactNode`                         | Composed grid primitives.                                         |

The root composes consumer handlers before grid handling. Calling `preventDefault()` in a
consumer `onKeyDown`, `onPointerDown`, or clipboard handler prevents the adapter from handling
that event.

### `GridHeader`, `GridHeaderRow`, `GridBody`

- `GridHeader` defaults to a `rowgroup` element; use `as="thead"` for a table.
- `GridHeaderRow` defaults to a `row` element; use `as="tr"`, with optional one-based
  `rowIndex`.
- `GridBody` defaults to a `rowgroup` element; use `as="tbody"` for a table.
- All accept `as`, HTML attributes, class names, styles, and children.

### `GridRow`

```tsx
<GridRow<Person, number> rowId={row.id} rowIndex={rowIndex + 2} as="tr">
  {({ row, rowId, rowIndex, rowProps }) => (
    /* custom row content */
  )}
</GridRow>
```

`rowId` is required. `rowIndex` is one-based in the full grid and only emitted when supplied.
`children` may be a node or a render function. Row identity comes from the stable row ID, not
array position.

### `GridColumnHeader`

```tsx
<GridColumnHeader<Person, number, string> as="th" scope="col" columnId="name" columnIndex={1}>
  {({ column, columnId, columnIndex, columnHeaderProps }) => "Name"}
</GridColumnHeader>;
```

The component emits `role="columnheader"` and optional `aria-colindex`. `scope`, `abbr`, and
all normal HTML attributes are forwarded.

### `GridCell`

```tsx
<GridCell<Person, number, string>
  as="td"
  columnId="name"
  columnIndex={1}
  className="my-cell"
  data-testid="name-cell"
>
  {({ value, active, selected, editing, cellProps }) =>
    editing ? <GridEditor /> : <span>{String(value)}</span>
  }
</GridCell>;
```

`columnId` is required. `rowId` is optional inside `GridRow`; standalone cells must supply it.
The component registers the cell with the existing focus manager, applies the roving
`tabIndex`, `aria-selected`, `data-data-grid-cell` pointer marker, and optional
`aria-colindex`. Render state includes:

| Field                       | Meaning                                                   |
| --------------------------- | --------------------------------------------------------- |
| `value`                     | Current column value from `column.getValue(row)`.         |
| `row`, `column`             | Typed row and column definitions.                         |
| `rowId`, `columnId`, `cell` | Stable identity.                                          |
| `active`                    | Active-cell state.                                        |
| `selected`                  | Selected-cell or range-membership state.                  |
| `editing`                   | This cell owns the editing session.                       |
| `cellProps`                 | Composable DOM props, including the focus ref and marker. |

The outer element receives `cellProps`; the render function controls its inner content.

### `GridEditor`

`<GridEditor />` mounts the active column editor through the existing `DataGridEditor` slot. It
must be rendered inside a `GridCell`, or receive an explicit `cell` when used in an
application-owned overlay:

```tsx
<GridEditor cell={{ rowId: 1, columnId: "name" }} />;
```

Only the active editing cell mounts an editor. Draft state, validation, commit/cancel, focus
registration, IME ownership, and editor accessibility remain owned by the existing adapter
contract. See [custom editors](guides/custom-editors.md).

## Custom markup and styling

- Every primitive accepts `as`, `className`, `style`, `id`, `role`, `aria-*`, and `data-*`.
- Default elements are deliberately structure-light (`div` with ARIA roles); for table
  semantics set `as="table"`, `"thead"`, `"tr"`, `"th"`, `"tbody"`, and `"td"` as shown.
- Custom `as` components must forward the supplied `ref` so focus registration works.
- No visual styles, design tokens, CSS, or default focus indicators are shipped.
- Consumers can render arbitrary cell/header/row content with render props.
- Consumers can provide their own editors per column; `GridEditor` only selects/mounts them.

## State, subscriptions, and performance

- `GridCell` subscribes through `useDataGridCell`, so a selection/edit/data update rerenders
  only affected cells.
- `Grid`, `GridHeader`, `GridHeaderRow`, `GridBody`, and `GridRow` do not subscribe to broad
  grid state.
- Header cells subscribe to no state.
- Context values for the grid and identity maps are stable; cell addresses are memoized by
  stable IDs.
- Draft-only notifications do not rerender cells when active/selected/editing do not change.
- Data-only changes rerender only the affected cell through Core per-cell data versions.
- Unmounting disposes cell registrations/listeners; remounting re-registers stable identity.

## Keyboard and accessibility

`Grid` installs the same keyboard bridge as `useDataGridKeyboard`:

- Arrow navigation, Tab/Shift+Tab, Enter/Shift+Enter, F2, Escape, type-to-edit.
- Shift+Arrow range extension and pointer range selection.
- Clipboard and undo/redo shortcuts.
- Editor-owned keys remain owned by the editor.
- IME composition is not treated as grid input.

The root emits `role="grid"`, `tabIndex={-1}`, `aria-multiselectable`, and supplied
`aria-rowcount`/`aria-colcount`. Rows/cells/headers emit their roles and optional positions.
The active cell is the roving tab stop; the root is a programmatic fallback. The application
owns accessible names, descriptions, announcements, and visual focus styling.

## Virtualization

Components use stable `{ rowId, columnId }` identity, so a consumer-owned window can mount and
unmount rows/cells freely. The existing `virtualization.scrollToCell` contract is unchanged:
when a target is unmounted, the adapter asks the application to reveal it and waits for its
stable cell registration. Editing sessions survive unmounts; a remounted editor restores draft
and focus.

The Components API does not include a virtualizer, row measurement, or scroll container.

## Playground example

The playground includes an Excel-style demo with app-owned `<input>` and `<select>` editors:

- `apps/playground/src/app/features/grid-demo/excel-editors.tsx`
- `apps/playground/src/app/features/grid-demo/excel-grid-demo.tsx`

Those editors live entirely in the application. The package only exposes the editor slot and
`GridEditor` mount point. The demo also owns Excel-like click-outside commit behavior; the
package deliberately does not commit on blur by default. A second polished demo overlays the
app editors inside fixed-height cells so focus/editing does not change row height. Clicking
outside its table commits an active edit and clears cell focus/selection; this dismissal is
implemented by the app, not the package.

## UI ecosystem examples

The playground includes independent app-owned editable examples for shadcn/ui, Ant Design,
MUI, and React Hook Form + Zod, including number and date editors. Each lives under `apps/playground/src/examples/` and uses the public
`component` editor contract. UI-library dependencies and form tooling remain app-only; the
published package has no relationship to those libraries.

## Limitations

- There is no read-only/disabled capability; applications should not start edits for such
  cells.
- Components do not define a visual design system, CSS, or default focus ring.
- The component hierarchy is intentionally small; header groups beyond
  `GridHeader`/`GridHeaderRow` and arbitrary row/column layouts are application composition.
- Components require a `Grid` provider and stable row/column IDs.
- Generic row/column data types should be supplied explicitly for typed render props where
  inference is insufficient, e.g. `<GridCell<Person, number, string>>`.
- Virtualization and editor layer placement remain application decisions.
