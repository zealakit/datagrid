import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import type { DataGridEditorProps } from "@zealamic/data-grid-react";
import type { Person } from "./types";

const roles = ["Engineer", "Admiral", "Maintainer"] as const;

export function SelectEditor(props: DataGridEditorProps<Person, number, string>): ReactElement {
  const selectRef = useRef<HTMLSelectElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(selectRef.current);

    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div className="cell-editor">
      <select
        {...a11y.editorProps}
        ref={selectRef}
        className="cell-editor-input"
        aria-label="Edit role"
        value={String(value ?? "")}
        onChange={(event) => {
          setValue(event.target.value);
          void commit();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            cancel();
          }
        }}
      >
        {roles.map((role) => (
          <option key={role} value={role}>
            {role}
          </option>
        ))}
      </select>
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="cell-editor-error">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}
