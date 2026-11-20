import { GridError } from "../foundation/index.js";
import type { CellChange, CellChangeCommitHandler } from "../editing/index.js";
import type { StoreKernel } from "../store/index.js";
import type {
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
};

/**
 * Instantiates the modules listed in `GridOptions.modules` against a restricted kernel view. Order is
 * the listed order; names must be unique.
 */
export function createModules<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  hooks: ModuleHooks<TRow, TRowId, TColumnId>,
  modules: readonly GridModule<TRow, TRowId, TColumnId, unknown, unknown>[] | undefined,
) {
  const instances = new Map<string, ModuleInstance<TRow, TRowId, unknown, unknown>>();

  const kernel: ModuleKernel<TRow, TRowId, TColumnId> = {
    getState: () => k.state,
    getNavigationOrder: () => k.navigationOrder,
    getCapabilities: () => k.capabilities,
    isCellEditable: (cell) => k.canEditCell(cell),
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

  const stages: ViewStage<TRow, TRowId>[] = [];

  for (const instance of instances.values()) {
    if (instance.deriveView) {
      stages.push(instance.deriveView);
    }
  }

  return {
    getModule(name: string): GridModuleHandle | undefined {
      const instance = instances.get(name);

      if (!instance) {
        return undefined;
      }

      return {
        api: instance.api,
        getState: () => instance.getState?.(),
        subscribe: (listener) => instance.subscribe?.(listener) ?? (() => {}),
      };
    },
    /** Row IDs after every module stage, in canonical stage order (plan 06 wires this in). */
    deriveRowOrder(rowIds: readonly TRowId[]): readonly TRowId[] {
      return runViewPipeline(rowIds, stages, (rowId) => k.rowsById.get(rowId));
    },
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
