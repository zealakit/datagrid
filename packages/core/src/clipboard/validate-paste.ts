import type { GridOperationContext } from "../foundation/index.js";
import type {
  CellChange,
  CellChangeError,
  CellChangesValidator,
  CellChangeValidator,
} from "../editing/index.js";

const DEFAULT_CONCURRENCY = 16;

export type PasteValidation<TRowId, TColumnId> =
  | { readonly status: "done"; readonly errors: readonly CellChangeError<TRowId, TColumnId>[] }
  | { readonly status: "stale" };

function resolveConcurrency(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 1
    ? Math.floor(value)
    : DEFAULT_CONCURRENCY;
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return typeof value === "object" && value !== null && "then" in value;
}

/**
 * Validates paste changes. A batch validator wins over the per-cell one. Per-cell validators run
 * through a small dependency-free pool; errors are reported in input order. When `isStale()`
 * turns true no further validation starts and the result is `stale`.
 */
export async function validatePasteChanges<TRow, TRowId, TColumnId>(
  changes: readonly CellChange<TRow, TRowId, TColumnId>[],
  options: {
    readonly validateCellChange?: CellChangeValidator<TRow, TRowId, TColumnId> | undefined;
    readonly validateCellChanges?: CellChangesValidator<TRow, TRowId, TColumnId> | undefined;
    readonly concurrency?: number | undefined;
  },
  isStale: () => boolean,
  context: GridOperationContext,
): Promise<PasteValidation<TRowId, TColumnId>> {
  const { validateCellChange, validateCellChanges } = options;

  if (validateCellChanges) {
    try {
      return { status: "done", errors: await validateCellChanges(changes, context) };
    } catch (error) {
      const first = changes[0];

      return {
        status: "done",
        errors: first ? [{ cell: first.cell, error }] : [],
      };
    }
  }

  if (!validateCellChange || changes.length === 0) {
    return { status: "done", errors: [] };
  }

  const results = new Array<CellChangeError<TRowId, TColumnId> | undefined>(changes.length);
  let next = 0;
  let stale = false;

  const worker = async (): Promise<void> => {
    while (!stale) {
      const index = next;

      next += 1;

      if (index >= changes.length) {
        return;
      }

      if (isStale()) {
        stale = true;
        return;
      }

      const change = changes[index] as CellChange<TRow, TRowId, TColumnId>;

      try {
        const pending = validateCellChange(change, context);
        const result = isThenable(pending) ? await pending : pending;

        if (!result.valid) {
          results[index] = { cell: change.cell, error: result.error };
        }
      } catch (error) {
        results[index] = { cell: change.cell, error };
      }
    }
  };

  const workers: Promise<void>[] = [];
  const count = Math.min(resolveConcurrency(options.concurrency), changes.length);

  for (let index = 0; index < count; index += 1) {
    workers.push(worker());
  }

  await Promise.all(workers);

  if (stale) {
    return { status: "stale" };
  }

  return { status: "done", errors: results.filter((entry) => entry !== undefined) };
}
