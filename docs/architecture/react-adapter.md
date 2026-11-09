# React adapter

- **Status:** v1.0.0-beta.1 release candidate; implementation through Phase 11, including range, pointer, clipboard, history, and benchmarked granular rendering.
- **Package:** `@zealamic/data-grid-react`
- **Decision record:** [`ADR-0009`](decisions/0009-react-adapter-boundary.md)

## Boundary

The React adapter owns React integration only:

- React hooks and external-store subscriptions,
- browser keyboard normalization and event bridging,
- DOM focus management, pending focus requests, and application scroll coordination,
- browser composition input handling,
- React editor rendering and lifecycle,
- DOM/ARIA integration.

Core owns identity, selection, editing sessions/drafts, validation, commit/cancel results,
navigation decisions, keyboard command resolution, and subscriptions. The adapter never
reimplements those decisions.

## Instance creation

Create one grid instance outside React renders and pass it to hooks/components:

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit,
  commitEdit,
});
```

The adapter wraps exactly one private Core store. It does not create a store per render,
provide a context, or require a global provider. Create the instance at module scope or in
an application-owned long-lived container; call `grid.dispose()` when the application no
longer needs it.

`DataGrid` exposes `rows`, `columns`, `getState`, `subscribe`, `subscribeCell`,
`selectCell`, `beginEdit`, `updateDraft`, `commitEdit`, `cancelEdit`, and `dispose`. Rows and
columns are the application-owned references passed to `createDataGrid`.

## Hooks

| Hook                                     | Purpose                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------ |
| `useDataGridState(grid)`                 | Broad interaction state (`active`, `selected`, `range`, `editing`, `version`). |
| `useDataGridSelection(grid)`             | Active/selected snapshot only.                                                 |
| `useDataGridEditing(grid)`               | Current editing session or `null`.                                             |
| `useDataGridCell(grid, cell)`            | Granular cell subscription plus `cellProps` and focus registration.            |
| `useDataGridContainer(grid, options?)`   | Grid role, optional counts, container focus fallback/ref.                      |
| `getDataGridRowProps(options?)`          | Row role and optional `aria-rowindex`.                                         |
| `getDataGridColumnHeaderProps(options?)` | Column-header role and optional `aria-colindex`.                               |
| `useDataGridKeyboard(grid)`              | Returns a React `onKeyDown` bridge.                                            |
| `useDataGridRange(grid)`                 | Range-only subscription returning resolved range/bounds.                       |
| `useDataGridRangeSelection(grid)`        | Pointer-down selection handlers and drag lifecycle.                            |
| `useDataGridClipboard(grid, options?)`   | Browser copy/cut/paste event props and result reporting.                       |
| `useDataGridHistory(grid)`               | Granular canUndo/canRedo/depth/limit history state.                            |

All hooks use React's `useSyncExternalStore` where appropriate. Subscription callbacks are
stable across renders; snapshots are cached and reused when values are unchanged. Cell
subscribers use `subscribeCell`, so one cell update does not rerender unrelated cell
components. The broad state hook is intentionally coarse.

## Cell props and accessibility

`useDataGridCell` returns:

```ts
{
  active: boolean;
  selected: boolean; // selectedCell or inside the range
  editing: boolean;
  cellProps: {
    id: string; // React useId, stable while mounted
    'data-data-grid-cell': ''; // internal pointer marker
    ref: (element: HTMLElement | null) => void;
    role: 'gridcell';
    'aria-selected': boolean; // selectedCell or range membership
    tabIndex: number; // 0 for active, -1 otherwise
  };
}
```

Spread `cellProps` onto the application's cell element. Use `useDataGridContainer`,
`getDataGridRowProps`, and `getDataGridColumnHeaderProps` for composable grid semantics.
The app remains responsible for accessible names/descriptions, headers, row labels, and
supplying reliable counts/positions. The adapter never invents them.

The adapter provides stable-ID focus registration and the gridcell roving tabindex. It does
not render a table structure.

## Editor integration

A column can provide a custom editor component:

```ts
const columns = [{ id: "name", getValue: (row) => row.name, component: TextEditor }];
```

`DataGridEditor` mounts only for the currently edited cell:

```tsx
<DataGridEditor grid={grid} cell={cell} />;
```

The wrapper uses a granular cell subscription and mounts the full editor only when that cell
is editing, so it is safe to render the slot inside every cell.

Editor props include:

- current `value`/`session`, row/column, error,
- `setValue` → Core draft update,
- `commit` → Core validation/commit lifecycle,
- `cancel` → Core cancellation,
- `registerFocusTarget` → the element the adapter should focus.

Editors must call `registerFocusTarget` for their primary input on mount. For popover or
portal editors, call it when focus moves into the popover and again when focus returns to the
editor. This lets the adapter focus the correct element without inspecting the DOM itself.

Editor unmount does **not** commit or cancel. The adapter does not infer completion from
blur, focus movement, or unmounting. Editors explicitly call `commit` or `cancel`; this keeps
popover interaction separate from editor completion.

After a successful commit/cancel requested through the editor actions, the adapter restores
focus to the edited cell. If the app ends a session externally, it owns any additional focus
management.

## Editor accessibility

`DataGridEditor` passes an `a11y` object to every editor:

```ts
a11y: {
  editorProps: {
    'aria-invalid': boolean;
    'aria-busy'?: true;
    'aria-describedby'?: string;
  };
  errorProps: { id: string; role: 'alert' } | null;
}
```

- Spread `editorProps` onto the primary input.
- Spread `errorProps` onto the editor-owned error element.
- `aria-invalid` reflects validation errors, not transport commit failures.
- `aria-busy` is present while validating/committing.
- `aria-describedby` points to the stable generated error ID only when an error exists.
- Labels, instructions, and human-readable messages remain app/editor-owned.
- Portal editors keep the same document-global IDs while mounted.

See [`accessibility.md`](accessibility.md) for examples and application responsibilities.

## Range selection

- `useDataGridRange` subscribes through the core's range-only channel and returns resolved
  bounds/anchors/focus/directions without subscribing to coarse state.
- `useDataGridCell.selected` is true for `selectedCell` or range membership; `aria-selected`
  follows it.
- Cell snapshots include an internal per-cell data version. Clipboard/history data batches bump
  only affected cells; draft-only notifications do not rerender the cell when its active/
  selected/editing view state is unchanged.
- `useDataGridRangeSelection(grid)` returns `{ selectionProps }` with `onPointerDown`:
  - a temporary window move/up/cancel listener exists only during a drag;
  - targets resolve through registered cell elements/stables IDs;
  - inputs, buttons, links, selects, contenteditable, and textbox/button roles are ignored;
  - pointer selection is disabled while editing;
  - drag moves focus to the focus cell;
  - listeners are removed on up/cancel/unmount.
- The adapter adds no cell click handler. Do not attach a competing click that calls
  `selectCell`, because it will clear a drag range.
- The adapter supplies no selection CSS or overlay. Render `selected`, active state, and
  range bounds with app-owned markup.
- The container emits `aria-multiselectable=true`; range cells emit `aria-selected=true`.
- Rapid pointer or keyboard changes still resolve to the latest active/focus state.

See [`range-selection.md`](range-selection.md) for the full model and limitations.

## Clipboard bridge

```tsx
const { clipboardProps } = useDataGridClipboard(grid, {
  onResult: (result) => setStatus(formatClipboardResult(result)),
});

