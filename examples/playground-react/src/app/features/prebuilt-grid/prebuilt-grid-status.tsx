import type { ReactElement, ReactNode } from "react";
import {
  useDataGridAnnouncements,
  useDataGridHistory,
  useDataGridRange,
  useDataGridState,
} from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridAnnouncementEvent,
} from "@zealakit/datagrid-react";
import { COLUMN_DEFINITIONS, COLUMN_ORDER, type EmployeeColumnId, type Employee } from "./model";
import { describeFilter, describeSort, type ColumnFilter, type SortState } from "./view-model";

export type PrebuiltGridStatusProps = {
  readonly grid: DataGridInstance<Employee, number, string>;
  readonly totalRows: number;
  readonly visibleRows: readonly Employee[];
  readonly sort: SortState;
  readonly filters: readonly ColumnFilter[];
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

function clipboardMessage(event: DataGridAnnouncementEvent<number, string>): string | null {
  if (event.type !== "clipboard") {
    return null;
  }

  if (event.status === "failure") {
    return `${event.operation} blocked: ${(event.reason ?? "unknown").replaceAll("-", " ")}`;
  }

  const size = `${event.rows}×${event.columns}`;

  if (event.operation === "copy") {
    return `copied ${size}`;
  }

  if (event.operation === "cut") {
    return `cut ${size}`;
  }

  return `pasted ${size}`;
}

/**
 * Compact status strip. Everything is derived from public snapshots plus
 * playground state; no production API was added to display it.
 *
 * Clipboard feedback comes from the public announcements hook: Prebuilt
 * Components have no separate clipboard-result callback.
 */
export function PrebuiltGridStatus({
  grid,
  totalRows,
  visibleRows,
  sort,
  filters,
}: PrebuiltGridStatusProps): ReactElement {
  const state = useDataGridState(grid);
  const history = useDataGridHistory(grid);
  const range = useDataGridRange(grid);
  const announcements = useDataGridAnnouncements(grid, {
    format: clipboardMessage,
    clearDelayMs: 4000,
  });

  const describeCell = (cell: { readonly rowId: number; readonly columnId: string }) => {
    const index = visibleRows.findIndex((row) => row.id === cell.rowId);
    const definition = COLUMN_DEFINITIONS[cell.columnId as EmployeeColumnId];
    const label = definition?.label ?? cell.columnId;

    return index >= 0 ? `Row ${index + 1} · ${label}` : `#${cell.rowId} · ${label}`;
  };

  let rangeLabel = "—";

  if (range) {
    const rowStart = visibleRows.findIndex((row) => row.id === range.rowStart);
    const rowEnd = visibleRows.findIndex((row) => row.id === range.rowEnd);
    const columnStart = COLUMN_ORDER.indexOf(range.columnStart as EmployeeColumnId);
    const columnEnd = COLUMN_ORDER.indexOf(range.columnEnd as EmployeeColumnId);

    if (rowStart >= 0 && rowEnd >= 0 && columnStart >= 0 && columnEnd >= 0) {
      const rows = Math.abs(rowEnd - rowStart) + 1;
      const columns = Math.abs(columnEnd - columnStart) + 1;

      rangeLabel = rows * columns > 1 ? `${rows} × ${columns}` : "—";
    }
  }

  const filterTitle =
    filters.length > 0 ? filters.map(describeFilter).join("\n") : "No active filters";

  return (
    <>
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
        <Stat
          label="Clipboard"
          value={announcements.message ?? "—"}
          testId="adg-status-clipboard"
        />
      </div>
      <span
        className="visually-hidden"
        {...announcements.regionProps}
        data-testid="adg-announcer"
      />
    </>
  );
}
