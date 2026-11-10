import type { ReactElement, ReactNode } from "react";
import { useDataGridHistory, useDataGridRange, useDataGridState } from "@zealakit/data-grid-react";
import type { AdvancedGrid } from "./create-advanced-grid";
import { COLUMN_DEFINITIONS, COLUMN_ORDER, type AdvancedColumnId, type Employee } from "./model";
import { describeFilter, describeSort, type ColumnFilter, type SortState } from "./view-model";

export type AdvancedGridStatusProps = {
  readonly grid: AdvancedGrid;
  readonly totalRows: number;
  readonly visibleRows: readonly Employee[];
  readonly sort: SortState;
  readonly filters: readonly ColumnFilter[];
  readonly clipboardMessage: string | null;
};

function Stat({
  label,
  value,
  testId,
  title,
}: {
  readonly label: string;
  readonly value: ReactNode;
  readonly testId: string;
  readonly title?: string;
}): ReactElement {
  return (
    <div className="adg-stat" {...(title ? { title } : {})}>
      <span className="adg-stat-label">{label}</span>
      <strong className="adg-stat-value" data-testid={testId}>
        {value}
      </strong>
    </div>
  );
}

/**
 * Compact status strip. Everything is derived from public snapshots plus
 * playground state; no production API was added to display it.
 */
export function AdvancedGridStatus({
  grid,
  totalRows,
  visibleRows,
  sort,
  filters,
  clipboardMessage,
}: AdvancedGridStatusProps): ReactElement {
  const state = useDataGridState(grid);
  const history = useDataGridHistory(grid);
  const range = useDataGridRange(grid);

  const describeCell = (cell: { readonly rowId: number; readonly columnId: AdvancedColumnId }) => {
    const index = visibleRows.findIndex((row) => row.id === cell.rowId);
    const label = COLUMN_DEFINITIONS[cell.columnId].label;

    return index >= 0 ? `Row ${index + 1} · ${label}` : `#${cell.rowId} · ${label}`;
  };

  let rangeLabel = "—";

  if (range) {
    const rowStart = visibleRows.findIndex((row) => row.id === range.rowStart);
    const rowEnd = visibleRows.findIndex((row) => row.id === range.rowEnd);
    const columnStart = COLUMN_ORDER.indexOf(range.columnStart);
    const columnEnd = COLUMN_ORDER.indexOf(range.columnEnd);

    if (rowStart >= 0 && rowEnd >= 0 && columnStart >= 0 && columnEnd >= 0) {
      const rows = Math.abs(rowEnd - rowStart) + 1;
      const columns = Math.abs(columnEnd - columnStart) + 1;

      rangeLabel = rows * columns > 1 ? `${rows} × ${columns}` : "—";
    }
  }

  const filterTitle =
    filters.length > 0 ? filters.map(describeFilter).join("\n") : "No active filters";

  return (
    <div className="adg-status" aria-label="Grid status">
      <Stat label="Total rows" value={totalRows} testId="adg-status-total" />
      <Stat label="Visible rows" value={visibleRows.length} testId="adg-status-visible" />
      <Stat
        label="Selected cell"
        value={state.selectedCell ? describeCell(state.selectedCell) : "none"}
        testId="adg-status-selected"
      />
      <Stat
        label="Editing"
        value={
          state.editing ? `${describeCell(state.editing.cell)} · ${state.editing.status}` : "none"
        }
        testId="adg-status-editing"
      />
      <Stat label="Range" value={rangeLabel} testId="adg-status-range" />
      <Stat label="Sort" value={describeSort(sort)} testId="adg-status-sort" />
      <Stat
        label="Filters"
        value={filters.length === 0 ? "none" : `${filters.length} active`}
        testId="adg-status-filters"
        title={filterTitle}
      />
      <Stat
        label="History"
        value={
          history.enabled ? `undo ${history.undoDepth} · redo ${history.redoDepth}` : "disabled"
        }
        testId="adg-status-history"
      />
      <Stat label="Clipboard" value={clipboardMessage ?? "—"} testId="adg-status-clipboard" />
    </div>
  );
}
