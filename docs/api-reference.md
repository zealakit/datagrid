# API reference

All exports come from `@zealamic/data-grid-react`. The private Core package is not a public API.
Types are generic over `<TRow, TRowId, TColumnId>` unless noted.

## Components API

The Components API composes headless primitives over the same `DataGrid` instance. Every
component accepts `as` (element/component type) plus normal HTML attributes, class names,
styles, ARIA/data attributes, and refs where applicable.

```tsx
<Grid grid={grid} as="table" aria-label="People" rowCount={3} columnCount={2}>
  <GridHeader as="thead">
    <GridHeaderRow as="tr" rowIndex={1}>
      <GridColumnHeader<Person, number, string> as="th" columnId="name" columnIndex={1}>
        Name
      </GridColumnHeader>
    </GridHeaderRow>
  </GridHeader>
  <GridBody as="tbody">
    <GridRow<Person, number> as="tr" rowId={1} rowIndex={2}>
      <GridCell<Person, number, string> as="td" columnId="name" columnIndex={1}>
        {({ value, editing }) => (editing ? <GridEditor /> : <span>{String(value)}</span>)}
      </GridCell>
    </GridRow>
  </GridBody>
</Grid>;
```

### `Grid`

Provider and interaction root. Props: `grid`, `as?` (default `div`), `rowCount?`,
`columnCount?`, `onClipboardResult?`, `children`, and HTML attributes. It installs container
ARIA/focus registration, keyboard navigation, pointer range selection, and clipboard events.
Consumer event handlers run first; calling `preventDefault()` prevents grid handling.

### `GridHeader` / `GridHeaderRow`

`GridHeader` emits `role="rowgroup"` (default `div`; use `as="thead"` for tables).
`GridHeaderRow` emits `role="row"` and optional one-based `aria-rowindex` (default `div`; use
`as="tr"`).

### `GridBody`

Emits `role="rowgroup"` (default `div`; use `as="tbody"` for tables).

### `GridRow`

Props: `rowId` (required), `rowIndex?`, `as?`, HTML attributes, and children as a node or
render function receiving `{ row, rowId, rowIndex, rowProps }`. Uses stable row identity.

### `GridColumnHeader`

Props: `columnId` (required), `columnIndex?`, `as?`, HTML attributes including `scope`/`abbr`,
and children as a node or render function receiving
`{ column, columnId, columnIndex, columnHeaderProps }`. Emits `role="columnheader"` and optional
`aria-colindex`.

### `GridCell`

Props: `columnId` (required), optional `rowId` (required outside `GridRow`), `columnIndex?`,
`as?`, HTML attributes including `colSpan`/`rowSpan`/`headers`, and children as a node or render
function receiving:

`{ cell, rowId, columnId, row, column, value, active, selected, editing, cellProps }`

The outer element receives `cellProps` (focus registration, roving tab index,
`aria-selected`, pointer marker); the render function owns inner content. Only the active cell
mounts an editor.

### `GridEditor`

Mounts the active column editor through the existing editor contract. Use inside `GridCell`, or
pass `cell={{ rowId, columnId }}` for an application-owned overlay. It does not create draft
state or validation logic.

### Component types

| Type                                                    | Purpose                                      |
| ------------------------------------------------------- | -------------------------------------------- |
| `GridProps`                                             | Root grid provider and interaction props     |
| `GridHeaderProps` / `GridBodyProps`                     | Header/body row-group props                  |
| `GridHeaderRowProps`                                    | Header row props with optional `rowIndex`    |
| `GridRowProps` / `GridRowRenderState`                   | Data row props and row render state          |
| `GridColumnHeaderProps` / `GridColumnHeaderRenderState` | Header cell props/state                      |
| `GridCellProps` / `GridCellRenderState`                 | Data cell props/render state                 |
| `GridEditorProps`                                       | Optional explicit `cell` for the editor slot |
| `DataGridElementProps`                                  | Shared HTML/`as`/`data-*` attributes         |

