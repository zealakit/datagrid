import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
  createDataGrid,
} from "@zealakit/data-grid-react";
import type { DataGridColumn } from "@zealakit/data-grid-react";
import { ExampleFrame } from "../shared/example-frame";
import { useGridDismiss } from "../shared/use-grid-dismiss";
import { RhfSelectEditor, RhfTextEditor } from "./rhf-editors";
import type { PersonForm } from "./rhf-editors";

const personSchema = z.object({
  id: z.number(),
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Enter a valid email"),
  role: z.enum(["Engineer", "Designer", "Admiral"]),
});

const formSchema = z.object({
  people: z.array(personSchema).min(1),
});

type FormValues = z.infer<typeof formSchema>;

const defaultValues: FormValues = {
  people: [
    { id: 1, name: "Ada", email: "ada@example.com", role: "Engineer" },
    { id: 2, name: "Grace", email: "grace@example.com", role: "Admiral" },
    { id: 3, name: "Linus", email: "linus@example.com", role: "Designer" },
  ],
};

const columns: readonly DataGridColumn<PersonForm, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: RhfTextEditor },
  { id: "email", getValue: (row) => row.email, component: RhfTextEditor },
  { id: "role", getValue: (row) => row.role, component: RhfSelectEditor },
];

const fieldSchemas = {
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Enter a valid email"),
  role: z.enum(["Engineer", "Designer", "Admiral"]),
};

export function ReactHookFormZodExample() {
  const [saved, setSaved] = useState<string | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<PersonForm[]>(defaultValues.people.map((person) => ({ ...person })));
  const {
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues,
    mode: "onChange",
    resolver: zodResolver(formSchema),
  });

  const grid = useMemo(
    () =>
      createDataGrid<PersonForm, number, string>({
        rows: rowsRef.current,
        columns,
        getRowId: (row) => row.id,
        validateEdit: (context) => {
          if (context.column.id === "email") {
            return String(context.value ?? "").trim()
              ? { valid: true }
              : { valid: false, error: "Email is required" };
          }

          const schema = fieldSchemas[context.column.id as keyof typeof fieldSchemas];

          if (!schema) {
            return { valid: true };
          }

          const result = schema.safeParse(context.value);

          if (result.success) {
            return { valid: true };
          }

          return {
            valid: false,
            error: result.error.issues[0]?.message ?? "Invalid value",
          };
        },
        commitEdit: (context) => {
          (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
            context.value;
          const next = rowsRef.current.map((person) => ({ ...person }));
          setValue("people", next, { shouldDirty: true, shouldValidate: true });
          setSaved(null);
        },
      }),
    [setValue],
  );

  useGridDismiss(grid, tableRef, { parseRowId: Number });

  const onSubmit = (values: FormValues) => {
    setSaved(JSON.stringify(values, null, 2));
  };

  return (
    <ExampleFrame
      title="React Hook Form + Zod"
      description="RHF owns form values, Zod defines validation, and the grid owns only the active editing session. Commit synchronizes the grid row back into RHF."
      source="src/examples/react-hook-form-zod/react-hook-form-zod-example.tsx"
    >
      <form
        className="rhf-form"
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
      >
        <div ref={tableRef} className="table-wrap">
          <Grid
            grid={grid}
            as="table"
            rowCount={defaultValues.people.length + 1}
            columnCount={columns.length}
            aria-label="React Hook Form people"
            className="eco-grid"
          >
            <GridHeader as="thead">
              <GridHeaderRow as="tr" rowIndex={1}>
                <GridColumnHeader<PersonForm, number, string>
                  as="th"
                  columnId="name"
                  columnIndex={1}
                  scope="col"
                >
                  Name
                </GridColumnHeader>
                <GridColumnHeader<PersonForm, number, string>
                  as="th"
                  columnId="email"
                  columnIndex={2}
                  scope="col"
                >
                  Email
                </GridColumnHeader>
                <GridColumnHeader<PersonForm, number, string>
                  as="th"
                  columnId="role"
                  columnIndex={3}
                  scope="col"
                >
                  Role
                </GridColumnHeader>
              </GridHeaderRow>
            </GridHeader>
            <GridBody as="tbody">
              {rowsRef.current.map((row, rowIndex) => (
                <GridRow<PersonForm, number>
                  key={row.id}
                  as="tr"
                  rowId={row.id}
                  rowIndex={rowIndex + 2}
                >
                  {columns.map((column, columnIndex) => (
                    <GridCell<PersonForm, number, string>
                      key={String(column.id)}
                      as="td"
                      columnId={column.id}
                      columnIndex={columnIndex + 1}
                      data-column-id={String(column.id)}
                      data-row-id={row.id}
                      data-testid={`rhf-cell-${row.id}-${String(column.id)}`}
                      onDoubleClick={() => {
                        grid.beginEdit({ rowId: row.id, columnId: column.id });
                      }}
                    >
                      {({ value, editing }) =>
                        editing ? <GridEditor /> : <span>{String(value)}</span>
                      }
                    </GridCell>
                  ))}
                </GridRow>
              ))}
            </GridBody>
          </Grid>
        </div>

        <div className="rhf-actions">
          <button type="submit" className="eco-button" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Submit form"}
          </button>
          <span className="eco-hint">
            Edits write to RHF state; the grid session remains internal.
          </span>
        </div>

        {errors.people ? (
          <div className="rhf-errors" role="alert">
            <strong>Validation failed</strong>
            <ul>
              {Array.isArray(errors.people)
                ? errors.people.map((entry, rowIndex) => (
                    <li key={rowIndex}>
                      Row {rowIndex + 1}: {entry?.name?.message}
                      {entry?.email?.message ? ` · ${entry.email.message}` : ""}
                    </li>
                  ))
                : null}
            </ul>
          </div>
        ) : null}

        {saved ? (
          <pre className="rhf-saved" aria-live="polite">
            Submitted{`\n`}
            {saved}
          </pre>
        ) : null}
      </form>
    </ExampleFrame>
  );
}
