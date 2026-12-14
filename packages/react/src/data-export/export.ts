import { serializeCsv } from "@zealakit/datagrid/serialization";
import {
  exportDataGridCsv as domExportDataGridCsv,
  formatCsvRowsData,
  getDataGridExportMatrix as domGetDataGridExportMatrix,
  importDataGridCsv as domImportDataGridCsv,
  isExportDataRow,
  resolveExportColumns,
  selectionExportBounds,
} from "@zealakit/datagrid-dom/shared/export-csv";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridCsvChunkOptions,
  DataGridCsvExportOptions,
  DataGridCsvImportOptions,
  DataGridExportMatrix,
  DataGridExportOptions,
  DataGridPasteTextResult,
  DataGridPrintModel,
} from "../types/index.js";

type AnyGrid = DataGrid<unknown, unknown, unknown>;

/**
 * The export matrix for apps that write XLSX themselves (SheetJS, ExcelJS): headers, typed values as
 * displayed, and column widths. Nothing is serialized and no XLSX code ships with the grid.
 */
export function getDataGridExportMatrix<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridExportOptions<TColumnId>,
): DataGridExportMatrix<TRowId, TColumnId> {
  return domGetDataGridExportMatrix(grid, options);
}

/** RFC 4180 CSV of the grid's rows. Formula-looking text is guarded (`prefix-quote`) by default. */
export function exportDataGridCsv<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridCsvExportOptions<TColumnId>,
): string {
  return domExportDataGridCsv(grid, options);
}

function waitForRows(
  grid: AnyGrid,
  start: number,
  end: number,
  activeCleanups: Set<() => void>,
): Promise<void> {
  const server = grid.server;

  if (!server) {
    return Promise.resolve();
  }

  server.ensureRange(start, end);

  return new Promise((resolve, reject) => {
    const stops: (() => void)[] = [];
    const cleanup = (): void => {
      activeCleanups.delete(cleanup);
      for (const stop of stops) {
        stop();
      }
      stops.length = 0;
    };

    const check = (): "ready" | "error" | "pending" => {
      const state = server.getLoadingState();
      const ids = grid.getView().rowIds.slice(start, end);

      if (state.blocks.size === 0 && ids.every((id) => !server.isPlaceholder(id))) {
        return "ready";
      }

      if ([...state.blocks.values()].includes("error")) {
        return "error";
      }

      return "pending";
    };

    const initial = check();
    if (initial === "ready") {
      resolve();
      return;
    }
    if (initial === "error") {
      reject(server.getLoadingState().error ?? new Error("A block failed to load."));
      return;
    }

    // The rows reach the view a microtask after the block settles, so watch both.
    const onChange = (): void => {
      const status = check();
      if (status === "ready") {
        cleanup();
        resolve();
      } else if (status === "error") {
        cleanup();
        reject(server.getLoadingState().error ?? new Error("A block failed to load."));
      }
    };

    stops.push(server.subscribeLoading(onChange), grid.subscribeView(onChange));
    activeCleanups.add(cleanup);
  });
}

/**
 * CSV in chunks (header first) for grids too large to join in memory. With a server `dataSource` each
 * chunk waits for its blocks, so an export streams the whole result block by block.
 */