See the [Components API guide](components-api.md) for composition, lifecycle, virtualization,
and customization details.

## Functions

### `createDataGrid(options)`

Creates the adapter-owned grid wrapper around one private Core store.

```ts
function createDataGrid<TRow, TRowId, TColumnId>(
  options: DataGridOptions<TRow, TRowId, TColumnId>,
): DataGrid<TRow, TRowId, TColumnId>;
```

- `options.rows`: application-owned rows.
- `options.columns`: column definitions with stable IDs and `getValue`.
- `options.getRowId(row, index)`: required stable row ID.
- `options.validateEdit?`: single-edit validator.
- `options.commitEdit?`: application edit writer.
- `options.validateCellChange?`: paste validator.
- `options.commitCellChanges?`: batch writer for paste/cut/undo/redo.
- `options.history?`: `{ enabled?, limit? }`; default enabled, limit 100.
- `options.virtualization?`: optional `scrollToCell` and `focusTimeoutMs`.

Create one instance per grid outside React renders. Duplicate row/column IDs are rejected by
Core. Call `dispose()` when finished.

### `DataGridEditor`

```tsx
<DataGridEditor grid={grid} cell={{ rowId, columnId }} />;
```

Mounts the column's `editor` component only for the active editing cell. It renders `null` for
non-editing cells or columns without an editor. See [custom editors](guides/custom-editors.md).

### ARIA utilities

```ts
useDataGridContainer(grid, { rowCount?, columnCount? }): { gridProps }
getDataGridRowProps({ rowIndex? }): { role: 'row'; 'aria-rowindex'?: number }
getDataGridColumnHeaderProps({ columnIndex? }): {
  role: 'columnheader';
  'aria-colindex'?: number;
};
```

- `gridProps` includes `role="grid"`, `tabIndex={-1}`, `aria-multiselectable="true"`, container
  registration, and supplied counts only.
- Row/column indices must be one-based and describe the full grid. Do not invent positions.
- The app supplies the grid accessible name and descriptions.

## Hooks

### `useDataGridKeyboard(grid)`

Returns `(event: KeyboardEvent<HTMLElement>) => void`. Attach to the grid container's
`onKeyDown`. It handles navigation, editing keys, range extension, and undo/redo, leaving
editor-owned keys and composing input alone. It applies focus after navigation/commit/cancel.

### `useDataGridState(grid)`

Returns `DataGridState`: active/selected/range/editing/version. Broad subscription; use cell
hooks for per-cell rendering.

### `useDataGridSelection(grid)`

Returns `DataGridSelectionState` (`activeCell`, `selectedCell`, `range`).

### `useDataGridEditing(grid)`

Returns the current `DataGridEditingSession | null`.

### `useDataGridRange(grid)`

Returns `DataGridResolvedRange | null`. Subscribes to range changes only, not broad state.

### `useDataGridCell(grid, cell)`

```ts
{
  active: boolean;
  selected: boolean; // selectedCell or range membership
  editing: boolean;
  cellProps: DataGridCellProps;
}
```

`cellProps` includes `role="gridcell"`, stable `id`, roving `tabIndex`, `aria-selected`, a focus
ref, and an internal pointer marker. Data-only paste/cut/undo changes rerender only affected
cells; draft-only notifications do not rerender when active/selected/editing are unchanged.

### `useDataGridRangeSelection(grid)`

Returns `{ selectionProps: { onPointerDown } }`. Spread onto the grid container. A drag starts a
single-cell range and extends it; only temporary window listeners are attached during the drag.
Editor inputs and interactive targets are ignored.

### `useDataGridClipboard(grid, options?)`

Returns `{ clipboardProps: { onCopy, onCut, onPaste } }`.

- `options.onResult?: (result: DataGridClipboardOperationResult) => void`.
- Uses browser ClipboardEvent `text/plain`; no async Clipboard API.
- Use the platform browser shortcut: `Cmd+C/X/V` on macOS, `Ctrl+C/X/V` elsewhere. On macOS,
  `Ctrl+C` does not dispatch the browser copy event.
