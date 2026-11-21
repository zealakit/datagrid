import { GridError } from "../foundation/index.js";
import type { CellChange, CellChangeCommitHandler } from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { DataViewUpdate, DataViewUpdateResult } from "../view/index.js";
import { createRowPipeline } from "./row-pipeline.js";
import type { RowPipeline, RowPipelineOptions } from "./row-pipeline.js";
import type { StoreKernel } from "../store/index.js";
import type {
  ColumnStage,
  GridModule,
  GridModuleHandle,
  ModuleCommitResult,
  ModuleInstance,
  ModuleKernel,
  ViewChange,
  ViewStage,
} from "./types.js";
import { runViewPipeline } from "./view-pipeline.js";

export type ModuleHooks<TRow, TRowId, TColumnId> = {
  readonly commitCellChanges?: CellChangeCommitHandler<TRow, TRowId, TColumnId> | undefined;
  readonly selectCell: (cell: CellAddress<TRowId, TColumnId> | null) => void;
  readonly applyCellValues?: (
    entries: readonly { readonly cell: CellAddress<TRowId, TColumnId>; readonly value: unknown }[],
    type: "replace",
    label?: string,
  ) => Promise<unknown>;
};

/**
 * Instantiates the modules listed in `GridOptions.modules` against a restricted kernel view. Order is
 * the listed order; names must be unique.
 */
export function createModules<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  hooks: ModuleHooks<TRow, TRowId, TColumnId>,
  modules: readonly GridModule<TRow, TRowId, TColumnId, unknown, unknown>[] | undefined,
  pipelineDeps: {
    readonly getRowId: (row: TRow, index: number) => TRowId;
    readonly applyView: (update: DataViewUpdate<TRow, TColumnId>) => DataViewUpdateResult;
    readonly options?: RowPipelineOptions | undefined;
  },
) {
  let pipeline: RowPipeline<TRow, TRowId, TColumnId> | null = null;
  const instances = new Map<string, ModuleInstance<TRow, TRowId, unknown, unknown>>();

  function getModuleHandle(name: string): GridModuleHandle | undefined {
    const instance = instances.get(name);

    if (!instance) {
      return undefined;
    }

    return {
      api: instance.api,
      getState: () => instance.getState?.(),
      subscribe: (listener) => instance.subscribe?.(listener) ?? (() => {}),
    };
  }

  const kernel: ModuleKernel<TRow, TRowId, TColumnId> = {
    getState: () => k.state,
    getNavigationOrder: () => k.navigationOrder,
    getCapabilities: () => k.capabilities,
    getSourceRows: () => (pipeline?.active ? pipeline.getSourceRows() : k.rows),
    getSourceRow: (rowId) =>
      pipeline?.active ? pipeline.getSourceRow(rowId) : k.rowsById.get(rowId),
    getSourceRowIds: () => (pipeline?.active ? pipeline.getSourceIds() : k.navigationOrder.rowIds),
    getRowSourceIndex: (rowId) =>
      pipeline?.active ? pipeline.getRowSourceIndex(rowId) : k.rowOrderIndex.get(rowId),
    getColumn: (columnId) =>
      pipeline?.active ? pipeline.getSourceColumn(columnId) : k.columnsById.get(columnId),
    getColumns: () => (pipeline?.active ? pipeline.getSourceColumns() : k.columns),
    getRowId: pipelineDeps.getRowId,
    getModule: (name) => getModuleHandle(name),
    invalidateView: () => pipeline?.invalidate(),
    selectCell: (cell) => hooks.selectCell(cell),
    isCellEditable: (cell) => k.canEditCell(cell),
    applyCellValues: async (entries, type, label) => {
      if (!hooks.applyCellValues) {
        return { status: "not-configured" };
      }

      return (await hooks.applyCellValues(entries, type, label)) as { status: string };
    },
    notifyCells: (cells) => {
      k.ensureActive();
      k.notify(cells, false);
    },
    touchDataCells: (changes) => {
      k.ensureActive();
      k.touchDataCells(changes);
    },
    async commitCellChanges(
      changes: readonly CellChange<TRow, TRowId, TColumnId>[],
    ): Promise<ModuleCommitResult> {
      k.ensureActive();

      if (!hooks.commitCellChanges) {
        return { status: "not-configured" };
      }

      if (k.batchApplyInFlight) {
        return { status: "in-progress" };
      }

      k.batchApplyInFlight = true;

      try {
        await k.runCommit(hooks.commitCellChanges, changes);
      } catch (error) {
        return { status: "commit-failed", error };
      } finally {
        k.batchApplyInFlight = false;
      }

      k.touchDataCells(changes);

      return { status: "committed" };
    },
  };

  for (const module of modules ?? []) {
    if (instances.has(module.name)) {
      throw new GridError("DG0010", "Duplicate module name.", { details: { name: module.name } });
    }

    instances.set(module.name, module.init(kernel));
  }

  const stages: ViewStage<TRow, TRowId, unknown>[] = [];

  for (const instance of instances.values()) {
    if (instance.deriveView) {
      stages.push(instance.deriveView);
    }
  }

  const columnStages: ColumnStage<TRow, unknown>[] = [];

  for (const instance of instances.values()) {
    if (instance.deriveColumns) {
      columnStages.push(instance.deriveColumns);
    }
  }

  pipeline = createRowPipeline(
    k,
    pipelineDeps.getRowId,
    stages,
    pipelineDeps.applyView,
    pipelineDeps.options,
    columnStages,
  );

  return {
    getModule: getModuleHandle,
    /** Row IDs after every module stage, in canonical stage order. */
    deriveRowOrder(rowIds: readonly TRowId[]): readonly TRowId[] {
      return runViewPipeline(
        rowIds,
        stages,
        (rowId) => (pipeline?.active ? pipeline.getSourceRow(rowId) : k.rowsById.get(rowId)),
        (columnId) => k.columnsById.get(columnId as TColumnId),
        () => k.columns,
      );
    },
    /** The row pipeline host; inactive (a pass-through) when no module contributes a stage. */
    pipeline: pipeline as RowPipeline<TRow, TRowId, TColumnId>,
    notifyViewChange(change: ViewChange): void {
      for (const instance of instances.values()) {
        instance.onViewChange?.(change);
      }
    },
    dispose(): void {
      for (const instance of instances.values()) {
        instance.onDispose?.();
      }

      instances.clear();
    },
  };
}
