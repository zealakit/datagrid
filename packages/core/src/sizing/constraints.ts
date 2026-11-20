import { GridRangeError } from "../foundation/index.js";

/**
 * Framework-agnostic sizing contracts and numeric guards.
 *
 * Sizing is intentionally separate from GridState: a resize must not notify
 * selection/cell subscribers or invalidate editing sessions.
 */

export const DEFAULT_COLUMN_WIDTH = 160;
export const DEFAULT_ROW_HEIGHT = 36;
export const MIN_COLUMN_WIDTH = 48;
export const MAX_COLUMN_WIDTH = 1200;
export const MIN_ROW_HEIGHT = 24;
export const MAX_ROW_HEIGHT = 600;

export function isFiniteSize(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function clampSize(value: number, minSize: number, maxSize: number): number {
  return Math.min(maxSize, Math.max(minSize, value));
}

export function validatePositiveSize(
  value: number | undefined,
  fallback: number,
  name: string,
): number {
  if (value === undefined) {
    return fallback;
  }

  if (!isFiniteSize(value) || value <= 0) {
    throw new GridRangeError("DG0008", `${name} must be a finite positive number.`);
  }

  return value;
}

export function validateConstraintRange(minSize: number, maxSize: number, name: string): void {
  if (!isFiniteSize(minSize) || minSize <= 0) {
    throw new GridRangeError("DG0008", `${name} minimum must be a finite positive number.`);
  }

  if (!isFiniteSize(maxSize) || maxSize <= 0) {
    throw new GridRangeError("DG0008", `${name} maximum must be a finite positive number.`);
  }

  if (minSize > maxSize) {
    throw new GridRangeError("DG0008", `${name} minimum cannot exceed maximum.`);
  }
}
