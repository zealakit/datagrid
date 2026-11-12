import type { ReactElement, ReactNode } from "react";
import {
  createDataGrid,
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridHeader,
  GridHeaderRow,
  GridRow,
  useDataGridSelection,
  useDataGridView,
} from "@zealakit/datagrid-react";
import type { DataGrid as DataGridInstance, DataGridColumn } from "@zealakit/datagrid-react";

type Launch = {
  id: number;
  mission: string;
  vehicle: string;
  window: string;
  status: "Go" | "Hold" | "Review";
  crew: number;
};

const LAUNCHES: readonly Launch[] = [
  { id: 1, mission: "Aster-1", vehicle: "Vega", window: "06:40 UTC", status: "Go", crew: 4 },
  { id: 2, mission: "Beacon-7", vehicle: "Atlas", window: "09:15 UTC", status: "Review", crew: 2 },
  { id: 3, mission: "Cinder-3", vehicle: "Vega", window: "11:05 UTC", status: "Hold", crew: 6 },
  { id: 4, mission: "Drift-2", vehicle: "Nova", window: "13:30 UTC", status: "Go", crew: 3 },
  { id: 5, mission: "Ember-9", vehicle: "Atlas", window: "16:20 UTC", status: "Review", crew: 5 },
  { id: 6, mission: "Fathom-1", vehicle: "Nova", window: "19:00 UTC", status: "Go", crew: 7 },
];

const COLUMN_LABELS: Readonly<Record<string, string>> = {
  mission: "Mission",
  vehicle: "Vehicle",
  window: "Window",
  status: "Status",
  crew: "Crew",
};

const columns: readonly DataGridColumn<Launch, number, string>[] = [
  { id: "mission", getValue: (row) => row.mission },
  { id: "vehicle", getValue: (row) => row.vehicle },
  { id: "window", getValue: (row) => row.window },
  { id: "status", getValue: (row) => row.status },
  { id: "crew", getValue: (row) => row.crew },
];

/**
 * A read-only custom grid.
 *
 * The instance is created once, outside React. `Grid` installs selection,
 * keyboard navigation, ARIA, and focus integration; the playground owns the
 * table markup, styling, and the surrounding detail panel. Editing, clipboard,
 * history, ranges, and resizing are simply not enabled.
 */
const grid: DataGridInstance<Launch, number, string> = createDataGrid<Launch, number, string>({
  rows: LAUNCHES,
  columns,
  getRowId: (row) => row.id,
  capabilities: {
    editable: false,
    selectable: true,
    rangeSelectable: false,
    clipboard: { copy: false, cut: false, paste: false },
  },
});

grid.selectCell({ rowId: LAUNCHES[0]?.id ?? 1, columnId: "mission" });

function statusPill(status: Launch["status"]): ReactNode {
  return (
    <span className={`custom-grid__status is-${status.toLowerCase()}`}>
      <span className="custom-grid__status-dot" aria-hidden="true" />
      {status}
    </span>
  );
}

function renderValue(row: Launch, columnId: string): ReactNode {
  if (columnId === "status") {
    return statusPill(row.status);
  }

  if (columnId === "crew") {
    return <span className="custom-grid__crew">{row.crew} seats</span>;
  }

  if (columnId === "mission") {
    return <strong className="custom-grid__mission">{row.mission}</strong>;
  }

  return String(row[columnId as keyof Launch] ?? "");
}

function SelectionPanel(): ReactElement {
  const { activeCell, selectedCell } = useDataGridSelection(grid);
  const cell = activeCell ?? selectedCell;
  const row = cell ? LAUNCHES.find((entry) => entry.id === cell.rowId) : undefined;

  return (
    <aside className="custom-grid__detail" aria-label="Selected launch">
      <p className="custom-grid__detail-label">Selected cell</p>
      <p className="custom-grid__detail-value" data-testid="custom-grid-selection">
        {cell ? `${cell.rowId} / ${cell.columnId}` : "none"}
      </p>
      {row ? (
        <>
          <h3>{row.mission}</h3>
          <p className="custom-grid__detail-copy">
            {row.vehicle} · {row.window} · {row.crew} crew
          </p>
          {statusPill(row.status)}
        </>
      ) : (
        <p className="custom-grid__detail-copy">Use the arrow keys to move between cells.</p>
      )}
      <p className="custom-grid__detail-hint">
        Only cell selection and keyboard navigation are enabled. No editing, clipboard, history, or
        resizing UI is mounted.
      </p>
    </aside>
  );
}

