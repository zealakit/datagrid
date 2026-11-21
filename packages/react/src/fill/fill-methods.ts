import type { GridStore } from "@zealakit/datagrid-core/grid";
import type {
  DataGrid,
  DataGridFillApplyResult,
  DataGridFillPlanResult,
  DataGridWriteResult,
} from "../types/index.js";

type CoreFillPlan = Parameters<GridStore<unknown, unknown, unknown>["applyFill"]>[0];

export function toWriteResult<TRowId, TColumnId>(result: {
  readonly status: string;
  readonly changes?: readonly unknown[];
}): DataGridWriteResult<TRowId, TColumnId> {
  if (result.status === "committed") {
    return { status: "committed", cells: result.changes?.length ?? 0 };
  }

  return result as unknown as DataGridWriteResult<TRowId, TColumnId>;
}

/** Transactions, fill and range edits; core plans stay private behind a WeakMap. */
export function createFillMethods<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
): Pick<
  DataGrid<TRow, TRowId, TColumnId>,
  "transaction" | "planFill" | "applyFill" | "fillSelection" | "commitEditToRange" | "getCellError"
> {
  const plans = new WeakMap<object, CoreFillPlan>();

  function toPlanResult(
    result: ReturnType<GridStore<TRow, TRowId, TColumnId>["planFill"]>,
  ): DataGridFillPlanResult<TRowId, TColumnId> {
    if (result.status !== "ready") {
      return result as unknown as DataGridFillPlanResult<TRowId, TColumnId>;
    }

    const core = result.plan;
    const plan = Object.freeze({
      type: "fill" as const,
      direction: core.direction,
      mode: core.mode,
      source: core.source,
      target: core.target,
      cells: core.changes.length,
    });

    plans.set(plan, core as unknown as CoreFillPlan);

    return { status: "ready", plan } as DataGridFillPlanResult<TRowId, TColumnId>;
  }

  async function apply(
    result: Awaited<ReturnType<GridStore<TRow, TRowId, TColumnId>["applyFill"]>>,
  ): Promise<DataGridFillApplyResult<TRowId, TColumnId>> {
    return toWriteResult<TRowId, TColumnId>(result) as DataGridFillApplyResult<TRowId, TColumnId>;
  }

  return {
    async transaction(run, options) {
      return toWriteResult(await store.transaction(run, options));
    },
    planFill(source, target, options) {
      return toPlanResult(store.planFill(source, target, options));
    },
    async applyFill(plan) {
      const core = plans.get(plan);

      if (!core) {
        return { status: "invalid-plan" };
      }

      return apply(await store.applyFill(core as never));
    },
    async fillSelection(direction, options) {
      const result = await store.fillSelection(direction, options);

      return toWriteResult(result as { status: string }) as never;
    },
    async commitEditToRange(sessionId) {
      return toWriteResult(await store.commitEditToRange(sessionId)) as never;
    },
    getCellError: (cell) => store.getCellError(cell),
  };
}
