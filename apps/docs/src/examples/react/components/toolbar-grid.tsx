import { useState } from "react";
import { DataGrid, useDataGridHistory } from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumns,
} from "@zealakit/datagrid-react";
import {
  applyEmployeeChange,
  DEPARTMENTS,
  EMPLOYEES,
  STATUSES,
} from "../../../mock-data/employees";
import type { Employee } from "../../../mock-data/employees";

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true, width: 190 },
  {
    id: "department",
    header: "Department",
    accessorKey: "department",
    type: "select",
    options: DEPARTMENTS,
    editable: true,
    width: 170,
  },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: STATUSES,
    editable: true,
    width: 140,
  },
] satisfies DataGridColumns<Employee>;

function Toolbar({ grid }: { grid: DataGridInstance<Employee, number, string> }) {
  const history = useDataGridHistory(grid);
  const [message, setMessage] = useState("Edit a cell, then undo or redo.");

  const copy = async () => {
    const result = grid.copySelection();

    if (result.status !== "copied") {
      setMessage("No completed selection is available to copy.");
      return;
    }

    try {
      await navigator.clipboard.writeText(result.text);
      setMessage(`Copied ${result.text.length} characters as TSV.`);
    } catch {
      setMessage("The browser blocked clipboard access.");
    }
  };

  return (
    <div className="demo-toolbar">
      <div className="demo-toolbar__actions">
        <button
          type="button"
          className="demo-button"
          disabled={!history.canUndo}
          onClick={() => void grid.undo()}
        >
          Undo
        </button>
        <button
          type="button"
          className="demo-button"
          disabled={!history.canRedo}
          onClick={() => void grid.redo()}
        >
          Redo
        </button>
        <button type="button" className="demo-button" onClick={() => void copy()}>
          Copy
        </button>
      </div>
      <p className="demo-toolbar__status" aria-live="polite">
        {message} Undo {history.undoDepth} · Redo {history.redoDepth}
      </p>
    </div>
  );
}

export function ToolbarGrid() {
  const [rows, setRows] = useState<readonly Employee[]>(EMPLOYEES);
  const [grid, setGrid] = useState<DataGridInstance<Employee, number, string> | null>(null);

  const applyCellChange = (change: DataGridCellChange<Employee, number, string>) => {
    setRows((current) => applyEmployeeChange(current, change));
  };

  const applyCellChanges = (changes: readonly DataGridCellChange<Employee, number, string>[]) => {
    setRows((current) =>
      changes.reduce((next, change) => applyEmployeeChange(next, change), current),
    );
  };

  return (
    <div className="demo-stack">
      {grid ? <Toolbar grid={grid} /> : <p className="demo-status">Preparing grid tools…</p>}
      <DataGrid
        className="demo-grid"
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        defaultActiveCell="first"
        features={{
          selection: "range",
          editing: true,
          clipboard: { copy: true },
          history: { limit: 50 },
        }}
        onCellChange={applyCellChange}
        onCellsChange={applyCellChanges}
        onGridReady={setGrid}
        aria-label="Employees"
      />
    </div>
  );
}
