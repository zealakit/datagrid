import { includesText } from "./comparators.js";

export type FilterFn<TRow = unknown> = (
  cellValue: unknown,
  filterValue: unknown,
  row: TRow,
) => boolean;

export type BuiltinFilterName =
  | "includesText"
  | "equals"
  | "notEquals"
  | "inSet"
  | "between"
  | "isEmpty"
  | "isNotEmpty"
  | "startsWith"
  | "regex"
  | "expression";

const MAX_REGEX_LENGTH = 100;

function isEmptyValue(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

function comparable(value: unknown): unknown {
  return value instanceof Date ? value.getTime() : value;
}

export const equals: FilterFn = (cell, filter) => Object.is(comparable(cell), comparable(filter));

export const notEquals: FilterFn = (cell, filter) => !equals(cell, filter, undefined);

export { includesText };

export const startsWith: FilterFn = (cell, filter) => {
  const text = String(cell ?? "").toLocaleLowerCase();

  return text.startsWith(String(filter ?? "").toLocaleLowerCase());
};

export const inSet: FilterFn = (cell, filter) => {
  if (filter instanceof Set) {
    return filter.has(cell);
  }

  return (
    Array.isArray(filter) && filter.some((item) => Object.is(comparable(item), comparable(cell)))
  );
};

/** `[min, max]` inclusive; `null`/`undefined` leaves a side open. Works for numbers and dates. */
export const between: FilterFn = (cell, filter) => {
  if (!Array.isArray(filter) || isEmptyValue(cell)) {
    return false;
  }

  const value = Number(comparable(cell));
  const [min, max] = filter as [unknown, unknown];

  if (Number.isNaN(value)) {
    return false;
  }

  return (
    (isEmptyValue(min) || value >= Number(comparable(min))) &&
    (isEmptyValue(max) || value <= Number(comparable(max)))
  );
};

export const isEmpty: FilterFn = (cell) => isEmptyValue(cell);

export const isNotEmpty: FilterFn = (cell) => !isEmptyValue(cell);

const regexCache = new Map<string, RegExp | null>();

/**
 * Case-insensitive regular expression match. User-typed patterns are length-capped and a pattern
 * that fails to compile matches nothing; prefer non-regex filters for user-typed values (a
 * hostile pattern can still be slow on long text).
 */
export const regex: FilterFn = (cell, filter) => {
  const source = String(filter ?? "");

  if (source.length === 0) {
    return true;
  }

  if (source.length > MAX_REGEX_LENGTH) {
    return false;
  }

  let compiled = regexCache.get(source);

  if (compiled === undefined) {
    try {
      compiled = new RegExp(source, "i");
    } catch {
      compiled = null;
    }

    if (regexCache.size > 200) {
      regexCache.clear();
    }

    regexCache.set(source, compiled);
  }

  return compiled === null ? false : compiled.test(String(cell ?? ""));
};

export const BUILTIN_FILTERS: Readonly<Record<Exclude<BuiltinFilterName, "expression">, FilterFn>> =
  Object.freeze({
    includesText,
    equals,
    notEquals,
    inSet,
    between,
    isEmpty,
    isNotEmpty,
    startsWith,
    regex,
  });

/**
 * A boolean query tree for `filterFn: "expression"`, so query builders can sit on top without Core
 * knowing about UI. Leaves test one column with a built-in name or a custom function.
 */
export type FilterExpression<TColumnId = unknown> =
  | { readonly op: "and" | "or"; readonly args: readonly FilterExpression<TColumnId>[] }
  | { readonly op: "not"; readonly arg: FilterExpression<TColumnId> }
  | {
      readonly columnId: TColumnId;
      readonly fn?: Exclude<BuiltinFilterName, "expression"> | FilterFn;
      readonly value?: unknown;
    };

export function isFilterExpression(value: unknown): value is FilterExpression {
  return typeof value === "object" && value !== null && ("op" in value || "columnId" in value);
}
