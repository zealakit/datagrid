import { GridError, sameIdentifier } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { StoreKernel } from "../store/index.js";
import type { DataViewUpdate, DataViewUpdateResult, GridColumn } from "../view/index.js";
import type { ViewStage } from "./types.js";
import { orderViewStages } from "./view-pipeline.js";

export type RowPipelineOptions = {
  /** What happens to the active cell when its row is filtered out. Defaults to `"clamp"`. */
  readonly selectionOnHide?: "clamp" | "clear" | undefined;
  /**
   * Keep the row being edited where it is (even if it no longer matches) until the edit ends.
   * Defaults to `true`.
   */
  readonly deferReorderWhileEditing?: boolean | undefined;
};

type StageEntry<TRowId> = {
  input: readonly TRowId[];
  version: number;
  dirty: boolean;
  output: readonly TRowId[];
};

function sameArray<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a === b) {
    return true;
  }

  if (a.length !== b.length) {
    return false;
  }

  for (let index = 0; index < a.length; index += 1) {
    if (!sameIdentifier(a[index] as T, b[index] as T)) {
      return false;
    }
  }

  return true;
}

/**
 * The row pipeline host. It owns the **source** rows and derives the **displayed** rows by running
 * the module stages (filter → sort → group → paginate). Core's selection, range, clipboard,
 * history and virtualization only ever see the displayed rows, so there is no second selection
 * model: the displayed order is applied through the same view-update path as `updateView`.
 *
 * Stages are memoized on their input identity and model version; a data change re-runs only the
 * stages that read the changed columns. While a row is being edited it is pinned in place.
 */
