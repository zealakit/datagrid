import { useRef } from "react";
import type { ReactElement } from "react";
import type { DataGridEditorProps } from "@zealakit/data-grid-react";
import type { AdvancedColumnId, Employee } from "../model";
import { COLUMN_DEFINITIONS } from "../model";
import { EditorFrame, handleEditorKeyDown, useEditorFocus } from "./editor-shell";

export type AdvancedEditorProps = DataGridEditorProps<Employee, number, AdvancedColumnId>;

function editorLabel(columnId: AdvancedColumnId): string {
  return `Edit ${COLUMN_DEFINITIONS[columnId].label.toLowerCase()}`;
}

export function TextCellEditor(props: AdvancedEditorProps): ReactElement {
  const { value, column, a11y, error, setValue, commit, cancel, registerFocusTarget } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  useEditorFocus(inputRef, registerFocusTarget);

  return (
    <EditorFrame a11y={a11y} error={error}>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="adg-editor-input"
        aria-label={editorLabel(column.id)}
        value={typeof value === "string" ? value : String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) =>
          handleEditorKeyDown(event, {
            commit: () => void commit(),
            cancel: () => cancel(),
          })
        }
      />
    </EditorFrame>
  );
}

export function NumberCellEditor(props: AdvancedEditorProps): ReactElement {
  const { value, column, a11y, error, setValue, commit, cancel, registerFocusTarget } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  useEditorFocus(inputRef, registerFocusTarget);
  const definition = COLUMN_DEFINITIONS[column.id];

  const displayValue =
    typeof value === "number" && Number.isFinite(value)
      ? String(value)
      : typeof value === "string"
        ? value
        : "";

  return (
    <EditorFrame a11y={a11y} error={error}>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="adg-editor-input adg-editor-numeric"
        aria-label={editorLabel(column.id)}
        type="number"
        inputMode="numeric"
        step={column.id === "salary" ? 500 : 1}
        min={column.id === "salary" ? 1 : 18}
        value={displayValue}
        onChange={(event) => {
          const raw = event.target.value;

          if (raw === "") {
            setValue(null);
            return;
          }

          const parsed = event.target.valueAsNumber;
          // Keep the raw text when the browser cannot parse it, so validation
          // reports a readable message instead of silently dropping input.
          setValue(Number.isNaN(parsed) ? raw : parsed);
        }}
        onKeyDown={(event) =>
          handleEditorKeyDown(event, {
            commit: () => void commit(),
            cancel: () => cancel(),
          })
        }
      />
      {definition.kind === "number" ? (
        <span className="adg-editor-hint">
          {column.id === "salary" ? "USD per year" : "Whole years"}
        </span>
      ) : null}
    </EditorFrame>
  );
}

export function DateCellEditor(props: AdvancedEditorProps): ReactElement {
  const { value, column, a11y, error, setValue, commit, cancel, registerFocusTarget } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  useEditorFocus(inputRef, registerFocusTarget);

  return (
    <EditorFrame a11y={a11y} error={error}>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="adg-editor-input"
        aria-label={editorLabel(column.id)}
        type="date"
        value={typeof value === "string" ? value.slice(0, 10) : ""}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) =>
          handleEditorKeyDown(event, {
            commit: () => void commit(),
            cancel: () => cancel(),
          })
        }
      />
    </EditorFrame>
  );
}
