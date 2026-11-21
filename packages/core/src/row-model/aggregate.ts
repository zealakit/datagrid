import { autoCompare } from "./comparators.js";

export type AggregateName = "sum" | "avg" | "min" | "max" | "count" | "countDistinct";

export type AggregateFn<TRow = unknown> = (
  values: readonly unknown[],
  rows: readonly TRow[],
) => unknown;

function isMissing(value: unknown): boolean {
  return (
    value === null || value === undefined || (typeof value === "number" && Number.isNaN(value))
  );
}

function numbers(values: readonly unknown[]): number[] {
  const out: number[] = [];

  for (const value of values) {
    if (isMissing(value)) {
      continue;
    }

    const n = typeof value === "number" ? value : Number(value);

    if (!Number.isNaN(n)) {
      out.push(n);
    }
  }

  return out;
}

/**
 * Built-in aggregates. `sum`, `avg`, `min` and `max` ignore missing values (`null`, `undefined`,
 * `NaN`); `min`/`max` also work on text and dates. An empty input gives `null`, except `sum` and
 * the counts which give `0`.
 */
export const BUILTIN_AGGREGATES: Readonly<Record<AggregateName, AggregateFn>> = Object.freeze({
  sum: (values) => numbers(values).reduce((total, n) => total + n, 0),
  avg(values) {
    const list = numbers(values);

    return list.length === 0 ? null : list.reduce((total, n) => total + n, 0) / list.length;
  },
  min(values) {
    let best: unknown = null;

    for (const value of values) {
      if (!isMissing(value) && (best === null || autoCompare(value, best) < 0)) {
        best = value;
      }
    }

    return best;
  },
  max(values) {
    let best: unknown = null;

    for (const value of values) {
      if (!isMissing(value) && (best === null || autoCompare(value, best) > 0)) {
        best = value;
      }
    }

    return best;
  },
  count: (values) => values.filter((value) => !isMissing(value)).length,
  countDistinct: (values) => new Set(values.filter((value) => !isMissing(value))).size,
});

export function resolveAggregate<TRow>(
  aggregate: string | AggregateFn<TRow> | undefined,
): AggregateFn<TRow> | undefined {
  if (typeof aggregate === "function") {
    return aggregate;
  }

  return aggregate === undefined
    ? undefined
    : (BUILTIN_AGGREGATES as Record<string, AggregateFn>)[aggregate];
}
