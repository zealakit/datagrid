import { useRef } from "react";
import type { ReactElement } from "react";
import { useDataGridEditorFocusTarget, useDataGridEditorKeyboard } from "@zealakit/datagrid-react";
import type { DataGridColumnEditorProps } from "@zealakit/datagrid-react";

type TextFieldEditorProps<TRow> = DataGridColumnEditorProps<TRow, string> & {
  readonly label: string;
};

/** Custom single-line text editor used by the docs examples. */
export function TextFieldEditor<TRow>({
  label,
  value,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
  a11y,
  error,
}: TextFieldEditorProps<TRow>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  useDataGridEditorFocusTarget(inputRef, registerFocusTarget);
  const onKeyDown = useDataGridEditorKeyboard({
    commit: () => {
      void commit();
    },
    cancel,
  });

  return (
    <div className="demo-editor" data-datagrid-editor="">
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="demo-editor__input"
        aria-label={`Edit ${label}`}
        value={value ?? ""}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {error && a11y.errorProps ? (
        <span {...a11y.errorProps} className="demo-editor__error">
          {String(error.cause)}
        </span>
      ) : null}
    </div>
  );
}
