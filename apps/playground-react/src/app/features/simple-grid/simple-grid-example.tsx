import { useCallback, useState } from "react";
import { DataGrid, useDataGridSelection } from "@zealakit/datagrid-react";
import type { DataGrid as DataGridInstance, DataGridColumns } from "@zealakit/datagrid-react";

type Member = {
  id: number;
  name: string;
  email: string;
  team: "Platform" | "Design" | "Growth";
  joined: string;
  active: boolean;
};

const MEMBERS: readonly Member[] = [
  {
    id: 1,
    name: "Ada Lovelace",
    email: "ada@example.com",
    team: "Platform",
    joined: "2024-01-15",
    active: true,
  },
  {
    id: 2,
    name: "Grace Hopper",
    email: "grace@example.com",
    team: "Design",
    joined: "2023-06-01",
    active: true,
  },
  {
    id: 3,
    name: "Linus Torvalds",
    email: "linus@example.com",
    team: "Platform",
    joined: "2022-11-20",
    active: false,
  },
  {
    id: 4,
    name: "Margaret Hamilton",
    email: "margaret@example.com",
    team: "Growth",
    joined: "2021-03-04",
    active: true,
  },
];

const teamOptions = ["Platform", "Design", "Growth"] as const;
const joinedFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const columns = [
  {
    id: "name",
    header: "Teammate",
    accessorKey: "name",
    type: "text",
    width: 190,
  },
  {
    id: "email",
    header: "Email",
    accessorKey: "email",
    type: "text",
    width: 230,
  },
  {
    id: "team",
    header: "Team",
    accessorKey: "team",
    type: "select",
    options: teamOptions,
    width: 130,
  },
  {
    id: "joined",
    header: "Joined",
    accessorKey: "joined",
    type: "date",
    width: 130,
    formatValue: (value) => joinedFormatter.format(new Date(`${value}T00:00:00Z`)),
  },
  {
    id: "active",
    header: "Status",
    accessorKey: "active",
    type: "boolean",
    width: 110,
    cell: ({ value }) => (
      <span className={value ? "simple-status is-on" : "simple-status"}>
        {value ? "Active" : "Inactive"}
      </span>
    ),
  },
] satisfies DataGridColumns<Member>;

function rotate<T>(items: readonly T[]): T[] {
  if (items.length < 2) {
    return [...items];
  }

  const [first, ...rest] = items;

  return first === undefined ? [...items] : [...rest, first];
}

function SelectionSummary({ grid }: { readonly grid: DataGridInstance<Member, number, string> }) {
  const selection = useDataGridSelection(grid);
  const active = selection.activeCell;

  return <span>{active ? `${active.rowId} / ${active.columnId}` : "none"}</span>;
}

/**
 * Getting-started example: only rows, columns, and getRowId are required.
 * Selection, focus, keyboard navigation, sizing, and rendering use the existing
 * Advanced implementation. The instance-count status proves rerenders do not
 * recreate the grid.
 */
export function SimpleGridDemo() {
  const [rows, setRows] = useState<readonly Member[]>(MEMBERS);
  const [renderTick, setRenderTick] = useState(0);
  const [instanceCount, setInstanceCount] = useState(0);
  const [grid, setGrid] = useState<DataGridInstance<Member, number, string> | null>(null);

  const handleGridReady = useCallback((instance: DataGridInstance<Member, number, string>) => {
    setGrid(instance);
    setInstanceCount((count) => count + 1);
  }, []);

  return (
    <section className="demo" aria-labelledby="simple-grid-heading">
      <div className="demo-heading">
        <div>
          <p className="eyebrow">Prebuilt Components · Getting started</p>
          <h2 id="simple-grid-heading">Minimal DataGrid</h2>
        </div>
        <p className="hint">
          Rows, columns, and getRowId are enough. Default headers, formatting, focus, selection,
          keyboard navigation, and sizing come from the existing Advanced components.
        </p>
      </div>

      <div className="status" aria-live="polite">
        <span>
          Grid instances: <strong data-testid="simple-instance-count">{instanceCount}</strong>
        </span>
        <span>
          Parent renders: <strong>{renderTick}</strong>
        </span>
        <span>
          Rows: <strong>{rows.length}</strong>
        </span>
        <span>
          Active: <strong>{grid ? <SelectionSummary grid={grid} /> : "starting"}</strong>
        </span>
      </div>

      <div className="simple-grid-actions">
        <button type="button" onClick={() => setRenderTick((current) => current + 1)}>
          Rerender parent
        </button>
        <button type="button" onClick={() => setRows((current) => rotate(current))}>
          Reorder rows
        </button>
      </div>

      <div className="table-wrap">
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={(row) => row.id}
          defaultActiveCell="first"
          onGridReady={handleGridReady}
          aria-label="Prebuilt Components team grid"
          data-testid="simple-grid"
        />
      </div>

      <p className="hint simple-grid-note">
        Selection and keyboard focus are Core-owned through the existing <code>Grid</code>{" "}
        components. <code>onGridReady</code> exposes the same Advanced instance for status
        subscriptions and commands; the grid instance stays stable while rows and columns update.
        The Simple grid renders every row it receives; see the later Advanced virtualized demo for
        an app-owned row window.
      </p>
    </section>
  );
}
