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

function readQuantifier(
  source: string,
  index: number,
): { nextIndex: number; repeating: boolean; unbounded: boolean; variable: boolean } | null {
  const ch = source[index];

  if (ch === "*" || ch === "+") {
    let next = index + 1;
    if (source[next] === "?") {
      next += 1;
    }
    return { nextIndex: next, repeating: true, unbounded: true, variable: true };
  }

  if (ch === "?") {
    let next = index + 1;
    if (source[next] === "?") {
      next += 1;
    }
    return { nextIndex: next, repeating: false, unbounded: false, variable: true };
  }

  if (ch === "{") {
    const close = source.indexOf("}", index + 1);
    if (close === -1) {
      return null;
    }
    const body = source.slice(index + 1, close);
    const match = /^(\d+)(?:,(\d*))?$/.exec(body);
    if (!match) {
      return null;
    }
    const min = Number(match[1]);
    const maxStr = match[2];
    const unbounded = maxStr === "";
    const variable = maxStr !== undefined && (unbounded || Number(maxStr) !== min);
    const repeating = maxStr === undefined ? min > 1 : unbounded ? true : Number(maxStr) > 1;
    let next = close + 1;
    if (source[next] === "?") {
      next += 1;
    }
    return { nextIndex: next, repeating, unbounded, variable };
  }

  return null;
}

const MAX_UNBOUNDED_QUANTIFIERS_PER_BRANCH = 1;
const MAX_VARIABLE_QUANTIFIERS_PER_BRANCH = 6;
const MAX_ALTERNATIONS_PER_GROUP = 16;

/**
 * Static ReDoS guard: rejects backreferences, nested quantifiers, and quantified alternations
 * before `new RegExp` is ever invoked.
 */
function isSafeRegexPattern(source: string): boolean {
  let pos = 0;

  function parseGroup(isTopLevel: boolean): {
    safe: boolean;
    hasQuantifier: boolean;
    hasAlternation: boolean;
  } {
    let hasQuantifier = false;
    let hasAlternation = false;
    let branchUnboundedCount = 0;
    let branchVariableCount = 0;
    let alternationCount = 0;

    while (pos < source.length) {
      const ch = source[pos];

      if (ch === ")") {
        if (!isTopLevel) {
          pos += 1;
          return { safe: true, hasQuantifier, hasAlternation };
        }
        return { safe: false, hasQuantifier, hasAlternation };
      }

      if (ch === "|") {
        hasAlternation = true;
        alternationCount += 1;
        if (alternationCount > MAX_ALTERNATIONS_PER_GROUP) {
          return { safe: false, hasQuantifier, hasAlternation };
        }
        branchUnboundedCount = 0;
        branchVariableCount = 0;
        pos += 1;
        continue;
      }

      if (ch === "*" || ch === "+" || ch === "?") {
        return { safe: false, hasQuantifier, hasAlternation };
      }

      let atomHasQuantifier = false;
      let atomHasAlternation = false;

      if (ch === "\\") {
        pos += 1;
        if (pos >= source.length) {
          return { safe: false, hasQuantifier, hasAlternation };
        }
        const esc = source[pos] as string;
        if (esc >= "1" && esc <= "9") {
          return { safe: false, hasQuantifier, hasAlternation };
        }
        if (esc === "k" && source[pos + 1] === "<") {
          return { safe: false, hasQuantifier, hasAlternation };
        }
        pos += 1;
      } else if (ch === "[") {
        pos += 1;
        if (source[pos] === "^") {
          pos += 1;
        }
        if (source[pos] === "]") {
          pos += 1;
        }
        while (pos < source.length && source[pos] !== "]") {
          if (source[pos] === "\\") {
            pos += 2;
          } else {
            pos += 1;
          }
        }
        if (pos >= source.length) {
          return { safe: false, hasQuantifier, hasAlternation };
        }
        pos += 1;
      } else if (ch === "(") {
        pos += 1;
        if (source[pos] === "?") {
          pos += 1;
          if (source[pos] === ":" || source[pos] === "=" || source[pos] === "!") {
            pos += 1;
          } else if (source[pos] === "<") {
            pos += 1;
            if (source[pos] === "=" || source[pos] === "!") {
              pos += 1;
            } else {
              const nameEnd = source.indexOf(">", pos);
              if (nameEnd === -1) {
                return { safe: false, hasQuantifier, hasAlternation };
              }
              pos = nameEnd + 1;
            }
          }
        }
        const inner = parseGroup(false);
        if (!inner.safe) {
          return { safe: false, hasQuantifier, hasAlternation };
        }
        atomHasQuantifier = inner.hasQuantifier;
        atomHasAlternation = inner.hasAlternation;
      } else {
        pos += 1;
      }

      const quant = readQuantifier(source, pos);
      if (quant) {
        if (quant.repeating && (atomHasQuantifier || atomHasAlternation)) {
          return { safe: false, hasQuantifier, hasAlternation };
        }
        if (quant.unbounded) {
          branchUnboundedCount += 1;
          if (branchUnboundedCount > MAX_UNBOUNDED_QUANTIFIERS_PER_BRANCH) {
            return { safe: false, hasQuantifier, hasAlternation };
          }
        }
        if (quant.variable) {
          branchVariableCount += 1;
          if (branchVariableCount > MAX_VARIABLE_QUANTIFIERS_PER_BRANCH) {
            return { safe: false, hasQuantifier, hasAlternation };
          }
        }
        hasQuantifier = true;
        pos = quant.nextIndex;
        // Reject stacked quantifiers like `a++` or `a*+`.
        if (readQuantifier(source, pos) !== null) {
          return { safe: false, hasQuantifier, hasAlternation };
        }
      } else {
        if (atomHasQuantifier) {
          hasQuantifier = true;
        }
        if (atomHasAlternation) {
          hasAlternation = true;
        }
      }
    }

    return { safe: isTopLevel, hasQuantifier, hasAlternation };
  }

  return parseGroup(true).safe;
}

/**
 * Case-insensitive regular expression match. User-typed patterns are length-capped and validated
 * against nested/ambiguous quantifiers and backreferences; rejected or invalid patterns match
 * nothing.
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
    if (!isSafeRegexPattern(source)) {
      compiled = null;
    } else {
      try {
        compiled = new RegExp(source, "i");
      } catch {
        compiled = null;
      }
    }

    if (regexCache.size > 200) {
      regexCache.clear();
    }

    regexCache.set(source, compiled);
  }

  return compiled === null ? false : compiled.test(String(cell ?? ""));
};

export const BUILTIN_FILTERS: Readonly<Record<Exclude<BuiltinFilterName, "expression">, FilterFn>> =
  Object.freeze(
    Object.assign(Object.create(null), {
      includesText,
      equals,
      notEquals,
      inSet,
      between,
      isEmpty,
      isNotEmpty,
      startsWith,
      regex,
    }),
  );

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