- Copy/cut write before applying any cut batch.
- Paste prefers the last structured internal copy/cut payload when text matches, otherwise
  parses TSV.
- Skips editor-owned targets and prevents default only when it handles the operation.
- Requires `commitCellChanges` for cut/paste.

### `useDataGridHistory(grid)`

Returns `DataGridHistoryState`: `enabled`, `limit`, `canUndo`, `canRedo`, `undoDepth`,
`redoDepth`. History-only changes do not rerender cells. Use `grid.clearHistory()` after an
external data refresh.

## `DataGrid` instance

```ts
type DataGrid<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
  getState(): DataGridState<TRowId, TColumnId>;
  subscribe(listener: () => void): () => void;
  subscribeCell(cell, listener): () => void;
  selectCell(cell | null): void;
  beginEdit(cell, options?): DataGridStartEditingResult;
  updateDraft(sessionId, value): DataGridUpdateDraftResult;
  commitEdit(sessionId): Promise<DataGridCommitResult>;
  cancelEdit(sessionId): DataGridCancelResult;
  getRange(): DataGridResolvedRange | null;
  setRange(anchor, focus): DataGridRangeChangeResult;
  extendRange(focus): DataGridExtendRangeResult;
  replaceRange(range): DataGridRangeChangeResult;
  collapseRange(): DataGridCollapseRangeResult;
  clearRange(): DataGridClearRangeResult;
  isCellInRange(cell): boolean;
  clearHistory(): void;
  dispose(): void;
};
```

- `subscribe` is broad; `subscribeCell` is granular.
- Selection/range methods accept/return stable addresses.
- `clearHistory` is the explicit external-refresh invalidation.
- There are no public undo/redo action methods; use the keyboard bridge or application-driven
  Core integration at the adapter boundary.
- `dispose` unregisters focus/state listeners.

## Options and callbacks

### `DataGridOptions<TRow, TRowId, TColumnId>`

| Property             | Type                              | Required | Notes                                                  |
| -------------------- | --------------------------------- | -------- | ------------------------------------------------------ |
| `rows`               | `readonly TRow[]`                 | yes      | Application-owned                                      |
| `columns`            | `readonly DataGridColumn[]`       | yes      | Stable unique IDs                                      |
| `getRowId`           | `(row, index) => TRowId`          | yes      | Stable unique IDs                                      |
| `validateEdit`       | `DataGridValidator`               | no       | Before edit commit                                     |
| `commitEdit`         | `DataGridCommitHandler`           | no       | App writes the edit                                    |
| `validateCellChange` | `DataGridCellChangeValidator`     | no       | Per pasted changed cell; cut clearing is not validated |
| `commitCellChanges`  | `DataGridCellChangeCommitHandler` | no       | One batch for cut/paste/undo/redo; app owns atomicity  |
| `history`            | `DataGridHistoryOptions`          | no       | Default `{ enabled: true, limit: 100 }`                |
| `virtualization`     | `DataGridVirtualizationOptions`   | no       | App-owned scroll/focus bridge                          |

### `DataGridColumn<TRow, TRowId, TColumnId>`

```ts
{
  id: TColumnId;
  getValue(row: TRow): unknown;
  component?: DataGridEditorComponent<TRow, TRowId, TColumnId>;
  /** @deprecated Use component. */
  editor?: DataGridEditorComponent<TRow, TRowId, TColumnId>;
}
```

`getValue` must not mutate the row. `component` is the preferred editor-component property;
`editor` remains as a deprecated compatibility alias. The selected editor is mounted only for
the editing cell.

### `DataGridValidator`

```ts
(context: DataGridEditContext<TRow, TRowId, TColumnId>) =>
  DataGridEditValidationResult | Promise<DataGridEditValidationResult>;
```

