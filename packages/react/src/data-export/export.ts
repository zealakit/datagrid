import { guardFormulaText, serializeClipboardData } from "@zealakit/datagrid-core/clipboard";
import type { ClipboardCell, ClipboardData } from "@zealakit/datagrid-core/clipboard";
import { parseCsv, serializeCsv } from "@zealakit/datagrid-core/serialization";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridColumn,
  DataGridCsvChunkOptions,
  DataGridCsvExportOptions,
  DataGridCsvImportOptions,
  DataGridExportMatrix,
  DataGridExportOptions,
  DataGridPasteTextResult,
  DataGridPrintModel,
} from "../types/index.js";

type AnyGrid = DataGrid<unknown, unknown, unknown>;

function resolveColumns(
  grid: AnyGrid,
  options: DataGridExportOptions<unknown> | undefined,
): { ids: unknown[]; columns: Map<unknown, DataGridColumn<unknown, unknown, unknown>> } {
  const view = grid.getView();
  const columns = new Map(view.columns.map((column) => [column.id, column] as const));
  const scope = options?.scope ?? "all";
  let ids: unknown[];

  if (options?.columns) {
    ids = options.columns.filter((id) => columns.has(id));
  } else if (scope === "all") {
    ids = view.columns.map((column) => column.id);
  } else {
    ids = [...view.columnIds];
  }

  return { ids, columns };
}

function isDataRow(grid: AnyGrid, rowId: unknown): boolean {
  const group = grid.getModule<{ getRowKind(id: unknown): string }>("grouping");
  const kind = group?.api.getRowKind(rowId);

  return (kind === undefined || kind === "data") && !grid.server?.isPlaceholder(rowId);
}

function selectionBounds(
  grid: AnyGrid,
  ids: readonly unknown[],
): { rowIds: readonly unknown[]; columnIds: readonly unknown[] } {
  const view = grid.getView();
  const range = grid.getRange();
  const state = grid.getState();
  const cell = state.selectedCell ?? state.activeCell;
  const rowStart = range ? range.rowStart : cell?.rowId;
  const rowEnd = range ? range.rowEnd : cell?.rowId;
  const columnStart = range ? range.columnStart : cell?.columnId;
  const columnEnd = range ? range.columnEnd : cell?.columnId;

  if (rowStart === undefined || columnStart === undefined) {
    return { rowIds: [], columnIds: [] };
  }

  const first = view.rowIds.indexOf(rowStart);
  const last = view.rowIds.indexOf(rowEnd);
  const columnFirst = view.columnIds.indexOf(columnStart);
  const columnLast = view.columnIds.indexOf(columnEnd);

  return {
    rowIds: first < 0 || last < 0 ? [] : view.rowIds.slice(first, last + 1),
    columnIds:
      columnFirst < 0 || columnLast < 0
        ? []
        : view.columnIds.slice(columnFirst, columnLast + 1).filter((id) => ids.includes(id)),
  };
}

/**
 * The export matrix for apps that write XLSX themselves (SheetJS, ExcelJS): headers, typed values as
 * displayed, and column widths. Nothing is serialized and no XLSX code ships with the grid.
 */
export function getDataGridExportMatrix<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridExportOptions<TColumnId>,
): DataGridExportMatrix<TRowId, TColumnId> {
  const any = grid as unknown as AnyGrid;
  const store = getInternal(grid).store;
  const resolved = resolveColumns(any, options as DataGridExportOptions<unknown>);
  let columnIds: readonly unknown[] = resolved.ids;
  let candidateRows: readonly unknown[] = any.getView().rowIds;

  if ((options?.scope ?? "all") === "selection") {
    const bounds = selectionBounds(any, columnIds);

    columnIds = bounds.columnIds;
    candidateRows = bounds.rowIds;
  }

  const rowIds = candidateRows.filter((rowId) => isDataRow(any, rowId));
  const getHeader = (options?.getHeader ?? String) as (id: unknown) => string;

  return {
    columnIds: columnIds as TColumnId[],
    rowIds: rowIds as TRowId[],
    headers: columnIds.map(getHeader),
    rows: rowIds.map((rowId) =>
      columnIds.map((columnId) =>
        store.getCellValue({ rowId: rowId as TRowId, columnId: columnId as TColumnId }),
      ),
    ),
    columnWidths: columnIds.map((columnId) => any.getColumnWidth(columnId) ?? 0),
  };
}

function toCell(
  value: unknown,
  column: DataGridColumn<unknown, unknown, unknown> | undefined,
  guard: "off" | "prefix-quote" | "strip",
): ClipboardCell {
  if (value === null || value === undefined) {
    return { kind: "empty" };
  }

  if (typeof value === "number" || typeof value === "bigint") {
    return { kind: "value", value, text: String(value) };
  }

  const serialize = column?.clipboardCodec?.serialize;
  const text = serialize
    ? serialize(value as never)
    : typeof value === "string"
      ? value
      : String(value);
  const mode = column?.clipboardCodec?.formulaGuard ?? guard;

  return { kind: "value", value: text, text: guardFormulaText(text, mode) };
}

