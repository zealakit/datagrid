import type { CellAddress } from "../foundation/index.js";
import type { GridModule } from "../modules/index.js";
import { includesNormalizedText, normalizeSearchText } from "./comparators.js";

export type SearchOptions<TColumnId> = {
  /** Restrict the search to these columns. Defaults to every column. */
  readonly columns?: readonly TColumnId[];
  readonly matchCase?: boolean;
  /** Match only cells whose whole text equals the query. */
  readonly wholeCell?: boolean;
  /** Stop collecting after this many matches (default 10 000). */
  readonly maxMatches?: number;
};

export type SearchState = {
  readonly query: string;
  readonly matchCount: number;
  /** Index of the current match in navigation order, or -1. */
  readonly currentIndex: number;
  /** True when scanning stopped at `maxMatches`. */
  readonly truncated: boolean;
};

export type ReplaceResult<TRowId, TColumnId> = {
  readonly status: "replaced" | "no-match" | "failed";
  /** Number of cells written. */
  readonly replaced: number;
  /** Matches left alone: not editable, or the column codec rejected the new text. */
  readonly skipped: readonly CellAddress<TRowId, TColumnId>[];
  /** The grouped write's own status when the write did not commit (validation, commit, ...). */
  readonly writeStatus?: string;
};

export type SearchApi<TRowId, TColumnId> = {
  /** An empty query clears the search. */
  setQuery(query: string, options?: SearchOptions<TColumnId>): void;
  clearSearch(): void;
  /** Moves the active cell to the next match (wrapping). Returns it, or `null` without matches. */
  next(): CellAddress<TRowId, TColumnId> | null;
  previous(): CellAddress<TRowId, TColumnId> | null;
  getMatches(): readonly CellAddress<TRowId, TColumnId>[];
  isMatch(cell: CellAddress<TRowId, TColumnId>): boolean;
  isCurrent(cell: CellAddress<TRowId, TColumnId>): boolean;
  getSearchState(): SearchState;
  /**
   * Replaces the query in the current match (set by `next`/`previous`). One history operation;
   * a typed column's `clipboardCodec.parse` converts the new text. Not bound to any shortcut.
   */
  replaceCurrent(replacement: string): Promise<ReplaceResult<TRowId, TColumnId>>;
  /** Replaces in every editable match as one grouped write and one history operation. */
  replaceAll(replacement: string): Promise<ReplaceResult<TRowId, TColumnId>>;
};

export const SEARCH_MODULE_NAME = "search";

const DEFAULT_MAX_MATCHES = 10_000;
const IDLE: SearchState = Object.freeze({
  query: "",
  matchCount: 0,
  currentIndex: -1,
  truncated: false,
});

/**
 * Find-and-highlight (not filtering): computes matching cells in navigation order, capped at
 * `maxMatches`. Cells whose match or current flag flips are notified individually.
 */
export function createSearchModule<TRow, TRowId, TColumnId>(): GridModule<
  TRow,
  TRowId,
  TColumnId,
  SearchApi<TRowId, TColumnId>,
  SearchState
