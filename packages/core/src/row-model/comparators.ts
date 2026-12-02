/**
 * Built-in comparators. All return a negative, zero or positive number and never throw.
 * Text uses `Intl.Collator` (cached per locale) with `numeric: true`, so "item 2" < "item 10".
 */

// Any character above U+007F (no control characters in the pattern).
const NON_ASCII = /[\u0080-\uffff]/;

const collators = new Map<string, Intl.Collator>();

function collatorFor(locale: string | undefined, sensitivity: Intl.CollatorOptions["sensitivity"]) {
  const key = `${locale ?? ""}|${sensitivity ?? "variant"}`;
  let collator = collators.get(key);

  if (!collator) {
    collator = new Intl.Collator(locale, { numeric: true, sensitivity });
    collators.set(key, collator);
  }

  return collator;
}

export function compareText(a: unknown, b: unknown, locale?: string): number {
  return collatorFor(locale, "variant").compare(String(a), String(b));
}

export function compareNumber(a: unknown, b: unknown): number {
  const left = typeof a === "bigint" ? a : Number(a);
  const right = typeof b === "bigint" ? b : Number(b);

  if (left < right) {
    return -1;
  }

  return left > right ? 1 : 0;
}

export function compareDate(a: unknown, b: unknown): number {
  return compareNumber(toTime(a), toTime(b));
}

function toTime(value: unknown): number {
  return value instanceof Date ? value.getTime() : new Date(value as string | number).getTime();
}

/** Builds a comparator from a key function (`compareBy((row) => row.name.length)`). */
export function compareBy<T>(
  key: (item: T) => unknown,
  compare: (a: unknown, b: unknown) => number = autoCompare,
): (a: T, b: T) => number {
  return (a, b) => compare(key(a), key(b));
}

function typeRank(value: unknown): number {
  switch (typeof value) {
    case "boolean":
      return 0;
    case "number":
    case "bigint":
      return Number.isNaN(value) ? 5 : 1;
    case "string":
      return 3;
    default:
      return value instanceof Date ? 2 : 4;
  }
}

/**
 * Orders mixed values: booleans < numbers < dates < strings < everything else (by text) < NaN.
 * Within one type the natural order applies.
 */
export function autoCompare(a: unknown, b: unknown, locale?: string): number {
  const rankA = typeRank(a);
  const rankB = typeRank(b);

  if (rankA !== rankB) {
    return rankA - rankB;
  }

  switch (rankA) {
    case 0:
      return Number(a) - Number(b);
    case 1:
      return compareNumber(a, b);
    case 2:
      return compareDate(a, b);
    case 3:
      return compareText(a, b, locale);
    case 5:
      return 0;
    default:
      return compareText(a, b, locale);
  }
}

/** Shared text matcher used by filtering and search (diacritic/case-insensitive). */
export function includesText(haystack: unknown, needle: unknown): boolean {
  const base = collatorFor(undefined, "base");
  const text = String(haystack ?? "");
  const query = String(needle ?? "");

  if (query.length === 0) {
    return true;
  }

  if (text.length < query.length) {
    return false;
  }

  // Fast path: plain ASCII on both sides needs no collation.
  if (!NON_ASCII.test(text) && !NON_ASCII.test(query)) {
    return text.toLowerCase().includes(query.toLowerCase());
  }

  for (let start = 0; start + query.length <= text.length; start += 1) {
    if (base.compare(text.slice(start, start + query.length), query) === 0) {
      return true;
    }
  }

  return false;
}
