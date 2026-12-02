import { getInternal } from "../shared/internal.js";
import type { DataGrid, DataGridAutoFitMeasurementContext } from "../types/index.js";

const IGNORED_CONTENT_SELECTOR = ["[data-data-grid-resize-handle]", "[data-auto-fit-ignore]"].join(
  ",",
);

function finitePositive(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.ceil(value)
    : undefined;
}

function elementRoot(handle: HTMLElement): HTMLElement {
  return handle.closest<HTMLElement>('[role="grid"]') ?? (handle.ownerDocument.body as HTMLElement);
}

function headerFor(handle: HTMLElement): HTMLElement | null {
  return handle.closest<HTMLElement>("[data-data-grid-column-header], [role='columnheader']");
}

function rowFor(handle: HTMLElement): HTMLElement | null {
  return handle.closest<HTMLElement>('[role="row"]');
}

function cellsFor<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  root: HTMLElement,
  matches: (cell: { rowId: TRowId; columnId: TColumnId }) => boolean,
): HTMLElement[] {
  const internal = getInternal(grid);
  const result: HTMLElement[] = [];

  for (const element of root.querySelectorAll<HTMLElement>("[data-data-grid-cell]")) {
    const cell = internal.focus.getCellForElement(element);

    if (cell && matches(cell)) {
      result.push(element);
    }
  }

  return result;
}

function contentBounds(element: HTMLElement): { width: number; height: number } | null {
  const range = element.ownerDocument.createRange();
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;

  for (const child of element.childNodes) {
    if (child instanceof Element && child.matches(IGNORED_CONTENT_SELECTOR)) {
      continue;
    }

    if (child instanceof Element) {
      const intrinsic = child.matches(
        "img, svg, canvas, video, audio, iframe, input, select, textarea",
      );
      const hasContent = child.childNodes.length > 0 || intrinsic;

      if (!hasContent) {
        continue;
      }

      if (intrinsic) {
        range.selectNode(child);
      } else {
        range.selectNodeContents(child);
      }
    } else {
      range.selectNode(child);
    }

    const rect = range.getBoundingClientRect();

    if (rect.width <= 0 && rect.height <= 0) {
      continue;
    }

    left = Math.min(left, rect.left);
    top = Math.min(top, rect.top);
    right = Math.max(right, rect.right);
    bottom = Math.max(bottom, rect.bottom);
  }

  return right > left && bottom > top ? { width: right - left, height: bottom - top } : null;
}

function measuredSize(element: HTMLElement, axis: "width" | "height"): number {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  const bounds = contentBounds(element);
  const content = bounds ? (axis === "width" ? bounds.width : bounds.height) : 0;
  const padding =
    axis === "width"
      ? Number.parseFloat(style?.paddingLeft ?? "0") + Number.parseFloat(style?.paddingRight ?? "0")
      : Number.parseFloat(style?.paddingTop ?? "0") +
        Number.parseFloat(style?.paddingBottom ?? "0");
  const border =
    axis === "width"
      ? Number.parseFloat(style?.borderLeftWidth ?? "0") +
        Number.parseFloat(style?.borderRightWidth ?? "0")
      : Number.parseFloat(style?.borderTopWidth ?? "0") +
        Number.parseFloat(style?.borderBottomWidth ?? "0");

  return Math.ceil(content + padding + border + 1);
}

function maxSize(elements: readonly HTMLElement[], axis: "width" | "height"): number | undefined {
  let max = 0;

  for (const element of elements) {
    max = Math.max(max, measuredSize(element, axis));
  }

  return max > 0 ? max : undefined;
}

/**
 * Measure mounted DOM content for a column and apply it through the existing
 * sizing command. This intentionally measures only currently mounted cells; a
 * virtualized consumer can provide `sizing.autoFit.measureColumn` to include
 * rows outside the window.
 */
export function autoFitColumn<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  columnId: TColumnId,
  handle: HTMLElement,
): void {
  const internal = getInternal(grid);
  const root = elementRoot(handle);
  const header = headerFor(handle);
  const cells = cellsFor(grid, root, (cell) => cell.columnId === columnId);
  const elements = header ? [header, ...cells] : cells;
  const custom = internal.autoFit?.measureColumn;

  if (custom) {
    try {
      const context: DataGridAutoFitMeasurementContext<TRow, TRowId, TColumnId> & {
        columnId: TColumnId;
      } = { grid, columnId, elements };

      const measured = custom(context);

      if (measured !== undefined) {
        const valid = finitePositive(measured);

        if (valid !== undefined && grid.getColumnSize(columnId)?.width !== valid) {
          grid.setColumnWidth(columnId, valid);
        }

        return;
      }
    } catch {
      // Preserve the existing size if an application measurement hook fails.
      return;
    }
  }

  const measured = maxSize(elements, "width");

  if (measured !== undefined && grid.getColumnSize(columnId)?.width !== measured) {
    grid.setColumnWidth(columnId, measured);
  }
}

/**
 * Measure mounted cells in a row at their current column widths and apply the
 * result through the existing row sizing command.
 */
export function autoFitRow<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  rowId: TRowId,
  handle: HTMLElement,
): void {
  const internal = getInternal(grid);
  const root = elementRoot(handle);
  const row = rowFor(handle);
  const cells = cellsFor(grid, root, (cell) => cell.rowId === rowId);
  const elements = row ? [...cells, row] : cells;
  const custom = internal.autoFit?.measureRow;

  if (custom) {
    try {
      const context: DataGridAutoFitMeasurementContext<TRow, TRowId, TColumnId> & {
        rowId: TRowId;
      } = { grid, rowId, elements };

      const measured = custom(context);

      if (measured !== undefined) {
        const valid = finitePositive(measured);

        if (valid !== undefined && grid.getRowSize(rowId)?.height !== valid) {
          grid.setRowHeight(rowId, valid);
        }

        return;
      }
    } catch {
      // Preserve the existing size if an application measurement hook fails.
      return;
    }
  }

  const measured = maxSize(cells, "height");

  if (measured !== undefined && grid.getRowSize(rowId)?.height !== measured) {
    grid.setRowHeight(rowId, measured);
  }
}
