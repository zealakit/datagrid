import { useState } from "react";
import { useDataGridHistory, useDataGridSelection } from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type GridToolbarProps<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
  readonly query: string;
  readonly onQueryChange: (value: string) => void;
  readonly visibleCount: number;
  readonly totalCount: number;
};

/** Search, undo/redo/copy, and live counts for the full-featured demo. */
export function GridToolbar<TRow, TRowId, TColumnId>({
  grid,
  query,
  onQueryChange,
  visibleCount,
  totalCount,
}: GridToolbarProps<TRow, TRowId, TColumnId>) {
  const history = useDataGridHistory(grid);
  const selection = useDataGridSelection(grid);
  const [message, setMessage] = useState("Select a cell, then Enter/F2 or type to edit.");

  const copy = async () => {
    const result = grid.copySelection();

    if (result.status !== "copied") {
      setMessage("Nothing to copy.");
      return;
    }

    try {
      await navigator.clipboard.writeText(result.text);
      setMessage(`Copied ${result.text.length} characters as TSV.`);
    } catch {
      setMessage("The browser blocked clipboard access.");
    }
  };

  const active = selection.activeCell
    ? `Row ${String(selection.activeCell.rowId)} · ${String(selection.activeCell.columnId)}`
    : "none";

  return (
    <div className="demo-toolbar-stack">
      <div className="demo-toolbar">
        <label className="demo-search">
          <span className="demo-search__label">Search</span>
          <input
            className="demo-search__input"
            type="search"
            value={query}
            placeholder="Name, email, role, skill…"
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </label>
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
      </div>
      <p className="demo-toolbar__status" aria-live="polite">
        {message} · Visible {visibleCount}/{totalCount} · Active {active} · Undo {history.undoDepth}{" "}
        · Redo {history.redoDepth}
      </p>
    </div>
  );
}