<div {...gridProps} {...selectionProps} {...clipboardProps} onKeyDown={onKeyDown}>
  ...
</div>;
```

- Uses browser ClipboardEvent `clipboardData`; no async Clipboard API or permission request.
- Copy/cut write `text/plain` synchronously. Cut then applies the application batch
  asynchronously; if the batch fails, source data remains and the clipboard payload is kept.
- Paste reads text, prefers the last structured internal copy/cut payload when text matches,
  otherwise parses TSV, plans stable-ID targets, and applies a validated batch.
- Default is prevented only when the hook writes a payload or accepts a paste plan.
- Events from inputs, textareas, selects, contenteditable regions, textbox roles, or already
  prevented events are ignored. Editor sessions are never interrupted by cut/paste.
- Missing/denied clipboard data and malformed/oversized payloads are reported without
  preventing default.
- `validateCellChange`/`commitCellChanges` are adapter options mapped to Core; the application
  owns row mutation and atomicity.
- No HTML/rich clipboard formats, undo/redo, fill handle, or styled clipboard UI.

See [`clipboard.md`](clipboard.md).

## History bridge

```tsx
const history = useDataGridHistory(grid);
history.canUndo;
history.canRedo;
```

- `useDataGridHistory` uses `subscribeHistory` and does not rerender cells for history-only
  changes.
- `DataGridOptions.history` maps to Core `{ enabled, limit }`; default limit is 100.
- Ctrl/Cmd+Z undo; Ctrl/Cmd+Shift+Z or Ctrl+Y redo.
- Shortcuts are handled only when the relevant stack is available and the event is not
  already prevented.
- Events targeting editor inputs/contenteditable/select/textbox surfaces are ignored so
  native text undo remains intact. Active editor sessions are not interrupted.
- The event-bubbling marker prevents duplicate undo/redo from nested handlers.
- `DataGrid.clearHistory()` is the explicit reset for external data refreshes.
- No automatic focus restoration, built-in buttons, styling, or history announcements.
- Undo/redo results/conflicts are not surfaced as toasts; the app can display history state and
  its own feedback.

See [`history.md`](history.md).

## Performance

- Benchmark commands: `pnpm bench:core` and `pnpm bench:react`.
- Single-cell edit/update should render the target and no unrelated mounted cells. Range and
  batch operations render only observed affected cells.
- Browser benchmark timings include a two-frame floor; render counts and initial-render timings
  are the primary signals.
- No blanket memo/context changes were justified by the baseline.

See [`performance.md`](performance.md).

## Keyboard bridge

`useDataGridKeyboard(grid)` returns an `onKeyDown` handler for the application's grid
container. It:

- normalizes key, modifiers, printable-ness, composition, and editor ownership,
- ignores editor-claimed keys (editor `preventDefault` or `stopPropagation`),
- treats `isComposing` and legacy `keyCode === 229` as composition,
- prevents browser defaults only when the grid claims the key,
- prevents duplicate command execution from event bubbling with a native-event marker,
- calls the Core keyboard engine and applies focus after navigation/commit/cancel.

Editors should stop propagation for keys they fully own (Enter in a select/autocomplete,
Escape in a popover) or call `preventDefault` before the event reaches the grid. The adapter
captures `defaultPrevented` as `editorClaimsKey` and Core ignores it.

Printable characters are passed once as `KeyboardInput.key`; Core seeds the editor draft
atomically. While editing, printable keys and unclaimed arrows are not prevented, so the
editor retains normal text/caret behavior.

## IME

The adapter uses `nativeEvent.isComposing` and the legacy `keyCode === 229` fallback. It
does not add composition listeners or claim full browser IME compatibility. Composition
input is not type-to-edit and does not navigate/commit/cancel. After composition ends, the
adapter may pass a printable character once; the editor receives the exact draft.

Real IME behavior depends on the browser/OS/input method. Current automated coverage is
jsdom event-normalization plus a real-browser keyboard/focus E2E suite; it is not a full IME
compatibility claim.

## Focus

- `useDataGridCell` registers mounted cell elements by stable IDs, with duplicate-safe sets.
- `useDataGridContainer` registers a programmatic focus fallback (`tabIndex=-1`) so a focused
  cell/editor unmount does not drop focus to `document.body`.
- The keyboard bridge and editor actions request focus; mounted targets focus immediately,
  unmounted targets wait for registration and may call the application's scroll callback.
- Only the latest request may focus, and only while it is the current active cell.
- Editors register the focus target they want; the adapter focuses it.
- Unmounted cells are not found by `querySelector` or array-index fallback.
- No global document listeners or built-in virtualization engine are implemented.

## Virtualization

The adapter tracks mounted cells by stable identity and waits for a target to register when
it is outside the rendered window:

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId,
  virtualization: {
    scrollToCell: ({ cell, reason }) => {
      virtualizer.scrollToIndex(indexOf(cell.rowId), { align: "auto" });
    },
    focusTimeoutMs: 1000,
  },
});
```

