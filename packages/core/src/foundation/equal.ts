import type { CellValue } from "./types.js";

/** True for a `NaN` number. Identifiers use SameValueZero, so `NaN` equals `NaN`. */
export function isNaNIdentifier(value: unknown): boolean {
  return typeof value === "number" && Number.isNaN(value);
}

/** SameValueZero equality, matching `Map`/`Set` key comparison. */
export function sameIdentifier<T>(left: T, right: T): boolean {
  return left === right || (isNaNIdentifier(left) && isNaNIdentifier(right));
}

/** True when both lists have the same identifiers in the same order. */
export function sameIdentifierOrder<T>(left: readonly T[], right: readonly T[]): boolean {
  if (left.length !== right.length) {
    return false;
  }

  for (let index = 0; index < left.length; index += 1) {
    if (!sameIdentifier(left[index] as T, right[index] as T)) {
      return false;
    }
  }

  return true;
}

/**
 * Editing uses `Object.is` value semantics:
 * - primitives compare by value,
 * - `NaN` equals `NaN`,
 * - `-0` and `0` are different,
 * - objects compare by reference only.
 *
 * The core never deep-clones or structurally compares user values.
 */
export function valuesEqual(left: CellValue, right: CellValue): boolean {
  return Object.is(left, right);
}
