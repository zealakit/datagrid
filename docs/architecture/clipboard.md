# Clipboard

- **Status:** Phase 9 implemented
- **Decision record:** [`ADR-0013`](decisions/0013-clipboard-and-batch-updates.md)
- **Related:** [`range-selection.md`](range-selection.md), [`store-and-subscriptions.md`](store-and-subscriptions.md), [`editor-contract.md`](editor-contract.md), [`react-adapter.md`](react-adapter.md), [`accessibility.md`](accessibility.md)

## Responsibility split

| Layer         | Owns                                                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Core          | Clipboard value model, TSV codec, copy/cut/paste planning, target resolution, validation orchestration, stale/duplicate guards, result contracts |
| React adapter | `copy`/`cut`/`paste` event wiring, `clipboardData` access, internal structured clipboard cache, payload normalization, event/default prevention  |
| Application   | Actual row data, batch writes, atomicity policy, custom transformations, rendering and feedback                                                  |

Core never reads or writes the system clipboard. Core never mutates application rows.

## Clipboard data model

```ts
type ClipboardCell =
  | { readonly kind: "value"; readonly value: unknown }
  | { readonly kind: "empty" };

type ClipboardData = {
  readonly rows: readonly (readonly ClipboardCell[])[];
};
```

- Tagged cells distinguish an empty cell from a value such as `''` or `null`.
- Internal copy preserves heterogeneous values by reference; no deep cloning or value coercion.
  TSV stringifies values for external use, so external paste yields strings.
- `null`/`undefined` application values are treated as empty cells when copied. A cut/empty
  paste proposes `null`; the application decides how to store that empty value.
- Rows are in navigation order. Copy produces a rectangular row/column block.
- The adapter keeps the last structured copy/cut payload in memory so an internal paste can
  preserve non-string values. External text is parsed separately.

## TSV format

TSV (`text/plain`) is the only external interchange format in Phase 9.

- Fields are separated by tabs; rows by `\n` or `\r\n`.
- An unquoted empty field is an **empty cell**.
- A quoted empty field (`""`) is an **empty-string value**.
- Fields containing tabs, newlines, carriage returns, or quotes are double-quoted; embedded
  quotes are doubled.
- Ragged parsed rows are padded to the widest row with empty cells.
- One trailing newline does not create an extra row.
- Empty text parses to no rows. A 1×1 empty-cell payload is represented internally by the
  structured cache rather than ambiguous empty TSV text.
- Unclosed quotes, quotes inside unquoted fields, and characters after a closing quote return
  `invalid`.
- Text over `CLIPBOARD_MAX_TEXT_LENGTH` (5,000,000 chars) or the parsed rectangle over
  `CLIPBOARD_MAX_CELLS` (100,000) returns `too-large`.
- Parsing is literal text processing. No HTML, formulas, code evaluation, or Excel-specific
  formats are parsed.

## Copy

`store.copySelection()`:

- Uses the resolved range, or the selected/active cell for a single-cell copy.
- Reads values through the existing column `getValue` contract.
- Includes empty cells in their correct positions.
- Returns `{ status: 'copied', data, text }` or `{ status: 'no-selection' }`.
- Does not mutate state or require a batch handler.
- `null`/`undefined` become empty cells; other values are retained.

## Cut

Cut is a two-step plan/apply operation so the browser can write the clipboard synchronously:

```ts
const planned = store.createCutPlan(); // capture data + clearing changes
if (planned.status === "ready") {
  // write planned.plan.text to the system clipboard
  await store.applyCut(planned.plan); // asks app to clear source cells
}
```

- The plan captures the payload and proposed `null` changes before any deletion.
- `createCutPlan` requires `commitCellChanges`; otherwise `not-configured`.
- Cut is rejected while editing (`editing-active`).
- `applyCut` invokes one batch commit; it never opens per-cell editing sessions.
- A failed commit does not clear source data in Core and preserves the clipboard payload.
- Core cannot roll back a partially applied application commit. The application is responsible
  for atomicity; a failed/partial commit returns `commit-failed` and the plan is marked used to
  prevent a duplicate retry.
- Successful cut notifies only changed cells, increments the store version once, and records
  one `cut` history operation when history is available.

## Paste planning

`store.planPaste(data, target?)`:

- Target defaults to the active cell, then the selected cell; no target returns `no-target`.
- Target is the top-left cell of the pasted rectangle.
- Row/column offsets resolve through navigation order and stable IDs.
- If any target falls outside the available rows/columns, the whole plan returns
  `invalid-target`; no partial plan or data shift occurs.
- Grid expansion is not supported.
- Ragged data rows are padded with empty cells to the plan width.
- `kind: 'empty'` proposes `null`.
- Unchanged values (`Object.is`) are omitted from `changes`.
- A missing or invalid top-left target returns `invalid-target`.
- No dense-matrix assumption is made; every target row/column ID must exist in the current
  order.

