import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { ConfigProvider, theme as antdTheme } from "antd";
import { createTheme, ThemeProvider } from "@mui/material";
import type { DataGridClipboardOperationResult } from "@zealakit/data-grid-react";
import { AdvancedGridFeatures } from "./advanced-grid-features";
import { AdvancedGridStatus } from "./advanced-grid-status";
import { AdvancedGridTable } from "./advanced-grid-table";
import { AdvancedGridToolbar } from "./advanced-grid-toolbar";
import { createEmployees } from "./data";
import {
  DEFAULT_FEATURES,
  withFeature,
  withFrozenCount,
  type BooleanFeatureKey,
  type FeatureFlags,
  type FrozenCount,
} from "./layout";
import type { AdvancedColumnId } from "./model";
import { useAdvancedDismiss } from "./use-advanced-dismiss";
import { useAdvancedGrid } from "./use-advanced-grid";
import { useAdvancedValidation } from "./use-advanced-validation";
import { EMPTY_VIEW, type GridView } from "./view-model";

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

function formatClipboardMessage(
  result: DataGridClipboardOperationResult<number, AdvancedColumnId>,
): string {
  if (result.status === "failed") {
    return `${result.operation} blocked: ${result.reason.replaceAll("-", " ")}`;
  }

  const size = `${result.rows}×${result.columns}`;

  if (result.status === "copied") {
    return `copied ${size}`;
  }

  if (result.status === "cut") {
    return `cut ${size}`;
  }

  return `pasted ${size}`;
}

/**
 * Featured showcase.
 *
 * The published package is used as-is: one grid instance, one editing state
 * machine, one selection state machine. Search, filtering, sorting and frozen
 * panes are playground-owned, because the library intentionally exposes none of
 * them.
 */
export function AdvancedGridExample(): ReactElement {
  const [employees] = useState(createEmployees);
  const [features, setFeatures] = useState<FeatureFlags>(DEFAULT_FEATURES);
  const [view, setView] = useState<GridView>(EMPTY_VIEW);
  const [viewRevision, setViewRevision] = useState(0);
  const [clipboardMessage, setClipboardMessage] = useState<string | null>(null);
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

  const validateValue = useAdvancedValidation();
  const { grid, visibleRows } = useAdvancedGrid(
    employees,
    effectiveView,
    viewRevision,
    validateValue,
  );

  useAdvancedDismiss(grid, features.editing);

  const handleClipboardResult = useCallback(
    (result: DataGridClipboardOperationResult<number, AdvancedColumnId>) => {
      setClipboardMessage(formatClipboardMessage(result));
    },
    [],
  );

  const handleToggle = (key: BooleanFeatureKey, enabled: boolean): void => {
    setFeatures((current) => withFeature(current, key, enabled));

    if (enabled) {
      return;
    }

    // Never leave an interaction half-disabled: close the open session and drop
    // the range that the now-disabled feature owned.
    if (key === "editing") {
      const editing = grid.getState().editing;

      if (editing) {
        grid.cancelEdit(editing.id);
      }
    }

    if (key === "rangeSelection") {
      const activeCell = grid.getState().activeCell;

      if (activeCell) {
        grid.selectCell(activeCell);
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

  const handleFrozenChange = (key: "frozenRows" | "frozenColumns", count: FrozenCount): void => {
    setFeatures((current) => withFrozenCount(current, key, count));
  };

  return (
    <ThemeProvider theme={muiTheme}>
      <ConfigProvider
        theme={{ algorithm: prefersDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm }}
      >
        <section className="adg-example" aria-labelledby="adg-title">
          <header className="adg-header">
            <div>
              <p className="example-kicker">Featured example</p>
              <h2 id="adg-title">Advanced Data Grid</h2>
              <p className="adg-subtitle">
                Excel-inspired cells, Ant Design/shadcn/ui/MUI editors, and RHF + Zod validation
              </p>
            </div>
            <div className="adg-header-meta">
              <code className="example-source">
                src/app/features/advanced-grid/advanced-grid-example.tsx
              </code>
              <p className="adg-hint">
                100 rows · 10 columns · Excel-style cells · every editor, filter, and pane below
                uses the published API.
              </p>
            </div>
          </header>

          <div className="adg-workbench">
            <div className="adg-main">
              <AdvancedGridToolbar
                features={features}
                view={view}
                visibleCount={visibleRows.length}
                onViewChange={setView}
                onRefresh={() => setViewRevision((current) => current + 1)}
                onReset={() => setView(EMPTY_VIEW)}
              />

              <AdvancedGridTable
                grid={grid}
                rows={visibleRows}
                features={features}
                sort={effectiveView.sort}
                onClipboardResult={handleClipboardResult}
              />

              <AdvancedGridStatus
                grid={grid}
                totalRows={employees.length}
                visibleRows={visibleRows}
                sort={effectiveView.sort}
                filters={effectiveView.filters}
                clipboardMessage={clipboardMessage}
              />

              <p className="adg-hint adg-keyboard-hint">
                <kbd>Enter</kbd>/<kbd>F2</kbd> edits · <kbd>Esc</kbd> cancels · <kbd>Tab</kbd>{" "}
                commits and moves · <kbd>Shift</kbd>+arrows extends the range · <kbd>Ctrl/Cmd</kbd>+
                <kbd>C</kbd>/<kbd>X</kbd>/<kbd>V</kbd> clipboard · <kbd>Ctrl/Cmd</kbd>+<kbd>Z</kbd>{" "}
                undo
              </p>
            </div>

            <aside className="adg-side">
              <AdvancedGridFeatures
                features={features}
                onToggle={handleToggle}
                onFrozenChange={handleFrozenChange}
              />
            </aside>
          </div>
        </section>
      </ConfigProvider>
    </ThemeProvider>
  );
}