- `scrollToCell` is optional; it is called only for unmounted targets.
- The application controls the window, scroll container, alignment, and measurement.
- A pending focus request focuses once the target cell registers, provided the request is
  still latest and the target is still the Core active cell.
- Newer requests cancel older pending requests; timeouts fail without changing Core state.
- Mounted targets focus immediately; no scroll request is made.
- Editing sessions survive cell unmount/remount; the remounted editor receives the same
  session/draft and focuses itself through `registerFocusTarget`.

See [`virtualization.md`](virtualization.md) for the full contract, accessibility, and
limitations.

## Focus fallback

Mounted cells register by stable ID. The container utility registers a programmatic focus
fallback. If a focused cell or editor unmounts, layout cleanup focuses another duplicate
cell or the container before DOM removal. This keeps focus on the grid while virtualized
targets mount and avoids `document.body` focus loss.

## Strict Mode and cleanup

- Hooks use `useSyncExternalStore` and return unsubscribe functions.
- Cell refs unregister on unmount and on identity changes.
- Editor unmount does not trigger session mutations.
- The grid instance lives outside React; Strict Mode cannot create duplicate Core stores.
- Subscription cleanup and cell registration are tested under Strict Mode.

## Build and declarations

- Core is bundled into the React output.
- React and JSX runtimes are external peer dependencies.
- Public declarations are bundled into one `dist/index.d.ts` and use adapter-owned types.
- No private Core import or path appears in the published JavaScript/declaration output.
- A packed tarball was installed into a temporary consumer without the private Core package.

