import { useRef } from "react";
import type { ReactElement } from "react";
import { useDataGridEditorFocusTarget, useDataGridEditorKeyboard } from "@zealakit/datagrid-react";
import type { DataGridColumnEditorProps } from "@zealakit/datagrid-react";

type SelectEditorProps<TRow, TValue extends string> = DataGridColumnEditorProps<
  TRow,
  TValue | ""
> & {
  readonly options: readonly TValue[];
  readonly label: string;
};

/** Compact native `<select>` editor for enum-like columns. */
export function SelectEditor<TRow, TValue extends string>({
  options,
  label,
  value,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
  a11y,
  error,
}: SelectEditorProps<TRow, TValue>): ReactElement {
  const selectRef = useRef<HTMLSelectElement>(null);
  useDataGridEditorFocusTarget(selectRef, registerFocusTarget);
  const onKeyDown = useDataGridEditorKeyboard({
    commit: () => {
      void commit();
    },
    cancel,
  });

  return (
    <div className="demo-editor" data-datagrid-editor="">
      <select
        {...a11y.editorProps}
        ref={selectRef}
        className="demo-editor__input"
        aria-label={`Edit ${label}`}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => {
          setValue(event.target.value as TValue);
          void commit();
        }}
        onKeyDown={onKeyDown}
      >
        <option value="" disabled>
          Select…
        </option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {error && a11y.errorProps ? (
        <span {...a11y.errorProps} className="demo-editor__error">
          {String(error.cause)}
        </span>
      ) : null}
    </div>
  );
}
