import { GridError, sameIdentifier } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { StoreKernel } from "../store/index.js";
import type { DataViewUpdate, DataViewUpdateResult, GridColumn } from "../view/index.js";
import type { ColumnStage, ViewStage } from "./types.js";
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
  columnStages: readonly ColumnStage<TRow, unknown>[] = [],
) {
  const stages = orderViewStages(stageList);
  const active = stages.length > 0 || columnStages.length > 0;
  const entries = new Map<ViewStage<TRow, TRowId, unknown>, StageEntry<TRowId>>();
  const deferReorder = options?.deferReorderWhileEditing !== false;
  const selectionOnHide = options?.selectionOnHide ?? "clamp";

  let sourceRows: readonly TRow[] = k.rows;
  let sourceIds: readonly TRowId[] = [];
  let sourceById = new Map<TRowId, TRow>();
  let sourceIndexById: Map<TRowId, number> | null = null;
  let pinned = false;
  // Source columns are what the application supplied; Core only ever sees the derived (wrapped,
  // hidden/ordered/pinned) columns, but stages and modules read hidden columns too.
  let sourceColumns: readonly GridColumn<TRow, TColumnId>[] = k.columns;
  let wrappedSourceCache: {
    readonly source: readonly GridColumn<TRow, TColumnId>[];
    readonly wrapped: readonly GridColumn<TRow, TColumnId>[];
    readonly byId: Map<TColumnId, GridColumn<TRow, TColumnId>>;
  } | null = null;
  const columnEntries = new Map<
    ColumnStage<TRow, unknown>,
    {
      input: readonly GridColumn<TRow, TColumnId>[];
      version: number;
      output: readonly GridColumn<TRow, TColumnId>[];
    }
  >();

  function wrappedSource() {
    if (wrappedSourceCache?.source !== sourceColumns) {
      const wrapped = wrapColumns(sourceColumns);

      wrappedSourceCache = {
        source: sourceColumns,
        wrapped,
        byId: new Map(wrapped.map((column) => [column.id, column] as const)),
      };
    }

    return wrappedSourceCache;
  }

  const columnLookup = (columnId: TColumnId): GridColumn<TRow, TColumnId> | undefined =>
    wrappedSource().byId.get(columnId);
  const columnList = (): readonly GridColumn<TRow, TColumnId>[] => wrappedSource().wrapped;

  /** The columns Core displays: wrapped source columns through every column stage. */
  function displayedColumns(): readonly GridColumn<TRow, TColumnId>[] {
    let columns = wrappedSource().wrapped;

    for (const stage of columnStages) {
      const version = stage.version();
      const entry = columnEntries.get(stage);

      if (entry && entry.input === columns && entry.version === version) {
        columns = entry.output;
        continue;
      }

      let output = stage.apply(columns as never) as readonly GridColumn<TRow, TColumnId>[];

      if (entry && sameArray(entry.output, output)) {
        output = entry.output;
      }

      columnEntries.set(stage, { input: columns, version, output });
      columns = output;
    }

    return columns;
  }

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
      // Same IDs in the same order: only replaced rows can have changed values.
      const previousById = sourceById;
      const replaced: TRowId[] = [];

      for (const rowId of ids) {
        if (previousById.get(rowId) !== byId.get(rowId)) {
          replaced.push(rowId);
        }
      }

      if (replaced.length > 0) {
        for (const stage of stages) {
          stage.onRowsReplaced?.(replaced);
        }
      }

      // Only stages that read a column whose value changed re-run.
      for (const [stage, entry] of entries) {
        if (entry.dirty || replaced.length === 0) {
          continue;
        }

        const reads = stage.readsColumns?.() ?? "all";

        if (reads === "all") {
          entry.dirty = true;
          continue;
        }

        for (const rowId of replaced) {
          const before = previousById.get(rowId) as TRow;
          const after = byId.get(rowId) as TRow;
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

  const syntheticStages = stages.filter((stage) => stage.synthetic !== undefined);
  const columnWrappers = stages.filter((stage) => stage.wrapColumn !== undefined);
  const wrappedColumns = new Map<
    ViewStage<TRow, TRowId, unknown>,
    WeakMap<GridColumn<TRow, TColumnId>, GridColumn<TRow, TColumnId>>
  >();

  function syntheticRow(rowId: TRowId): TRow | undefined {
    for (const stage of syntheticStages) {
      const row = stage.synthetic?.getRow(rowId);

      if (row !== undefined) {
        return row;
      }
    }

    return undefined;
  }

  function isSynthetic(row: TRow): boolean {
    return syntheticStages.some((stage) => stage.synthetic?.isRow(row) === true);
  }

  function syntheticIdOf(row: TRow): TRowId | undefined {
    for (const stage of syntheticStages) {
      if (stage.synthetic?.isRow(row)) {
        return stage.synthetic.idOf(row);
      }
    }

    return undefined;
  }

  /** Columns as Core sees them: each wrapper stage may wrap a column once (cached by identity). */
  function wrapColumns(
    columns: readonly GridColumn<TRow, TColumnId>[],
  ): readonly GridColumn<TRow, TColumnId>[] {
    if (columnWrappers.length === 0) {
      return columns;
    }

    return columns.map((column) => {
      let current = column;

      for (const stage of columnWrappers) {
        let cache = wrappedColumns.get(stage);

        if (!cache) {
          cache = new WeakMap();
          wrappedColumns.set(stage, cache);
        }

        let wrapped = cache.get(current);

        if (!wrapped) {
          wrapped = (
            stage.wrapColumn as (c: GridColumn<TRow, TColumnId>) => GridColumn<TRow, TColumnId>
          )(current);
          cache.set(current, wrapped);
        }

        current = wrapped;
      }

      return current;
    });
  }

  function displayedRows(ids: readonly TRowId[]): readonly TRow[] {
    return ids.map((rowId) => sourceById.get(rowId) ?? (syntheticRow(rowId) as TRow));
  }

  function unchangedResult(): DataViewUpdateResult {
    return Object.freeze({
      status: "unchanged",
      selection: "preserved",
      editing: "preserved",
      version: k.state.version,
    });
  }

  function commit(): DataViewUpdateResult {
    const ids = pin(run());
    const rows = displayedRows(ids);
    const columns = displayedColumns();
    const columnsChanged = !sameArray(columns, k.columns);
    const same =
      !columnsChanged &&
      rows.length === k.rows.length &&
      rows.every((row, index) => row === k.rows[index]);

    if (same) {
      for (const stage of stages) {
        stage.afterCommit?.();
      }

      return unchangedResult();
    }

    const previousActive = k.state.activeCell;
    const result = applyView(columnsChanged ? { rows, columns } : { rows });

    for (const stage of stages) {
      stage.afterCommit?.();
    }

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

    if (update.columns) {
      sourceColumns = update.columns;
      markDirty(() => true);
    }

    if (update.rows) {
      setSource(update.rows);
    }

    return commit();
  }

  /** Called when a module's model changed. */
  function invalidate(): void {
    k.ensureActive();
    commit();
  }

  /** Column-aware invalidation for committed data changes. */
  function onDataChanged(cells: readonly CellAddress<TRowId, TColumnId>[]): void {
    for (const stage of stages) {
      stage.onDataChanged?.(cells as readonly CellAddress<unknown, unknown>[] as never);
    }

    const columns = new Set<unknown>();

    for (const cell of cells) {
      // Synthetic rows (group headers) never feed a stage.
      if (sourceById.has(cell.rowId)) {
        columns.add(cell.columnId);
      }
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
    if (syntheticStages.length > 0) {
      k.isSyntheticRow = isSynthetic;
    }

    k.dataChangeHooks.add(onDataChanged);
    k.editEndHooks.add(() => {
      if (pinned && k.state.editing === null && !k.isNotifying) {
        commit();
      }
    });
    sourceColumns = k.columns;
    // Wrapped / derived columns are applied together with the first displayed rows.
    commit();
  }

  return {
    active,
    syntheticIdOf,
    initialize,
    updateView,
    invalidate,
    getSourceRows: () => sourceRows,
    getSourceColumns: () => wrappedSource().wrapped,
    getSourceColumn: (columnId: TColumnId) => columnLookup(columnId),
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
