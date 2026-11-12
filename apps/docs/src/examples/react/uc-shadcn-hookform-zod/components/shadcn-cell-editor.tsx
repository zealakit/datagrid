import { useRef } from "react";
import type { KeyboardEvent, ReactElement } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import type { Resolver } from "react-hook-form";
import { useDataGridEditorFocusTarget, useDataGridEditorKeyboard } from "@zealakit/datagrid-react";
import type { DataGridEditorProps } from "@zealakit/datagrid-react";
import { ROLES } from "@mock-data/employees";
import type { Employee } from "@mock-data/employees";
import { schemaForColumn } from "../lib/field-schema";
import { cn } from "../lib/utils";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

/**
 * Cell editor that swaps native controls for shadcn-style Base UI Input/Select,
 * validated with React Hook Form + Zod — the point of this customization demo.
 */
export function ShadcnCellEditor(
  props: DataGridEditorProps<Employee, number, string>,
): ReactElement {
  const { value, setValue, commit, cancel, a11y, error, registerFocusTarget, column } = props;
  const columnId = String(column.id);
  const isRole = columnId === "role";
  const schema = schemaForColumn(columnId);
  const form = useForm<{ value: string }>({
    resolver: zodResolver(schema) as Resolver<{ value: string }>,
    defaultValues: { value: String(value ?? "") },
    mode: "onChange",
  });
  const focusRef = useRef<HTMLElement | null>(null);

  useDataGridEditorFocusTarget(focusRef, registerFocusTarget);

  const submit = form.handleSubmit((values) => {
    setValue(values.value);
    void commit();
  });
  const fieldError = form.formState.errors.value;
  const errorMessage = typeof fieldError?.message === "string" ? fieldError.message : undefined;
  const commitError = error && a11y.errorProps ? String(error.cause) : undefined;
  const displayError = errorMessage ?? commitError;
  const onTextKeyDown = useDataGridEditorKeyboard({
    commit: () => {
      void submit();
    },
    cancel,
  });

  /** Role Select owns Enter/Space/Arrows; Escape cancels and other keys stay out of the grid. */
  const onRoleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancel();
      return;
    }

    if (event.key !== "Tab") {
      event.stopPropagation();
    }
  };

  const hasError = Boolean(displayError);

  const controlClassName = cn(
    "h-7 w-full min-w-0 shrink-0 rounded-sm px-2 py-0 text-[0.82rem] leading-none shadow-none",
    "border-ring bg-background dark:bg-background",
    "focus-visible:border-ring focus-visible:ring-0 focus-visible:ring-offset-0",
    "aria-invalid:border-destructive aria-invalid:ring-0",
    "data-[size=default]:h-7 data-[size=sm]:h-7",
  );

  return (
    <div
      className={cn(
        "absolute inset-0 z-1 flex min-h-0 min-w-0 flex-col overflow-hidden p-0.5",
        hasError ? "justify-start gap-0.5" : "justify-center",
      )}
      data-datagrid-editor=""
      data-invalid={hasError ? "" : undefined}
    >
      {isRole ? (
        <Controller
          control={form.control}
          name="value"
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(next) => {
                const nextValue = String(next ?? "");
                field.onChange(nextValue);
                setValue(nextValue);
                void form.handleSubmit((values) => {
                  setValue(values.value);
                  void commit();
                })();
              }}
            >
              <SelectTrigger
                {...a11y.editorProps}
                ref={(node) => {
                  focusRef.current = node;
                }}
                aria-label="Edit role"
                aria-invalid={hasError ? true : undefined}
                className={controlClassName}
                onKeyDown={onRoleKeyDown}
              >
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      ) : (
        <Controller
          control={form.control}
          name="value"
          render={({ field }) => (
            <Input
              {...a11y.editorProps}
              ref={(node) => {
                field.ref(node);
                focusRef.current = node;
              }}
              value={field.value}
              name={field.name}
              onBlur={field.onBlur}
              onChange={(event) => {
                field.onChange(event.target.value);
                setValue(event.target.value);
              }}
              aria-label={`Edit ${columnId}`}
              aria-invalid={hasError ? true : undefined}
              className={controlClassName}
              onKeyDown={onTextKeyDown}
            />
          )}
        />
      )}
      {displayError ? (
        <span
          {...(commitError && a11y.errorProps && !errorMessage ? a11y.errorProps : {})}
          className="text-destructive min-h-0 truncate text-[0.68rem] leading-none"
          role={errorMessage ? "alert" : undefined}
        >
          {displayError}
        </span>
      ) : null}
    </div>
  );
}
