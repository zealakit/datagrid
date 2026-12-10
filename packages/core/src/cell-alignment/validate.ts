import type { CellAlignment, CellHorizontalAlign, CellVerticalAlign } from "./types.js";

const HORIZONTAL_ALIGN_TOKENS = new Set<CellHorizontalAlign>(["left", "center", "right"]);

const VERTICAL_ALIGN_TOKENS = new Set<CellVerticalAlign>(["top", "middle", "bottom"]);

export function parseCellHorizontalAlign(value: unknown): CellHorizontalAlign | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  return HORIZONTAL_ALIGN_TOKENS.has(normalized as CellHorizontalAlign)
    ? (normalized as CellHorizontalAlign)
    : undefined;
}

export function parseCellVerticalAlign(value: unknown): CellVerticalAlign | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === "center") {
    return "middle";
  }
  return VERTICAL_ALIGN_TOKENS.has(normalized as CellVerticalAlign)
    ? (normalized as CellVerticalAlign)
    : undefined;
}

export function normalizeCellAlignment(
  alignment: CellAlignment | undefined,
): CellAlignment | undefined {
  if (!alignment) {
    return undefined;
  }
  const align = parseCellHorizontalAlign(alignment.align);
  const verticalAlign = parseCellVerticalAlign(alignment.verticalAlign);
  if (align === undefined && verticalAlign === undefined) {
    return undefined;
  }
  return Object.freeze({
    ...(align === undefined ? {} : { align }),
    ...(verticalAlign === undefined ? {} : { verticalAlign }),
  });
}

export function areCellAlignmentsEqual(
  left: CellAlignment | undefined,
  right: CellAlignment | undefined,
): boolean {
  return left?.align === right?.align && left?.verticalAlign === right?.verticalAlign;
}