`DataGridEditValidationResult` is `{ valid: true } | { valid: false; error: unknown }`.
`DataGridCommitHandler` has the same context and returns `void | Promise<void>`.

### `DataGridCellChangeValidator` / `DataGridCellChangeCommitHandler`

```ts
(changes: readonly DataGridCellChange<TRow, TRowId, TColumnId>[]) => void | Promise<void>;
```

`DataGridCellChange` includes `cell`, `row`, `column`, `previousValue`, and `value`.
`DataGridCellChangeError` includes `cell` and `error`.

### `DataGridHistoryOptions`

```ts
{ enabled?: boolean; limit?: number }
```

History records only successful changed edits/cut/paste. Default limit is 100. It requires
`commitCellChanges`; without it history remains unavailable.

### `DataGridVirtualizationOptions`

```ts
{
  scrollToCell?(context: { cell; reason: 'navigation' | 'restore' }): void | Promise<void>;
  focusTimeoutMs?: number; // default 1000
}
```

Called only for unmounted targets. The app owns measurement, windowing, and scrolling.

## Editing types

| Type                              | Shape / purpose                                                                                                       |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `DataGridCellAddress`             | `{ rowId; columnId }`                                                                                                 |
| `DataGridCellValue`               | `unknown`                                                                                                             |
| `DataGridEditingSessionId`        | Branded string                                                                                                        |
| `DataGridEditingStatus`           | `'editing' \| 'validating' \| 'committing'`                                                                           |
| `DataGridEditError`               | `{ phase: 'validation' \| 'commit'; cause: unknown }`                                                                 |
| `DataGridEditingSession`          | `{ id, cell, initialValue, draftValue, revision, status, error }`                                                     |
| `DataGridEditContext`             | `{ sessionId, cell, row, column, previousValue, value }`                                                              |
| `DataGridEditValidationResult`    | `{ valid: true } \| { valid: false; error }`                                                                          |
| `DataGridValidator`               | Validator callback                                                                                                    |
| `DataGridCommitHandler`           | Application edit writer                                                                                               |
| `DataGridCellChange`              | `{ cell, row, column, previousValue, value }`                                                                         |
| `DataGridCellChangeValidator`     | Paste validator                                                                                                       |
| `DataGridCellChangeCommitHandler` | Batch writer                                                                                                          |
| `DataGridCellChangeError`         | `{ cell, error }`                                                                                                     |
| `DataGridEditChange`              | `{ type: 'edit-committed', sessionId, cell, previousValue, value }`                                                   |
| `DataGridBeginEditOptions`        | `{ initialDraftValue? }`                                                                                              |
| `DataGridStartEditingResult`      | `started \| session-active \| invalid-cell`                                                                           |
| `DataGridUpdateDraftResult`       | `updated \| unchanged \| invalid-session \| commit-in-progress`                                                       |
| `DataGridCommitResult`            | `committed \| unchanged \| validation-failed \| commit-failed \| invalid-session \| superseded \| commit-in-progress` |
| `DataGridCancelResult`            | `cancelled \| invalid-session \| commit-in-progress`                                                                  |

## Editor types

