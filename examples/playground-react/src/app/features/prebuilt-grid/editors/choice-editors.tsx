import { useRef } from "react";
import type { ReactElement } from "react";
import { COLUMN_DEFINITIONS, columnOptions, type EmployeeColumnId } from "../model";
import { EditorFrame, handleEditorKeyDown, useEditorFocus } from "./editor-shell";
import type { EmployeeEditorProps } from "./text-editors";

/**
 * Enum editor. Committing on change matches spreadsheet behaviour for a
 * discrete picker; Escape still cancels the session before any change.
 */
export function SelectCellEditor(props: EmployeeEditorProps): ReactElement {
  const { value, column, a11y, error, setValue, commit, cancel, registerFocusTarget } = props;
  const selectRef = useRef<HTMLSelectElement>(null);
  useEditorFocus(selectRef, registerFocusTarget);

  return (
    <EditorFrame a11y={a11y} error={error}>
      <select
        {...a11y.editorProps}
        ref={selectRef}
        className="adg-editor-input"
        aria-label={`Edit ${COLUMN_DEFINITIONS[column.id as EmployeeColumnId].label.toLowerCase()}`}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => {
          setValue(event.target.value);
          void commit();
        }}
        onKeyDown={(event) =>
          handleEditorKeyDown(event, {
            commit: () => void commit(),
            cancel: () => cancel(),
          })
        }
      >
        <option value="" disabled>
          Select…
        </option>
        {columnOptions(column.id as EmployeeColumnId).map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </EditorFrame>
  );
}

/** Boolean editor. The checkbox commits its own explicit toggle. */
export function BooleanCellEditor(props: EmployeeEditorProps): ReactElement {
  const { value, column, a11y, error, setValue, commit, cancel, registerFocusTarget } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  useEditorFocus(inputRef, registerFocusTarget);
  const checked = value === true;

  return (
    <EditorFrame a11y={a11y} error={error}>
      <label className="adg-editor-checkbox">
        <input
          {...a11y.editorProps}
          ref={inputRef}
          type="checkbox"
          aria-label={`Edit ${COLUMN_DEFINITIONS[column.id as EmployeeColumnId].label.toLowerCase()}`}
          checked={checked}
          onChange={(event) => {
            setValue(event.target.checked);
            void commit();
          }}
          onKeyDown={(event) =>
            handleEditorKeyDown(event, {
              commit: () => void commit(),
              cancel: () => cancel(),
            })
          }
        />
        <span>{checked ? "Enabled" : "Disabled"}</span>
      </label>
    </EditorFrame>
  );
}