export async function* exportDataGridCsvChunks<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridCsvChunkOptions<TColumnId>,
): AsyncGenerator<string, void, undefined> {
  const any = grid as unknown as AnyGrid;
  const size = Math.max(1, Math.floor(options?.chunkSize ?? 1000));
  const scope = options?.scope ?? "all";
  const resolved = resolveExportColumns(any, {
    ...(options as DataGridExportOptions<unknown>),
    scope,
  });
  let columnIds: readonly unknown[] = resolved.ids;
  let selectionRowIds: readonly unknown[] | null = null;

  if (scope === "selection") {
    const bounds = selectionExportBounds(any, columnIds);
    columnIds = bounds.columnIds;
    selectionRowIds = bounds.rowIds.filter((id) => isExportDataRow(any, id));
  }

  const getHeader = (options?.getHeader ?? String) as (id: unknown) => string;
  const headers = columnIds.map(getHeader);
  const csvOptions = {
    delimiter: options?.delimiter ?? ",",
    formulaGuard: "off" as const,
  };
  const guard = options?.formulaGuard ?? "prefix-quote";
  const store = getInternal(grid).store;
  const newline = "\r\n";
  const activeCleanups = new Set<() => void>();
  let emittedHeader = false;
  let bom = options?.bom ?? false;

  const total = (): number =>
    selectionRowIds !== null ? selectionRowIds.length : any.getView().rowIds.length;

  try {
    for (let start = 0; start < total() || !emittedHeader; start += size) {
      const end = Math.min(start + size, total());

      if (selectionRowIds === null && end > start) {
        await waitForRows(any, start, end, activeCleanups);
      }

      const rowIds =
        selectionRowIds !== null
          ? selectionRowIds.slice(start, end)
          : any
              .getView()
              .rowIds.slice(start, end)
              .filter((id) => isExportDataRow(any, id));
      const rows = rowIds.map((rowId) =>
        columnIds.map((columnId) =>
          store.getCellValue({ rowId: rowId as TRowId, columnId: columnId as TColumnId }),
        ),
      );
      const data = formatCsvRowsData(
        any,
        columnIds,
        headers,
        rows,
        { ...(options as DataGridCsvExportOptions<unknown>), formulaGuard: guard },
        !emittedHeader && options?.headers !== false,
      );
      const text = data.rows.length === 0 ? "" : serializeCsv(data, csvOptions);

      emittedHeader = true;

      if (text.length > 0) {
        yield (bom ? "\uFEFF" : "") + text + newline;
        bom = false;
      }

      if (end >= total()) {
        break;
      }
    }
  } finally {
    for (const cleanup of activeCleanups) {
      cleanup();
    }
    activeCleanups.clear();
  }
}

/**
 * Parses CSV and pastes it through the grid's normal paste planning, so editability, validation,
 * `commitCellChanges` and history all apply (one history operation).
 */
export async function importDataGridCsv<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  text: string,
  options?: DataGridCsvImportOptions<TRowId, TColumnId>,
): Promise<DataGridPasteTextResult<TRowId, TColumnId>> {
  return domImportDataGridCsv(grid, text, options);
}

/** Header rows (with column-group spans when the column layout module has groups) and display text. */
export function getDataGridPrintModel<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridExportOptions<TColumnId>,
): DataGridPrintModel<TColumnId> {
  const matrix = getDataGridExportMatrix(grid, { scope: "visible", ...options });
  const columns = new Map(grid.getView().columns.map((column) => [column.id, column] as const));
  const getHeader = (options?.getHeader ?? String) as (id: unknown) => string;
  const layout = grid.getModule<{
    getHeaderRows(): readonly {
      cells: readonly {
        id: unknown;
        kind: string;
        colSpan: number;
        columnIds: readonly unknown[];
      }[];
    }[];
  }>("columns")?.api;
  const labels: readonly { label: string; colSpan: number }[] = matrix.columnIds.map((id) => ({
    label: getHeader(id),
    colSpan: 1,
  }));
  const groupRows = (layout?.getHeaderRows() ?? []).slice(0, -1).map((row) =>
    row.cells
      .filter((cell) => cell.columnIds.some((id) => matrix.columnIds.includes(id as TColumnId)))
      .map((cell) => ({
        label: cell.kind === "group" ? String(cell.id) : "",
        colSpan: cell.colSpan,
      })),
  );

  return {
    headerRows: [...groupRows, labels],
    columnIds: matrix.columnIds,
    rows: matrix.rows.map((row) =>
      row.map((value, index) => {
        const column = columns.get(matrix.columnIds[index] as TColumnId);
        const serialize = column?.clipboardCodec?.serialize;

        return value === null || value === undefined
          ? ""
          : serialize
            ? serialize(value as never)
            : String(value);
      }),
    ),
  };
}
