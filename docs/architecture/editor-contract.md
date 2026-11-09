# Editor contract

- **Status:** Phase 10 React editor integration, virtualized remount, accessibility relationships, and range/clipboard/history-compatible lifecycle implemented; universal editor API and layer placement remain open
- **Decision record:** [`ADR-0004`](decisions/0004-core-adapter-responsibilities.md)
- **Open decision:** [`ADR-0006`](decisions/0006-editor-layer-placement.md)

## Goals

- Keep editor components and DOM behavior outside the core.
- Let adapters register framework-specific editor implementations.
- Give the core enough session information to coordinate drafts and commits.
- Make focus, keyboard ownership, portals, popovers, and IME explicit adapter
  responsibilities.
- Avoid committing to a public editor API before the React adapter validates it.

## Core-level concepts

### Editor identity

The Core editing session still omits `editorId`. The React adapter resolves the editor
component from its own column definition by the session's `columnId`; no framework type or
component enters Core. The following editor-ID design remains available if a future adapter
or shared editor metadata requires it.

`EditorId` is a future/general opaque identifier concept. The current React adapter does
not use one: it resolves the editor component directly from the application's column
definition.

```ts
type EditorId = string & { readonly __brand: "EditorId" };
```

The brand is an internal typing convenience; the final public API may use plain strings.
Core never imports a component or a framework type.

### Registration ownership

The **adapter** owns editor resolution. The React adapter stores the optional `editor`
component on each application-provided column and resolves it for the active session. A
future adapter may use a separate registry.

```ts
// Conceptual adapter-owned resolver; not a Core type.
type EditorResolver = {
  readonly resolve: (columnId: string) => React.ComponentType | undefined;
};
```

A more general registry sketch:

```ts
type EditorRegistry = {
  readonly resolve: (id: EditorId) => EditorComponent | undefined;
};
```

`EditorComponent` is adapter-specific. The React adapter resolves by `columnId` and does not
store an editor ID in Core. A future adapter that needs an `EditorId` could keep it opaque in
Core, but no such change is planned now. If a column has no editor component,
`DataGridEditor` renders nothing; the application can render custom editor UI from the
hooks or avoid starting an edit for that column. Core never imports a registry of components.

Trade-offs:

- **Adapter-owned registry (chosen):** no framework types in core; simpler core; the
  adapter can lazy-load or wrap editors. The core cannot validate availability by itself.
- **Core-owned descriptors:** core could know metadata such as labels or keyboard policy,
  but it would still need adapter components and would risk duplicating a registry. Not
  justified.

### Editor metadata

Keep core-visible metadata minimal. In the React adapter, the column definition carries an optional `component`
(React editor component) reference; `editor` remains a deprecated compatibility alias. Core
needs no editor metadata. Adapter concerns such
as portal vs inline, placeholder, and popover behavior stay in the editor component.

## React binding (implemented)

The adapter bridges the Core session to the editor component. The implemented public
contract is `DataGridEditorProps`:

```ts
type DataGridEditorProps<TRow, TRowId, TColumnId> = {
  readonly value: unknown;
  readonly initialValue: unknown;
  readonly session: DataGridEditingSession<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
  readonly error: DataGridEditError | null;
  readonly a11y: DataGridEditorA11y;
  readonly setValue: (value: unknown) => void;
  readonly commit: () => Promise<DataGridCommitResult<TRowId, TColumnId> | undefined>;
  readonly cancel: () => DataGridCancelResult<TRowId, TColumnId> | undefined;
  readonly registerFocusTarget: (element: HTMLElement | null) => void;
};
```

`DataGridEditor` resolves the column's optional editor and mounts it only for the active
editing cell. The adapter-owned types are documented in
[`react-adapter.md`](react-adapter.md). In Vue/Svelte the same Core binding will be adapted
idiomatically.

### Accessibility binding

The adapter supplies:

```ts
type DataGridEditorA11y = {
  editorProps: {
    "aria-invalid": boolean;
    "aria-busy"?: true;
    "aria-describedby"?: string;
  };
  errorProps: { id: string; role: "alert" } | null;
};
```

- Spread `editorProps` onto the primary editor control.
- Render the error text in an element with `errorProps` while `error` exists.
- `aria-invalid` is true only for validation failures.
- `aria-busy` is present while validating/committing.
- `aria-describedby` and `errorProps.id` use the same stable `useId` value.
- Labels, instructions, and human-readable messages remain app/editor-owned.
- Portal content keeps the ID relationship while mounted; remounting generates a new ID and
  the old DOM is gone.

See [`accessibility.md`](accessibility.md) for a complete editor example.

### Draft value

The editor receives the authoritative draft value from the adapter. It calls `setValue`
for user input; the adapter forwards that to the core's `updateDraft` command. The editor
must not write to application data.

Editors may maintain local UI state that is not the draft value:

- caret and text selection,
- open/closed popover state,
- temporary IME composition,
- validation display state.

The committed value and the core session draft remain the source of truth.

### Commit and cancel communication

The editor requests commit or cancel through the binding. The adapter includes the current
session ID when forwarding to the core. Editors must never call the consumer's data setter
directly.

The React adapter exposes `commit()` and `cancel()` callbacks rather than raw store commands.
The editor decides when those are appropriate; the adapter does not infer completion from
blur, focus movement, or unmounting. On a successful commit/cancel requested through those
callbacks, the adapter restores focus to the edited cell.

## Keyboard ownership

The adapter translates DOM events into normalized `KeyboardInput`; Core resolves semantic
commands from that input. Core has no DOM keyboard API.

