import {
  between as coreBetween,
  compareBy as coreCompareBy,
  compareDate as coreCompareDate,
  compareNumber as coreCompareNumber,
  compareText as coreCompareText,
  equals as coreEquals,
  flattenSubRows as coreFlattenSubRows,
  inSet as coreInSet,
  includesText as coreIncludesText,
  isEmpty as coreIsEmpty,
  isNotEmpty as coreIsNotEmpty,
  notEquals as coreNotEquals,
  regex as coreRegex,
  startsWith as coreStartsWith,
} from "@zealakit/datagrid-core/row-model";

export function compareText(a: unknown, b: unknown, locale?: string): number {
  return coreCompareText(a, b, locale);
}

export function compareNumber(a: unknown, b: unknown): number {
  return coreCompareNumber(a, b);
}

export function compareDate(a: unknown, b: unknown): number {
  return coreCompareDate(a, b);
}

export function compareBy<T>(
  key: (item: T) => unknown,
  compare?: (a: unknown, b: unknown) => number,
): (a: T, b: T) => number {
  return coreCompareBy(key, compare);
}

export function includesText(cellValue: unknown, filterValue: unknown): boolean {
  return coreIncludesText(cellValue, filterValue);
}

export function equals(cellValue: unknown, filterValue: unknown): boolean {
  return coreEquals(cellValue, filterValue, undefined);
}

export function notEquals(cellValue: unknown, filterValue: unknown): boolean {
  return coreNotEquals(cellValue, filterValue, undefined);
}

export function inSet(cellValue: unknown, filterValue: unknown): boolean {
  return coreInSet(cellValue, filterValue, undefined);
}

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

export function regex(cellValue: unknown, filterValue: unknown): boolean {
  return coreRegex(cellValue, filterValue, undefined);
}

export function flattenSubRows<TRow, TRowId>(
  roots: readonly TRow[],
  getSubRows: (row: TRow) => readonly TRow[] | undefined,
  getRowId: (row: TRow, index: number) => TRowId,
): { readonly rows: TRow[]; readonly parentIds: ReadonlyMap<TRowId, TRowId | null> } {
  return coreFlattenSubRows(roots, getSubRows, getRowId);
}