export function CustomGridExample(): ReactElement {
  const view = useDataGridView(grid);
  const rows = view.rows;

  const selectFirstCell = (): void => {
    grid.selectCell({ rowId: LAUNCHES[0]?.id ?? 1, columnId: "mission" });
  };

  const selectLastRow = (): void => {
    const last = LAUNCHES[LAUNCHES.length - 1];

    if (last) {
      grid.selectCell({ rowId: last.id, columnId: "mission" });
    }
  };

  return (
    <section className="custom-grid" aria-labelledby="custom-grid-title">
      <header className="custom-grid__header">
        <div>
          <p className="example-kicker">02 · Compose your own experience</p>
          <h2 id="custom-grid-title">Custom Grid</h2>
          <p className="custom-grid__subtitle">
            Build a lightweight or specialized grid with Base Components and Hooks &amp; Functions.
          </p>
        </div>
        <code className="example-source">src/app/features/custom-grid/custom-grid-example.tsx</code>
      </header>

      <div className="custom-grid__workbench">
        <div className="custom-grid__main">
          <div className="custom-grid__toolbar">
            <span className="custom-grid__toolbar-label">
              <code>createDataGrid</code> + <code>Grid</code> primitives
            </span>
            <div className="custom-grid__actions">
              <button type="button" onClick={selectFirstCell}>
                Select first cell
              </button>
              <button type="button" onClick={selectLastRow}>
                Select last row
              </button>
            </div>
          </div>

          <div className="custom-grid__viewport">
            <Grid
              instance={grid}
              as="table"
              rowCount={rows.length + 1}
              columnCount={grid.columns.length}
              className="custom-grid__table"
              aria-label="Custom launch schedule"
              data-testid="custom-grid"
            >
              <GridHeader as="thead">
                <GridHeaderRow as="tr" rowIndex={1}>
                  {grid.columns.map((column, columnIndex) => (
                    <GridColumnHeader
                      key={column.id}
                      as="th"
                      columnId={column.id}
                      columnIndex={columnIndex + 1}
                      scope="col"
                    >
                      <span className="custom-grid__head-label">
                        {COLUMN_LABELS[column.id] ?? column.id}
                      </span>
                    </GridColumnHeader>
                  ))}
                </GridHeaderRow>
              </GridHeader>
              <GridBody as="tbody">
                {rows.map((row, rowIndex) => (
                  <GridRow
                    key={row.id}
                    as="tr"
                    rowId={row.id}
                    rowIndex={rowIndex + 2}
                    className="custom-grid__row"
                    data-testid={`custom-grid-row-${row.id}`}
                  >
                    {grid.columns.map((column, columnIndex) => (
                      <GridCell
                        key={column.id}
                        as="td"
                        columnId={column.id}
                        columnIndex={columnIndex + 1}
                        customProps={({ active, selected }) => ({
                          className: [
                            "custom-grid__cell",
                            active ? "is-active" : "",
                            selected ? "is-selected" : "",
                          ]
                            .filter(Boolean)
                            .join(" "),
                          "data-row-id": row.id,
                          "data-column-id": column.id,
                        })}
                      >
                        {({ editing }) => (editing ? null : renderValue(row, String(column.id)))}
                      </GridCell>
                    ))}
                  </GridRow>
                ))}
              </GridBody>
            </Grid>
          </div>

          <p className="custom-grid__hint">
            Click a cell, then use <kbd>Arrow</kbd> keys, <kbd>Home</kbd>/<kbd>End</kbd>, or{" "}
            <kbd>Ctrl</kbd>+<kbd>Home</kbd>/<kbd>End</kbd>. The buttons call public instance
            commands to move selection.
          </p>
        </div>

        <SelectionPanel />
      </div>
    </section>
  );
}
