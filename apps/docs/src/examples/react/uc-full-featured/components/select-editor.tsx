import { useLayoutEffect, useRef } from "react";
import type { ReactElement } from "react";
import type { DataGridColumnEditorProps } from "@zealakit/datagrid-react";
import { handleEditorKeyDown } from "../../components/editor-keyboard";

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

  useLayoutEffect(() => {
    registerFocusTarget(selectRef.current);

    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div className="demo-editor">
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
        onKeyDown={(event) =>
          handleEditorKeyDown(event, {
            commit: () => {
              void commit();
            },
            cancel: () => {
              cancel();
            },
          })
        }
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
