# Accessibility and focus model

- **Status:** Phase 10 implemented; range selection, clipboard, and history feedback responsibilities added
- **Decision record:** [`ADR-0011`](decisions/0011-accessibility-and-focus-model.md)
- **Related:** [`react-adapter.md`](react-adapter.md), [`editor-contract.md`](editor-contract.md), [`virtualization.md`](virtualization.md), [`keyboard-interaction.md`](keyboard-interaction.md)

## Responsibility split

| Concern                       | Core          | React adapter                    | Application                     |
| ----------------------------- | ------------- | -------------------------------- | ------------------------------- |
| Active/selected/editing state | Owns          | Subscribes                       | Uses                            |
| ARIA attributes               | Never         | Composable prop utilities        | Spreads/overrides               |
| Accessible names/labels       | Never         | Does not invent                  | Owns                            |
| Roving tab index              | Never         | Provides active cell `tabIndex`  | Renders cell                    |
| DOM focus                     | Never         | Applies/restores focus           | Can move focus                  |
| Focus fallback                | Never         | Focuses registered container     | Registers container via utility |
| Editor labels/instructions    | Never         | Provides invalid/busy/error IDs  | Editor component owns text      |
| Row/column counts             | Never         | Emits only supplied values       | Supplies when known             |
| Disabled/read-only policy     | Not supported | Does not emit unsupported states | Not available in Phase 7        |

The adapter is headless. It supplies behavior and props, not a table component, labels, or
editor UI.

## Supported ARIA semantics

### Grid container

Use `useDataGridContainer` and spread `gridProps` onto the application's grid element:

```tsx
const { gridProps } = useDataGridContainer(grid, {
  rowCount: 4,
  columnCount: 2,
});

return (
  <div
    {...gridProps}
    aria-label="People"
    aria-describedby="grid-instructions"
    onKeyDown={onKeyDown}
  >
    ...
  </div>
);
```

`gridProps` contains:

- `role="grid"`,
- `aria-multiselectable="true"`,
- `tabIndex={-1}` for programmatic focus fallback, not a page tab stop,
- `aria-rowcount`/`aria-colcount` only when supplied and valid,
- a focus-container registration ref.

It never supplies `aria-label`, `aria-labelledby`, descriptions, row/column counts, or
`aria-activedescendant`.

### Rows and column headers

```tsx
<div {...getDataGridRowProps({ rowIndex: 1 })}>
  <div {...getDataGridColumnHeaderProps({ columnIndex: 1 })}>Name</div>
</div>;
```

- Row props are `role="row"` plus `aria-rowindex` only when supplied.
- Column header props are `role="columnheader"` plus `aria-colindex` only when supplied.
- Indexes are one-based and must refer to the application's full row/column order.
- The adapter never invents row or column positions.

Native `<tr>`/`<th>` already imply these roles. Apps using native table elements may use
their native semantics and only add the supplied index attributes; explicit matching roles
are redundant but not conflicting. Generic markup needs the roles.

### Cells

`useDataGridCell` returns `cellProps`:

```ts
{
  id: string,
  ref,
  role: 'gridcell',
  'aria-selected': boolean,
  tabIndex: 0 | -1,
}
```

- `id` is generated with React `useId`, stable across renders while mounted.
- Only the active cell has `tabIndex=0`; all other rendered cells have `-1`.
- `aria-selected` is true for the selected cell or any cell inside the current range.
- The app may override `id` after the spread if it needs a domain-specific identifier.
- Cells do not receive `aria-activedescendant`; the focus model uses real focus.
- No `aria-disabled` or `aria-readonly` is emitted because Phase 7 has no cell capability
  model.

### Range selection

- `useDataGridContainer` emits `aria-multiselectable="true"`.
- `cellProps['aria-selected']` is true for every in-range cell; `selected` in
  `useDataGridCell` follows the same rule.
- The active/focus cell remains the only roving tab stop. Shift+Arrow moves focus with the
  range focus end and keeps the anchor fixed.
- `useDataGridRange` exposes anchor, focus, resolved bounds, and directions for app-owned
  status/announcements.