## Usage sketch

```tsx
const grid = createDataGrid({ rows, columns, getRowId, validateEdit, commitEdit });

function Grid() {
  const onKeyDown = useDataGridKeyboard(grid);

  return (
    <table role="grid" aria-label="People" onKeyDown={onKeyDown}>
      <tbody>
        {rows.map((row) => (
          <tr role="row" key={row.id}>
            {columns.map((column) => (
              <Cell key={String(column.id)} row={row} column={column} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Cell({ row, column }) {
  const cell = { rowId: row.id, columnId: column.id };
  const { editing, cellProps } = useDataGridCell(grid, cell);

  return (
    <td {...cellProps}>
      {editing ? <DataGridEditor grid={grid} cell={cell} /> : String(column.getValue(row))}
    </td>
  );
}
```

## Limitations

- No built-in table, editor library, styling, or virtualization engine.
- Virtualization integration is application-owned; mounted means available for focus.
- No `isCellVisible` callback; overscan visibility remains app-owned.
- No `aria-activedescendant` model; real focus + roving tabindex is the only model.
- No disabled/read-only capability model; no such ARIA states are emitted.
- Tab/Shift+Tab remain grid navigation keys and do not exit the grid (documented tradeoff).
- No range-extent screen-reader narration; app-owned status is recommended.
- Pointer drag does not auto-scroll or select unmounted virtualized cells.
- No floating editor layer decision; `DataGridEditor` can be rendered per cell or in an
  application-controlled overlay.
- No full browser IME compatibility guarantee.
- No external-session focus restoration; keyboard/editor actions handle the common paths.
- No context/provider: applications pass the grid instance explicitly.
