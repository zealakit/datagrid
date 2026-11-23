/**
 * Development-only warnings. They never run in production builds and never throw. The environment
 * check is guarded with `typeof process` so an unbundled ESM build does not crash in the browser.
 */

declare const process: { readonly env?: { readonly NODE_ENV?: string } } | undefined;

const warned = new Set<string>();
const ownerWarned = new WeakMap<object, Set<string>>();
let sink: (message: string) => void = (message) => {
  console.warn(message);
};

export function isDevelopment(): boolean {
  return typeof process !== "undefined" && process?.env?.NODE_ENV !== "production";
}

/** Warns at most once per `key` (and per `owner` when given). */
export function warnOnce(key: string, message: string, owner?: object): void {
  if (!isDevelopment()) {
    return;
  }

  if (owner) {
    let keys = ownerWarned.get(owner);

    if (!keys) {
      keys = new Set();
      ownerWarned.set(owner, keys);
    }

    if (keys.has(key)) {
      return;
    }

    keys.add(key);
  } else {
    if (warned.has(key)) {
      return;
    }

    warned.add(key);
  }

  sink(`[datagrid] ${message}`);
}

/** Test hook: replaces the warning output and clears the dedupe set. Returns a restore function. */
export function setDiagnosticsSink(next: (message: string) => void): () => void {
  const previous = sink;

  sink = next;
  warned.clear();

  return () => {
    sink = previous;
    warned.clear();
  };
}

// --- live-instance leak heuristic -------------------------------------------------------------

const LIVE_INSTANCE_WARNING_THRESHOLD = 25;
let liveInstances = 0;

/** Counts a created grid. Many live grids usually mean `createDataGrid` runs on every render. */
export function trackGridCreated(): void {
  liveInstances += 1;

  if (liveInstances === LIVE_INSTANCE_WARNING_THRESHOLD) {
    warnOnce(
      "many-instances",
      `${LIVE_INSTANCE_WARNING_THRESHOLD} grid instances are alive at once. If createDataGrid runs ` +
        "during render, create the instance once outside React (or memoize it) and dispose it.",
    );
  }
}

export function trackGridDisposed(): void {
  liveInstances = Math.max(0, liveInstances - 1);
}

// --- unstable getRowId ------------------------------------------------------------------------

/** Remembers which ID each row object had; a different ID for the same object is a getRowId bug. */
export function createRowIdAuditor<TRow, TRowId>(
  getRowId: (row: TRow, index: number) => TRowId,
  owner: object,
): (rows: readonly TRow[]) => void {
  const seen = new WeakMap<object, TRowId>();

  return (rows) => {
    if (!isDevelopment()) {
      return;
    }

    rows.forEach((row, index) => {
      if (typeof row !== "object" || row === null) {
        return;
      }

      const rowId = getRowId(row, index);
      const previous = seen.get(row);

      if (previous !== undefined && !Object.is(previous, rowId)) {
        warnOnce(
          "unstable-row-id",
          "getRowId returned a different ID for the same row object. Row IDs must be stable " +
            "(do not use the array index or random values).",
          owner,
        );
      }

      seen.set(row, rowId);
    });
  };
}

// --- columns identity churn --------------------------------------------------------------------

function sameShallow(a: object, b: object): boolean {
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);

  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.is(left[key], right[key]))
  );
}

/** True when two column arrays differ by identity but every column is shallow-equal. */
export function sameColumnDefinitions(
  previous: readonly object[],
  next: readonly object[],
): boolean {
  return (
    previous !== next &&
    previous.length === next.length &&
    next.every((column, index) => sameShallow(previous[index] as object, column))
  );
}