1. The adapter decides whether the active editor claims a key and sets
   `editorClaimsKey`.
2. Core returns `ignored` / `editor-owned` for claimed keys and performs no navigation,
   commit, cancel, or type-to-edit.
3. Unclaimed keys may reach Core's keyboard engine.
4. The adapter remains responsible for keydown/keyup listeners, focus checks, and
   `preventDefault()`/`stopPropagation()` behavior.
5. Enter/Tab/Escape behavior after the key reaches Core is defined in
   [`keyboard-interaction.md`](keyboard-interaction.md).

No DOM `KeyboardEvent` enters Core.

### IME

The adapter is responsible for composition listeners and passes `isComposing` in the
normalized input. Core returns `ignored` / `composing` for all such input, so it never
navigates, commits, cancels, or type-edits during composition. Browser-specific
`compositionstart`/`compositionend`, legacy key-code fallbacks, and focus handling remain
adapter concerns.

After composition ends, the adapter may pass a printable character once; Core seeds the
edit atomically with that exact character.

## Focus lifecycle

The adapter owns DOM focus, while core owns the logical active cell and session. The React
adapter implements this with a stable-ID cell focus manager and an editor-provided focus
target.

### Starting an edit

1. Adapter invokes `beginEdit(cell)` or the keyboard bridge does so.
2. Core creates the session and notifies.
3. `DataGridEditor` mounts the column editor only for the edited cell.
4. The editor calls `registerFocusTarget(element)` for its primary control.
5. The adapter focuses that element after it is attached. For a popover/portal, the editor
   registers the popover control when focus moves there and the editor control when it
   returns.

### Ending an edit

1. Core clears the session and returns a committed/cancelled result.
2. Adapter unmounts or closes the editor.
3. For commit/cancel requested through editor actions, the adapter requests focus for the
   edited cell. A mounted cell focuses immediately; a virtualized-out cell may require an
   application scroll request and waits for registration.
4. Keyboard navigation requests focus for the result target, which may also be unmounted.
5. The adapter does not watch blur and does not steal focus from unrelated application
   controls. External session termination does not automatically restore focus.

### Range interaction

- Starting an edit clears any range; editing is single-cell.
- Range commands throw while editing, consistent with selection guards.
- Commit/cancel does not recreate a range.
- Editor pointer input is excluded from pointer range selection.
- Editor-owned copy/cut/paste events are ignored by the clipboard hook and keep native browser
  behavior.
- Cut/paste plans return `editing-active`; they do not cancel, commit, or replace an active
  editor. Invalid paste therefore leaves the session untouched.
- Clipboard operations never open per-cell editing sessions.
- Ctrl/Cmd+Z inside editor-owned inputs/contenteditable targets is left to native text undo;
  the grid history shortcut does not intercept it.
- Undo/redo while a Core editing session is active returns `editing-active`; the session is
  not cancelled or replaced.
- One successful committed edit creates at most one history operation.

### Virtualized unmount/remount

- A cell leaving the rendered window unmounts its editor, but Core keeps the editing
  session and draft.
- Editor unmount does not commit or cancel.
- When the cell remounts, the editor mounts with the same session/draft and calls
  `registerFocusTarget`; the adapter focuses the remounted editor.
- Stale editor instances still carry their old session ID; Core rejects updates/commits for
  expired sessions.
- If a focused editor unmounts, layout cleanup schedules a container fallback when focus is
  lost; remounting later restores editor focus. A newer focus target is not stolen.
- The application must render one editor slot per edited cell; duplicate slots for the same
  session would mount duplicate editors.

### Portals and popovers

The editor may render its root inside the cell or in a portal. Its popover content may be
in a separate portal. The core only knows the logical cell and session; it must not store
DOM nodes or layer positions.

The React adapter provides the focus target registration and restores focus after
explicit keyboard/editor commit or cancel. The editor/application still owns:

- a focus scope that contains the editor root and any popover content if one is required,
- outside-click/blur interpretation,
- anchoring and collision handling,
- cleanup of listeners and portal containers,
- choosing a deliberate target beyond the adapter's cell restoration.

An editor root mounted in a cell may still portal its popover content. This is a supported
hybrid and is compatible with the open layer-placement decision. The React
`DataGridEditor` slot is layer-neutral: the app can render it inside the cell or in an
application-controlled overlay. The playground demonstrates a per-cell slot only.

## Layer placement

The decision between a single floating editor layer and an editor mounted inside each cell
remains open. See [`ADR-0006`](decisions/0006-editor-layer-placement.md).

The contract is deliberately neutral:

- Core currently stores `cell` and `sessionId`; `editorId` is future, and core never stores an
  editor DOM node.
- Adapter decides where the editor is mounted.
- Focus restoration is always adapter-owned.
- A portal/popover editor must not require core changes.

## Resolved for the React adapter

- Editor component contract: `DataGridEditorProps` with draft/session/row/column/error,
  `setValue`, `commit`, `cancel`, and `registerFocusTarget`.
- Editors are column component references, not lazy URL/module factories.
- No default commit-on-blur; the editor explicitly commits/cancels. Escape is editor-owned
  when the editor claims it.
- Virtualized cell unmount preserves the session; remount restores the editor draft/focus.
- Editor accessibility and validation relationships are part of `DataGridEditorProps`.
- Labels/instructions remain application-owned; no editor UI is imposed.
- Editor unmount does not commit or cancel.

## Still open

- Universal/public editor API across adapters.
- Optional shared editor metadata (labels, accessibility text, popover capability).
- Lazy editor loading and factories.
- Per-cell versus floating layer placement (ADR-0006).
