import { getCurrentScope, onScopeDispose } from "vue";
import type { Ref } from "vue";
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
import { useStoreRef } from "./use-store.js";

export function useDataGridSelection<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Readonly<Ref<DataGridSelectionState<TRowId, TColumnId>>> {
  let cached: DataGridSelectionState<TRowId, TColumnId> | null = null;
  return useStoreRef(
    (listener) => grid.subscribe(listener),
    () => {
      const s = grid.getState();
      if (
        cached &&
        Object.is(cached.activeCell, s.activeCell) &&
        Object.is(cached.selectedCell, s.selectedCell) &&
        Object.is(cached.range, s.range)
      ) {
        return cached;
      }
      cached = {
        activeCell: s.activeCell,
        selectedCell: s.selectedCell,
        range: s.range,
      };
      return cached;
    },
  );
}

export function useDataGridRowIds<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Readonly<Ref<readonly TRowId[]>> {
  return useStoreRef(
    (listener) => grid.subscribeView(listener),
    () => grid.getView().rowIds,
  );
}

export function useDataGridColumnIds<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Readonly<Ref<readonly TColumnId[]>> {
  return useStoreRef(
    (listener) => grid.subscribeView(listener),
    () => grid.getView().columnIds,
  );
}

export function useDataGridModule<TState, TApi, TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  name: string,
): { readonly api: TApi | undefined; readonly state: Readonly<Ref<TState | undefined>> } {
  const mod = grid.getModule<TApi, TState>(name);
  const state = useStoreRef(
    (listener) => (mod ? mod.subscribe(listener) : () => undefined),
    () => mod?.getState(),
  );

  return { api: mod?.api, state };
}

export function useDataGridSizing<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Readonly<Ref<DataGridSizingState<TRowId, TColumnId>>> {
  return useStoreRef(
    (listener) => grid.subscribeSizing(listener),
    () => grid.getSizingState(),
  );
}

export function useDataGridColumnSize<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  columnId: TColumnId,
): {
  readonly width: Readonly<Ref<number | null>>;
  readonly setWidth: (width: number) => unknown;
  readonly resetWidth: () => unknown;
} {
  const store = getInternal(grid).store;
  const width = useStoreRef(
    (listener) => store.subscribeColumnSize(columnId, listener),
    () => grid.getColumnWidth(columnId),
  );
  return {
    width,
    setWidth: (next) => grid.setColumnWidth(columnId, next),
    resetWidth: () => grid.resetColumnWidth(columnId),
  };
}

export function useDataGridRowSize<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  rowId: TRowId,
): {
  readonly height: Readonly<Ref<number | null>>;
  readonly setHeight: (height: number) => unknown;
  readonly resetHeight: () => unknown;
} {
  const store = getInternal(grid).store;
  const height = useStoreRef(
    (listener) => store.subscribeRowSize(rowId, listener),
    () => grid.getRowHeight(rowId),
  );
  return {
    height,
    setHeight: (next) => grid.setRowHeight(rowId, next),
    resetHeight: () => grid.resetRowHeight(rowId),
  };
}

export function useDataGridHistory<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
) {
  const store = getInternal(grid).store;
  const state = useStoreRef(
    (listener) => store.subscribeHistory(listener),
    () => store.getHistoryState(),
  );
  return {
    state,
    undo: () => grid.undo(),
    redo: () => grid.redo(),
    clearHistory: () => grid.clearHistory(),
  };
}

export function useDataGridClipboard<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
) {
  return {
    copy: () => grid.copySelection(),
    cut: () => grid.cutSelection(),
    pasteText: (text: string) => grid.pasteText(text),
    clearSelection: () => grid.clearSelectedCells(),
  };
}

export function useDataGridAnnouncements<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridAnnouncementsOptions<TRowId, TColumnId> = {},
): DataGridAnnouncementsResult {
  const announce = (message: string, politeness: "polite" | "assertive" = "polite"): void => {
    if (typeof document !== "undefined" && message !== "") {
      announceToPage(message, { politeness });
    }
  };

  if (options.enabled !== false) {
    const unsubscribe = subscribeGridAnnouncements(
      grid,
      (event: DataGridAnnouncementEvent<TRowId, TColumnId>) => {
        const formatted = options.format ? options.format(event) : formatDefaultAnnouncement(event);
        if (formatted) {
          announce(formatted, event.type === "edit-validation-failed" ? "assertive" : "polite");
        }
      },
    );
    if (getCurrentScope()) {
      onScopeDispose(unsubscribe);
    }
  }

  return { announce };
}

export function useDataGridLayoutState<TRow, TRowId, TColumnId>(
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

export function useDataGridExport<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
) {
  return {
    getMatrix: (options?: DataGridExportOptions<TColumnId>) =>
      getDataGridExportMatrix(grid, options),
    exportCsv: (options?: DataGridCsvExportOptions<TColumnId>) => exportDataGridCsv(grid, options),
    importCsv: (text: string, options?: DataGridCsvImportOptions<TRowId, TColumnId>) =>
      importDataGridCsv(grid, text, options),
  };
}