export function createRowPipeline<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  getRowId: (row: TRow, index: number) => TRowId,
  stageList: readonly ViewStage<TRow, TRowId, unknown>[],
  applyView: (update: DataViewUpdate<TRow, TColumnId>) => DataViewUpdateResult,
  options: RowPipelineOptions | undefined,
) {
  const stages = orderViewStages(stageList);
  const active = stages.length > 0;
  const entries = new Map<ViewStage<TRow, TRowId, unknown>, StageEntry<TRowId>>();
  const deferReorder = options?.deferReorderWhileEditing !== false;
  const selectionOnHide = options?.selectionOnHide ?? "clamp";

  let sourceRows: readonly TRow[] = k.rows;
  let sourceIds: readonly TRowId[] = [];
  let sourceById = new Map<TRowId, TRow>();
  let sourceIndexById: Map<TRowId, number> | null = null;
  let pinned = false;
  let columnLookup = (columnId: TColumnId): GridColumn<TRow, TColumnId> | undefined =>
    k.columnsById.get(columnId);
  let columnList: () => readonly GridColumn<TRow, TColumnId>[] = () => k.columns;

  function indexSource(rows: readonly TRow[]): {
    ids: TRowId[];
    byId: Map<TRowId, TRow>;
  } {
    const ids: TRowId[] = new Array(rows.length);
    const byId = new Map<TRowId, TRow>();

    rows.forEach((row, index) => {
      const rowId = getRowId(row, index);

      if (byId.has(rowId)) {
        throw new GridError("DG0001", "Duplicate row ID.", { details: { index, rowId } });
      }

      ids[index] = rowId;
      byId.set(rowId, row);
    });

    return { ids, byId };
  }

  function markDirty(predicate: (stage: ViewStage<TRow, TRowId, unknown>) => boolean): void {
    for (const [stage, entry] of entries) {
      if (predicate(stage)) {
        entry.dirty = true;
      }
    }
  }

  function readsAny(
    stage: ViewStage<TRow, TRowId, unknown>,
    columns: ReadonlySet<unknown>,
  ): boolean {
    const reads = stage.readsColumns?.() ?? "all";

    if (reads === "all") {
      return true;
    }

    for (const columnId of columns) {
      if (reads.has(columnId)) {
        return true;
      }
    }

    return false;
  }

  function setSource(rows: readonly TRow[]): void {
    const { ids, byId } = indexSource(rows);
    const sameOrder = sameArray(sourceIds, ids);

    if (sameOrder) {
      // Same IDs in the same order: only stages that read a column whose value changed re-run.
      const previousById = sourceById;

      for (const [stage, entry] of entries) {
        if (entry.dirty) {
          continue;
        }

        const reads = stage.readsColumns?.() ?? "all";

        for (const rowId of ids) {
          const before = previousById.get(rowId) as TRow;
          const after = byId.get(rowId) as TRow;

          if (before === after) {
            continue;
          }

          if (reads === "all") {
            entry.dirty = true;
            break;
          }

          let changed = false;

          for (const columnId of reads) {
            const column = columnLookup(columnId as TColumnId);

            if (column && !Object.is(column.getValue(before), column.getValue(after))) {
              changed = true;
              break;
            }
          }

          if (changed) {
            entry.dirty = true;
            break;
          }
        }
      }
    } else {
      markDirty(() => true);
    }

    sourceRows = rows;
    sourceIds = sameOrder ? sourceIds : ids;
    sourceById = byId;
    sourceIndexById = null;
  }

  function run(): readonly TRowId[] {
    const ctx = {
      getRow: (rowId: TRowId) => sourceById.get(rowId),
      getColumn: (columnId: unknown) => columnLookup(columnId as TColumnId),
      getColumns: () => columnList(),
      getSourceIndex: (rowId: TRowId) => {
        if (!sourceIndexById) {
          sourceIndexById = new Map(sourceIds.map((id, index) => [id, index] as const));
        }

        return sourceIndexById.get(rowId);
      },
    };
    let ids: readonly TRowId[] = sourceIds;

    for (const stage of stages) {
      const version = stage.version?.() ?? 0;
      const entry = entries.get(stage);

      if (entry && entry.input === ids && entry.version === version && !entry.dirty) {
        ids = entry.output;
        continue;
      }

      let output = stage.apply(ids, ctx);

      // Reuse the previous array when the result is unchanged so later stages (and the view
      // update) can keep their cached work.
      if (entry && sameArray(entry.output, output)) {
        output = entry.output;
      }

      entries.set(stage, { input: ids, version, dirty: false, output });
      ids = output;
    }

    return ids;
  }

  function pin(ids: readonly TRowId[]): readonly TRowId[] {
    pinned = false;

    const editing = k.state.editing;

    if (!deferReorder || editing === null) {
      return ids;
    }

    const rowId = editing.cell.rowId;
    const previousIndex = k.rowOrderIndex.get(rowId);

    if (previousIndex === undefined || !sourceById.has(rowId)) {
      return ids;
    }

    const without = ids.filter((id) => !sameIdentifier(id, rowId));
    const next = without.slice();

    next.splice(Math.min(previousIndex, next.length), 0, rowId);

    if (!sameArray(ids, next)) {
      pinned = true;
    }

    return next;
  }

  function displayedRows(ids: readonly TRowId[]): readonly TRow[] {
    return ids.map((rowId) => sourceById.get(rowId) as TRow);
  }

  function unchangedResult(): DataViewUpdateResult {
    return Object.freeze({
      status: "unchanged",
      selection: "preserved",
      editing: "preserved",
      version: k.state.version,
    });
  }

  function commit(columns?: DataViewUpdate<TRow, TColumnId>["columns"]): DataViewUpdateResult {
    const ids = pin(run());
    const rows = displayedRows(ids);
    const same =
      columns === undefined &&
      rows.length === k.rows.length &&
      rows.every((row, index) => row === k.rows[index]);

    if (same) {
      return unchangedResult();
    }

    const previousActive = k.state.activeCell;
    const result = applyView(columns === undefined ? { rows } : { rows, columns });

    if (
      selectionOnHide === "clear" &&
      previousActive !== null &&
      sourceById.has(previousActive.rowId) &&
      !k.rowOrderIndex.has(previousActive.rowId) &&
      k.state.editing === null
    ) {
      k.commitState(null, null, null, null);
    }

    return result;
  }

  function updateView(update: DataViewUpdate<TRow, TColumnId>): DataViewUpdateResult {
    k.ensureActive();

    if (k.isNotifying) {
      throw new GridError("DG0004", "View updates cannot run during store notification.");
    }

    const previousLookup = columnLookup;
    const previousList = columnList;

    try {
      if (update.columns) {
        const next = new Map(update.columns.map((column) => [column.id, column] as const));

        columnLookup = (columnId) => next.get(columnId);
        columnList = () => update.columns as readonly GridColumn<TRow, TColumnId>[];
        markDirty(() => true);
      }

      if (update.rows) {
        setSource(update.rows);
      }

      return commit(update.columns);
    } finally {
      columnLookup = previousLookup;
      columnList = previousList;
    }
  }

  /** Called when a module's model changed. */
  function invalidate(): void {
    k.ensureActive();
    commit();
  }

  /** Column-aware invalidation for committed data changes. */
  function onDataChanged(cells: readonly CellAddress<TRowId, TColumnId>[]): void {
    const columns = new Set<unknown>();

    for (const cell of cells) {
      columns.add(cell.columnId);
    }

    let touched = false;

    for (const [stage, entry] of entries) {
      if (!entry.dirty && readsAny(stage, columns)) {
        entry.dirty = true;
        touched = true;
      }
    }

    if (touched && !k.isNotifying) {
      commit();
    }
  }

  function initialize(): void {
    if (!active) {
      return;
    }

    sourceRows = k.rows;
    const { ids, byId } = indexSource(k.rows);

    sourceIds = ids;
    sourceById = byId;
    k.dataChangeHooks.add(onDataChanged);
    k.editEndHooks.add(() => {
      if (pinned && k.state.editing === null && !k.isNotifying) {
        commit();
      }
    });
    commit();
  }

  return {
    active,
    initialize,
    updateView,
    invalidate,
    getSourceRows: () => sourceRows,
    getSourceIds: () => sourceIds,
    getRowSourceIndex(rowId: TRowId): number | undefined {
      if (!sourceIndexById) {
        sourceIndexById = new Map(sourceIds.map((id, index) => [id, index] as const));
      }

      return sourceIndexById.get(rowId);
    },
    getSourceRow: (rowId: TRowId) => sourceById.get(rowId),
  };
}

export type RowPipeline<TRow, TRowId, TColumnId> = ReturnType<
  typeof createRowPipeline<TRow, TRowId, TColumnId>
>;
