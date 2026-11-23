import type { DataGridCellAddress, DataGridCellChange } from "./editing.js";
import type { DataGridResolvedCapabilities, DataGridView } from "./options.js";
import type { DataGridState } from "./state.js";

export type DataGridModuleCommitResult =
  | { readonly status: "committed" }
  | { readonly status: "in-progress" }
  | { readonly status: "not-configured" }
  | { readonly status: "commit-failed"; readonly error: unknown };

/**
 * The only primitives a module can use. Writes go through the application's `commitCellChanges`
 * under the grid's write lock; raw store internals are never exposed.
 */
export type DataGridModuleKernel<TRow, TRowId, TColumnId> = {
  getState(): DataGridState<TRowId, TColumnId>;
  getView(): DataGridView<TRow, TRowId, TColumnId>;
  getCapabilities(): DataGridResolvedCapabilities;
  isCellEditable(cell: DataGridCellAddress<TRowId, TColumnId>): boolean;
  /** Notifies subscribers of exactly these cells (no data change). */
  notifyCells(cells: readonly DataGridCellAddress<TRowId, TColumnId>[]): void;
  /** Marks cells as data-changed after the application data changed, and notifies them. */
  touchDataCells(cells: readonly DataGridCellAddress<TRowId, TColumnId>[]): void;
  commitCellChanges(
    changes: readonly DataGridCellChange<TRow, TRowId, TColumnId>[],
  ): Promise<DataGridModuleCommitResult>;
};

export type DataGridModuleInstance<TApi, TState> = {
  /** Public API, read through `grid.getModule(name)` or `useDataGridModule`. */
  readonly api: TApi;
  /** Stable snapshot; return the same reference until the state changes. */
  readonly getState?: () => TState;
  readonly subscribe?: (listener: () => void) => () => void;
  /** Called after `updateView` changed rows and/or columns. */
  readonly onViewChange?: (change: {
    readonly rowsChanged: boolean;
    readonly columnsChanged: boolean;
  }) => void;
  readonly onDispose?: () => void;
};

/**
 * A feature module composed at creation: `createDataGrid({ modules: [...] })`. Each module is a
 * separate factory export, so unused modules tree-shake away. Names must be unique.
 */
export type DataGridModule<TRow, TRowId, TColumnId, TApi = unknown, TState = unknown> = {
  readonly name: string;
  readonly init: (
    kernel: DataGridModuleKernel<TRow, TRowId, TColumnId>,
  ) => DataGridModuleInstance<TApi, TState>;
};

export type DataGridModuleHandle<TApi = unknown, TState = unknown> = {
  readonly api: TApi;
  getState(): TState | undefined;
  subscribe(listener: () => void): () => void;
};
