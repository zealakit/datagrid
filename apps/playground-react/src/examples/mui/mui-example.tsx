import { useEffect, useMemo, useRef } from "react";
import type { ReactElement } from "react";
import {
  Autocomplete,
  createTheme,
  MenuItem,
  Select,
  TextField,
  ThemeProvider,
  useMediaQuery,
} from "@mui/material";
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
import type { DataGridColumn, DataGridEditorProps } from "@zealakit/data-grid-react";
import { ExampleFrame } from "../shared/example-frame";
import { useGridDismiss } from "../shared/use-grid-dismiss";

type Member = {
  id: number;
  name: string;
  role: string;
  team: string;
  quantity: number;
  dueDate: string;
};
const roles = ["Engineer", "Designer", "Admiral"];
const teams = ["Core", "Platform", "Growth"];

function stopGridKeys(event: React.KeyboardEvent): void {
  if (event.key !== "Tab") {
    event.stopPropagation();
  }
}

function TextEditor(props: DataGridEditorProps<Member, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, error, setValue, commit, cancel, registerFocusTarget, a11y } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div onKeyDown={stopGridKeys}>
      <TextField
        inputRef={inputRef}
        slotProps={{ htmlInput: { "aria-label": "Edit MUI name" } }}
        size="small"
        value={String(value ?? "")}
        error={Boolean(error)}
        helperText={error ? String(error.cause) : undefined}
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
      {error && a11y.errorProps ? <span {...a11y.errorProps} hidden /> : null}
    </div>
  );
}

function SelectEditor(props: DataGridEditorProps<Member, number, string>): ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(wrapperRef.current?.querySelector("[role=combobox]") ?? null);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div
      ref={wrapperRef}
      onKeyDown={(event) => {
        stopGridKeys(event);
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      <Select
        size="small"
        inputProps={{ "aria-label": "Edit MUI role" }}
        value={String(value ?? "")}
        onChange={(event) => {
          setValue(event.target.value);
          void commit();
        }}
      >
        {roles.map((role) => (
          <MenuItem key={role} value={role}>
            {role}
          </MenuItem>
        ))}
      </Select>
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="eco-editor-error">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}

function AutoCompleteEditor(props: DataGridEditorProps<Member, number, string>): ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(wrapperRef.current?.querySelector("input") ?? null);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div
      ref={wrapperRef}
      onKeyDown={(event) => {
        stopGridKeys(event);
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      <Autocomplete
        size="small"
        options={teams}
        value={String(value ?? "")}
        onChange={(_, next) => {
          setValue(next ?? "");
          void commit();
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            slotProps={{
              ...params.slotProps,
              htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Edit MUI team" },
            }}
          />
        )}
      />
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="eco-editor-error">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}

function NumberEditor(props: DataGridEditorProps<Member, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div onKeyDown={stopGridKeys}>
      <TextField
        inputRef={inputRef}
        slotProps={{ htmlInput: { "aria-label": "Edit MUI quantity" } }}
        size="small"
        type="number"
        value={typeof value === "number" ? value : Number(value ?? 0)}
        error={Boolean(error)}
        helperText={error ? String(error.cause) : undefined}
        onChange={(event) => setValue(Number(event.target.value))}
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
      {error && a11y.errorProps ? <span {...a11y.errorProps} hidden /> : null}
    </div>
  );
}

function DateEditor(props: DataGridEditorProps<Member, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div onKeyDown={stopGridKeys}>
      <TextField
        inputRef={inputRef}
        slotProps={{ htmlInput: { "aria-label": "Edit MUI due date" } }}
        size="small"
        type="date"
        value={String(value ?? "")}
        error={Boolean(error)}
        helperText={error ? String(error.cause) : undefined}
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
      />
      {error && a11y.errorProps ? <span {...a11y.errorProps} hidden /> : null}
    </div>
  );
}

