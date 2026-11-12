import { useRef } from "react";
import type { CSSProperties } from "react";
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridColumnResizeHandle,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
  GridRowResizeHandle,
  createDataGrid,
  useDataGridColumnSize,
  useDataGridEditInteraction,
  useDataGridRowSize,
} from "@zealakit/datagrid-react";
import type { DataGridColumn, DataGridEditingBehavior } from "@zealakit/datagrid-react";
import { ColumnResizeGuide } from "../components/column-resize-guide";
import { ShadcnCellEditor } from "./components/shadcn-cell-editor";
import { EMPLOYEES } from "@mock-data/employees";
import type { Employee } from "@mock-data/employees";
import { setCellError, useCellError } from "./lib/cell-errors";
import { validateEmployeeField } from "./lib/field-schema";
import { cn } from "./lib/utils";

/**
 * Customization demo: Base Components + shadcn-style Base UI Input/Select,
 * Tailwind v4 tokens, and React Hook Form + Zod validation.
 */

const editingBehavior = {
  startOnDoubleClick: true,
  dismiss: {
    outsideClick: "commit",
    cellClick: "commit",
  },
} as const satisfies DataGridEditingBehavior;

const columnResizeHandleStyle: CSSProperties = {
  position: "absolute",
  insetBlock: 0,
  insetInlineEnd: 0,
  width: 6,
  cursor: "col-resize",
  touchAction: "none",
};

const rowResizeHandleStyle: CSSProperties = {
  position: "absolute",
  insetInline: 0,
  bottom: 0,
  height: 6,
  cursor: "row-resize",
  touchAction: "none",
};

/** Isolated copies so this demo can mutate rows without touching other examples. */
const members: Employee[] = EMPLOYEES.map((employee) => ({
  ...employee,
  skills: [...employee.skills],
}));

const columns: readonly DataGridColumn<Employee, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: ShadcnCellEditor, minWidth: 120 },
  { id: "email", getValue: (row) => row.email, component: ShadcnCellEditor, minWidth: 160 },
  { id: "role", getValue: (row) => row.role, component: ShadcnCellEditor, minWidth: 120 },
  { id: "status", getValue: (row) => row.status, minWidth: 100 },
];

const columnWidths = new Map<string, number>([
  ["name", 200],
  ["email", 240],
  ["role", 160],
  ["status", 120],
]);

const grid = createDataGrid<Employee, number, string>({
  rows: members,
  columns,
  getRowId: (row) => row.id,
  sizing: {
    defaultColumnWidth: 160,
    defaultRowHeight: 40,
    columnWidths,
  },
  isCellEditable: (cell) =>
    cell.columnId === "name" || cell.columnId === "email" || cell.columnId === "role",
  /**
   * Always allow Core to finish the commit so outside/cell dismiss can outfocus.
   * Invalid values are still written (draft-like) and the red error state is kept
   * on the cell via the app-owned error map.
   */
  validateEdit: (context) => {
    const columnId = String(context.column.id);
    const result = validateEmployeeField(columnId, context.value);
    setCellError(context.cell.rowId, columnId, result.valid ? null : result.error);
    return { valid: true };
  },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
  commitCellChanges: (changes) => {
    for (const change of changes) {
      (change.row as unknown as Record<string, unknown>)[String(change.column.id)] =
        change.value === null ? "" : change.value;
    }
  },
});

grid.selectCell({ rowId: members[0]?.id ?? 1, columnId: "name" });

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function renderCell(member: Employee, columnId: string, value: unknown) {
  if (columnId === "name") {
    return (
      <span className="flex min-w-0 items-center gap-2">
        <span
          className="bg-primary/15 text-primary inline-grid size-6 shrink-0 place-items-center rounded-full text-[0.62rem] font-bold"
          aria-hidden="true"
        >
          {initials(member.name)}
        </span>
        <span className="truncate font-semibold">{String(value)}</span>
      </span>
    );
  }

  if (columnId === "email") {
    return <span className="text-muted-foreground truncate text-[0.78rem]">{String(value)}</span>;
  }

  if (columnId === "role") {
    return (
      <span className="bg-primary/15 text-primary inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[0.68rem] font-semibold">
        {String(value)}
      </span>
    );
  }

  const status = String(value);
  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 text-[0.76rem]",
        status === "Active" && "text-emerald-700 dark:text-emerald-400",
        status === "On leave" && "text-amber-700 dark:text-amber-400",
        status === "Contract" && "text-sky-700 dark:text-sky-400",
        status === "Probation" && "text-muted-foreground",
      )}
    >
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          status === "Active" && "bg-emerald-500",
          status === "On leave" && "bg-amber-500",
          status === "Contract" && "bg-sky-500",
          status === "Probation" && "bg-muted-foreground",
        )}
        aria-hidden="true"
      />
      <span className="truncate">{status}</span>
    </span>
  );
}

function ColumnWidth({ columnId }: { readonly columnId: string }) {
  const { width } = useDataGridColumnSize(grid, columnId);
  return <col style={{ width }} />;
}

