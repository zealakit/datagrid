/**
 * Result vocabulary helpers. Every command result carries a string `status`:
 * `disabled` (a capability is off) · `not-configured` (a handler is missing) · `invalid-*` (unknown
 * ID/session/plan) · `in-progress` (write lock held) · `stale` (data changed) · `unchanged` (no-op).
 */

const SUCCESS_STATUSES: ReadonlySet<string> = new Set([
  "committed",
  "pasted",
  "cut",
  "cleared",
  "copied",
  "undone",
  "redone",
  "updated",
  "started",
  "cancelled",
  "navigated",
  "range-extended",
  "selection-changed",
  "edit-started",
  "edit-cancelled",
  "commit-completed",
  "ready",
]);

const NOOP_STATUSES: ReadonlySet<string> = new Set([
  "unchanged",
  "noop",
  "no-selection",
  "no-data",
  "no-range",
  "no-target",
  "ignored",
]);

export type WithStatus = { readonly status: string };

/** True when the command did what was asked (it changed something or advanced state). */
export function isDataGridSuccess<TResult extends WithStatus>(result: TResult): boolean {
  return SUCCESS_STATUSES.has(result.status);
}

/** True when the command was valid but had nothing to do. */
export function isDataGridNoop<TResult extends WithStatus>(result: TResult): boolean {
  return NOOP_STATUSES.has(result.status);
}

export type DataGridErrorInfo = {
  readonly code: string;
  readonly details: Readonly<Record<string, unknown>>;
};

/** Narrows a thrown value to a grid error carrying a stable `DG####` code and `details`. */
export function isDataGridError(error: unknown): error is Error & DataGridErrorInfo {
  if (!(error instanceof Error)) {
    return false;
  }

  const code = (error as unknown as { code?: unknown }).code;

  return typeof code === "string" && /^DG\d{4}$/.test(code);
}
