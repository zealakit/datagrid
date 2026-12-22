import { createSubscriber } from "svelte/reactivity";
import { announce as announceToPage } from "@zealakit/ui-engine";
import { subscribeGridAnnouncements } from "@zealakit/datagrid-dom/shared/announcement-events";
import { formatDefaultAnnouncement } from "@zealakit/datagrid-dom/shared/announcements";
import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
import {
  exportDataGridCsv,
  getDataGridExportMatrix,
  importDataGridCsv,
} from "@zealakit/datagrid-dom/shared/export-csv";
import {
  getDataGridLayoutState,
  setDataGridLayoutState,
} from "@zealakit/datagrid-dom/shared/layout-state";
import type {
  DataGrid,
  DataGridAnnouncementEvent,
  DataGridAnnouncementsOptions,
  DataGridAnnouncementsResult,
  DataGridCsvExportOptions,
  DataGridCsvImportOptions,
  DataGridExportOptions,
  DataGridLayoutOptions,
  DataGridSelectionState,
  DataGridSizingState,
} from "@zealakit/datagrid-dom/types/index";
import type { Reader } from "./readers.js";

function reader<T>(subscribe: (listener: () => void) => () => void, read: () => T): Reader<T> {
  const track = createSubscriber((update) => subscribe(update));
  return {
    get current() {
      track();
      return read();
    },
  };
}

export function dataGridSelection<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Reader<DataGridSelectionState<TRowId, TColumnId>> {
  return reader(
    (listener) => grid.subscribe(listener),
    () => {
      const s = grid.getState();
      return {
        activeCell: s.activeCell,
        selectedCell: s.selectedCell,
        range: s.range,
      };
    },
  );
}

export function dataGridRowIds<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Reader<readonly TRowId[]> {
  return reader(
    (listener) => grid.subscribeView(listener),
    () => grid.getView().rowIds,
  );
}

export function dataGridColumnIds<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Reader<readonly TColumnId[]> {
  return reader(
    (listener) => grid.subscribeView(listener),
    () => grid.getView().columnIds,
  );
}

export function dataGridModule<TState, TApi, TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  name: string,
): { readonly api: TApi | undefined; readonly state: Reader<TState | undefined> } {
  const mod = grid.getModule<TApi, TState>(name);
  return {
    api: mod?.api,
    state: reader(
      (listener) => (mod ? mod.subscribe(listener) : () => undefined),
      () => mod?.getState(),
    ),
  };
}

export function dataGridSizing<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Reader<DataGridSizingState<TRowId, TColumnId>> {
  return reader(
    (listener) => grid.subscribeSizing(listener),
    () => grid.getSizingState(),
  );
}

export function dataGridHistory<TRow, TRowId, TColumnId>(grid: DataGrid<TRow, TRowId, TColumnId>) {
  const store = getInternal(grid).store;
  return {
    state: reader(
      (listener) => store.subscribeHistory(listener),
      () => store.getHistoryState(),
    ),
    undo: () => grid.undo(),
    redo: () => grid.redo(),
    clearHistory: () => grid.clearHistory(),
  };
}

export function dataGridClipboard<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
) {
  return {
    copy: () => grid.copySelection(),
    cut: () => grid.cutSelection(),
    pasteText: (text: string) => grid.pasteText(text),
    clearSelection: () => grid.clearSelectedCells(),
  };
}

export function dataGridAnnouncements<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridAnnouncementsOptions<TRowId, TColumnId> = {},
): DataGridAnnouncementsResult & { readonly dispose: () => void } {
  const announce = (message: string, politeness: "polite" | "assertive" = "polite"): void => {
    if (typeof document !== "undefined" && message !== "") {
      announceToPage(message, { politeness });
    }
  };

  const dispose =
    options.enabled === false
      ? () => undefined
      : subscribeGridAnnouncements(grid, (event: DataGridAnnouncementEvent<TRowId, TColumnId>) => {
          const formatted = options.format
            ? options.format(event)
            : formatDefaultAnnouncement(event);
          if (formatted) {
            announce(formatted, event.type === "edit-validation-failed" ? "assertive" : "polite");
          }
        });

  return { announce, dispose };
}

export function dataGridLayoutState<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridLayoutOptions,
) {
  return {
    getLayout: () => getDataGridLayoutState(grid, options),
    setLayout: (
      input: unknown,
      applyOptions?: DataGridLayoutOptions & { readonly merge?: boolean },
    ) => setDataGridLayoutState(grid, input, applyOptions ?? options),
  };
}

export function dataGridExport<TRow, TRowId, TColumnId>(grid: DataGrid<TRow, TRowId, TColumnId>) {
  return {
    getMatrix: (options?: DataGridExportOptions<TColumnId>) =>
      getDataGridExportMatrix(grid, options),
    exportCsv: (options?: DataGridCsvExportOptions<TColumnId>) => exportDataGridCsv(grid, options),
    importCsv: (text: string, options?: DataGridCsvImportOptions<TRowId, TColumnId>) =>
      importDataGridCsv(grid, text, options),
  };
}
