import { useCallback, useState } from "react";
import type { ReactElement } from "react";
import { DataGrid, useDataGridHistory, useDataGridSelection } from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumns,
  DataGridFeatures,
} from "@zealakit/datagrid-react";

type Task = {
  id: number;
  title: string;
  owner: string;
  status: "Todo" | "Doing" | "Done";
};

const TASKS: readonly Task[] = [
  { id: 1, title: "Draft the release notes", owner: "Ada", status: "Doing" },
  { id: 2, title: "Review accessibility tree", owner: "Grace", status: "Todo" },
  { id: 3, title: "Validate package tarball", owner: "Linus", status: "Done" },
  { id: 4, title: "Update the migration guide", owner: "Margaret", status: "Todo" },
];

const columns = [
  { id: "title", header: "Task", accessorKey: "title", type: "text", editable: true, width: 260 },
  { id: "owner", header: "Owner", accessorKey: "owner", type: "text", editable: true, width: 140 },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: ["Todo", "Doing", "Done"] as const,
    editable: true,
    width: 120,
  },
] satisfies DataGridColumns<Task>;

const DEFAULT_FEATURES: DataGridFeatures = {
  selection: "range",
  editing: true,
  clipboard: true,
  history: true,
  columnResizing: true,
  rowResizing: false,
};

type FeatureKey =
  | "rangeSelection"
  | "editing"
  | "clipboard"
  | "history"
  | "columnResizing"
  | "rowResizing";

function applyTaskChange(
  rows: readonly Task[],
  change: DataGridCellChange<Task, number, string>,
): readonly Task[] {
  return rows.map((row) => {
    if (row.id !== change.cell.rowId) {
      return row;
    }

    switch (change.cell.columnId) {
      case "title":
        return typeof change.value === "string" ? { ...row, title: change.value } : row;
      case "owner":
        return typeof change.value === "string" ? { ...row, owner: change.value } : row;
      case "status":
        return change.value === "Todo" || change.value === "Doing" || change.value === "Done"
          ? { ...row, status: change.value }
          : row;
      default:
        return row;
    }
  });
}

function SelectionStatus({
  grid,
}: {
  readonly grid: DataGridInstance<Task, number, string>;
}): ReactElement {
  const selection = useDataGridSelection(grid);
  const active = selection.activeCell;
  const range = selection.range;

  return (
    <span>
      {active ? `${active.rowId} / ${active.columnId}` : "none"}
      {range
        ? ` · ${range.anchor.rowId}/${range.anchor.columnId} → ${range.focus.rowId}/${range.focus.columnId}`
        : ""}
    </span>
  );
}

function HistoryControls({
  grid,
}: {
  readonly grid: DataGridInstance<Task, number, string>;
}): ReactElement {
  const history = useDataGridHistory(grid);

  return (
    <span className="simple-feature-history">
      <button
        type="button"
        data-testid="simple-feature-undo"
        disabled={!history.canUndo}
        onClick={() => void grid.undo()}
      >
        Undo
      </button>
      <button
        type="button"
        data-testid="simple-feature-redo"
        disabled={!history.canRedo}
        onClick={() => void grid.redo()}
      >
        Redo
      </button>
      <span>History {history.enabled ? `${history.undoDepth}/${history.limit}` : "off"}</span>
    </span>
  );
}

export function SimpleGridFeaturesDemo(): ReactElement {
  const [rows, setRows] = useState<readonly Task[]>(TASKS);
  const [features, setFeatures] = useState<DataGridFeatures>(DEFAULT_FEATURES);
  const [grid, setGrid] = useState<DataGridInstance<Task, number, string> | null>(null);
  const [instanceCount, setInstanceCount] = useState(0);

  const handleCellChange = useCallback((change: DataGridCellChange<Task, number, string>) => {
    setRows((current) => applyTaskChange(current, change));
  }, []);
  const handleCellsChange = useCallback(
    (changes: readonly DataGridCellChange<Task, number, string>[]) => {
      setRows((current) => changes.reduce(applyTaskChange, current));
    },
    [],
  );
  const handleGridReady = useCallback((instance: DataGridInstance<Task, number, string>) => {
    setGrid(instance);
    setInstanceCount((count) => count + 1);
  }, []);

  const setFeature = (key: FeatureKey, enabled: boolean): void => {
    setFeatures((current) => {
      switch (key) {
        case "rangeSelection":
          return { ...current, selection: enabled ? "range" : "cell" };
        case "editing":
          return { ...current, editing: enabled };
        case "clipboard":
          return { ...current, clipboard: enabled };
        case "history":
          return { ...current, history: enabled };
        case "columnResizing":
          return { ...current, columnResizing: enabled };
        case "rowResizing":
          return { ...current, rowResizing: enabled };
      }
    });
  };

  const toggle = (key: FeatureKey, label: string, checked: boolean): ReactElement => (
    <label className="simple-feature-toggle" key={key}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => setFeature(key, event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );

  return (
    <section className="demo" aria-labelledby="simple-features-heading">
      <div className="demo-heading">
        <div>
          <p className="eyebrow">Prebuilt Components · Feature configuration</p>
          <h2 id="simple-features-heading">Interaction composition</h2>
        </div>
        <p className="hint">
          Toggle capabilities without composing Advanced hooks. Capability changes recreate the
          managed instance safely; resizing and row headers update without recreation. Clipboard
          cut/paste and history use the existing batch writer.
        </p>
      </div>

      <div className="simple-feature-config" aria-label="Feature configuration">
        {toggle("rangeSelection", "Range selection", features.selection === "range")}
        {toggle("editing", "Editing", features.editing !== false)}
        {toggle("clipboard", "Clipboard", features.clipboard !== false)}
        {toggle("history", "History", features.history !== false)}
        {toggle("columnResizing", "Column resize", features.columnResizing === true)}
        {toggle("rowResizing", "Row resize + headers", features.rowResizing === true)}
      </div>

      <div className="status" aria-live="polite">
        <span>
          Instances: <strong data-testid="simple-feature-instances">{instanceCount}</strong>
        </span>
        <span>
          Active: <strong>{grid ? <SelectionStatus grid={grid} /> : "starting"}</strong>
        </span>
        <span>{grid ? <HistoryControls grid={grid} /> : null}</span>
      </div>

      <div className="table-wrap">
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={(row) => row.id}
          features={features}
          onCellChange={handleCellChange}
          onCellsChange={handleCellsChange}
          onGridReady={handleGridReady}
          defaultActiveCell="first"
          aria-label="Prebuilt Components feature grid"
          data-testid="simple-feature-grid"
        />
      </div>

      <p className="hint simple-grid-note">
        Editing uses the existing editor slot; selection, clipboard, history, and resizing use the
        same Advanced hooks and Core commands as the composition demos. Disable a capability to
        remove its handlers and controls.
      </p>
    </section>
  );
}