- The adapter does not announce the range extent or selection count. Applications should
  provide an `aria-live` status/description if that context is required.
- The focus model is unchanged: real focus + roving `tabIndex`, no `aria-activedescendant`.
- Pointer drag is supplementary; keyboard selection is the accessible path.
- Shift+Arrow is implemented; Tab/Shift+Tab retain established navigation policy and clear
  the range.

### Clipboard

- Clipboard copy/cut/paste success, failure, and validation errors are not announced by the
  adapter. Applications should provide a polite live status region.
- Editor-owned copy/cut/paste uses native browser behavior; the grid does not intercept it.
- Clipboard operations keep the existing active/focus/range semantics; no selection or focus
  model is added.
- Pasted validation errors are returned per target cell so applications can map them to their
  own status/error UI.

### Undo/redo

- History availability is available through `useDataGridHistory` for app-owned status/controls.
- The adapter does not announce undo/redo results or conflicts.
- Ctrl/Cmd+Z inside editor surfaces remains native text undo; the grid does not intercept it.
- History operations preserve the active/range focus model; no automatic focus restoration or
  new ARIA state is added.

### Editing and validation

`DataGridEditor` supplies an `a11y` object to the editor:

```ts
type EditorA11y = {
  editorProps: {
    "aria-invalid": boolean;
    "aria-busy"?: true;
    "aria-describedby"?: string;
  };
  errorProps: { id: string; role: "alert" } | null;
};
```

Example:

```tsx
function TextEditor(props) {
  return (
    <>
      <input
        {...props.a11y.editorProps}
        aria-label="Edit cell"
        value={String(props.value ?? "")}
        onChange={(event) => props.setValue(event.target.value)}
      />
      {props.error && props.a11y.errorProps ? (
        <p {...props.a11y.errorProps}>{String(props.error.cause)}</p>
      ) : null}
    </>
  );
}
```

- `aria-invalid` is true for validation failures; commit transport failures do not mark the
  value invalid.
- `aria-busy` is present while validating or committing.
- `aria-describedby` points to the editor's own error element while an error exists.
- The error element ID is generated stably while the editor is mounted.
- Labels, instructions, and error text remain editor/application-owned.
- Portal editors keep the same IDs because IDs are document-global. Moving content into a
  portal does not invalidate the relationship while the editor remains mounted.
- Remounting after virtualization creates new IDs; old DOM references are gone.

### Stable IDs and relationships

- Cell IDs use `useId`, not timestamps, random values, or array positions.
- Editor error IDs use `useId`.
- The adapter does not generate `aria-activedescendant` references.
- Tests assert that every generated `aria-describedby` target exists.

## Focus model

### Roving cell focus with a container fallback

The supported model is **real DOM focus on the active cell plus roving `tabIndex`**, not
`aria-activedescendant`.

- The active cell is the only grid cell in the page tab sequence (`tabIndex=0`).
- Other cells are programmatically focusable (`tabIndex=-1`).
- The grid container is `tabIndex=-1`: a programmatic fallback, not a tab stop.
- Arrow/Tab/Enter navigation updates logical state and requests focus on the target.
- Mounted targets focus immediately; virtualized targets wait for registration (Phase 6).
- Editor focus moves to the editor target; commit/cancel restores cell focus.
- When a focused cell or editor unmounts, layout cleanup detects that focus was inside the
  unmounting subtree. A mounted duplicate is focused immediately; otherwise a microtask
  focuses the registered container only after focus has fallen to `document.body`. If focus
  already moved to a new target, it is left alone.
- The container fallback lets keyboard events continue on the grid while a virtualized
  target mounts.
- No focus trap utility, sentinel, or `aria-activedescendant` model is added.

### Tab policy

The established Phase 4 policy remains: Tab/Shift+Tab navigate columns, commit before
navigation while editing, and clamp at boundaries. This is **not** the ARIA-authoring
practice of Tab entering/leaving the grid; it is an intentional application interaction
model inherited from earlier phases.

