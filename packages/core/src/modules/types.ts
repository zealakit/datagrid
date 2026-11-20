import type { CellChange } from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { GridNavigationOrder, ResolvedGridCapabilities } from "../view/index.js";
import type { GridState } from "../store/index.js";

export type ViewStageName = "filter" | "sort" | "group" | "paginate";

/**
 * One row-model stage. Stages are pure and keyed by IDs: they receive the row IDs produced by the
 * previous stage and return the IDs that survive, in display order. They may read row data
 * through `ctx.getRow`.
 */
export type ViewStage<TRow, TRowId> = {
  readonly stage: ViewStageName;
  readonly apply: (
    rowIds: readonly TRowId[],
    ctx: { readonly getRow: (rowId: TRowId) => TRow | undefined },
  ) => readonly TRowId[];
};

export type ViewChange = {
  readonly rowsChanged: boolean;
  readonly columnsChanged: boolean;
};

export type ModuleCommitResult =
  | { readonly status: "committed" }
  | { readonly status: "in-progress" }
  | { readonly status: "not-configured" }
  | { readonly status: "commit-failed"; readonly error: unknown };

/**
 * The only primitives a module can use. Raw mutable maps are never exposed; writes go through the
 * application's `commitCellChanges` under the store's write lock.
 */
export type ModuleKernel<TRow, TRowId, TColumnId> = {
  getState(): GridState<TRow, TRowId, TColumnId>;
  getNavigationOrder(): GridNavigationOrder<TRowId, TColumnId>;
  getCapabilities(): ResolvedGridCapabilities;
  isCellEditable(cell: CellAddress<TRowId, TColumnId>): boolean;
  /** Notifies subscribers of exactly these cells (no data version change). */
  notifyCells(cells: readonly CellAddress<TRowId, TColumnId>[]): void;
  /** Marks cells as data-changed and notifies them. Use after the application data changed. */
  touchDataCells(changes: readonly { readonly cell: CellAddress<TRowId, TColumnId> }[]): void;
  /** Writes through the application's batch callback under the shared write lock. */
  commitCellChanges(
    changes: readonly CellChange<TRow, TRowId, TColumnId>[],
  ): Promise<ModuleCommitResult>;
};

export type ModuleInstance<TRow, TRowId, TApi, TState> = {
  /** Public API, available as `store.getModule(name).api`. */
  readonly api: TApi;
  /** Stable snapshot; return the same reference until the state changes. */
  readonly getState?: () => TState;
  readonly subscribe?: (listener: () => void) => () => void;
  /** Row-model stage (plan 06). Defined here; not yet wired into the navigation order. */
  readonly deriveView?: ViewStage<TRow, TRowId>;
  /** Called after `updateView` changed rows and/or columns. */
  readonly onViewChange?: (change: ViewChange) => void;
  readonly onDispose?: () => void;
};

export type GridModule<TRow, TRowId, TColumnId, TApi = unknown, TState = unknown> = {
  /** Unique name; duplicates are rejected. */
  readonly name: string;
  readonly init: (
    kernel: ModuleKernel<TRow, TRowId, TColumnId>,
  ) => ModuleInstance<TRow, TRowId, TApi, TState>;
};

export type GridModuleHandle<TApi = unknown, TState = unknown> = {
  readonly api: TApi;
  getState(): TState | undefined;
  subscribe(listener: () => void): () => void;
};
