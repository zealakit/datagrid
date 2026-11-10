import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import type { DataGridEditorProps } from "@zealakit/data-grid-react";
import type { Order } from "./excel-types";
import { orderStatuses } from "./excel-types";

export function ExcelInputEditor(props: DataGridEditorProps<Order, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);

    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div className="cell-editor">
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="cell-editor-input"
        aria-label="Edit product"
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
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="cell-editor-error">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}

export function ExcelSelectEditor(props: DataGridEditorProps<Order, number, string>): ReactElement {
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
        aria-label="Edit status"
        value={typeof value === "string" ? value : String(value ?? "")}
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
        {orderStatuses.map((status) => (
          <option key={status} value={status}>
            {status}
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
