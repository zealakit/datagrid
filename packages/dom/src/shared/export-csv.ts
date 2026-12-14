import { guardFormulaText, serializeClipboardData } from "@zealakit/datagrid/clipboard";
import type { ClipboardCell, ClipboardData } from "@zealakit/datagrid/clipboard";
import { parseCsv, serializeCsv } from "@zealakit/datagrid/serialization";
import { getInternal } from "./internal.js";
import type {
  DataGrid,
  DataGridColumn,
  DataGridCsvExportOptions,
  DataGridCsvImportOptions,
  DataGridExportMatrix,
  DataGridExportOptions,
  DataGridPasteTextResult,
} from "../types/index.js";

type AnyGrid = DataGrid<unknown, unknown, unknown>;

export function resolveExportColumns(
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

export function isExportDataRow(grid: AnyGrid, rowId: unknown): boolean {
  const group = grid.getModule<{ getRowKind(id: unknown): string }>("grouping");
  const kind = group?.api.getRowKind(rowId);

  return (kind === undefined || kind === "data") && !grid.server?.isPlaceholder(rowId);
}

export function selectionExportBounds(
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

export function getDataGridExportMatrix<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridExportOptions<TColumnId>,
): DataGridExportMatrix<TRowId, TColumnId> {
  const any = grid as unknown as AnyGrid;
  const store = getInternal(grid).store;
  const resolved = resolveExportColumns(any, options as DataGridExportOptions<unknown>);
  let columnIds: readonly unknown[] = resolved.ids;
  let candidateRows: readonly unknown[] = any.getView().rowIds;

  if ((options?.scope ?? "all") === "selection") {
    const bounds = selectionExportBounds(any, columnIds);
    columnIds = bounds.columnIds;
    candidateRows = bounds.rowIds;
  }

  const rowIds = candidateRows.filter((rowId) => isExportDataRow(any, rowId));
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
  const serialize = column?.clipboardCodec?.serialize;
  if (!serialize && (typeof value === "number" || typeof value === "bigint")) {
    return { kind: "value", value, text: String(value) };
  }
  const text = serialize
    ? serialize(value as never)
    : typeof value === "string"
      ? value
      : String(value);
  const mode = column?.clipboardCodec?.formulaGuard ?? guard;
  return { kind: "value", value: text, text: guardFormulaText(text, mode) };
}

export function formatCsvRowsData(
  grid: AnyGrid,
  columnIds: readonly unknown[],
  headers: readonly string[],
  rows: readonly (readonly unknown[])[],
  options: DataGridCsvExportOptions<unknown> | undefined,
  withHeader = options?.headers !== false,
): ClipboardData {
  const guard = options?.formulaGuard ?? "prefix-quote";
  const columns = new Map(grid.getView().columns.map((column) => [column.id, column] as const));
  const header: ClipboardCell[] = withHeader
    ? headers.map((text) => ({
        kind: "value",
        value: text,
        text: guardFormulaText(text, guard),
      }))
    : [];
  const body = rows.map((row) =>
    row.map((value, index) => toCell(value, columns.get(columnIds[index]), guard)),
  );
  return { rows: withHeader ? [header, ...body] : body };
}

export function exportDataGridCsv<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridCsvExportOptions<TColumnId>,
): string {
  const any = grid as unknown as AnyGrid;
  const matrix = getDataGridExportMatrix(grid, options) as DataGridExportMatrix<unknown, unknown>;
  return serializeCsv(
    formatCsvRowsData(
      any,
      matrix.columnIds,
      matrix.headers,
      matrix.rows,
      options as DataGridCsvExportOptions<unknown>,
    ),
    {
      delimiter: options?.delimiter ?? ",",
      bom: options?.bom ?? false,
      formulaGuard: "off",
    },
  );
}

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
  const tsv = serializeClipboardData({ rows }, { formulaGuard: "off" });

  return grid.pasteText(tsv, options?.target);
}

export function downloadText(
  filename: string,
  content: string,
  mimeType = "text/csv;charset=utf-8",
): boolean {
  if (typeof document === "undefined" || typeof Blob === "undefined") {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return true;
}
