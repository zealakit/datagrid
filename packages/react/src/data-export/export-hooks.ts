import { useCallback } from "react";
import { exportDataGridCsv, getDataGridExportMatrix, getDataGridPrintModel } from "./export.js";
import type {
  DataGrid,
  DataGridCsvExportOptions,
  DataGridExportMatrix,
  DataGridExportOptions,
  DataGridPrintModel,
} from "../types/index.js";

function escapeStyleText(css: string): string {
  return css.replace(/<\/style/gi, "<\\/style");
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Starts a browser download of `text`. The Blob URL is revoked right after the click. Writing to disk
 * stays with the browser; nothing is uploaded.
 */
export function downloadText(
  filename: string,
  text: string,
  type = "text/csv;charset=utf-8",
): void {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return;
  }

  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  // Revoke after the click has been dispatched.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** `<table>` HTML for a print model; every value is escaped. */
export function printModelToHtml<TColumnId>(model: DataGridPrintModel<TColumnId>): string {
  const head = model.headerRows
    .map(
      (row) =>
        `<tr>${row
          .map((cell) => `<th colspan="${cell.colSpan}">${escapeHtml(cell.label)}</th>`)
          .join("")}</tr>`,
    )
    .join("");
  const body = model.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`)
    .join("");

  return `<table><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

/**
 * Prints the grid through a hidden iframe holding a plain, non-virtualized `<table>` (all rows of the
 * chosen scope). Add `@media print` rules through `styles` if you need them.
 */
export function printDataGrid<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridExportOptions<TColumnId> & {
    readonly title?: string;
    readonly styles?: string;
  },
): void {
  if (typeof document === "undefined") {
    return;
  }

  const frame = document.createElement("iframe");

  frame.style.position = "fixed";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.style.visibility = "hidden";
  document.body.append(frame);

  const doc = frame.contentDocument;
  const view = frame.contentWindow;

  if (!doc || !view) {
    frame.remove();
    return;
  }

  const model = getDataGridPrintModel(grid, options);

  doc.open();
  doc.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(options?.title ?? "")}</title><style>table{border-collapse:collapse}th,td{border:1px solid #888;padding:2px 6px;text-align:left}${escapeStyleText(options?.styles ?? "")}</style></head><body>${printModelToHtml(model)}</body></html>`,
  );
  doc.close();
  view.addEventListener("afterprint", () => frame.remove(), { once: true });
  view.focus();
  view.print();
}

/** Export helpers bound to one grid. */
export function useDataGridExport<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): {
  readonly toCsv: (options?: DataGridCsvExportOptions<TColumnId>) => string;
  readonly getMatrix: (
    options?: DataGridExportOptions<TColumnId>,
  ) => DataGridExportMatrix<TRowId, TColumnId>;
  readonly download: (filename: string, options?: DataGridCsvExportOptions<TColumnId>) => void;
  readonly print: (
    options?: DataGridExportOptions<TColumnId> & { readonly title?: string },
  ) => void;
} {
  const toCsv = useCallback(
    (options?: DataGridCsvExportOptions<TColumnId>) => exportDataGridCsv(grid, options),
    [grid],
  );
  const getMatrix = useCallback(
    (options?: DataGridExportOptions<TColumnId>) => getDataGridExportMatrix(grid, options),
    [grid],
  );
  const download = useCallback(
    (filename: string, options?: DataGridCsvExportOptions<TColumnId>) => {
      downloadText(filename, exportDataGridCsv(grid, { bom: true, ...options }));
    },
    [grid],
  );
  const print = useCallback(
    (options?: DataGridExportOptions<TColumnId> & { readonly title?: string }) =>
      printDataGrid(grid, options),
    [grid],
  );

  return { toCsv, getMatrix, download, print };
}
