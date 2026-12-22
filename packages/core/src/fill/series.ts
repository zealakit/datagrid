/**
 * Series inference for fill: given the source values of one line (in fill order, so the series
 * always continues forward) returns a function producing the value `index` steps after the
 * source (0 = the first filled cell), or `null` when no pattern exists (the caller copies).
 */
export type SeriesFn = (index: number) => unknown;

const EPSILON = 1e-9;

function allEqual(steps: readonly number[]): boolean {
  const first = steps[0] as number;

  return steps.every((step) => Math.abs(step - first) <= EPSILON * Math.max(1, Math.abs(first)));
}

function diffs(values: readonly number[]): number[] {
  return values.slice(1).map((value, index) => value - (values[index] as number));
}

function isDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

function numberSeries(values: readonly number[]): SeriesFn | null {
  if (values.length < 2) {
    return null;
  }

  const steps = diffs(values);

  if (!allEqual(steps)) {
    return null;
  }

  const step = steps[0] as number;
  const last = values[values.length - 1] as number;

  return (index) => {
    const next = last + step * (index + 1);

    // Trim floating point noise such as 0.30000000000000004.
    return Math.round(next * 1e12) / 1e12;
  };
}

function monthsBetween(a: Date, b: Date): number {
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
}

function sameMonthDay(a: Date, b: Date): boolean {
  return (
    a.getDate() === b.getDate() &&
    a.getHours() === b.getHours() &&
    a.getMinutes() === b.getMinutes() &&
    a.getSeconds() === b.getSeconds() &&
    a.getMilliseconds() === b.getMilliseconds()
  );
}

function dateSeries(values: readonly Date[]): SeriesFn | null {
  if (values.length < 2) {
    return null;
  }

  const last = values[values.length - 1] as Date;
  const monthSteps = values.slice(1).map((date, i) => monthsBetween(values[i] as Date, date));

  // Month steps first: the same day of the month a constant number of months apart.
  if (
    allEqual(monthSteps) &&
    (monthSteps[0] as number) !== 0 &&
    values.every((date) => sameMonthDay(date, values[0] as Date))
  ) {
    const months = monthSteps[0] as number;

    return (index) => {
      const next = new Date(last.getTime());

      next.setMonth(next.getMonth() + months * (index + 1));

      return next;
    };
  }

  const msSteps = diffs(values.map((date) => date.getTime()));

  // Day/week steps: a constant number of whole days (ignores daylight-saving shifts).
  if (allEqual(msSteps)) {
    const days = Math.round((msSteps[0] as number) / 86_400_000);

    if (days !== 0 && Math.abs((msSteps[0] as number) - days * 86_400_000) < 3_700_000) {
      return (index) => {
        const next = new Date(last.getTime());

        next.setDate(next.getDate() + days * (index + 1));

        return next;
      };
    }
  }

  return null;
}

function splitTrailingNumber(value: string): readonly [string, string] | null {
  let split = value.length;

  while (split > 0) {
    const code = value.charCodeAt(split - 1);

    if (code < 48 || code > 57) {
      break;
    }

    split -= 1;
  }

  return split === value.length ? null : [value.slice(0, split), value.slice(split)];
}

function textSeries(values: readonly string[]): SeriesFn | null {
  const parsed = values.map((value) => splitTrailingNumber(value));

  if (parsed.some((match) => match === null)) {
    return null;
  }

  const matches = parsed as readonly (readonly [string, string])[];
  const prefix = (matches[0] as readonly [string, string])[0];

  if (!matches.every((match) => match[0] === prefix)) {
    return null;
  }

  const numbers = matches.map((match) => Number(match[1]));
  const widths = matches.map((match) => match[1].length);
  const padded = widths.some(
    (width, i) => (matches[i] as readonly [string, string])[1].startsWith("0") && width > 1,
  );
  const steps = numbers.length === 1 ? [1] : diffs(numbers);

  if (!allEqual(steps)) {
    return null;
  }

  const step = steps[0] as number;
  const last = numbers[numbers.length - 1] as number;
  const width = widths[widths.length - 1] as number;

  return (index) => {
    const next = last + step * (index + 1);
    const text = String(Math.abs(next));

    if (next < 0) {
      return `${prefix}-${text}`;
    }

    return `${prefix}${padded ? text.padStart(width, "0") : text}`;
  };
}

/** Linear numbers, constant-step dates and text with a trailing number; otherwise `null`. */
export function inferSeries(values: readonly unknown[]): SeriesFn | null {
  if (values.length === 0) {
    return null;
  }

  if (
    values.every((value): value is number => typeof value === "number" && Number.isFinite(value))
  ) {
    return numberSeries(values);
  }

  if (values.every(isDate)) {
    return dateSeries(values);
  }

  if (values.every((value): value is string => typeof value === "string")) {
    return textSeries(values);
  }

  return null;
}
