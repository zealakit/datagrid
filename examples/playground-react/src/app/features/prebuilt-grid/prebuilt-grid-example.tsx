import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { ConfigProvider, theme as antdTheme } from "antd";
import { createTheme, ThemeProvider } from "@mui/material";
import type { DataGrid as DataGridInstance, DataGridCellChange } from "@zealakit/datagrid-react";
import { PrebuiltGridFeatures } from "./prebuilt-grid-features";
import { PrebuiltGridStatus } from "./prebuilt-grid-status";
import { PrebuiltGridTable } from "./prebuilt-grid-table";
import { PrebuiltGridToolbar } from "./prebuilt-grid-toolbar";
import { createEmployees } from "./data";
import { DEFAULT_FEATURES, withFeature, type BooleanFeatureKey, type FeatureFlags } from "./layout";
import { applyCellValue, isEmployeeColumnId, type EmployeeColumnId, type Employee } from "./model";
import { usePrebuiltDismiss } from "./use-prebuilt-dismiss";
import { usePrebuiltValidation } from "./use-prebuilt-validation";
import { computeViewRows, EMPTY_VIEW, type GridView } from "./view-model";

function usePrefersDark(): boolean {
  const [prefersDark, setPrefersDark] = useState(
    () =>
      typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setPrefersDark(query.matches);

    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return prefersDark;
}

/** Applies one committed grid value immutably; the grid never mutates rows. */
function applyChange(
  rows: readonly Employee[],
  change: DataGridCellChange<Employee, number, string>,
): readonly Employee[] {
  if (!isEmployeeColumnId(change.cell.columnId)) {
    return rows;
  }

  const columnId: EmployeeColumnId = change.cell.columnId;

  return rows.map((row) => {
    if (row.id !== change.cell.rowId) {
      return row;
    }

    const next = { ...row };

    return applyCellValue(next, columnId, change.value) ? next : row;
  });
}

/**
 * 01 — Prebuilt DataGrid.
 *
 * The published `DataGrid` renders the whole grid: headers, row headers,
 * selection, editing, clipboard, history, and sizing. The playground owns
 * application data, validation, search/filter/sort, and the surrounding UI.
 */
export function PrebuiltDataGridExample(): ReactElement {
  const [employees, setEmployees] = useState<readonly Employee[]>(createEmployees);
  const [features, setFeatures] = useState<FeatureFlags>(DEFAULT_FEATURES);
  const [view, setView] = useState<GridView>(EMPTY_VIEW);
  const [viewRevision, setViewRevision] = useState(0);
  const [grid, setGrid] = useState<DataGridInstance<Employee, number, string> | null>(null);
  const prefersDark = usePrefersDark();
  const muiTheme = useMemo(
    () => createTheme({ palette: { mode: prefersDark ? "dark" : "light" } }),
    [prefersDark],
  );

  // A disabled data-view feature stops contributing to the row list.
  const effectiveView = useMemo<GridView>(
    () => ({
      query: features.search ? view.query : "",
      filters: features.filters ? view.filters : [],
      sort: features.sorting ? view.sort : null,
    }),
    [features.filters, features.search, features.sorting, view],
  );

  const visibleRows = useMemo(
    // The extra dependency keeps "Refresh view" an explicit recomputation even
    // when the row list itself is unchanged.
    () => computeViewRows(employees, effectiveView),
    [employees, effectiveView, viewRevision],
  );
  const validateValue = usePrebuiltValidation();

  usePrebuiltDismiss(grid, features.editing);

  const handleGridReady = useCallback((instance: DataGridInstance<Employee, number, string>) => {
    setGrid(instance);
  }, []);

  const handleCellChange = useCallback((change: DataGridCellChange<Employee, number, string>) => {
    setEmployees((current) => applyChange(current, change));
  }, []);

  const handleCellsChange = useCallback(
    (changes: readonly DataGridCellChange<Employee, number, string>[]) => {
      setEmployees((current) => changes.reduce(applyChange, current));
    },
    [],
  );

  const handleToggle = (key: BooleanFeatureKey, enabled: boolean): void => {
    setFeatures((current) => {
      const next = withFeature(current, key, enabled);

      // Prebuilt Components use row headers as the row-resize affordance. Keep
      // the configuration honest instead of leaving a toggle that has no effect.
      if (key === "rowHeaders" && !enabled) {
        return { ...next, rowResize: false };
      }

      if (key === "rowResize" && enabled) {
        return { ...next, rowHeaders: true };
      }

      return next;
    });

    if (enabled) {
      return;
    }

    // Never leave an interaction half-disabled: close the open session and drop
    // the range that the now-disabled feature owned.
    if (key === "editing") {
      const editing = grid?.getState().editing;

      if (editing) {
        grid?.cancelEdit(editing.id);
      }
    }

    if (key === "rangeSelection") {
      const activeCell = grid?.getState().activeCell;

      if (activeCell) {
        grid?.selectCell(activeCell);
      }
    }

    if (key === "search") {
      setView((current) => ({ ...current, query: "" }));
    }

    if (key === "filters") {
      setView((current) => ({ ...current, filters: [] }));
    }

    if (key === "sorting") {
      setView((current) => ({ ...current, sort: null }));
    }
  };

  return (
    <ThemeProvider theme={muiTheme}>
      <ConfigProvider
        theme={{ algorithm: prefersDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm }}
      >
        <section className="adg-example" aria-labelledby="adg-title">
          <header className="adg-header">
            <div>
              <p className="example-kicker">01 · Recommended approach</p>
              <h2 id="adg-title">Prebuilt DataGrid</h2>
              <p className="adg-subtitle">
                A full-featured grid using ready-to-use components, with custom cells, custom
                editors, validation, clipboard, history, and resizing.
              </p>
            </div>
            <div className="adg-header-meta">
              <code className="example-source">
                src/app/features/prebuilt-grid/prebuilt-grid-example.tsx
              </code>
              <p className="adg-hint">
                100 rows · 10 columns · entirely rendered by <code>DataGrid</code> · one
                application-owned dataset.
              </p>
            </div>
          </header>

          <div className="adg-workbench">
            <div className="adg-main">
              <PrebuiltGridToolbar
                features={features}
                view={view}
                visibleCount={visibleRows.length}
                onViewChange={setView}
                onRefresh={() => setViewRevision((current) => current + 1)}
                onReset={() => setView(EMPTY_VIEW)}
              />

              <PrebuiltGridTable
                rows={visibleRows}
                features={features}
                validateValue={validateValue}
                onCellChange={handleCellChange}
                onCellsChange={handleCellsChange}
                onGridReady={handleGridReady}
              />

              {grid ? (
                <PrebuiltGridStatus
                  grid={grid}
                  totalRows={employees.length}
                  visibleRows={visibleRows}
                  sort={effectiveView.sort}
                  filters={effectiveView.filters}
                />
              ) : (
                <div className="adg-status" aria-label="Grid status">
                  <span className="adg-hint">Starting DataGrid…</span>
                </div>
              )}

              <p className="adg-hint adg-keyboard-hint">
                <kbd>Enter</kbd>/<kbd>F2</kbd> edits · <kbd>Esc</kbd> cancels · <kbd>Tab</kbd>{" "}
                commits and moves · <kbd>Shift</kbd>+arrows extends the range · <kbd>Ctrl/Cmd</kbd>+
                <kbd>C</kbd>/<kbd>X</kbd>/<kbd>V</kbd> clipboard · <kbd>Ctrl/Cmd</kbd>+<kbd>Z</kbd>{" "}
                undo
              </p>
            </div>

            <aside className="adg-side">
              <PrebuiltGridFeatures features={features} onToggle={handleToggle} />
            </aside>
          </div>
        </section>
      </ConfigProvider>
    </ThemeProvider>
  );
}
