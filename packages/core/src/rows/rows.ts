import type { GridModule } from "../modules/index.js";

/** Row selection (checked records), separate from the cell range. */
export type RowSelectionState<TRowId> =
  | { readonly mode: "include"; readonly ids: ReadonlySet<TRowId> }
  /** "All except": select-all is O(1) however many rows exist. */
  | { readonly mode: "exclude"; readonly ids: ReadonlySet<TRowId> };

export type RowSelectionSummary = { readonly checked: number; readonly total: number };

export type RowPlacement<TRowId> =
  | "start"
  | "end"
  | { readonly before: TRowId }
  | { readonly after: TRowId };

/** What the application is asked to apply. Core never mutates rows. */
export type RowOp<TRow, TRowId> =
  | {
      readonly type: "insert";
      readonly rows: readonly TRow[];
      readonly placement: RowPlacement<TRowId>;
    }
  | { readonly type: "delete"; readonly ids: readonly TRowId[] }
  | {
      readonly type: "move";
      readonly ids: readonly TRowId[];
      readonly placement: RowPlacement<TRowId>;
    };

export type RowCommandResult =
  | { readonly status: "committed" }
  | { readonly status: "not-configured" }
  | { readonly status: "in-progress" }
  | { readonly status: "empty" }
  | { readonly status: "unknown-row" }
  | { readonly status: "invalid-target" }
  | { readonly status: "reorder-blocked-by-sort" }
  | { readonly status: "commit-failed"; readonly error: unknown };

export type RowHistoryResult =
  | { readonly status: "undone" | "redone" }
  | { readonly status: "empty" | "not-configured" | "in-progress" }
  | { readonly status: "conflict" }
  | { readonly status: "commit-failed"; readonly error: unknown };

export type RowHistoryState = {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoDepth: number;
  readonly redoDepth: number;
};

export type RowsState<TRowId> = {
  readonly selection: RowSelectionState<TRowId>;
  /** Rows whose detail panel is open. */
  readonly expanded: ReadonlySet<TRowId>;
  readonly pinned: { readonly top: readonly TRowId[]; readonly bottom: readonly TRowId[] };
  readonly rowHistory: RowHistoryState;
};

export type RowsOptions<TRow, TRowId> = {
  readonly selection?: {
    readonly mode?: "single" | "multiple";
    readonly isRowSelectable?: (row: TRow) => boolean;
    readonly initial?: RowSelectionState<TRowId>;
    readonly onChange?: (selection: RowSelectionState<TRowId>) => void;
  };
  readonly detail?: {
    readonly canExpand?: (row: TRow) => boolean;
    readonly initialExpanded?: Iterable<TRowId>;
    readonly onChange?: (expanded: ReadonlySet<TRowId>) => void;
  };
  readonly pinnedRows?: {
    readonly top?: readonly TRowId[];
    readonly bottom?: readonly TRowId[];
  };
  /** Applies row operations to the application's data. Required for insert/delete/duplicate/move. */
  readonly commitRowChanges?: (ops: readonly RowOp<TRow, TRowId>[]) => void | Promise<void>;
  /** Creates an empty row for `insertRows({ count })`. */
  readonly createRow?: () => TRow;
  /** Copies a row for `duplicateRows`; the copy needs a new ID. */
  readonly cloneRow?: (row: TRow) => TRow;
  /** Allow `moveRows` while a sort is active (the move uses source order). */
  readonly allowReorderWhileSorted?: boolean;
  /** Row-operation undo depth. Defaults to 100; `0` disables. */
  readonly historyLimit?: number;
};

