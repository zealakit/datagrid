import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type {
  DataGridCellChange,
  DataGridColumnEditorProps,
  DataGridColumns,
} from "@zealakit/datagrid-react";

type Member = {
  id: number;
  name: string;
  email: string;
  age: number;
  team: "Platform" | "Design" | "Growth";
  joined: string;
  active: boolean;
};

const MEMBERS: readonly Member[] = [
  {
    id: 1,
    name: "Ada Lovelace",
    email: "ada@example.com",
    age: 36,
    team: "Platform",
    joined: "2024-01-15",
    active: true,
  },
  {
    id: 2,
    name: "Grace Hopper",
    email: "grace@example.com",
    age: 44,
    team: "Design",
    joined: "2023-06-01",
    active: true,
  },
  {
    id: 3,
    name: "Linus Torvalds",
    email: "linus@example.com",
    age: 52,
    team: "Platform",
    joined: "2022-11-20",
    active: false,
  },
  {
    id: 4,
    name: "Margaret Hamilton",
    email: "margaret@example.com",
    age: 33,
    team: "Growth",
    joined: "2021-03-04",
    active: true,
  },
];

const teamOptions = ["Platform", "Design", "Growth"] as const;

function EmailEditor(props: DataGridColumnEditorProps<Member, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, setValue, commit, cancel, a11y, error, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);

    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div className="data-grid-simple__editor">
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="data-grid-simple__editor-input"
        type="email"
        aria-label="Edit email with custom editor"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") {
            event.stopPropagation();
          }

          if (event.key === "Enter") {
            event.preventDefault();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? (
        <span {...a11y.errorProps} className="data-grid-simple__editor-error">
          {String(error.cause)}
        </span>
      ) : null}
    </div>
  );
}

const columns = [
  {
    id: "id",
    header: "#",
    accessorKey: "id",
    type: "number",
    width: 64,
    editable: false,
  },
  {
    id: "name",
    header: "Teammate",
    accessorKey: "name",
    type: "text",
    editable: true,
    width: 190,
    cell: ({ value }) => <strong>{value}</strong>,
    validate: ({ value }) =>
      value !== null && value.trim().length > 0 ? true : "Name is required.",
  },
  {
    id: "email",
    header: "Email",
    accessorKey: "email",
    type: "text",
    editable: true,
    width: 230,
    editor: EmailEditor,
    validate: ({ value }) => (value?.includes("@") ? true : "Enter a valid email."),
  },
  {
    id: "age",
    header: "Age",
    accessorKey: "age",
    type: "number",
    editable: true,
    width: 100,
    validate: ({ value }) => (value !== null && value >= 18 ? true : "Must be 18 or older."),
  },
  {
    id: "team",
    header: "Team",
    accessorKey: "team",
    type: "select",
    options: teamOptions,
    editable: true,
    width: 130,
  },
  {
    id: "joined",
    header: "Joined",
    accessorKey: "joined",
    type: "date",
    editable: true,
    width: 130,
  },
  {
    id: "active",
    header: "Active",
    accessorKey: "active",
    type: "boolean",
    editable: true,
    width: 100,
  },
] satisfies DataGridColumns<Member>;

function applyMemberChange(
  rows: readonly Member[],
  change: DataGridCellChange<Member, number, string>,
): readonly Member[] {
  return rows.map((row) => {
    if (row.id !== change.cell.rowId) {
      return row;
    }

    switch (change.cell.columnId) {
      case "name":
        return typeof change.value === "string" ? { ...row, name: change.value } : row;
      case "email":
        return typeof change.value === "string" ? { ...row, email: change.value } : row;
      case "age":
        return typeof change.value === "number" ? { ...row, age: change.value } : row;
      case "team":
        return change.value === "Platform" || change.value === "Design" || change.value === "Growth"
          ? { ...row, team: change.value }
          : row;
      case "joined":
        return typeof change.value === "string" ? { ...row, joined: change.value } : row;
      case "active":
        return typeof change.value === "boolean" ? { ...row, active: change.value } : row;
      default:
        return row;
    }
  });
}

/**
 * Editable example in one grid:
 * - a read-only ID column,
 * - text/number default editing (name, age),
 * - select/date default editing (team, joined),
 * - custom editor override (email),
 * - custom renderer with default editing (name).
 */
export function SimpleGridEditorsDemo(): ReactElement {
  const [rows, setRows] = useState<readonly Member[]>(MEMBERS);

  const handleCellChange = useCallback((change: DataGridCellChange<Member, number, string>) => {
    setRows((current) => applyMemberChange(current, change));
  }, []);

  return (
    <section className="demo" aria-labelledby="simple-editors-heading">
      <div className="demo-heading">
        <div>
          <p className="eyebrow">Prebuilt Components · Default column types & editors</p>
          <h2 id="simple-editors-heading">Editable columns</h2>
        </div>
        <p className="hint">
          Text, number, select, date, and boolean editors come from the column type. The ID column
          is read-only. Email overrides the editor, while name keeps a custom renderer and the
          default text editor. Press Enter/F2 or start typing to edit; Tab commits and moves.
        </p>
      </div>

      <div className="table-wrap">
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={(row) => row.id}
          onCellChange={handleCellChange}
          defaultActiveCell="first"
          aria-label="Prebuilt Components editable team grid"
          data-testid="simple-editors-grid"
        />
      </div>

      <p className="hint simple-grid-note">
        Editing still uses the existing Core session, validation, commit/cancel, focus manager, and
        DataGridEditor slot. The Simple layer only supplies default editor components and typed
        column metadata.
      </p>
    </section>
  );
}
