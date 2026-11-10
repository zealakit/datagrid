import { useEffect, useRef } from "react";
import type { KeyboardEvent, ReactElement } from "react";
import { Input as AntdInput } from "antd";
import { MenuItem, Select as MuiSelect } from "@mui/material";
import { Input as ShadcnInput } from "@/components/ui/input";
import type { DataGridEditorProps } from "@zealakit/data-grid-react";
import type { AdvancedColumnId, Employee } from "../model";
import { columnOptions } from "../model";

function stopGridKeys(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== "Tab") {
    event.stopPropagation();
  }
}

function EditorError({
  error,
  errorProps,
}: {
  readonly error: unknown;
  readonly errorProps: Record<string, unknown> | null;
}): ReactElement | null {
  if (!error || !errorProps) {
    return null;
  }

  return (
    <p {...errorProps} className="adg-eco-error">
      {String(error)}
    </p>
  );
}

/** Ant Design text editor for the Name column. */
export function AntdNameEditor(
  props: DataGridEditorProps<Employee, number, AdvancedColumnId>,
): ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(wrapperRef.current?.querySelector("input") ?? null);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div ref={wrapperRef} className="adg-eco-editor adg-eco-antd" onKeyDown={stopGridKeys}>
      <AntdInput
        {...a11y.editorProps}
        aria-label="Edit name (antd)"
        {...(error ? { status: "error" as const } : {})}
        value={typeof value === "string" ? value : String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
        onPressEnter={() => void commit()}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      <EditorError error={error?.cause} errorProps={a11y.errorProps} />
    </div>
  );
}

/** shadcn/ui input used by the Email column. */
export function ShadcnEmailEditor(
  props: DataGridEditorProps<Employee, number, AdvancedColumnId>,
): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div className="adg-eco-editor adg-eco-shadcn" onKeyDown={stopGridKeys}>
      <ShadcnInput
        {...a11y.editorProps}
        ref={inputRef}
        className="adg-eco-input"
        aria-label="Edit email (shadcn/ui)"
        value={typeof value === "string" ? value : String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      <EditorError error={error?.cause} errorProps={a11y.errorProps} />
    </div>
  );
}

/** Material UI select used by the Role column. */
export function MuiDepartmentEditor(
  props: DataGridEditorProps<Employee, number, AdvancedColumnId>,
): ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(wrapperRef.current?.querySelector("[role=combobox]") ?? null);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div ref={wrapperRef} className="adg-eco-editor adg-eco-mui" onKeyDown={stopGridKeys}>
      <MuiSelect
        size="small"
        error={Boolean(error)}
        inputProps={{
          "aria-label": "Edit department (MUI)",
          ...a11y.editorProps,
        }}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => {
          setValue(event.target.value);
          void commit();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      >
        <MenuItem value="" disabled>
          Select…
        </MenuItem>
        {columnOptions("department").map((department) => (
          <MenuItem key={department} value={department}>
            {department}
          </MenuItem>
        ))}
      </MuiSelect>
      <EditorError error={error?.cause} errorProps={a11y.errorProps} />
    </div>
  );
}