export type RowsApi<TRow, TRowId> = {
  getRowSelection(): RowSelectionState<TRowId>;
  /** Replaces the selection (controlled mode). */
  setRowSelection(selection: RowSelectionState<TRowId>): void;
  isRowChecked(rowId: TRowId): boolean;
  toggleRow(rowId: TRowId): "updated" | "unchanged" | "not-selectable";
  selectRows(rowIds: readonly TRowId[]): "updated" | "unchanged";
  /** Checks the rows between two IDs (inclusive) in displayed order, adding to the selection. */
  selectRowRange(anchorRowId: TRowId, focusRowId: TRowId): "updated" | "unchanged" | "unknown-row";
  /**
   * `"all"` uses exclude mode when every row is selectable; `"filtered"`/`"page"` check the rows
   * currently displayed. Rows hidden by filters keep their checked state.
   */
  selectAllRows(options?: {
    readonly scope?: "all" | "filtered" | "page";
  }): "updated" | "unchanged";
  clearRowSelection(): "updated" | "unchanged";
  getRowSelectionSummary(): RowSelectionSummary;
  /** Per-row subscription: only notified when that row's checked state changes. */
  subscribeRowChecked(rowId: TRowId, listener: () => void): () => void;
  /** Source row IDs currently checked. */
  getCheckedRowIds(): readonly TRowId[];

  isDetailExpanded(rowId: TRowId): boolean;
  canExpandDetail(rowId: TRowId): boolean;
  toggleDetail(rowId: TRowId): "updated" | "unchanged" | "not-expandable";
  setDetailExpanded(rowId: TRowId, expanded: boolean): "updated" | "unchanged" | "not-expandable";
  /** Stable DOM ID for `aria-controls` / the detail panel. */
  getDetailPanelId(rowId: TRowId): string;
  setRowDetailHeight(rowId: TRowId, height: number | null): void;
  getRowDetailHeight(rowId: TRowId): number | null;

  setPinnedRows(pinned: {
    readonly top?: readonly TRowId[];
    readonly bottom?: readonly TRowId[];
  }): void;
  pinRow(rowId: TRowId, side: "top" | "bottom" | null): "updated" | "unchanged" | "unknown-row";

  insertRows(options?: {
    readonly rows?: readonly TRow[];
    readonly count?: number;
    readonly placement?: RowPlacement<TRowId>;
  }): Promise<RowCommandResult>;
  /** `"selected"` deletes the checked rows. */
  deleteRows(ids: readonly TRowId[] | "selected"): Promise<RowCommandResult>;
  duplicateRows(ids: readonly TRowId[] | "selected"): Promise<RowCommandResult>;
  moveRows(ids: readonly TRowId[], placement: RowPlacement<TRowId>): Promise<RowCommandResult>;
  undoRows(): Promise<RowHistoryResult>;
  redoRows(): Promise<RowHistoryResult>;
  clearRowHistory(): void;
};

export const ROWS_MODULE_NAME = "rows";

type Entry<TRow, TRowId> = {
  readonly forward: readonly RowOp<TRow, TRowId>[];
  readonly inverse: readonly RowOp<TRow, TRowId>[];
  /** What `forward` needs: `exist` = rows must exist, `absent` = rows must not exist. */
  readonly forwardNeeds: "exist" | "absent";
  readonly ids: readonly TRowId[];
};

let detailPanelSequence = 0;

/**
 * Row features: checked-row selection (include/exclude), master-detail expansion state, top/bottom
 * pinned rows (a final pipeline stage), and row operation planners (insert, delete, duplicate,
 * move) that call `commitRowChanges` and keep a conflict-checked undo stack of their own. Core
 * never mutates rows.
 */
