import type { CellChange } from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { GridColumn, GridNavigationOrder, ResolvedGridCapabilities } from "../view/index.js";
import type { GridState } from "../store/index.js";

export type ViewStageName = "filter" | "sort" | "group" | "paginate" | "pin";

/**
 * One row-model stage. Stages are pure and keyed by IDs: they receive the row IDs produced by the
 * previous stage and return the IDs that survive, in display order. They may read row data
 * through `ctx.getRow`.
 */
export type ViewStage<TRow, TRowId, TColumnId = unknown> = {
  readonly stage: ViewStageName;
  readonly apply: (
    rowIds: readonly TRowId[],
    ctx: ViewStageContext<TRow, TRowId, TColumnId>,
  ) => readonly TRowId[];
  /**
   * Changes whenever the stage's model changes. The pipeline reuses the cached output while the
   * input identity and this version are both unchanged.
   */
  readonly version?: () => number;
  /**
   * Columns whose values this stage reads, or `"all"`. A data change in other columns does not
   * re-run the stage. Defaults to `"all"`.
   */
  readonly readsColumns?: () => ReadonlySet<TColumnId> | "all";
  /**
   * Synthetic rows (group headers, footers) this stage injects into the output. They become
   * displayed rows with their own IDs; Core never passes them to application row callbacks.
   */
  readonly synthetic?: {
    readonly isRow: (row: TRow) => boolean;
    readonly idOf: (row: TRow) => TRowId;
    readonly getRow: (rowId: TRowId) => TRow | undefined;
  };
  /**
   * Wraps each column handed to Core so synthetic rows can supply their own cell values. The
   * wrapper must delegate to the original for ordinary rows and keep the other column fields.
   */
  readonly wrapColumn?: (column: GridColumn<TRow, TColumnId>) => GridColumn<TRow, TColumnId>;
  /** Called when source rows were replaced (same IDs, same order), before stages are marked dirty. */
  readonly onRowsReplaced?: (rowIds: readonly TRowId[]) => void;
  /** Called after the displayed rows of a recompute were applied to Core. */
  readonly afterCommit?: () => void;
  /** Called with every committed data change (before dependent stages are invalidated). */
  readonly onDataChanged?: (cells: readonly CellAddress<unknown, TColumnId>[]) => void;
};

export type ViewStageContext<TRow, TRowId, TColumnId> = {
  readonly getRow: (rowId: TRowId) => TRow | undefined;
  readonly getColumn: (columnId: TColumnId) => GridColumn<TRow, TColumnId> | undefined;
  readonly getColumns: () => readonly GridColumn<TRow, TColumnId>[];
  /** Position of a row in the source data (before any stage), or `undefined`. */
  readonly getSourceIndex: (rowId: TRowId) => number | undefined;
};

/**
 * A column stage derives the columns Core displays from the application's columns (hide, reorder,
 * pin). It must not mutate its input, and it returns the same column objects (or wrapped copies).
 */
export type ColumnStage<TRow, TColumnId> = {
  /** Changes whenever the stage's model changes. */
  readonly version: () => number;
  readonly apply: (
    columns: readonly GridColumn<TRow, TColumnId>[],
  ) => readonly GridColumn<TRow, TColumnId>[];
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
  /** Every source row in source order (before filtering, sorting, grouping or paging). */
  getSourceRows(): readonly TRow[];
  /** A source row by ID. */
  getSourceRow(rowId: TRowId): TRow | undefined;
  /** Every source row ID in source order. */
  getSourceRowIds(): readonly TRowId[];
  /** Position of a row in the source data, or `undefined` for an unknown row. */
  getRowSourceIndex(rowId: TRowId): number | undefined;
  /** A column definition by ID. */
  getColumn(columnId: TColumnId): GridColumn<TRow, TColumnId> | undefined;
  /** Every column in order. */
  getColumns(): readonly GridColumn<TRow, TColumnId>[];
  /** The application's row identity function (`index` is the row's position in the source data). */
  getRowId(row: TRow, index: number): TRowId;
  /** Another installed module's handle (read-only use), or `undefined`. */
  getModule(name: string): GridModuleHandle | undefined;
  /** Re-runs the row pipeline after the module's model changed. */
  invalidateView(): void;
  /** Moves the active cell (rejected while editing, like any selection change). */
  selectCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  isCellEditable(cell: CellAddress<TRowId, TColumnId>): boolean;
  /** Notifies subscribers of exactly these cells (no data version change). */
  notifyCells(cells: readonly CellAddress<TRowId, TColumnId>[]): void;
  /** Marks cells as data-changed and notifies them. Use after the application data changed. */
  touchDataCells(changes: readonly { readonly cell: CellAddress<TRowId, TColumnId> }[]): void;
  /**
   * Writes values as one grouped, validated write and one history operation (used by
   * find-and-replace). Resolves to the write result (`status` field).
   */
  applyCellValues(
    entries: readonly { readonly cell: CellAddress<TRowId, TColumnId>; readonly value: unknown }[],
    type: "replace",
    label?: string,
  ): Promise<{ readonly status: string }>;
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
  readonly deriveView?: ViewStage<TRow, TRowId, unknown>;
  /** Column stage (visibility, order, pinning); see `ColumnStage`. */
  readonly deriveColumns?: ColumnStage<TRow, unknown>;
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
