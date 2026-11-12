import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactElement,
} from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumnEditorProps,
  DataGridColumns,
  DataGridFeatures,
} from "@zealakit/datagrid-react";
import {
  BooleanCell,
  EmptyCell,
  NumberCell,
  SkillsCell,
  StatusBadge,
} from "../components/cell-renderers";
import { GridToolbar } from "./components/full-grid-toolbar";
import { GridContextMenu } from "./components/grid-context-menu";
import type { ContextMenuHandler } from "./components/grid-context-menu";
import { MultiSelectEditor } from "./components/multi-select-editor";
import { SelectEditor } from "./components/select-editor";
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
} from "../../../mock-data/employees";
import type { Department, Employee, Role, Skill, Status } from "../../../mock-data/employees";

/**
 * Docs-only Prebuilt showcase modeled on the playground Prebuilt grid, without
 * Ant Design / MUI / shadcn editors. Built-in text/number/select/date/boolean
 * editors plus one app-owned multi-select for Skills.
 *
 * The package does not commit on blur. This demo opts into an explicit dismiss
 * policy: click outside the edited cell to commit (Escape still cancels). The
 * header row and the Name column stay sticky, and a right-click opens an
 * app-owned menu built on `useDataGridContextMenu`.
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

const editGridRef: {
  current: DataGridInstance<Employee, number, string> | null;
} = { current: null };

function beginEditOnDoubleClick(
  rowId: number,
  columnId: string,
  event: ReactMouseEvent<HTMLElement>,
): void {
  const instance = editGridRef.current;

  if (!instance || instance.getState().editing !== null) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  const cell = { rowId, columnId };

  try {
    instance.selectCell(cell);
  } catch {
    return;
  }

  instance.beginEdit(cell);
}

function editCellProps(columnId: string) {
  return ({
    row,
    editing,
    editable,
  }: {
    readonly row: Employee;
    readonly editing: boolean;
    readonly editable: boolean;
  }) => ({
    onDoubleClick: (event: ReactMouseEvent<HTMLElement>) => {
      if (editing || !editable) {
        return;
      }

      beginEditOnDoubleClick(row.id, columnId, event);
    },
  });
}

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

const columns = [
  {
    id: "name",
    header: "Name",
    accessorKey: "name",
    type: "text",
    editable: true,
    width: 190,
    minWidth: 140,
    cellProps: editCellProps("name"),
    validate: ({ value }) => (String(value ?? "").trim() ? true : "Name is required"),
  },
  {
    id: "age",
    header: "Age",
    accessorKey: "age",
    type: "number",
    editable: true,
    width: 96,
    minWidth: 80,
    cellProps: editCellProps("age"),
    validate: ({ value }) => {
      if (value == null) {
        return true;
      }
      const age = Number(value);
      return Number.isFinite(age) && age >= 16 && age <= 80 ? true : "Age must be 16–80";
    },
    cell: ({ value }) => <NumberCell value={value} />,
  },
  {
    id: "email",
    header: "Email",
    accessorKey: "email",
    type: "text",
    editable: true,
    width: 260,
    minWidth: 180,
    cellProps: editCellProps("email"),
    validate: ({ value }) =>
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim()) ? true : "Enter a valid email",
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
    cellProps: editCellProps("role"),
    cell: ({ value }) =>
      value ? <span className="demo-badge demo-badge--role">{String(value)}</span> : <EmptyCell />,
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
    cellProps: editCellProps("skills"),
    validate: ({ value }) => (readSkills(value).length > 0 ? true : "Pick at least one skill"),
    clipboardCodec: {
      serialize: (value) => readSkills(value).join(", "),
      parse: (text) =>
        text
          .split(",")
          .map((entry) => entry.trim())
          .filter((entry): entry is Skill => (SKILLS as readonly string[]).includes(entry)),
    },
    cell: ({ value }) => <SkillsCell skills={readSkills(value)} />,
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
    cellProps: editCellProps("department"),
    cell: ({ value }) =>
      value ? (
        <span className="demo-badge demo-badge--neutral">{String(value)}</span>
      ) : (
        <EmptyCell />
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
    cellProps: editCellProps("status"),
    cell: ({ value }) => (value ? <StatusBadge status={String(value)} /> : <EmptyCell />),
  },
  {
    id: "joinDate",
    header: "Join date",
    accessorKey: "joinDate",
    type: "date",
    editable: true,
    width: 150,
    minWidth: 120,
    cellProps: editCellProps("joinDate"),
    cell: ({ value }) =>
      value ? <span className="demo-num">{String(value)}</span> : <EmptyCell />,
  },
  {
    id: "salary",
    header: "Salary",
    accessorKey: "salary",
    type: "number",
    editable: true,
    width: 130,
    minWidth: 100,
    cellProps: editCellProps("salary"),
    formatValue: (value) => (value == null ? "—" : `$${Number(value).toLocaleString("en-US")}`),
  },
  {
    id: "active",
    header: "Active",
    accessorKey: "active",
    type: "boolean",
    editable: true,
    width: 120,
    minWidth: 100,
    cellProps: editCellProps("active"),
    cell: ({ value }) => <BooleanCell value={value === true} />,
  },
] satisfies DataGridColumns<Employee>;

function useEditDismiss(grid: DataGridInstance<Employee, number, string> | null): void {
  useEffect(() => {
    if (!grid) {
      return;
    }

    const handlePointerDown = (event: PointerEvent): void => {
      if (!(event.target instanceof Element)) {
        return;
      }

      const editing = grid.getState().editing;

      if (!editing) {
        return;
      }

      // Keep the in-cell editor and portaled multi-select dropdown interactive.
      if (
        event.target.closest(
          "[data-demo-multiselect-popover], .demo-multiselect, .demo-editor, .data-grid-simple__editor",
        )
      ) {
        return;
      }

      const targetCell = event.target.closest<HTMLElement>("[data-data-grid-cell]");

      if (!targetCell) {
        void grid.commitEdit(editing.id);
        return;
      }

      const rowId = Number(targetCell.dataset.rowId);
      const columnId = targetCell.dataset.columnId;

      if (!Number.isFinite(rowId) || !columnId) {
        return;
      }

      if (rowId === editing.cell.rowId && columnId === editing.cell.columnId) {
        return;
      }

      event.preventDefault();

      void grid.commitEdit(editing.id).then((result) => {
        if (result.status === "committed" || result.status === "unchanged") {
          grid.selectCell({ rowId, columnId });
          window.setTimeout(() => targetCell.focus(), 0);
        }
      });
    };

    document.addEventListener("pointerdown", handlePointerDown, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [grid]);
}

export function FullFeaturedGrid() {
  const [rows, setRows] = useState<readonly Employee[]>(EMPLOYEES);
  const [query, setQuery] = useState("");
  const [grid, setGrid] = useState<DataGridInstance<Employee, number, string> | null>(null);

  const contextMenuHandlerRef = useRef<ContextMenuHandler | null>(null);
  const handleContextMenu = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    contextMenuHandlerRef.current?.(event);
  }, []);
  const handleGridKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) {
      return;
    }

    const active = document.activeElement;

    if (!(active instanceof HTMLElement) || !active.matches("[data-data-grid-cell]")) {
      return;
    }

    event.preventDefault();
    active.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: 0,
        clientY: 0,
        button: 2,
      }),
    );
  }, []);

  const handleGridReady = useCallback((instance: DataGridInstance<Employee, number, string>) => {
    editGridRef.current = instance;
    setGrid(instance);
  }, []);

  useEditDismiss(grid);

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
      <div
        className="full-grid-scroll"
        onContextMenu={handleContextMenu}
        onKeyDown={handleGridKeyDown}
      >
        <DataGrid
          className="demo-grid full-grid"
          rows={visibleRows}
          columns={columns}
          getRowId={(row) => row.id}
          defaultActiveCell="first"
          features={features}
          onCellChange={applyCellChange}
          onCellsChange={applyCellChanges}
          onGridReady={handleGridReady}
          aria-label="Employees"
          emptyState={<div className="demo-status">No employees match “{query.trim()}”.</div>}
        />
      </div>
      {grid ? <GridContextMenu grid={grid} handlerRef={contextMenuHandlerRef} /> : null}
    </div>
  );
}