| Type                      | Shape / purpose                                                                                                                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DataGridEditorComponent` | React component type receiving `DataGridEditorProps`; assign this component to `column.editor`.                                                                                                                    |
| `DataGridEditorProps`     | `{ value, initialValue, session, row, column, error, a11y, setValue, commit, cancel, registerFocusTarget }`; `commit` resolves the discriminated commit result and `cancel` returns the cancel result when active. |
| `DataGridEditorSlotProps` | `{ grid, cell }`                                                                                                                                                                                                   |
| `DataGridEditorA11y`      | `{ editorProps: aria-invalid/busy/describedby; errorProps: id/role or null }`                                                                                                                                      |

See [custom editors](guides/custom-editors.md) for a complete component.

## Selection, range, and state types

| Type                           | Shape / purpose                                                               |
| ------------------------------ | ----------------------------------------------------------------------------- |
| `DataGridSelectionState`       | `{ activeCell, selectedCell, range }`                                         |
| `DataGridState`                | selection + `{ editing, version }`                                            |
| `DataGridCellState`            | `{ active, selected, editing }`                                               |
| `DataGridCellResult`           | cell state + `cellProps`                                                      |
| `DataGridCellProps`            | `id`, `role`, `aria-selected`, `tabIndex`, focus ref, internal pointer marker |
| `DataGridRange`                | `{ anchor, focus }`                                                           |
| `DataGridRangeDirection`       | `'forward' \| 'backward' \| 'none'`                                           |
| `DataGridResolvedRange`        | anchor/focus + row/column bounds + directions                                 |
| `DataGridRangeChangeResult`    | `set \| unchanged \| invalid-cell`                                            |
| `DataGridExtendRangeResult`    | range-change result + `no-anchor`                                             |
| `DataGridCollapseRangeResult`  | `collapsed \| no-range`                                                       |
| `DataGridClearRangeResult`     | `cleared \| no-range`                                                         |
| `DataGridRangeSelectionProps`  | `{ onPointerDown }`                                                           |
| `DataGridRangeSelectionResult` | `{ selectionProps }`                                                          |

## Accessibility types

| Type                                                        | Purpose                                                             |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| `DataGridContainerOptions`                                  | optional total `rowCount`/`columnCount`                             |
| `DataGridContainerProps`                                    | `role`, ref, `tabIndex=-1`, `aria-multiselectable`, optional counts |
| `DataGridContainerResult`                                   | `{ gridProps }`                                                     |
| `DataGridRowOptions` / `DataGridRowProps`                   | one-based row position/role props                                   |
| `DataGridColumnHeaderOptions` / `DataGridColumnHeaderProps` | one-based column position/header props                              |

The app owns labels, descriptions, headers, feedback, and any read-only/disabled semantics. The
adapter does not emit `aria-disabled` or `aria-readonly`.

## Virtualization types

| Type                            | Purpose                            |
| ------------------------------- | ---------------------------------- |
| `DataGridFocusReason`           | `'navigation' \| 'restore'`        |
| `DataGridScrollToCellContext`   | `{ cell, reason }`                 |
| `DataGridScrollToCell`          | callback for unmounted targets     |
| `DataGridVirtualizationOptions` | optional scroll callback + timeout |

## Clipboard types

| Type                               | Purpose                                              |
| ---------------------------------- | ---------------------------------------------------- |
| `DataGridClipboardProps`           | `onCopy`/`onCut`/`onPaste` handlers                  |
| `DataGridClipboardResult`          | `{ clipboardProps }`                                 |
| `DataGridClipboardOptions`         | `{ onResult? }`                                      |
| `DataGridClipboardOperationResult` | copy/cut/paste success or failure with reason/errors |
| `DataGridClipboardFailureReason`   | failure reason union                                 |

Failure reasons include `no-selection`, `no-data`, `no-target`, `invalid-target`,
`not-configured`, `editing-active`, `in-progress`, `stale`, `commit-failed`,
`validation-failed`, `duplicate`, `invalid-plan`, `unavailable`, `parse-failed`, and
`too-large`. See [clipboard](architecture/clipboard.md) for TSV semantics and limitations.

## History types

| Type                     | Purpose                                                      |
| ------------------------ | ------------------------------------------------------------ |
| `DataGridHistoryOptions` | `{ enabled?, limit? }`                                       |
| `DataGridHistoryState`   | `{ enabled, limit, canUndo, canRedo, undoDepth, redoDepth }` |

See [history](architecture/history.md) for conflict, limit, and grouping semantics.

## Other exports

`DataGridKeyboardHandler` is `(event: KeyboardEvent<HTMLElement>) => void`. `DataGrid` exposes the
instance API above. No Core store, Core package path, or internal registry is public.