const rows: Member[] = [
  { id: 1, name: "Ada", role: "Engineer", team: "Core", quantity: 4, dueDate: "2026-12-01" },
  { id: 2, name: "Grace", role: "Admiral", team: "Platform", quantity: 2, dueDate: "2026-12-03" },
  { id: 3, name: "Linus", role: "Engineer", team: "Growth", quantity: 6, dueDate: "2026-12-05" },
];

const columns: readonly DataGridColumn<Member, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: TextEditor },
  { id: "role", getValue: (row) => row.role, component: SelectEditor },
  { id: "team", getValue: (row) => row.team, component: AutoCompleteEditor },
  { id: "quantity", getValue: (row) => row.quantity, component: NumberEditor },
  { id: "dueDate", getValue: (row) => row.dueDate, component: DateEditor },
];

const grid = createDataGrid<Member, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit: (context) => {
    if (
      context.column.id === "quantity" &&
      (typeof context.value !== "number" || context.value <= 0)
    ) {
      return { valid: false, error: "Quantity must be greater than zero" };
    }

    if (context.column.id === "dueDate" && !String(context.value ?? "").trim()) {
      return { valid: false, error: "Due date is required" };
    }

    return String(context.value ?? "").trim()
      ? { valid: true }
      : { valid: false, error: "Required" };
  },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
});

grid.selectCell({ rowId: 1, columnId: "name" });

export function MuiExample() {
  const tableRef = useRef<HTMLDivElement>(null);
  const prefersDark = useMediaQuery("(prefers-color-scheme: dark)");
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: prefersDark ? "dark" : "light",
        },
      }),
    [prefersDark],
  );
  useGridDismiss(grid, tableRef, { parseRowId: Number });

  return (
    <ThemeProvider theme={theme}>
      <ExampleFrame
        title="Material UI"
        description="TextField, Select, and Autocomplete editors built by the app. MUI owns portaled menu/list behavior; the grid owns the editing session and focus registration."
        source="src/examples/mui/mui-example.tsx"
      >
        <div ref={tableRef} className="table-wrap">
          <Grid
            grid={grid}
            as="table"
            rowCount={rows.length + 1}
            columnCount={columns.length}
            aria-label="MUI example people"
            className="eco-grid"
          >
            <GridHeader as="thead">
              <GridHeaderRow as="tr" rowIndex={1}>
                <GridColumnHeader<Member, number, string>
                  as="th"
                  columnId="name"
                  columnIndex={1}
                  scope="col"
                >
                  Name
                </GridColumnHeader>
                <GridColumnHeader<Member, number, string>
                  as="th"
                  columnId="role"
                  columnIndex={2}
                  scope="col"
                >
                  Role
                </GridColumnHeader>
                <GridColumnHeader<Member, number, string>
                  as="th"
                  columnId="team"
                  columnIndex={3}
                  scope="col"
                >
                  Team
                </GridColumnHeader>
                <GridColumnHeader<Member, number, string>
                  as="th"
                  columnId="quantity"
                  columnIndex={4}
                  scope="col"
                >
                  Quantity
                </GridColumnHeader>
                <GridColumnHeader<Member, number, string>
                  as="th"
                  columnId="dueDate"
                  columnIndex={5}
                  scope="col"
                >
                  Due date
                </GridColumnHeader>
              </GridHeaderRow>
            </GridHeader>
            <GridBody as="tbody">
              {rows.map((row, rowIndex) => (
                <GridRow<Member, number>
                  key={row.id}
                  as="tr"
                  rowId={row.id}
                  rowIndex={rowIndex + 2}
                >
                  {columns.map((column, index) => (
                    <GridCell<Member, number, string>
                      key={String(column.id)}
                      as="td"
                      columnId={column.id}
                      columnIndex={index + 1}
                      data-column-id={String(column.id)}
                      data-row-id={row.id}
                      data-testid={`mui-cell-${row.id}-${String(column.id)}`}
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
        <p className="eco-hint">
          Autocomplete and Select keep their own keyboard behavior while open; editor key events do
          not reach the grid bridge.
        </p>
      </ExampleFrame>
    </ThemeProvider>
  );
}
