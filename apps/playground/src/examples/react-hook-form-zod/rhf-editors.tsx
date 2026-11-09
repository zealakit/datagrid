import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import type { DataGridEditorProps } from "@zealamic/data-grid-react";

export type PersonForm = {
  id: number;
  name: string;
  email: string;
  role: "Engineer" | "Designer" | "Admiral";
};

export function RhfTextEditor(
  props: DataGridEditorProps<PersonForm, number, string>,
): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, a11y, error, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        aria-label="Edit form field"
        className="eco-input"
        value={String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") {
            event.stopPropagation();
          }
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
    </div>
  );
}

export function RhfSelectEditor(
  props: DataGridEditorProps<PersonForm, number, string>,
): ReactElement {
  const selectRef = useRef<HTMLSelectElement>(null);
  const { value, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(selectRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <select
      ref={selectRef}
      className="eco-input"
      aria-label="Edit form role"
      value={String(value ?? "")}
      onChange={(event) => {
        setValue(event.target.value);
        void commit();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") {
          event.stopPropagation();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      <option value="Engineer">Engineer</option>
      <option value="Designer">Designer</option>
      <option value="Admiral">Admiral</option>
    </select>
  );
}
