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

type WithStatus = { readonly status: string };

export function isDataGridSuccess<TResult extends WithStatus>(result: TResult): boolean {
  return SUCCESS_STATUSES.has(result.status);
}

export function isDataGridNoop<TResult extends WithStatus>(result: TResult): boolean {
  return NOOP_STATUSES.has(result.status);
}

export type DataGridErrorInfo = {
  readonly code: string;
  readonly details: Readonly<Record<string, unknown>>;
};

export function isDataGridError(error: unknown): error is Error & DataGridErrorInfo {
  if (!(error instanceof Error)) {
    return false;
  }

  const code = (error as unknown as { code?: unknown }).code;

  return typeof code === "string" && /^DG\d{4}$/.test(code);
}
