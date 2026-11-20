import {
  between as coreBetween,
  compareBy as coreCompareBy,
  compareDate as coreCompareDate,
  compareNumber as coreCompareNumber,
  compareText as coreCompareText,
  equals as coreEquals,
  inSet as coreInSet,
  includesText as coreIncludesText,
  isEmpty as coreIsEmpty,
  isNotEmpty as coreIsNotEmpty,
  notEquals as coreNotEquals,
  regex as coreRegex,
  startsWith as coreStartsWith,
} from "@zealakit/datagrid-core/row-model";

/*
 * Named, tree-shakeable helpers for column `sort.comparator` and `filter.fn`. They are thin
 * wrappers so the published declarations never reference Core types.
 */

/** Natural text order via `Intl.Collator` (numeric, so "item 2" < "item 10"). */
export function compareText(a: unknown, b: unknown, locale?: string): number {
  return coreCompareText(a, b, locale);
}

export function compareNumber(a: unknown, b: unknown): number {
  return coreCompareNumber(a, b);
}

export function compareDate(a: unknown, b: unknown): number {
  return coreCompareDate(a, b);
}

/** Builds a comparator from a key function. */
export function compareBy<T>(
  key: (item: T) => unknown,
  compare?: (a: unknown, b: unknown) => number,
): (a: T, b: T) => number {
  return coreCompareBy(key, compare);
}

/** Case- and diacritic-insensitive "contains". */
export function includesText(cellValue: unknown, filterValue: unknown): boolean {
  return coreIncludesText(cellValue, filterValue);
}

export function equals(cellValue: unknown, filterValue: unknown): boolean {
  return coreEquals(cellValue, filterValue, undefined);
}

export function notEquals(cellValue: unknown, filterValue: unknown): boolean {
  return coreNotEquals(cellValue, filterValue, undefined);
}

/** `filterValue` is a `Set` or array of accepted values. */
export function inSet(cellValue: unknown, filterValue: unknown): boolean {
  return coreInSet(cellValue, filterValue, undefined);
}

/** `filterValue` is `[min, max]` (inclusive; `null` leaves a side open). Numbers and dates. */
export function between(cellValue: unknown, filterValue: unknown): boolean {
  return coreBetween(cellValue, filterValue, undefined);
}

export function isEmpty(cellValue: unknown): boolean {
  return coreIsEmpty(cellValue, undefined, undefined);
}

export function isNotEmpty(cellValue: unknown): boolean {
  return coreIsNotEmpty(cellValue, undefined, undefined);
}

export function startsWith(cellValue: unknown, filterValue: unknown): boolean {
  return coreStartsWith(cellValue, filterValue, undefined);
}

/**
 * Case-insensitive regular expression match. The pattern is length-capped and a pattern that fails
 * to compile matches nothing. Prefer non-regex filters for user-typed values.
 */
export function regex(cellValue: unknown, filterValue: unknown): boolean {
  return coreRegex(cellValue, filterValue, undefined);
}