function MemberCell({
  member,
  column,
  columnIndex,
  height,
}: {
  readonly member: Employee;
  readonly column: (typeof columns)[number];
  readonly columnIndex: number;
  readonly height: number;
}) {
  const columnId = String(column.id);
  const cellError = useCellError(member.id, columnId);
  const hasError = Boolean(cellError);

  return (
    <GridCell
      as="td"
      columnId={column.id}
      columnIndex={columnIndex + 1}
      data-invalid={hasError ? "" : undefined}
      className={cn(
        "border-border relative overflow-hidden border-b px-3 py-0 align-middle outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        "data-[selected=true]:bg-accent aria-selected:bg-accent",
        "has-[[data-datagrid-editor][data-invalid]]:bg-destructive/10",
        "has-[[data-datagrid-editor][data-invalid]]:shadow-[inset_0_0_0_1px_var(--color-destructive)]",
        "data-[selected=true]:has-[[data-datagrid-editor][data-invalid]]:bg-destructive/10",
        "aria-selected:has-[[data-datagrid-editor][data-invalid]]:bg-destructive/10",
        hasError &&
          "bg-destructive/10 shadow-[inset_0_0_0_1px_var(--color-destructive)] data-[selected=true]:bg-destructive/10 aria-selected:bg-destructive/10",
      )}
      style={{ height }}
    >
      {({ value, editing }) => (
        <>
          {editing ? (
            <GridEditor />
          ) : (
            <div className="flex h-full min-h-0 min-w-0 flex-col justify-center gap-0.5 overflow-hidden py-0.5">
              <div className="min-w-0 truncate">{renderCell(member, columnId, value)}</div>
              {cellError ? (
                <span className="text-destructive min-h-0 truncate text-[0.68rem] leading-none" role="alert">
                  {cellError}
                </span>
              ) : null}
            </div>
          )}
          <GridColumnResizeHandle
            columnId={column.id}
            className="uc-column-resize-handle"
            aria-hidden="true"
            style={columnResizeHandleStyle}
          />
          <GridRowResizeHandle
            className="uc-row-resize-handle"
            aria-hidden="true"
            style={rowResizeHandleStyle}
          />
        </>
      )}
    </GridCell>
  );
}

function MemberRow({
  member,
  rowIndex,
}: {
  readonly member: Employee;
  readonly rowIndex: number;
}) {
  const { height } = useDataGridRowSize(grid, member.id);

  return (
    <GridRow
      as="tr"
      rowId={member.id}
      rowIndex={rowIndex}
      className="hover:bg-muted/40 [&:last-child>td]:border-b-0"
      style={{ height }}
    >
      {columns.map((column, columnIndex) => (
        <MemberCell
          key={column.id}
          member={member}
          column={column}
          columnIndex={columnIndex}
          height={height}
        />
      ))}
    </GridRow>
  );
}

export function ShadcnHookFormZodGrid() {
  const { onDoubleClick } = useDataGridEditInteraction(grid, editingBehavior);
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <div className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-xs">
      <div className="border-border flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-3">
        <div>
          <p className="text-sm font-semibold tracking-tight">Team members</p>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Custom Base Components with shadcn Input/Select (Base UI), Tailwind v4, Hook Form, and
            Zod. Drag a cell’s right edge to resize columns, or its bottom edge to resize rows.
          </p>
        </div>
        <span className="border-border bg-muted text-muted-foreground inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.68rem] font-semibold">
          {members.length} members
        </span>
      </div>
      <div className="uc-resize-scroll overflow-auto" ref={scrollRef}>
        <Grid
          instance={grid}
          as="table"
          className="w-max min-w-full table-fixed border-separate border-spacing-0 text-[0.82rem]"
          rowCount={members.length + 1}
          columnCount={columns.length}
          aria-label="Team members"
          onDoubleClick={onDoubleClick}
        >
          <colgroup>
            {columns.map((column) => (
              <ColumnWidth key={column.id} columnId={column.id} />
            ))}
          </colgroup>
          <GridHeader as="thead">
            <GridHeaderRow as="tr" rowIndex={1}>
              {columns.map((column, index) => (
                <GridColumnHeader
                  key={column.id}
                  as="th"
                  columnId={column.id}
                  columnIndex={index + 1}
                  scope="col"
                  className="bg-muted/60 text-muted-foreground border-border relative border-b px-3 py-2 text-left text-[0.68rem] font-semibold tracking-wide uppercase outline-none focus:outline-none focus-visible:outline-none"
                >
                  {({ width }) => (
                    <>
                      <span className="pr-2">
                        {String(column.id).charAt(0).toUpperCase() + String(column.id).slice(1)}
                      </span>
                      <GridColumnResizeHandle
                        aria-label={`Resize ${String(column.id)} column`}
                        className="uc-column-resize-handle absolute inset-y-0 right-0 w-1.5 touch-none"
                        style={{
                          position: "absolute",
                          insetBlock: 0,
                          insetInlineEnd: 0,
                          width: 6,
                          cursor: "col-resize",
                          touchAction: "none",
                        }}
                        title={`Width ${width}px — drag to resize`}
                      />
                    </>
                  )}
                </GridColumnHeader>
              ))}
            </GridHeaderRow>
          </GridHeader>
          <GridBody as="tbody">
            {members.map((member, rowIndex) => (
              <MemberRow key={member.id} member={member} rowIndex={rowIndex + 2} />
            ))}
          </GridBody>
        </Grid>
        <ColumnResizeGuide grid={grid} containerRef={scrollRef} />
      </div>
    </div>
  );
}
