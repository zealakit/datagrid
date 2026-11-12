import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridCellRenderContext,
  DataGridColumnEditorProps,
  DataGridColumns,
  DataGridContextMenuAction,
  DataGridContextMenuConfig,
  DataGridEditingBehavior,
  DataGridFeatures,
} from "@zealakit/datagrid-react";
import {
  BooleanCell,
  EmptyCell,
  NumberCell,
  SkillsCell,
  StatusBadge,
} from "../components/cell-renderers";
import { ColumnResizeGuide } from "../components/column-resize-guide";
import { FullGridMenu } from "./components/full-grid-menu";
import { GridToolbar } from "./components/full-grid-toolbar";
import { MultiSelectEditor } from "./components/multi-select-editor";
import { PersistedErrorCell } from "./components/persisted-error-cell";
import { SelectEditor } from "./components/select-editor";
import { setCellError } from "./lib/cell-errors";
import {
  applyEmployeeChange,
  applyEmployeeChanges,
  DEPARTMENTS,
  EMPLOYEES,
  matchesEmployeeQuery,
  readSkills,
  ROLES,
  SKILLS,
  STATUSES,
} from "@mock-data/employees";
import type { Department, Employee, Role, Skill, Status } from "@mock-data/employees";

/**
 * Docs-only Prebuilt showcase modeled on the playground Prebuilt grid, without
 * Ant Design / MUI / shadcn editors. Built-in text/number/select/date/boolean
 * editors plus one app-owned multi-select for Skills.
 *
 * The Prebuilt layer now opts into double-click editing and explicit dismiss
 * policies; the header row and Name column stay sticky. The application still
 * owns data writes, custom editors, menu visuals, toolbar, and notifications.
 */

const features = {
  selection: "range",
  editing: true,
  clipboard: true,
  history: { limit: 50 },
  columnResizing: true,
  rowHeaders: true,
  rowResizing: true,
} as const satisfies DataGridFeatures;

const editingBehavior = {
  startOnDoubleClick: true,
  dismiss: {
    outsideClick: "commit",
    cellClick: "commit",
  },
} as const satisfies DataGridEditingBehavior;

function RoleSelectEditor(props: DataGridColumnEditorProps<Employee, Role | "">): ReactElement {
  return <SelectEditor {...props} options={ROLES} label="role" />;
}

function DepartmentSelectEditor(
  props: DataGridColumnEditorProps<Employee, Department | "">,
): ReactElement {
  return <SelectEditor {...props} options={DEPARTMENTS} label="department" />;
}

function StatusSelectEditor(props: DataGridColumnEditorProps<Employee, Status | "">): ReactElement {
  return <SelectEditor {...props} options={STATUSES} label="status" />;
}

function SkillsMultiSelectEditor(
  props: DataGridColumnEditorProps<Employee, readonly Skill[]>,
): ReactElement {
  return <MultiSelectEditor {...props} options={SKILLS} label="skills" />;
}

/**
 * Always allow Core commit (so outside/cell dismiss can outfocus) while keeping
 * the red error state on the cell via the app-owned error map.
 */
function persistColumnError(row: Employee, columnId: string, result: true | string): true {
  setCellError(row.id, columnId, result === true ? null : result);
  return true;
}

function withPersistedError<TValue>(
  columnId: string,
  render: (context: DataGridCellRenderContext<Employee, TValue>) => ReactNode,
): (context: DataGridCellRenderContext<Employee, TValue>) => ReactElement {
  return (context) => (
    <PersistedErrorCell rowId={context.row.id} columnId={columnId}>
      {render(context)}
    </PersistedErrorCell>
  );
}