No read-only/disabled capability exists in Phase 9. Applications can reject target changes
through `validateCellChange` or the batch commit. Unavailable row/column targets are rejected
with `invalid-target`.

## Batch update contract

Phase 9 adds the smallest contract needed for cut/paste without a transaction framework:

```ts
type CellChange<TRow, TRowId, TColumnId> = {
  cell: CellAddress<TRowId, TColumnId>;
  row: TRow;
  column: GridColumn<TRow, TColumnId>;
  previousValue: unknown;
  value: unknown;
};

type GridOptions = {
  validateCellChange?: (change) =>
    | { valid: true }
    | { valid: false; error: unknown }
    | Promise<...>;
  commitCellChanges?: (changes: readonly CellChange[]) => void | Promise<void>;
};
```

- `validateCellChange` is used for paste only. All proposed changes are validated; all errors
  are returned. Cut clearing is not validated (removal should not fail a required-value rule).
- Validation runs before mutation. Any invalid change prevents the batch commit.
- Async validation is supported and awaited in change order.
- `commitCellChanges` receives the whole changed batch once. The application owns the write,
  atomicity, and its own error handling.
- Core skips unchanged values and does not call the commit handler when there are no changes.
- A successful commit triggers one store version increment and cell notifications only for
  changed cells. This lets adapters re-render application-mutated rows.
- A commit failure returns `commit-failed`; Core does not claim rollback. The plan is marked
  used before commit, so retrying the same cut/paste plan returns `duplicate`.
- Async commit completion is awaited; concurrent apply attempts return `in-progress`.

## Stale and duplicate protection

Plans capture the store `version` at creation. `applyCut`/`applyPaste` return `stale` if
selection/editing state changed before validation/commit. This protects against a delayed
paste overwriting a newer interaction target. Application data mutations that do not pass
through the store version are outside this guard.

Each plan has a unique ID; successfully attempted plans are retained in an applied set so the
same plan cannot run twice. A store-level in-flight guard rejects concurrent cut/paste applies.

## Editing and clipboard

- Copy reads the current selection and does not mutate state; editor-owned clipboard events
  are not intercepted by the React hook.
- Cut/paste plans return `editing-active` while an editor session is active. They do not
  cancel, commit, or replace the editor.
- `beginEdit` clears any range as before; clipboard operations do not create editing sessions.
- Invalid paste does not alter the active editing session.

## React browser integration

```tsx
const { clipboardProps } = useDataGridClipboard(grid, {
  onResult: (result) => setStatus(formatClipboardResult(result)),
});

<div {...gridProps} {...clipboardProps} onKeyDown={onKeyDown}>
  ...
</div>;
```

- `copy`/`cut`/`paste` use the browser ClipboardEvent's `clipboardData`; no async Clipboard
  API or permission request is used in this phase.
- Missing `clipboardData`, denial/`setData` exceptions, and unsupported payloads produce
  `unavailable`/`parse-failed`/`too-large` results and do not prevent default.
- Default is prevented only when the hook actually handles the operation:
  - copy/cut after a payload is written;
  - paste after a valid plan is created (validation may fail later).
- The hook checks `event.defaultPrevented` and ignores events targeting editor inputs,
  textareas, selects, contenteditable regions, and textbox roles.
- Cut writes the payload synchronously, then applies the batch asynchronously. If the batch
  fails, the clipboard payload remains available and source data is unchanged (unless the
  application partially wrote data).
- The internal structured clipboard cache is preferred when the pasted text matches the last
  copy/cut text, preserving internal types. Otherwise the text is parsed as TSV.
- The cache is cleared on adapter hook unmount and replaced on the next copy/cut. It is not
  sent anywhere or persisted. Avoid copying sensitive values if retaining them for repeated
  internal paste is unacceptable.
- No HTML clipboard format is read or written.
- `onResult` reports copy/cut/paste status, dimensions, change counts, validation errors, and
  failure reasons for application feedback.
- Successful cut/paste is one undoable history operation; failed/partial batches record
  nothing.

## Accessibility and UX

Clipboard feedback is application-owned. The adapter does not announce clipboard success,
failure, or validation errors. A live status region (as in the playground) is recommended.
Editor-owned copy/paste/cut continues to use native browser behavior. Clipboard operations do
not change the range/active focus model.

## Limitations

- No HTML/rich-text/Excel/formula clipboard formats.
- No fill handle or data persistence; undo/redo is documented in [`history.md`](history.md).
- No read-only/disabled capability model; validators/commit callbacks decide acceptance.
- No grid expansion or data shifting for oversized pastes.
- No atomically enforced application writes; the application owns transaction semantics.
- No programmatic system-clipboard API. Event-based `clipboardData` access avoids permission
  prompts; missing/denied data is reported as `unavailable`.
- Empty text parses as no rows; a single empty-cell external payload is ambiguous. Internal
  structured paste retains it.
- No data-version guard for application writes that bypass store transactions.
- No screen-reader clipboard announcements.
- Vue/Svelte clipboard adapters are out of scope.
