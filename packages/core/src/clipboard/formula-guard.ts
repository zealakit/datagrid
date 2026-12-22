/**
 * Spreadsheet formula-injection guard for text that leaves the grid (OWASP "CSV injection"). A cell
 * whose text starts with `=`, `+`, `-`, `@`, tab or carriage return can run as a formula when it is
 * pasted into a spreadsheet.
 *
 * - `prefix-quote`: prefix `'`, which spreadsheets treat as a text marker (default).
 * - `off`: leave text as is.
 * - `strip`: drop the leading dangerous characters.
 *
 * Numbers, bigints, and finite numeric literals are never guarded (a negative number is not a
 * formula). The guard changes the serialized text only; the typed value in the payload is
 * untouched, so an internal copy→paste round-trip keeps the original value.
 */
export type FormulaGuardMode = "off" | "prefix-quote" | "strip";

export type ClipboardSerializePolicy = {
  readonly formulaGuard?: FormulaGuardMode;
  /** Field delimiter (one character). Defaults to a tab (TSV). */
  readonly delimiter?: string;
  /** Row separator. Defaults to `"\n"`. */
  readonly newline?: string;
};

// oxlint-disable-next-line eslint/no-control-regex -- intentionally guard leading C0 control chars before formula triggers
const DANGEROUS_START = /^[\s\u0000-\u001f\ufeff]*[=+\-@]|^[\t\r\n]/;
// oxlint-disable-next-line eslint/no-control-regex -- intentionally strip leading C0 control chars in strip mode
const DANGEROUS_RUN = /^[\s\u0000-\u001f\ufeff=+\-@]+/;
const FINITE_NUMERIC_LITERAL = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const guardedCells = new WeakSet<object>();

export function markFormulaGuarded(cell: object): void {
  guardedCells.add(cell);
}

export function isFormulaGuarded(cell: object): boolean {
  return guardedCells.has(cell);
}

/** Whether a value's text should be considered for guarding (anything but numbers). */
export function isGuardableValue(value: unknown): boolean {
  return typeof value !== "number" && typeof value !== "bigint";
}

export function guardFormulaText(text: string, mode: FormulaGuardMode): string {
  const isFiniteNumeric = FINITE_NUMERIC_LITERAL.test(text) && Number.isFinite(Number(text));
  if (mode === "off" || isFiniteNumeric || !DANGEROUS_START.test(text)) {
    return text;
  }

  return mode === "prefix-quote" ? `'${text}` : text.replace(DANGEROUS_RUN, "");
}