const columns = [
  {
    id: "name",
    header: "Name",
    accessorKey: "name",
    type: "text",
    editable: true,
    width: 190,
    minWidth: 140,
    validate: ({ row, value }) =>
      persistColumnError(row, "name", String(value ?? "").trim() ? true : "Name is required"),
    cell: withPersistedError("name", ({ value }) =>
      value ? <span>{String(value)}</span> : <EmptyCell />,
    ),
  },
  {
    id: "age",
    header: "Age",
    accessorKey: "age",
    type: "number",
    editable: true,
    width: 96,
    minWidth: 80,
    validate: ({ row, value }) => {
      if (value == null) {
        return persistColumnError(row, "age", true);
      }
      const age = Number(value);
      return persistColumnError(
        row,
        "age",
        Number.isFinite(age) && age >= 16 && age <= 80 ? true : "Age must be 16–80",
      );
    },
    cell: withPersistedError("age", ({ value }) => <NumberCell value={value} />),
  },
  {
    id: "email",
    header: "Email",
    accessorKey: "email",
    type: "text",
    editable: true,
    width: 260,
    minWidth: 180,
    validate: ({ row, value }) =>
      persistColumnError(
        row,
        "email",
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim())
          ? true
          : "Enter a valid email",
      ),
    cell: withPersistedError("email", ({ value }) =>
      value ? <span>{String(value)}</span> : <EmptyCell />,
    ),
  },
  {
    id: "role",
    header: "Role",
    accessorKey: "role",
    type: "select",
    options: ROLES,
    editable: true,
    width: 180,
    minWidth: 140,
    editor: RoleSelectEditor,
    cell: withPersistedError("role", ({ value }) =>
      value ? <span className="demo-badge demo-badge--role">{String(value)}</span> : <EmptyCell />,
    ),
  },
  {
    id: "skills",
    header: "Skills",
    accessorKey: "skills",
    type: "custom",
    editable: true,
    width: 260,
    minWidth: 180,
    editor: SkillsMultiSelectEditor,
    validate: ({ row, value }) =>
      persistColumnError(
        row,
        "skills",
        readSkills(value).length > 0 ? true : "Pick at least one skill",
      ),
    clipboardCodec: {
      serialize: (value) => readSkills(value).join(", "),
      parse: (text) =>
        text
          .split(",")
          .map((entry) => entry.trim())
          .filter((entry): entry is Skill => (SKILLS as readonly string[]).includes(entry)),
    },
    cell: withPersistedError("skills", ({ value }) => <SkillsCell skills={readSkills(value)} />),
  },
  {
    id: "department",
    header: "Department",
    accessorKey: "department",
    type: "select",
    options: DEPARTMENTS,
    editable: true,
    width: 190,
    minWidth: 150,
    editor: DepartmentSelectEditor,
    cell: withPersistedError("department", ({ value }) =>
      value ? (
        <span className="demo-badge demo-badge--neutral">{String(value)}</span>
      ) : (
        <EmptyCell />
      ),
    ),
  },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: STATUSES,
    editable: true,
    width: 140,
    minWidth: 110,
    editor: StatusSelectEditor,
    cell: withPersistedError("status", ({ value }) =>
      value ? <StatusBadge status={String(value)} /> : <EmptyCell />,
    ),
  },
  {
    id: "joinDate",
    header: "Join date",
    accessorKey: "joinDate",
    type: "date",
    editable: true,
    width: 150,
    minWidth: 120,
    cell: withPersistedError("joinDate", ({ value }) =>
      value ? <span className="demo-num">{String(value)}</span> : <EmptyCell />,
    ),
  },
  {
    id: "salary",
    header: "Salary",
    accessorKey: "salary",
    type: "number",
    editable: true,
    width: 130,
    minWidth: 100,
    formatValue: (value) => (value == null ? "—" : `$${Number(value).toLocaleString("en-US")}`),
    cell: withPersistedError("salary", ({ value, column, row }) => (
      <span className="data-grid-simple__cell-content">
        {column.formatValue
          ? column.formatValue(value, row)
          : value == null
            ? ""
            : String(value)}
      </span>
    )),
  },
  {
    id: "active",
    header: "Active",
    accessorKey: "active",
    type: "boolean",
    editable: true,
    width: 120,
    minWidth: 100,
    cell: withPersistedError("active", ({ value }) => <BooleanCell value={value === true} />),
  },
] satisfies DataGridColumns<Employee>;

export function FullFeaturedGrid() {
  const [rows, setRows] = useState<readonly Employee[]>(EMPLOYEES);
  const [query, setQuery] = useState("");
  const [grid, setGrid] = useState<DataGridInstance<Employee, number, string> | null>(null);
  const [menuStatus, setMenuStatus] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleGridReady = useCallback((instance: DataGridInstance<Employee, number, string>) => {
    setGrid(instance);
  }, []);

  useEffect(() => {
    if (!menuStatus) {
      return;
    }

    const timer = window.setTimeout(() => setMenuStatus(null), 2600);

    return () => window.clearTimeout(timer);
  }, [menuStatus]);

  const contextMenuActions = useMemo<
    readonly DataGridContextMenuAction<Employee, number, string>[]
  >(
    () => [
      {
        id: "edit-cell",
        label: "Edit cell",
        group: "edit",
        order: 90,
        shortcut: "F2",
        onSelect: ({ grid: instance, state }) => {
          instance.beginEdit(state.cell);
        },
      },
    ],
    [],
  );
  const contextMenuConfig = useMemo<DataGridContextMenuConfig<Employee, number, string>>(
    () => ({
      label: "Cell actions",
      actions: contextMenuActions,
      render: (props) => <FullGridMenu {...props} />,
      onResult: (result) => {
        if (result.status === "success") {
          setMenuStatus("Menu action completed.");
        } else if (result.status === "failed") {
          setMenuStatus("Menu action failed.");
        }
      },
    }),
    [contextMenuActions],
  );

  const visibleRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return normalized ? rows.filter((row) => matchesEmployeeQuery(row, normalized)) : rows;
  }, [query, rows]);

  const applyCellChange = (change: DataGridCellChange<Employee, number, string>) => {
    setRows((current) => applyEmployeeChange(current, change));
  };

  const applyCellChanges = (changes: readonly DataGridCellChange<Employee, number, string>[]) => {
    setRows((current) => applyEmployeeChanges(current, changes));
  };

  return (
    <div className="demo-stack">
      {grid ? (
        <GridToolbar
          grid={grid}
          query={query}
          onQueryChange={setQuery}
          visibleCount={visibleRows.length}
          totalCount={rows.length}
        />
      ) : (
        <p className="demo-status">Preparing grid tools…</p>
      )}
      <div className="full-grid-scroll uc-resize-scroll" ref={scrollRef}>
        <DataGrid
          className="demo-grid full-grid"
          rows={visibleRows}
          columns={columns}
          getRowId={(row) => row.id}
          defaultActiveCell="first"
          features={features}
          frozenLayout={{ frozenColumns: ["name"] }}
          editingBehavior={editingBehavior}
          contextMenu={contextMenuConfig}
          onCellChange={applyCellChange}
          onCellsChange={applyCellChanges}
          onGridReady={handleGridReady}
          aria-label="Employees"
          emptyState={<div className="demo-status">No employees match “{query.trim()}”.</div>}
        />
        <ColumnResizeGuide grid={grid} containerRef={scrollRef} />
      </div>
      {menuStatus ? (
        <p className="full-grid-menu-status" role="status">
          {menuStatus}
        </p>
      ) : null}
    </div>
  );
}
