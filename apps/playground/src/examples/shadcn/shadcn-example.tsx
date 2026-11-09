import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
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
} from "@zealamic/data-grid-react";
import type { DataGridColumn, DataGridEditorProps } from "@zealamic/data-grid-react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

function stopGridKeys(event: React.KeyboardEvent): void {
  if (event.key !== "Tab") {
    event.stopPropagation();
  }
}
const teams = ["Core", "Platform", "Growth"];

function TextEditor(props: DataGridEditorProps<Member, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div
      className="w-full"
      onKeyDown={(event) => {
        stopGridKeys(event);
        if (event.key === "Enter") {
          event.preventDefault();
          void commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      <Input
        {...a11y.editorProps}
        ref={inputRef}
        aria-label="Edit shadcn name"
        value={String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
      />
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="mt-1 text-xs text-red-600">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}

function SelectEditor(props: DataGridEditorProps<Member, number, string>): ReactElement {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(triggerRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div
      className="w-full"
      onKeyDown={(event) => {
        stopGridKeys(event);
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      <Select
        value={String(value ?? "")}
        onValueChange={(next) => {
          setValue(next);
          void commit();
        }}
      >
        <SelectTrigger ref={triggerRef} aria-label="Edit shadcn role">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {roles.map((role) => (
            <SelectItem key={role} value={role}>
              {role}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="mt-1 text-xs text-red-600">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}

function PopoverEditor(props: DataGridEditorProps<Member, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(true);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    if (open) {
      registerFocusTarget(inputRef.current);
    }
    return () => registerFocusTarget(null);
  }, [open, registerFocusTarget]);

  return (
    <div className="w-full" onKeyDown={stopGridKeys}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div className="h-9 rounded-md border border-slate-300 dark:border-slate-700" />
        </PopoverAnchor>
        <PopoverContent
          className="w-56"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <label className="mb-2 block text-xs font-medium" htmlFor="shadcn-team">
            Choose a team
          </label>
          <Input
            id="shadcn-team"
            ref={inputRef}
            aria-label="Edit shadcn team"
            value={String(value ?? "")}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              stopGridKeys(event);
              if (event.key === "Enter") {
                event.preventDefault();
                void commit();
                setOpen(false);
              } else if (event.key === "Escape") {
                event.preventDefault();
                cancel();
              }
            }}
          />
          <div className="mt-2 flex flex-wrap gap-1">
            {teams.map((team) => (
              <button
                key={team}
                type="button"
                className="rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700"
                onClick={() => {
                  setValue(team);
                  void commit();
                  setOpen(false);
                }}
              >
                {team}
              </button>
            ))}
          </div>
          {error && a11y.errorProps ? (
            <p {...a11y.errorProps} className="mt-1 text-xs text-red-600">
              {String(error.cause)}
            </p>
          ) : null}
        </PopoverContent>
      </Popover>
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
    <div
      className="w-full"
      onKeyDown={(event) => {
        stopGridKeys(event);
        if (event.key === "Enter") {
          event.preventDefault();
          void commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      <Input
        {...a11y.editorProps}
        ref={inputRef}
        type="number"
        min={1}
        aria-label="Edit shadcn quantity"
        value={typeof value === "number" ? value : Number(value ?? 0)}
        onChange={(event) => setValue(event.target.valueAsNumber)}
      />
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="mt-1 text-xs text-red-600">
          {String(error.cause)}
        </p>
      ) : null}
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
    <div
      className="w-full"
      onKeyDown={(event) => {
        stopGridKeys(event);
        if (event.key === "Enter") {
          event.preventDefault();
          void commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      <Input
        {...a11y.editorProps}
        ref={inputRef}
        type="date"
        aria-label="Edit shadcn due date"
        value={String(value ?? "")}
        onChange={(event) => {
          setValue(event.target.value);
          void commit();
        }}
      />
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="mt-1 text-xs text-red-600">
          {String(error.cause)}
        </p>
      ) : null}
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
  { id: "team", getValue: (row) => row.team, component: PopoverEditor },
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

export function ShadcnExample() {
  const tableRef = useRef<HTMLDivElement>(null);
  useGridDismiss(grid, tableRef, { parseRowId: Number });

  return (
    <ExampleFrame
      title="shadcn/ui"
      description="Source-owned shadcn-style primitives in the app: Input, Radix Select, and a portal Popover editor. No UI components are shipped by the library."
      source="src/examples/shadcn/shadcn-example.tsx"
    >
      <div ref={tableRef} className="table-wrap">
        <Grid
          grid={grid}
          as="table"
          rowCount={rows.length + 1}
          columnCount={columns.length}
          aria-label="shadcn example people"
          className="eco-grid shadcn-grid"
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
              <GridRow<Member, number> key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
                {columns.map((column, columnIndex) => (
                  <GridCell<Member, number, string>
                    key={String(column.id)}
                    as="td"
                    columnId={column.id}
                    columnIndex={columnIndex + 1}
                    data-column-id={String(column.id)}
                    data-row-id={row.id}
                    data-testid={`shadcn-cell-${row.id}-${String(column.id)}`}
                    onDoubleClick={() => {
                      grid.beginEdit({ rowId: row.id, columnId: column.id });
                    }}
                  >
                    {({ value, editing }) =>
                      editing ? (
                        <div className="shadcn-editor-overlay">
                          <GridEditor />
                        </div>
                      ) : (
                        <span>{String(value)}</span>
                      )
                    }
                  </GridCell>
                ))}
              </GridRow>
            ))}
          </GridBody>
        </Grid>
      </div>
      <p className="eco-hint">
        Editors are app components. The library owns the editing session, validation, focus, and
        keyboard bridge; shadcn owns the visual primitives.
      </p>
    </ExampleFrame>
  );
}
