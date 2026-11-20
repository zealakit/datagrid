import { GridError } from "../foundation/index.js";
import type { ViewStage, ViewStageName } from "./types.js";

const STAGE_ORDER: readonly ViewStageName[] = ["filter", "sort", "group", "paginate"];

/** A stage that returns its input unchanged; the pipeline's starting point. */
export function createIdentityStage<TRow, TRowId>(stage: ViewStageName): ViewStage<TRow, TRowId> {
  return { stage, apply: (rowIds) => rowIds };
}

/**
 * Orders stages canonically (filter → sort → group → paginate) regardless of the order modules
 * were listed in, and rejects two stages of the same kind.
 */
export function orderViewStages<TRow, TRowId>(
  stages: readonly ViewStage<TRow, TRowId>[],
): readonly ViewStage<TRow, TRowId>[] {
  const seen = new Set<ViewStageName>();

  for (const stage of stages) {
    if (seen.has(stage.stage)) {
      throw new GridError("DG0011", "Only one view stage per kind is allowed.", {
        details: { stage: stage.stage },
      });
    }

    seen.add(stage.stage);
  }

  return [...stages].sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage));
}

/** Runs the ordered stages over `rowIds`. With no stages the input is returned as is. */
export function runViewPipeline<TRow, TRowId>(
  rowIds: readonly TRowId[],
  stages: readonly ViewStage<TRow, TRowId>[],
  getRow: (rowId: TRowId) => TRow | undefined,
): readonly TRowId[] {
  let current = rowIds;

  for (const stage of orderViewStages(stages)) {
    current = stage.apply(current, { getRow });
  }

  return current;
}
