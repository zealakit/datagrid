import { useLayoutEffect, useRef } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactElement } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { Resolver } from "react-hook-form";
import { z } from "zod";
import type { DataGridEditorProps } from "@zealakit/datagrid-react";
import { handleEditorKeyDown } from "../../components/editor-keyboard";
import { ROLES } from "../../../../mock-data/employees";
import type { Employee } from "../../../../mock-data/employees";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const nameSchema = z.object({
  value: z.string().trim().min(2, "Name needs at least 2 characters"),
});
const emailSchema = z.object({
  value: z.string().trim().regex(EMAIL_PATTERN, "Enter a valid email address"),
});
const roleSchema = z.object({
  value: z.enum(ROLES),
});

/** React Hook Form + Zod editor shared by the custom-table docs example. */
export function HookFormCellEditor(
  props: DataGridEditorProps<Employee, number, string>,
): ReactElement {
  const { value, setValue, commit, cancel, a11y, error, registerFocusTarget, column } = props;
  const columnId = String(column.id);
  const isRole = columnId === "role";
  const schema = columnId === "email" ? emailSchema : columnId === "name" ? nameSchema : roleSchema;
  const form = useForm<{ value: string }>({
    resolver: zodResolver(schema) as Resolver<{ value: string }>,
    defaultValues: { value: String(value ?? "") },
    mode: "onChange",
  });
  const inputRef = useRef<HTMLInputElement | HTMLSelectElement>(null);
  const field = form.register("value", {
    onChange: (event) => setValue(event.target.value),
  });

  useLayoutEffect(() => {
    registerFocusTarget(inputRef.current);

    return () => {
      registerFocusTarget(null);
    };
  }, [registerFocusTarget]);

  const submit = form.handleSubmit((values) => {
    setValue(values.value);
    void commit();
  });
  const fieldError = form.formState.errors.value;
  const errorMessage = typeof fieldError?.message === "string" ? fieldError.message : undefined;
  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) =>
    handleEditorKeyDown(event, {
      commit: () => {
        void submit();
      },
      cancel,
    });

  return (
    <div className="rhf-editor">
      {isRole ? (
        <select
          {...a11y.editorProps}
          {...field}
          ref={(node) => {
            field.ref(node);
            inputRef.current = node;
          }}
          className="rhf-select"
          aria-label="Edit role"
          onKeyDown={onKeyDown}
        >
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...a11y.editorProps}
          {...field}
          ref={(node) => {
            field.ref(node);
            inputRef.current = node;
          }}
          className="rhf-input"
          aria-label={`Edit ${columnId}`}
          aria-invalid={errorMessage ? true : undefined}
          onKeyDown={onKeyDown}
        />
      )}
      {errorMessage ? (
        <span className="rhf-error" role="alert">
          {errorMessage}
        </span>
      ) : null}
      {error && a11y.errorProps ? (
        <span {...a11y.errorProps} className="rhf-error">
          {String(error.cause)}
        </span>
      ) : null}
    </div>
  );
}