Accessibility tradeoff: because Tab is claimed for cell navigation, a keyboard user cannot
use Tab to leave the grid. Applications should document this policy and provide an explicit
exit/skip affordance appropriate to their shell. Changing Tab to exit would require a Core
keyboard policy change and is deferred rather than silently redesigned in an accessibility
polish phase.

### No unintended focus containment

- The adapter does not install a focus trap.
- The grid container is not a tab stop.
- Focus can be moved by the application or browser chrome.
- The remaining Tab-policy limitation is documented above.

## Virtualization

- Cell registration is stable-ID based and duplicate-safe.
- A pending focus request is canceled by a newer request and verified against the active
  cell before focusing.
- If a focused cell unmounts while its window changes, the container fallback receives focus;
  the pending target focuses when it mounts.
- If an editor's cell unmounts, the editor layout cleanup schedules the container fallback
  when focus is lost; when the editor remounts it focuses its target again.
- No `aria-activedescendant` points at an unmounted cell.
- The app must supply total counts, row indices, and column indices only when they are
  reliable. The adapter omits missing/invalid values rather than inventing them.
- The virtualized playground supplies counts and `aria-rowindex`/`aria-colindex`; cells that
  are not mounted have no DOM references.

## Application responsibilities

- Accessible grid name/description and instructions.
- Meaningful column headers and any row labels.
- Total row/column counts when known.
- One-based row/column positions when known.
- Editor label, instructions, and human-readable error text.
- Application-specific controls and landmark/section structure.
- Any disabled/read-only policy until a capability contract exists.
- Documenting the Tab navigation policy and providing an exit affordance for the app shell.

Do not add `aria-disabled`/`aria-readonly` without implementing the corresponding behavior.

## Disabled and read-only cells

Phase 7 does **not** add a cell capability model.

- There is no per-cell editable/read-only/disabled metadata.
- The keyboard engine can start editing any valid active cell that has an editor component.
- The adapter emits no `aria-disabled` or `aria-readonly` attributes.
- Applications should not fake these states with ARIA because the interaction would
  contradict the announcement.

Smallest proposed future contract (deferred):

- a column/cell-level `isEditable`/`isReadOnly` capability supplied by the app,
- Core guard/result when `beginEdit` targets a non-editable cell,
- adapter cell props that emit matching `aria-readonly`/`aria-disabled`,
- navigation policy for disabled cells.

That requires a deliberate interaction/API phase, not a broad permission system added here.

## Testing

- `packages/react/src/a11y.test.tsx` covers row/header prop emission, counts, role/tabindex,
  stable cell IDs, no unsupported disabled/read-only attrs, container focus fallback,
  editor invalid/describedby relationships, async busy state, and stable IDs.
- `packages/react/src/range.test.tsx` covers range-only subscriptions, range-wide
  `aria-selected`, `aria-multiselectable`, unrelated-cell isolation, pointer drag/cleanup,
  and editor pointer exclusion; `packages/react/src/clipboard.test.tsx` covers browser
  copy/cut/paste events, internal typed data, TSV, validation, unavailable clipboard data,
  and editor-owned targets; `packages/react/src/history.test.tsx` covers history state,
  shortcuts, native editor undo, and default prevention.
- `packages/react/src/focus-manager.test.ts` covers container fallback and duplicate-element
  fallback.
- Existing keyboard/editor/virtualization tests cover focus restoration, editor ownership,
  rapid virtualized focus, and editing remount.
- `e2e/playground.spec.ts` checks grid/header semantics, active-cell attributes, editor
  label, invalid/describedby links, and absence of invalid references in Chromium.

## Known limitations

- Tab is claimed for grid navigation; no Tab-exit shortcut in this phase.
- No `aria-activedescendant` model.
- No disabled/read-only capability model.
- No third-party axe scan; automated checks assert supported roles/attributes and
  relationships directly.
- Range extent/count announcements are app-owned; no spreadsheet-style screen-reader range
  narration is provided.
- Pointer auto-scroll/range selection across unmounted virtualized cells is not supported.
- Row/column positions and totals must come from the application.
- Native table roles can make explicit row/header roles redundant; use utilities selectively.
- Portal focus scope/outside-click policy remains application-owned.
- No screen-reader manual certification is claimed.
