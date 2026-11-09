import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import type { DataGridEditorProps } from "@zealamic/data-grid-react";
import type { Person } from "./types";

export function TextEditor(props: DataGridEditorProps<Person, number, string>): ReactElement {
  const { value, session, setValue, commit, cancel, error, a11y, registerFocusTarget } = props;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    registerFocusTarget(inputRef.current);

    return () => {
      registerFocusTarget(null);
    };
  }, [registerFocusTarget]);

  return (
    <div className="cell-editor">
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="cell-editor-input"
        aria-label="Edit cell"
        value={typeof value === "string" ? value : String(value ?? "")}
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
      {session.status !== "editing" ? (
        <span className="cell-editor-status" role="status">
          {session.status === "validating" ? "Checking…" : "Saving…"}
        </span>
      ) : null}
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="cell-editor-error">
          {String(error.cause)}
        </p>
      ) : null}
      <div className="cell-editor-actions">
        <button type="button" onClick={() => void commit()}>
          Save
        </button>
        <button type="button" onClick={cancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
