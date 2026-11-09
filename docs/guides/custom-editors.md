# Custom editors

Columns own their editor component. The adapter mounts it only for the current editing cell.

```ts
type Person = { id: number; name: string; role: string };
```

```tsx
import { useEffect, useRef } from "react";
import type { DataGridEditorProps } from "@zealamic/data-grid-react";

export function TextEditor(props: DataGridEditorProps<Person, number, string>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, initialValue, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <>
      <input
        {...a11y.editorProps}
        ref={inputRef}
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
```

Register it on a column:

```tsx
const columns = [{ id: "name", getValue: (row: Person) => row.name, component: TextEditor }];
```

## Rules

- Call `registerFocusTarget(element)` for the primary input. For a popover, register the
  popover input when it opens and the editor input when focus returns.
- Call `commit()` or `cancel()` explicitly. There is no commit-on-blur and no
  commit-on-unmount.
- Call `event.preventDefault()`/`stopPropagation()` for keys the editor owns. This is explicit;
  the adapter does not infer editor ownership from DOM focus.
- Spread `a11y.editorProps` and render `a11y.errorProps` when present. Labels and messages are
  app-owned.
- The editor is mounted by `<DataGridEditor grid={grid} cell={cell} />` inside the editing cell.
- A virtualized cell unmount does not cancel the session; remount the editor with the same
  session/draft and refocus.

## Editor contract and draft ownership

- `editor` is a React component type. The component is mounted by `DataGridEditor`/`GridEditor`
  only for the active editing cell.
- `value` is the current Core draft. `initialValue` is the value at the start of the session.
  Use `initialValue` for a reset action; do not maintain a second draft source of truth.
- `setValue(next)` writes to the Core session. Local input state may exist for transient UI, but
  it must mirror or derive from `value` and must not replace the session draft.
- `commit()` resolves the discriminated commit result (`committed`, `unchanged`,
  `validation-failed`, `commit-failed`, etc.). `cancel()` returns the cancel result when a
  session is active.
- Validation and commit ownership stay in Core. Editors must not write application rows or
  implement their own validation engine.

## Number editor

```tsx
export function QuantityEditor(props: DataGridEditorProps<Order, number, string>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, initialValue, setValue, commit, cancel, registerFocusTarget, a11y, error } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        type="number"
        aria-label="Quantity"
        value={typeof value === "number" ? value : Number(initialValue)}
        onChange={(event) => setValue(event.target.valueAsNumber)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? <p {...a11y.errorProps}>{String(error.cause)}</p> : null}
    </>
  );
}
```

## Date editor

```tsx
export function DateEditor(props: DataGridEditorProps<Order, number, string>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, setValue, commit, cancel, registerFocusTarget, a11y } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <input
      {...a11y.editorProps}
      ref={inputRef}
      type="date"
      aria-label="Delivery date"
      value={String(value ?? "")}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          void commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    />
  );
}
```

## Select editor

A select can commit immediately after changing the draft:

```tsx
export function RoleEditor(props: DataGridEditorProps<Person, number, string>) {
  const selectRef = useRef<HTMLSelectElement>(null);
  const { value, setValue, commit, registerFocusTarget, error, a11y } = props;

  useEffect(() => {
    registerFocusTarget(selectRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <select
      {...a11y.editorProps}
      ref={selectRef}
      value={String(value ?? "")}
      onChange={(event) => {
        setValue(event.target.value);
        void commit();
      }}
    >
      <option value="Engineer">Engineer</option>
      <option value="Admiral">Admiral</option>
      <option value="Maintainer">Maintainer</option>
    </select>
  );
}
```

## Autocomplete

The same contract supports suggestion lists. Keep the input as the focused element while
typing, and register a suggestion/list focus target if focus moves into a portal. Commit only
when the user chooses a completed value.

### Trigger keys and ownership

The editor owns its keys by calling `preventDefault()`/`stopPropagation()` for keys it handles.
The adapter does not infer ownership from focus. Arrow keys, Enter, Escape, and IME composition
must remain with the editor while its popover is open.

### Minimal autocomplete shape

```tsx
const [query, setQuery] = useState(String(value ?? ""));
const filtered = options.filter((option) => option.includes(query));

return (
  <>
    <input
      {...a11y.editorProps}
      ref={inputRef}
      role="combobox"
      aria-expanded={open}
      aria-controls="suggestions"
      value={query}
      onChange={(event) => {
        setQuery(event.target.value);
        setValue(event.target.value);
        setOpen(true);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        } else if (event.key === "Enter" && filtered[0]) {
          event.preventDefault();
          setValue(filtered[0]);
          void commit();
        }
      }}
    />
    {open ? <ul id="suggestions">{filtered.map((option) => <li key={option}>{option}</li>)}</ul> : null}
  </>
);
```

This example is intentionally application-owned; the package does not ship an autocomplete
component or positioning system.

There is no built-in autocomplete component. Build one in the editor:

- Keep the text input registered as the focus target.
- Render suggestions in the cell or a portal.
- Register the suggestion input/list focus target when focus moves there.
- Call `setValue` with the selected value.
- Call `commit()` explicitly when the selection is complete.
- Keep keyboard ownership inside the editor while the suggestion list is open.

## Popover and portal editors

The adapter supports focus registration for portals/popovers, but does not implement focus
traps, outside-click policy, or positioning.

- Register the element that should receive focus.
- Keep the editor mounted until commit/cancel.
- Do not commit on outside-click unless the application intentionally chooses that policy.
- Ensure the popover is reachable from the keyboard and returns focus to the cell/editor.
- Avoid unmounting the editor while it owns an active commit/session.

## Read-only and disabled

There is no read-only/disabled capability in this phase. Do not emit `aria-readonly` or
`aria-disabled` on the grid. For read-only cells, render non-editable content and do not render
a `DataGridEditor`/start an edit in the application. This is application policy, not an adapter
feature.
