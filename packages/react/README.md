# @zealamic/data-grid-react

**Current version: 1.0.0-beta.1 (beta)**

Headless React adapter for the private `@zealamic/data-grid-core`. The app owns table
markup, styles, row data, virtualization, and editor components; the adapter owns React
subscriptions, keyboard normalization, editing integration, stable-ID focus registration,
composable ARIA props, editor accessibility relationships, stable-ID range selection,
browser clipboard integration, operation-based undo/redo, and granular data-update
reactivity.

## Documentation

- [Getting started](https://github.com/zealamic/data-grid/blob/main/docs/getting-started.md)
- [Core concepts](https://github.com/zealamic/data-grid/blob/main/docs/core-concepts.md)
- [API reference](https://github.com/zealamic/data-grid/blob/main/docs/api-reference.md)
- [Custom editors](https://github.com/zealamic/data-grid/blob/main/docs/guides/custom-editors.md)
- [Architecture](https://github.com/zealamic/data-grid/tree/main/docs/architecture)
- [v1.0.0-beta.1 release notes](https://github.com/zealamic/data-grid/blob/main/RELEASE_NOTES.md)
- [Release readiness](https://github.com/zealamic/data-grid/blob/main/RELEASE_READINESS.md)

## Requirements and compatibility

- React peer: `^18.0.0 || ^19.0.0`; tested with React 19.3.1 (client/E2E) and React 18.3.1
  (client and SSR).
- ESM-only package; TypeScript declarations bundled; TS 7.0.2 and 5.9.3 verified with NodeNext.
- Repository development uses Node 22.12+ and Chromium via Playwright 1.65.
- Firefox/WebKit and real IME behavior are not currently verified.
- No runtime dependencies; React remains external.

## Install

```bash
pnpm add @zealamic/data-grid-react@beta react
```

See the [getting started guide](https://github.com/zealamic/data-grid/blob/main/docs/getting-started.md)
for a complete editable table example.

React is a peer dependency (`^18` or `^19`). The private core is bundled into this package;
do not install `@zealamic/data-grid-core`.

## Create one instance

```ts
import { createDataGrid } from "@zealamic/data-grid-react";

const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit,
  commitEdit,
  validateCellChange, // paste validation
  commitCellChanges, // application-owned batch write
  history: { limit: 100 },
});
```

Create the instance outside React renders (module scope or an application-owned long-lived
container). It wraps exactly one Core store. Call `grid.dispose()` when the application no
longer needs it.

Columns are application-owned and may include an editor component:

```tsx
const columns = [{ id: "name", getValue: (row) => row.name, component: TextEditor }];
```

## Hooks

```tsx
const onKeyDown = useDataGridKeyboard(grid);

const state = useDataGridState(grid); // active, selected, editing, version
const selection = useDataGridSelection(grid); // active, selected
const editingSession = useDataGridEditing(grid); // current session or null

const { active, selected, editing, cellProps } = useDataGridCell(grid, cell);
```

- `useDataGridState` is intentionally broad.
- `useDataGridCell` subscribes only to that cell and returns `role="gridcell"`,
  `aria-selected`, roving `tabIndex`, and a focus-registering ref.
- The application sets `role="grid"`/`role="row"`, labels, counts, and headers.

## Editor slot

```tsx
<DataGridEditor grid={grid} cell={cell} />;
```

Render the slot inside a cell or in an application-controlled overlay. It mounts only for
the active editing cell. Editors receive:

```ts
type DataGridEditorProps = {
  readonly value: unknown;
  readonly initialValue: unknown;
  readonly session: DataGridEditingSession;
  readonly row: unknown;
  readonly column: DataGridColumn;
  readonly error: DataGridEditError | null;
  readonly a11y: DataGridEditorA11y;
  readonly setValue: (value: unknown) => void;
  readonly commit: () => Promise<DataGridCommitResult | undefined>;
  readonly cancel: () => DataGridCancelResult | undefined;
  readonly registerFocusTarget: (element: HTMLElement | null) => void;
};
```

The editor must call `registerFocusTarget` for its primary input on mount. For popovers,
register the popover input on open and the editor input when focus returns. The adapter does
not commit on blur, focus movement, or unmount; the editor explicitly calls `commit` or
`cancel`. Successful commit/cancel restores focus to the cell.

## Keyboard

Attach the handler to the application's grid container:

```tsx
const onKeyDown = useDataGridKeyboard(grid);

return (
  <table role="grid" aria-label="People" onKeyDown={onKeyDown}>
    {/* application cells */}
  </table>
);
```

Editors own keys by calling `preventDefault()` and/or `stopPropagation()` before the event
reaches the grid. The bridge passes `defaultPrevented` as `editorClaimsKey`, handles
`isComposing` and legacy `keyCode === 229`, prevents defaults only for grid-claimed keys,
and avoids duplicate command execution from bubbling. It applies cell focus after navigation
and successful commit/cancel.

## Virtualization

Virtualization is application-owned. The adapter tracks mounted cells by stable ID and can
wait for a target cell to mount:

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId,
  virtualization: {
    scrollToCell: ({ cell, reason }) => {
      virtualizer.scrollToIndex(rowIndexById(cell.rowId), {
        align: "auto",
      });
    },
    focusTimeoutMs: 1000,
  },
});
```

- `scrollToCell` is optional and is called only for unmounted targets.
- The app controls the window, scroll container, alignment, and measurement.
- Pending focus waits for the target to register; only the latest request may focus.
- Timeouts do not change active/editing state.
- Editing sessions survive cell unmount/remount; the remounted editor focuses itself.

No virtualization package is a dependency. See [virtualization](https://github.com/zealamic/data-grid/blob/main/docs/architecture/virtualization.md)
for the full contract.

## Range selection

```tsx
const range = useDataGridRange(grid); // resolved anchor/focus/bounds or null
const { selectionProps } = useDataGridRangeSelection(grid);

<div {...gridProps} {...selectionProps} onKeyDown={onKeyDown}>
  ...
</div>;
```

- Shift+Arrow extends a range from the current focus; anchor stays fixed.
- Normal arrows collapse through existing navigation.
- Pointer-down starts a single-cell range, move extends, up/cancel finishes; temporary
  listeners are cleaned up.
- `useDataGridCell(...).selected` and `aria-selected` are true for range cells.
- `useDataGridRange` is a range-only subscription; `grid.getRange()` is also available.
- No CSS/overlay/clipboard is provided. Pointer drag does not auto-scroll or select unmounted
  virtualized cells.

`aria-multiselectable` is emitted on the grid container.

## Components API

A first-class declarative API is available alongside the existing hooks:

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

<Grid grid={grid} as="table" aria-label="People">
  <GridHeader as="thead">
    <GridHeaderRow as="tr" rowIndex={1}>
      <GridColumnHeader as="th" columnId="name" columnIndex={1}>
        Name
      </GridColumnHeader>
    </GridHeaderRow>
  </GridHeader>
  <GridBody as="tbody">
    <GridRow rowId={1} rowIndex={2}>
      <GridCell<Person, number, string> as="td" columnId="name">
        {({ value, editing }) => (editing ? <GridEditor /> : <span>{String(value)}</span>)}
      </GridCell>
    </GridRow>
  </GridBody>
</Grid>;
```

`Grid` attaches the same keyboard, pointer range, clipboard, focus, and accessibility behavior
as the hooks. Every primitive accepts `as` and normal HTML attributes; cells/rows/headers
support render props. The Components API does not ship styles or a second state store. See the
[Components API guide](https://github.com/zealamic/data-grid/blob/main/docs/components-api.md).

## Clipboard

```tsx
const { clipboardProps } = useDataGridClipboard(grid, {
  onResult: (result) => setClipboardStatus(result),
});

<div {...gridProps} {...clipboardProps} onKeyDown={onKeyDown}>
  ...
</div>;
```

- `copy`, `cut`, and `paste` use browser ClipboardEvents and `text/plain` TSV.
- Use the platform shortcut (`Cmd+C/X/V` on macOS, `Ctrl+C/X/V` elsewhere). On macOS,
  `Ctrl+C` is not the browser copy shortcut.
- Copy preserves the selected range as typed internal data and TSV.
- Cut writes data before one application batch clear; failed commits leave source data alone.
- Paste accepts internal typed data or external TSV, resolves stable target IDs, and rejects
  out-of-bounds rectangles without shifting data.
- `validateCellChange` runs for every changed paste cell; `commitCellChanges` applies the
  whole batch. Core never mutates application rows.
- Validation errors, stale/duplicate/in-flight operations, and commit failures are returned
  through `onResult`.
- Editor-owned clipboard events are not intercepted.
- No HTML/Excel clipboard formats, async Clipboard API permissions, or fill handle are
  provided.

## Undo / redo

```tsx
const history = useDataGridHistory(grid);
```

- Records one operation per edit/cut/multi-cell paste.
- Undo/redo apply inverse changes through `commitCellChanges`.
- Current-value conflicts return a conflict result instead of overwriting external changes.
- Ctrl/Cmd+Z undo; Ctrl/Cmd+Shift+Z or Ctrl+Y redo.
- Shortcuts inside editor inputs/contenteditable targets are left to native text undo.
- `history: { enabled, limit }` configures history; default limit is 100.
- `grid.clearHistory()` invalidates history after an external data refresh.
- No history buttons, styling, persistence, or collaborative merge are provided.

## Performance

- Cell notifications include a per-cell data version so paste/cut/undo updates rerender only
  affected cells. Draft-only typing does not rerender a cell when its view state is unchanged.
- Large affected-cell deduplication is linear, not quadratic.
- Run `pnpm bench:core` and `pnpm bench:react`; see
  [performance](https://github.com/zealamic/data-grid/blob/main/docs/architecture/performance.md)
  and [benchmarks](https://github.com/zealamic/data-grid/blob/main/benchmarks/README.md).
- Browser benchmark timings include a frame floor; render counts are the primary regression
  signal.

## Accessibility

Use the prop utilities with application-owned markup:

```tsx
const { gridProps } = useDataGridContainer(grid, {
  rowCount: rows.length + 1,
  columnCount: columns.length,
});

<div {...gridProps} aria-label="People" onKeyDown={onKeyDown}>
  <div {...getDataGridRowProps({ rowIndex: 1 })}>
    <div {...getDataGridColumnHeaderProps({ columnIndex: 1 })}>Name</div>
  </div>
</div>;
```

- The active cell has `tabIndex=0`; other cells have `-1`.
- The grid container has `tabIndex=-1` as a programmatic focus fallback, not a page tab stop.
- Cell props include a stable `useId` ID.
- `aria-rowcount`/`aria-colcount` and row/column indices are emitted only when supplied.
- No `aria-activedescendant`, disabled, or read-only state is emitted.

Editors receive an `a11y` object:

```tsx
<input {...props.a11y.editorProps} aria-label="Edit cell" />;
{
  props.error && props.a11y.errorProps ? (
    <p {...props.a11y.errorProps}>{String(props.error.cause)}</p>
  ) : null;
}
```

This provides `aria-invalid`, `aria-busy`, and an `aria-describedby` link to the editor-owned
error element. Labels and messages remain application-controlled.

See [accessibility](https://github.com/zealamic/data-grid/blob/main/docs/architecture/accessibility.md)
for the focus model, Tab policy, virtualization notes, and limitations.

## Build

- ESM only.
- React external.
- Core bundled.
- One bundled `dist/index.d.ts`; no private Core import or path.
- No runtime dependencies.

See [the React adapter architecture](https://github.com/zealamic/data-grid/blob/main/docs/architecture/react-adapter.md)
for the full contract and
limitations.

## License

MIT