function matrixToData(
  grid: AnyGrid,
  matrix: DataGridExportMatrix<unknown, unknown>,
  options: DataGridCsvExportOptions<unknown> | undefined,
  rows: readonly (readonly unknown[])[] = matrix.rows,
  withHeader = options?.headers !== false,
): ClipboardData {
  const guard = options?.formulaGuard ?? "prefix-quote";
  const columns = new Map(grid.getView().columns.map((column) => [column.id, column] as const));
  const header: ClipboardCell[] = withHeader
    ? matrix.headers.map((text) => ({
        kind: "value",
        value: text,
        text: guardFormulaText(text, guard),
      }))
    : [];
  const body = rows.map((row) =>
    row.map((value, index) => toCell(value, columns.get(matrix.columnIds[index]), guard)),
  );

  return { rows: withHeader ? [header, ...body] : body };
}

/** RFC 4180 CSV of the grid's rows. Formula-looking text is guarded (`prefix-quote`) by default. */
export function exportDataGridCsv<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridCsvExportOptions<TColumnId>,
): string {
  const any = grid as unknown as AnyGrid;
  const matrix = getDataGridExportMatrix(grid, options) as DataGridExportMatrix<unknown, unknown>;

  return serializeCsv(matrixToData(any, matrix, options as DataGridCsvExportOptions<unknown>), {
    delimiter: options?.delimiter ?? ",",
    bom: options?.bom ?? false,
    formulaGuard: "off",
  });
}

function waitForRows(grid: AnyGrid, start: number, end: number): Promise<void> {
  const server = grid.server;

  if (!server) {
    return Promise.resolve();
  }

  server.ensureRange(start, end);

  return new Promise((resolve, reject) => {
    const check = (): boolean => {
      const state = server.getLoadingState();
      const ids = grid.getView().rowIds.slice(start, end);

      if (state.blocks.size === 0 && ids.every((id) => !server.isPlaceholder(id))) {
        return true;
      }

      if ([...state.blocks.values()].includes("error")) {
        reject(state.error ?? new Error("A block failed to load."));
        return true;
      }

      return false;
    };

    if (check()) {
      resolve();
      return;
    }

    // The rows reach the view a microtask after the block settles, so watch both.
    const stops: (() => void)[] = [];
    const onChange = (): void => {
      if (check()) {
        for (const stop of stops) {
          stop();
        }

        resolve();
      }
    };

    stops.push(server.subscribeLoading(onChange), grid.subscribeView(onChange));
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
  const first = getDataGridExportMatrix(grid, { ...options, scope: options?.scope ?? "all" });
  const columnIds = first.columnIds as readonly unknown[];
  const csvOptions = {
    delimiter: options?.delimiter ?? ",",
    formulaGuard: "off" as const,
  };
  const guard = options?.formulaGuard ?? "prefix-quote";
  const store = getInternal(grid).store;
  const newline = "\r\n";
  let emittedHeader = false;
  let bom = options?.bom ?? false;

  const total = (): number => any.getView().rowIds.length;

  for (let start = 0; start < total() || !emittedHeader; start += size) {
    const end = Math.min(start + size, total());

    if (end > start) {
      await waitForRows(any, start, end);
    }

    const rowIds = any
      .getView()
      .rowIds.slice(start, end)
      .filter((id) => isDataRow(any, id));
    const rows = rowIds.map((rowId) =>
      columnIds.map((columnId) =>
        store.getCellValue({ rowId: rowId as TRowId, columnId: columnId as TColumnId }),
      ),
    );
    const data = matrixToData(
      any,
      { ...first, rowIds, rows } as DataGridExportMatrix<unknown, unknown>,
      { ...(options as DataGridCsvExportOptions<unknown>), formulaGuard: guard },
      rows,
      !emittedHeader && options?.headers !== false,
    );
    const text = data.rows.length === 0 ? "" : serializeCsv(data, csvOptions);

    emittedHeader = true;

    if (text.length > 0) {
      yield (bom ? "﻿" : "") + text + newline;
      bom = false;
    }

    if (end >= total()) {
      break;
    }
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
  const parsed = parseCsv(text, { delimiter: options?.delimiter ?? "auto" });

  if (parsed.status !== "ok") {
    return {
      status: "failed",
      reason: parsed.status === "too-large" ? "too-large" : "parse-failed",
    };
  }

  const rows = options?.hasHeader ? parsed.data.rows.slice(1) : parsed.data.rows;
  const tsv = serializeClipboardData({ rows });

  return grid.pasteText(tsv, options?.target);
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