export function createRowsModule<TRow, TRowId, TColumnId>(
  options: RowsOptions<TRow, TRowId> = {},
): GridModule<TRow, TRowId, TColumnId, RowsApi<TRow, TRowId>, RowsState<TRowId>> {
  return {
    name: ROWS_MODULE_NAME,
    init(kernel) {
      const multiple = (options.selection?.mode ?? "multiple") === "multiple";
      const historyLimit = Math.max(0, Math.floor(options.historyLimit ?? 100));
      const listeners = new Set<() => void>();
      const rowListeners = new Map<TRowId, Set<() => void>>();
      const panelIds = new Map<TRowId, string>();
      const detailHeights = new Map<TRowId, number>();
      detailPanelSequence += 1;
      const panelPrefix = `data-grid-detail-${detailPanelSequence}`;
      let panelCounter = 0;
      let selection: RowSelectionState<TRowId> = options.selection?.initial ?? {
        mode: "include",
        ids: new Set(),
      };
      let expanded: ReadonlySet<TRowId> = new Set(options.detail?.initialExpanded ?? []);
      let pinned = {
        top: [...(options.pinnedRows?.top ?? [])],
        bottom: [...(options.pinnedRows?.bottom ?? [])],
      };
      let pinVersion = 0;
      let pinnedSnapshot = freezePinned();
      let undoStack: Entry<TRow, TRowId>[] = [];
      let redoStack: Entry<TRow, TRowId>[] = [];
      let inFlight = false;
      let state = createState();

      function freezePinned(): RowsState<TRowId>["pinned"] {
        return Object.freeze({
          top: Object.freeze([...pinned.top]),
          bottom: Object.freeze([...pinned.bottom]),
        });
      }

      function createState(): RowsState<TRowId> {
        return Object.freeze({
          selection,
          expanded,
          pinned: pinnedSnapshot,
          rowHistory: Object.freeze({
            canUndo: undoStack.length > 0,
            canRedo: redoStack.length > 0,
            undoDepth: undoStack.length,
            redoDepth: redoStack.length,
          }),
        });
      }

      function publish(previousSelection?: RowSelectionState<TRowId>): void {
        state = createState();

        if (previousSelection && previousSelection !== selection) {
          for (const [id, set] of [...rowListeners]) {
            if (checkedIn(previousSelection, id) !== checkedIn(selection, id)) {
              for (const listener of [...set]) {
                listener();
              }
            }
          }
        }

        for (const listener of [...listeners]) {
          listener();
        }
      }

      function checkedIn(current: RowSelectionState<TRowId>, id: TRowId): boolean {
        return current.mode === "include" ? current.ids.has(id) : !current.ids.has(id);
      }

      function isSelectable(id: TRowId): boolean {
        const row = kernel.getSourceRow(id);

        if (row === undefined) {
          return false;
        }

        return options.selection?.isRowSelectable ? options.selection.isRowSelectable(row) : true;
      }

      function sameSelection(a: RowSelectionState<TRowId>, b: RowSelectionState<TRowId>): boolean {
        if (a.mode !== b.mode || a.ids.size !== b.ids.size) {
          return false;
        }

        for (const id of a.ids) {
          if (!b.ids.has(id)) {
            return false;
          }
        }

        return true;
      }

      function commitSelection(next: RowSelectionState<TRowId>): "updated" | "unchanged" {
        if (sameSelection(selection, next)) {
          return "unchanged";
        }

        const previous = selection;

        selection = Object.freeze({ mode: next.mode, ids: new Set(next.ids) });
        publish(previous);
        options.selection?.onChange?.(selection);

        return "updated";
      }

      function checkedIds(): TRowId[] {
        if (selection.mode === "include") {
          return [...selection.ids].filter((id) => kernel.getSourceRow(id) !== undefined);
        }

        return kernel.getSourceRowIds().filter((id) => !selection.ids.has(id));
      }

      function displayedDataIds(): TRowId[] {
        return kernel
          .getNavigationOrder()
          .rowIds.filter((id) => kernel.getSourceRow(id) !== undefined);
      }

      function resolveIds(ids: readonly TRowId[] | "selected"): TRowId[] {
        return ids === "selected" ? checkedIds() : [...new Set(ids)];
      }

      function sourceIndexOf(id: TRowId): number {
        return kernel.getRowSourceIndex(id) ?? -1;
      }

      function exists(id: TRowId): boolean {
        return kernel.getRowSourceIndex(id) !== undefined;
      }

      // --- commit + history ---------------------------------------------------------------

      async function apply(
        ops: readonly RowOp<TRow, TRowId>[],
      ): Promise<RowCommandResult | { readonly status: "applied" }> {
        if (!options.commitRowChanges) {
          return { status: "not-configured" };
        }

        if (inFlight) {
          return { status: "in-progress" };
        }

        inFlight = true;

        try {
          await options.commitRowChanges(ops);
        } catch (error) {
          return { status: "commit-failed", error };
        } finally {
          inFlight = false;
        }

        return { status: "applied" };
      }

      function pushEntry(entry: Entry<TRow, TRowId>): void {
        if (historyLimit === 0) {
          return;
        }

        undoStack.push(entry);

        if (undoStack.length > historyLimit) {
          undoStack.splice(0, undoStack.length - historyLimit);
        }

        redoStack = [];
        publish();
      }

      async function execute(entry: Entry<TRow, TRowId>): Promise<RowCommandResult> {
        const result = await apply(entry.forward);

        if (result.status !== "applied") {
          return result;
        }

        pushEntry(entry);

        return { status: "committed" };
      }

      function predecessorOf(id: TRowId): TRowId | null {
        const index = sourceIndexOf(id);

        return index > 0 ? (kernel.getSourceRowIds()[index - 1] as TRowId) : null;
      }

      function estimatedIndex(placement: RowPlacement<TRowId>): number | null {
        if (placement === "start") {
          return 0;
        }

        if (placement === "end") {
          return kernel.getSourceRowIds().length;
        }

        const index = sourceIndexOf("before" in placement ? placement.before : placement.after);

        if (index < 0) {
          return null;
        }

        return "before" in placement ? index : index + 1;
      }

      function insertEntry(
        rows: readonly TRow[],
        placement: RowPlacement<TRowId>,
      ): Entry<TRow, TRowId> | null {
        const base = estimatedIndex(placement);

        if (base === null || rows.length === 0) {
          return null;
        }

        const ids = rows.map((row, offset) => kernel.getRowId(row, base + offset));

        return {
          forward: [{ type: "insert", rows, placement }],
          inverse: [{ type: "delete", ids }],
          forwardNeeds: "absent",
          ids,
        };
      }

      function deleteEntry(ids: readonly TRowId[]): Entry<TRow, TRowId> {
        const ordered = [...ids].sort((a, b) => sourceIndexOf(a) - sourceIndexOf(b));

        return {
          forward: [{ type: "delete", ids: ordered }],
          inverse: ordered.map((id) => {
            const before = predecessorOf(id);

            return {
              type: "insert" as const,
              rows: [kernel.getSourceRow(id) as TRow],
              placement: before === null ? ("start" as const) : { after: before },
            };
          }),
          forwardNeeds: "exist",
          ids: ordered,
        };
      }

      function conflictFree(entry: Entry<TRow, TRowId>, direction: "forward" | "inverse"): boolean {
        const needs =
          direction === "forward"
            ? entry.forwardNeeds
            : entry.forwardNeeds === "exist"
              ? "absent"
              : "exist";

        // Moves keep the rows present both ways.
        const present = entry.forward.every((op) => op.type === "move") ? "exist" : needs;

        return entry.ids.every((id) => (present === "exist" ? exists(id) : !exists(id)));
      }

      async function replay(direction: "forward" | "inverse"): Promise<RowHistoryResult> {
        if (!options.commitRowChanges) {
          return { status: "not-configured" };
        }

        if (inFlight) {
          return { status: "in-progress" };
        }

        const stack = direction === "inverse" ? undoStack : redoStack;
        const entry = stack[stack.length - 1];

        if (!entry) {
          return { status: "empty" };
        }

        if (!conflictFree(entry, direction)) {
          return { status: "conflict" };
        }

        const result = await apply(direction === "inverse" ? entry.inverse : entry.forward);

        if (result.status === "commit-failed") {
          return result;
        }

        if (result.status !== "applied") {
          return { status: result.status } as RowHistoryResult;
        }

        stack.pop();
        (direction === "inverse" ? redoStack : undoStack).push(entry);
        publish();

        return { status: direction === "inverse" ? "undone" : "redone" };
      }

      function dropFromSelection(ids: readonly TRowId[]): void {
        if (selection.mode !== "include") {
          return;
        }

        const next = new Set(selection.ids);

        for (const id of ids) {
          next.delete(id);
        }

        commitSelection({ mode: "include", ids: next });
      }

      // --- api ----------------------------------------------------------------------------

      const api: RowsApi<TRow, TRowId> = {
        getRowSelection: () => selection,
        setRowSelection(next) {
          commitSelection(next);
        },
        isRowChecked: (id) => checkedIn(selection, id),
        toggleRow(id) {
          if (!isSelectable(id)) {
            return "not-selectable";
          }

          const checked = checkedIn(selection, id);

          if (!multiple) {
            return commitSelection({ mode: "include", ids: checked ? new Set() : new Set([id]) });
          }

          const next = new Set(selection.ids);
          const present = next.has(id);

          if (present) {
            next.delete(id);
          } else {
            next.add(id);
          }

          return commitSelection({ mode: selection.mode, ids: next });
        },
        selectRows(ids) {
          const selectable = ids.filter(isSelectable);
          const picked = multiple ? selectable : selectable.slice(0, 1);

          if (selection.mode === "exclude") {
            const next = new Set(selection.ids);

            for (const id of picked) {
              next.delete(id);
            }

            return commitSelection({ mode: "exclude", ids: next });
          }

          return commitSelection({
            mode: "include",
            ids: multiple ? new Set([...selection.ids, ...picked]) : new Set(picked),
          });
        },
        selectRowRange(anchor, focus) {
          const order = kernel.getNavigationOrder().rowIds;
          const from = order.indexOf(anchor);
          const to = order.indexOf(focus);

          if (from < 0 || to < 0) {
            return "unknown-row";
          }

          return api.selectRows(order.slice(Math.min(from, to), Math.max(from, to) + 1));
        },
        selectAllRows(selectOptions) {
          if (!multiple) {
            return "unchanged";
          }

          const scope = selectOptions?.scope ?? "all";

          if (scope === "all") {
            if (!options.selection?.isRowSelectable) {
              return commitSelection({ mode: "exclude", ids: new Set() });
            }

            return commitSelection({
              mode: "include",
              ids: new Set(kernel.getSourceRowIds().filter(isSelectable)),
            });
          }

          return api.selectRows(displayedDataIds());
        },
        clearRowSelection: () => commitSelection({ mode: "include", ids: new Set() }),
        getRowSelectionSummary() {
          const total = kernel.getSourceRowIds().length;

          if (selection.mode === "include") {
            let checked = 0;

            for (const id of selection.ids) {
              if (exists(id)) {
                checked += 1;
              }
            }

            return { checked, total };
          }

          let excluded = 0;

          for (const id of selection.ids) {
            if (exists(id)) {
              excluded += 1;
            }
          }

          return { checked: total - excluded, total };
        },
        subscribeRowChecked(id, listener) {
          let set = rowListeners.get(id);

          if (!set) {
            set = new Set();
            rowListeners.set(id, set);
          }

          set.add(listener);

          return () => {
            set.delete(listener);

            if (set.size === 0) {
              rowListeners.delete(id);
            }
          };
        },
        getCheckedRowIds: checkedIds,

        isDetailExpanded: (id) => expanded.has(id),
        canExpandDetail(id) {
          const row = kernel.getSourceRow(id);

          return row !== undefined && (options.detail?.canExpand?.(row) ?? true);
        },
        toggleDetail: (id) => api.setDetailExpanded(id, !expanded.has(id)),
        setDetailExpanded(id, open) {
          if (open && !api.canExpandDetail(id)) {
            return "not-expandable";
          }

          if (expanded.has(id) === open) {
            return "unchanged";
          }

          const next = new Set(expanded);

          if (open) {
            next.add(id);
          } else {
            next.delete(id);
          }

          expanded = next;
          publish();
          options.detail?.onChange?.(expanded);

          return "updated";
        },
        getDetailPanelId(id) {
          let panelId = panelIds.get(id);

          if (!panelId) {
            panelCounter += 1;
            panelId = `${panelPrefix}-${panelCounter}`;
            panelIds.set(id, panelId);
          }

          return panelId;
        },
        setRowDetailHeight(id, height) {
          if (height === null) {
            detailHeights.delete(id);
          } else if (Number.isFinite(height) && height >= 0) {
            detailHeights.set(id, height);
          }
        },
        getRowDetailHeight: (id) => detailHeights.get(id) ?? null,

        setPinnedRows(next) {
          pinned = { top: [...(next.top ?? [])], bottom: [...(next.bottom ?? [])] };
          pinVersion += 1;
          pinnedSnapshot = freezePinned();
          publish();
          kernel.invalidateView();
        },
        pinRow(id, side) {
          if (!exists(id)) {
            return "unknown-row";
          }

          const top = pinned.top.filter((candidate) => candidate !== id);
          const bottom = pinned.bottom.filter((candidate) => candidate !== id);
          const unchanged =
            (side === "top" && pinned.top.includes(id)) ||
            (side === "bottom" && pinned.bottom.includes(id)) ||
            (side === null &&
              top.length === pinned.top.length &&
              bottom.length === pinned.bottom.length);

          if (unchanged) {
            return "unchanged";
          }

          if (side === "top") {
            top.push(id);
          } else if (side === "bottom") {
            bottom.push(id);
          }

          api.setPinnedRows({ top, bottom });

          return "updated";
        },

        async insertRows(insertOptions) {
          const placement = insertOptions?.placement ?? "end";
          let rows = insertOptions?.rows;

          if (!rows) {
            const count = Math.max(1, Math.floor(insertOptions?.count ?? 1));

            if (!options.createRow) {
              return { status: "not-configured" };
            }

            rows = Array.from({ length: count }, () => (options.createRow as () => TRow)());
          }

          if (rows.length === 0) {
            return { status: "empty" };
          }

          const entry = insertEntry(rows, placement);

          return entry ? execute(entry) : { status: "invalid-target" };
        },
        async deleteRows(ids) {
          const resolved = resolveIds(ids);

          if (resolved.length === 0) {
            return { status: "empty" };
          }

          if (!resolved.every(exists)) {
            return { status: "unknown-row" };
          }

          const result = await execute(deleteEntry(resolved));

          if (result.status === "committed") {
            dropFromSelection(resolved);
          }

          return result;
        },
        async duplicateRows(ids) {
          const resolved = resolveIds(ids).sort((a, b) => sourceIndexOf(a) - sourceIndexOf(b));

          if (resolved.length === 0) {
            return { status: "empty" };
          }

          if (!options.cloneRow) {
            return { status: "not-configured" };
          }

          if (!resolved.every(exists)) {
            return { status: "unknown-row" };
          }

          const last = resolved[resolved.length - 1] as TRowId;
          const copies = resolved.map((id) =>
            (options.cloneRow as (row: TRow) => TRow)(kernel.getSourceRow(id) as TRow),
          );
          const entry = insertEntry(copies, { after: last });

          return entry ? execute(entry) : { status: "invalid-target" };
        },
        async moveRows(ids, placement) {
          const resolved = [...new Set(ids)].sort((a, b) => sourceIndexOf(a) - sourceIndexOf(b));

          if (resolved.length === 0) {
            return { status: "empty" };
          }

          if (!resolved.every(exists)) {
            return { status: "unknown-row" };
          }

          if (typeof placement === "object") {
            const target = "before" in placement ? placement.before : placement.after;

            if (!exists(target) || resolved.includes(target)) {
              return { status: "invalid-target" };
            }
          }

          if (!options.allowReorderWhileSorted) {
            const sorting = kernel.getModule("sorting")?.getState();

            if (Array.isArray(sorting) && sorting.length > 0) {
              return { status: "reorder-blocked-by-sort" };
            }
          }

          return execute({
            forward: [{ type: "move", ids: resolved, placement }],
            inverse: resolved.map((id) => {
              const before = predecessorOf(id);

              return {
                type: "move" as const,
                ids: [id],
                placement: before === null ? ("start" as const) : { after: before },
              };
            }),
            forwardNeeds: "exist",
            ids: resolved,
          });
        },
        undoRows: () => replay("inverse"),
        redoRows: () => replay("forward"),
        clearRowHistory() {
          undoStack = [];
          redoStack = [];
          publish();
        },
      };

      return {
        api,
        getState: () => state,
        subscribe(listener) {
          listeners.add(listener);

          return () => listeners.delete(listener);
        },
        deriveView: {
          stage: "pin",
          version: () => pinVersion,
          readsColumns: () => new Set(),
          apply(ids, ctx) {
            if (pinned.top.length === 0 && pinned.bottom.length === 0) {
              return ids;
            }

            const top = pinned.top.filter((id) => ctx.getRow(id) !== undefined);
            const bottom = pinned.bottom.filter((id) => ctx.getRow(id) !== undefined);
            const pinnedSet = new Set([...top, ...bottom]);

            return [...top, ...ids.filter((id) => !pinnedSet.has(id)), ...bottom];
          },
        },
      };
    },
  };
}
