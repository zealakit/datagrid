/**
 * Framework-agnostic spreadsheet header configuration and labels.
 *
 * Header labels are display-only. Persistent identity remains the stable
 * row/column ID from the grid model.
 */

export type GridHeaderOptions = {
  readonly showRowHeaders?: boolean;
  readonly showColumnHeaders?: boolean;
  readonly showCornerHeader?: boolean;
  readonly rowHeaderWidth?: number;
  readonly columnHeaderHeight?: number;
};

export type GridHeaderConfig = {
  readonly showRowHeaders: boolean;
  readonly showColumnHeaders: boolean;
  readonly showCornerHeader: boolean;
  readonly rowHeaderWidth: number;
  readonly columnHeaderHeight: number;
};

export const DEFAULT_ROW_HEADER_WIDTH = 48;
export const DEFAULT_COLUMN_HEADER_HEIGHT = 30;

export function columnIndexToLabel(columnIndex: number): string {
  if (!Number.isInteger(columnIndex) || columnIndex < 1) {
    throw new RangeError("columnIndex must be a positive integer.");
  }

  let remaining = columnIndex;
  let label = "";

  while (remaining > 0) {
    remaining -= 1;
    label = String.fromCharCode(65 + (remaining % 26)) + label;
    remaining = Math.floor(remaining / 26);
  }

  return label;
}

function headerDimension(value: number | undefined, fallback: number, name: string): number {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a finite positive number.`);
  }

  return value;
}

export function normalizeHeaderConfig(options: GridHeaderOptions | undefined): GridHeaderConfig {
  const showRowHeaders = options?.showRowHeaders ?? true;
  const showColumnHeaders = options?.showColumnHeaders ?? true;
  const showCornerHeader =
    showRowHeaders && showColumnHeaders && (options?.showCornerHeader ?? true);

  return Object.freeze({
    showRowHeaders,
    showColumnHeaders,
    showCornerHeader,
    rowHeaderWidth: headerDimension(
      options?.rowHeaderWidth,
      DEFAULT_ROW_HEADER_WIDTH,
      "rowHeaderWidth",
    ),
    columnHeaderHeight: headerDimension(
      options?.columnHeaderHeight,
      DEFAULT_COLUMN_HEADER_HEIGHT,
      "columnHeaderHeight",
    ),
  });
}