> {
  return {
    name: SEARCH_MODULE_NAME,
    init(kernel) {
      let query = "";
      let settings: SearchOptions<TColumnId> = {};
      let matches: CellAddress<TRowId, TColumnId>[] = [];
      let matchKeys = new Map<TRowId, Set<TColumnId>>();
      let current = -1;
      let truncated = false;
      let state: SearchState = IDLE;
      let computedFor: { dataVersion: number; rowIds: readonly TRowId[] } | null = null;
      const listeners = new Set<() => void>();

      function createCellMatcher(): (text: string) => boolean {
        if (settings.wholeCell) {
          if (settings.matchCase) {
            return (text) => text === query;
          }
          const lowerQuery = query.toLocaleLowerCase();
          return (text) => text.toLocaleLowerCase() === lowerQuery;
        }

        if (settings.matchCase) {
          return (text) => text.includes(query);
        }

        const normalizedQuery = normalizeSearchText(query);
        return (text) => includesNormalizedText(text, query, normalizedQuery);
      }

      function scan(): void {
        const order = kernel.getNavigationOrder();
        const { rows, dataVersion } = kernel.getState();
        const limit = settings.maxMatches ?? DEFAULT_MAX_MATCHES;
        const columns = (settings.columns ?? order.columnIds)
          .map((columnId) => kernel.getColumn(columnId))
          .filter((column) => column !== undefined);
        const next: CellAddress<TRowId, TColumnId>[] = [];
        const matchesCell = createCellMatcher();

        truncated = false;

        scanning: for (let index = 0; index < order.rowIds.length; index += 1) {
          const row = rows[index] as TRow;
          const rowId = order.rowIds[index] as TRowId;

          for (const column of columns) {
            if (matchesCell(String(column.getValue(row) ?? ""))) {
              if (next.length >= limit) {
                truncated = true;
                break scanning;
              }

              next.push({ rowId, columnId: column.id });
            }
          }
        }

        matches = next;
        matchKeys = new Map();

        for (const cell of matches) {
          let set = matchKeys.get(cell.rowId);

          if (!set) {
            set = new Set();
            matchKeys.set(cell.rowId, set);
          }

          set.add(cell.columnId);
        }

        computedFor = { dataVersion, rowIds: order.rowIds };
      }

      /** Recomputes lazily when data or the displayed order changed since the last scan. */
      function ensure(): void {
        if (query === "") {
          return;
        }

        const { dataVersion } = kernel.getState();
        const rowIds = kernel.getNavigationOrder().rowIds;

        if (
          !computedFor ||
          computedFor.dataVersion !== dataVersion ||
          computedFor.rowIds !== rowIds
        ) {
          const previous = current >= 0 ? matches[current] : undefined;

          scan();
          current = previous
            ? matches.findIndex(
                (cell) =>
                  Object.is(cell.rowId, previous.rowId) &&
                  Object.is(cell.columnId, previous.columnId),
              )
            : -1;
          // Reads can trigger a rescan, so only refresh the snapshot here; listeners are told by
          // commands and view changes, never from inside a read.
          refreshState();
        }
      }

      function refreshState(): void {
        state = Object.freeze({
          query,
          matchCount: matches.length,
          currentIndex: current,
          truncated,
        });
      }

      function publish(): void {
        refreshState();

        for (const listener of [...listeners]) {
          listener();
        }
      }

      function reset(nextQuery: string, nextSettings: SearchOptions<TColumnId>): void {
        const previous = matches;
        const previousCurrent = current >= 0 ? matches[current] : undefined;

        query = nextQuery;
        settings = nextSettings;
        current = -1;

        if (query === "") {
          matches = [];
          matchKeys = new Map();
          computedFor = null;
          truncated = false;
        } else {
          scan();
        }

        const changed = new Map<string, CellAddress<TRowId, TColumnId>>();
        const touch = (cell: CellAddress<TRowId, TColumnId>) => {
          changed.set(`${String(cell.rowId)}\u0000${String(cell.columnId)}`, cell);
        };

        previous.forEach(touch);
        matches.forEach(touch);

        if (previousCurrent) {
          touch(previousCurrent);
        }

        state = query === "" ? IDLE : state;
        publish();

        if (changed.size > 0) {
          kernel.notifyCells([...changed.values()]);
        }
      }

      function go(step: 1 | -1): CellAddress<TRowId, TColumnId> | null {
        ensure();

        if (matches.length === 0) {
          return null;
        }

        const previous = current >= 0 ? matches[current] : undefined;

        current =
          current < 0
            ? step === 1
              ? 0
              : matches.length - 1
            : (current + step + matches.length) % matches.length;

        const target = matches[current] as CellAddress<TRowId, TColumnId>;

        kernel.selectCell(target);
        publish();
        kernel.notifyCells(previous ? [previous, target] : [target]);

        return target;
      }

      function replacedText(text: string, replacement: string): string {
        if (settings.wholeCell) {
          return replacement;
        }

        const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        return text.replace(
          new RegExp(escaped, settings.matchCase ? "g" : "gi"),
          () => replacement,
        );
      }

      async function replaceCells(
        cells: readonly CellAddress<TRowId, TColumnId>[],
        replacement: string,
      ): Promise<ReplaceResult<TRowId, TColumnId>> {
        if (cells.length === 0) {
          return { status: "no-match", replaced: 0, skipped: [] };
        }

        const entries: { cell: CellAddress<TRowId, TColumnId>; value: unknown }[] = [];
        const skipped: CellAddress<TRowId, TColumnId>[] = [];

        for (const cell of cells) {
          const row = kernel.getSourceRow(cell.rowId);
          const column = kernel.getColumn(cell.columnId);

          if (row === undefined || !column || !kernel.isCellEditable(cell)) {
            skipped.push(cell);
            continue;
          }

          const text = replacedText(String(column.getValue(row) ?? ""), replacement);

          try {
            entries.push({
              cell,
              value: column.clipboardCodec?.parse ? column.clipboardCodec.parse(text) : text,
            });
          } catch {
            skipped.push(cell);
          }
        }

        if (entries.length === 0) {
          return { status: "no-match", replaced: 0, skipped };
        }

        const write = await kernel.applyCellValues(entries, "replace");

        if (write.status !== "committed" && write.status !== "unchanged") {
          return { status: "failed", replaced: 0, skipped, writeStatus: write.status };
        }

        return { status: "replaced", replaced: entries.length, skipped };
      }

      const api: SearchApi<TRowId, TColumnId> = {
        replaceCurrent(replacement) {
          ensure();

          const target = current >= 0 ? matches[current] : undefined;

          return replaceCells(target ? [target] : [], replacement);
        },
        replaceAll(replacement) {
          ensure();

          return replaceCells([...matches], replacement);
        },
        setQuery: (nextQuery, nextSettings) => reset(nextQuery, nextSettings ?? {}),
        clearSearch: () => reset("", {}),
        next: () => go(1),
        previous: () => go(-1),
        getMatches() {
          ensure();

          return matches;
        },
        isMatch(cell) {
          ensure();

          return matchKeys.get(cell.rowId)?.has(cell.columnId) === true;
        },
        isCurrent(cell) {
          ensure();

          const target = current >= 0 ? matches[current] : undefined;

          return (
            target !== undefined &&
            Object.is(target.rowId, cell.rowId) &&
            Object.is(target.columnId, cell.columnId)
          );
        },
        getSearchState() {
          ensure();

          return state;
        },
      };

      return {
        api,
        getState: () => api.getSearchState(),
        subscribe(listener) {
          listeners.add(listener);

          return () => listeners.delete(listener);
        },
        onViewChange() {
          if (query !== "") {
            computedFor = null;
            ensure();
            publish();
          }
        },
      };
    },
  };
}
