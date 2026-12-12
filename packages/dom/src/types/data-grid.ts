import type { CellAlignment, CellAlignmentEntry } from "@zealakit/datagrid/cell-alignment";
import type { ResolvedDataGridEmbeddedOptions } from "./embedded.js";
import type { DataGridServerApi } from "./server.js";
import type {
  DataGridBeginEditOptions,
  DataGridCancelResult,
  DataGridCellAddress,
  DataGridCellValue,
  DataGridColumn,
  DataGridCommitResult,
  DataGridEditingSessionId,
  DataGridStartEditingResult,
  DataGridUpdateDraftResult,
} from "./editing.js";
import type {
  DataGridClearRangeResult,
  DataGridCollapseRangeResult,
  DataGridExtendRangeResult,
  DataGridRange,
  DataGridRangeChangeResult,
  DataGridResolvedRange,
} from "./range.js";
import type { DataGridHeaderConfig } from "./headers.js";
import type {
  DataGridClearCellsResult,
  DataGridCopySelectionResult,
  DataGridCutSelectionResult,
  DataGridPasteTextResult,
} from "./clipboard-commands.js";
import type { DataGridHistoryResult } from "./history.js";
import type {
  DataGridColumnResizeStartResult,
  DataGridColumnSize,
  DataGridResetDimensionResult,
  DataGridResizeCancelResult,
  DataGridResizeCommitResult,
  DataGridResizeSessionId,
  DataGridResizeUpdateResult,
  DataGridRowResizeStartResult,
  DataGridRowSize,
  DataGridSetColumnWidthResult,
  DataGridSetRowHeightResult,
  DataGridSizingState,
} from "./sizing.js";
import type {
  CellActivationMode,
  DataGridResolvedCapabilities,
  DataGridUpdateViewResult,
  DataGridView,
  DataGridViewUpdate,
  DataGridCapabilities,
  DataGridRowPatch,
  DataGridCellEditabilityResolver,
} from "./options.js";
import type { DataGridModuleHandle } from "./modules.js";
import type {
  DataGridFillApplyResult,
  DataGridFillOptions,
  DataGridFillPlan,
  DataGridFillPlanResult,
  DataGridTransactionContext,
  DataGridTransactionOptions,
  DataGridWriteResult,
} from "./writes.js";
import type { DataGridState } from "./state.js";

/**
 * The React-facing grid instance. It owns one private Core store and exposes
 * only the actions needed by adapters/applications.
 */
export type DataGrid<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  /** Present when the grid was created with a `dataSource` (server-side rows). */
  readonly server?: DataGridServerApi<TRowId, TColumnId>;
  readonly columns: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
  getState(): DataGridState<TRowId, TColumnId>;
  getCapabilities(): DataGridResolvedCapabilities;
  /**
   * Incremental row update: replace (`upsert` with an existing ID), append (new ID), `remove`, and
   * optionally reorder. Replacing rows without changing IDs or order is O(replaced rows).
   */
  patchRows(patch: DataGridRowPatch<TRow, TRowId>): DataGridUpdateViewResult;
  /** Looks up a module registered through `DataGridOptions.modules`. */
  getModule<TApi = unknown, TState = unknown>(
    name: string,
  ): DataGridModuleHandle<TApi, TState> | undefined;
  /**
   * Replaces the interaction capabilities without recreating the instance. Selection, history and
   * sizing survive. Disabling `editable` cancels an active edit; disabling `rangeSelectable`
   * collapses the range. Throws during a notification pass.
   */
  setCapabilities(next: DataGridCapabilities | undefined): {
    readonly status: "updated" | "unchanged";
  };
  /** Swaps (or removes with `null`) the per-cell editability resolver. */
  setCellEditabilityResolver(
    resolver: DataGridCellEditabilityResolver<TRow, TRowId, TColumnId> | null,
  ): {
    readonly status: "updated" | "unchanged";
  };
  getCellActivationMode(): CellActivationMode;
  isCellEditable(cell: DataGridCellAddress<TRowId, TColumnId>): boolean;
  subscribe(listener: () => void): () => void;
  subscribeCell(cell: DataGridCellAddress<TRowId, TColumnId>, listener: () => void): () => void;
  /**
   * Replaces rows and/or columns atomically without recreating the instance.
   * Cells are versioned only when their effective values change; headers are
   * notified when labels/order change.
   */
  updateView(update: DataGridViewUpdate<TRow, TRowId, TColumnId>): DataGridUpdateViewResult;
  getView(): DataGridView<TRow, TRowId, TColumnId>;
  /**
   * Notifies only when the view snapshot changes (rows/columns/version), not for
   * selection, editing, or draft updates.
   */
  subscribeView(listener: () => void): () => void;
  selectCell(cell: DataGridCellAddress<TRowId, TColumnId> | null): void;
  beginEdit(
    cell: DataGridCellAddress<TRowId, TColumnId>,
    options?: DataGridBeginEditOptions,
  ): DataGridStartEditingResult<TRowId, TColumnId>;
  updateDraft(
    sessionId: DataGridEditingSessionId,
    value: DataGridCellValue,
  ): DataGridUpdateDraftResult<TRowId, TColumnId>;
  commitEdit(sessionId: DataGridEditingSessionId): Promise<DataGridCommitResult<TRowId, TColumnId>>;
  cancelEdit(sessionId: DataGridEditingSessionId): DataGridCancelResult<TRowId, TColumnId>;
  getRange(): DataGridResolvedRange<TRowId, TColumnId> | null;
  setRange(
    anchor: DataGridCellAddress<TRowId, TColumnId>,
    focus: DataGridCellAddress<TRowId, TColumnId>,
  ): DataGridRangeChangeResult<TRowId, TColumnId>;
  extendRange(
    focus: DataGridCellAddress<TRowId, TColumnId>,
  ): DataGridExtendRangeResult<TRowId, TColumnId>;
  replaceRange(
    range: DataGridRange<TRowId, TColumnId>,
  ): DataGridRangeChangeResult<TRowId, TColumnId>;
  collapseRange(): DataGridCollapseRangeResult<TRowId, TColumnId>;
  clearRange(): DataGridClearRangeResult;
  isCellInRange(cell: DataGridCellAddress<TRowId, TColumnId>): boolean;
  /**
   * Clears both undo and redo stacks. Use after an external data refresh when
   * older operations are no longer safe to apply.
   */
  clearHistory(): void;
  /**
   * Applies the most recent history operation through the application batch
   * callback. Results are explicit; conflicts and blocked operations are never
   * reported as success.
   */
  undo(): Promise<DataGridHistoryResult<TRowId, TColumnId>>;
  redo(): Promise<DataGridHistoryResult<TRowId, TColumnId>>;
  /**
   * Serializes the current selection (range, or selected/active cell) as TSV.
   * The adapter never touches the system clipboard; write `text` yourself.
   */
  copySelection(): DataGridCopySelectionResult<TRowId, TColumnId>;
  /**
   * Copies the current selection as TSV and clears the source through the
   * application batch callback. The text is returned even when clearing fails so
   * a caller can keep the system clipboard payload.
   */
  cutSelection(): Promise<DataGridCutSelectionResult<TRowId, TColumnId>>;
  /**
   * Parses TSV text, plans the paste at `target` (default: active/selected
   * cell), validates through `validateCellChange`, and applies it as one batch.
   */
  pasteText(
    text: string,
    target?: DataGridCellAddress<TRowId, TColumnId>,
  ): Promise<DataGridPasteTextResult<TRowId, TColumnId>>;
  /**
   * Clears the selected cells to `null` through `commitCellChanges`. Clearing is
   * one history operation and is not validated.
   */
  clearSelectedCells(): Promise<DataGridClearCellsResult<TRowId, TColumnId>>;
  /**
   * Applies queued `tx.set` writes as one grouped write: validated like paste, one history
   * operation (`"transaction"`), one `commitCellChanges` call.
   */
  transaction(
    run: (tx: DataGridTransactionContext<TRowId, TColumnId>) => void | Promise<void>,
    options?: DataGridTransactionOptions,
  ): Promise<DataGridWriteResult<TRowId, TColumnId>>;
  /**
   * Plans a fill from `source` to `target` (the whole resulting range, extending the source along
   * one axis on one side).
   */
  planFill(
    source: DataGridRange<TRowId, TColumnId>,
    target: DataGridRange<TRowId, TColumnId>,
    options?: DataGridFillOptions,
  ): DataGridFillPlanResult<TRowId, TColumnId>;
  applyFill(
    plan: DataGridFillPlan<TRowId, TColumnId>,
  ): Promise<DataGridFillApplyResult<TRowId, TColumnId>>;
  /** Ctrl+D / Ctrl+R: copies the first row/column of the selection over the rest of it. */
  fillSelection(
    direction: "down" | "right",
    options?: DataGridFillOptions,
  ): Promise<
    DataGridFillApplyResult<TRowId, TColumnId> | DataGridFillPlanResult<TRowId, TColumnId>
  >;
  /** Commits the current edit draft to every cell of the range (Ctrl+Enter). */
  commitEditToRange(
    sessionId: DataGridEditingSessionId,
  ): Promise<
    DataGridWriteResult<TRowId, TColumnId> | { readonly status: "invalid-session" | "no-range" }
  >;
  /** The last validation error of a failed paste/fill/replace on this cell (cleared on its next write). */
  getCellError(cell: DataGridCellAddress<TRowId, TColumnId>): unknown;
  getHeaderConfig(): DataGridHeaderConfig;
  getRowHeaderLabel(rowId: TRowId): string | null;
  getColumnHeaderLabel(columnId: TColumnId): string | null;
  selectRow(rowId: TRowId): DataGridRangeChangeResult<TRowId, TColumnId>;
  selectRows(anchorRowId: TRowId, focusRowId: TRowId): DataGridRangeChangeResult<TRowId, TColumnId>;
  selectColumn(columnId: TColumnId): DataGridRangeChangeResult<TRowId, TColumnId>;
  selectColumns(
    anchorColumnId: TColumnId,
    focusColumnId: TColumnId,
  ): DataGridRangeChangeResult<TRowId, TColumnId>;
  selectAll(): DataGridRangeChangeResult<TRowId, TColumnId>;
  isRowSelected(rowId: TRowId): boolean;
  isColumnSelected(columnId: TColumnId): boolean;
  isAllSelected(): boolean;
  subscribeRowSelection(rowId: TRowId, listener: () => void): () => void;
  subscribeColumnSelection(columnId: TColumnId, listener: () => void): () => void;
  getSizingState(): DataGridSizingState<TRowId, TColumnId>;
  getColumnWidth(columnId: TColumnId): number | null;
  getRowHeight(rowId: TRowId): number | null;
  getColumnSize(columnId: TColumnId): DataGridColumnSize | null;
  getRowSize(rowId: TRowId): DataGridRowSize | null;
  startColumnResize(columnId: TColumnId): DataGridColumnResizeStartResult<TRowId, TColumnId>;
  updateColumnResize(
    sessionId: DataGridResizeSessionId,
    width: number,
  ): DataGridResizeUpdateResult<TRowId, TColumnId>;
  commitColumnResize(
    sessionId: DataGridResizeSessionId,
  ): DataGridResizeCommitResult<TRowId, TColumnId>;
  cancelColumnResize(
    sessionId: DataGridResizeSessionId,
  ): DataGridResizeCancelResult<TRowId, TColumnId>;
  startRowResize(rowId: TRowId): DataGridRowResizeStartResult<TRowId, TColumnId>;
  updateRowResize(
    sessionId: DataGridResizeSessionId,
    height: number,
  ): DataGridResizeUpdateResult<TRowId, TColumnId>;
  commitRowResize(
    sessionId: DataGridResizeSessionId,
  ): DataGridResizeCommitResult<TRowId, TColumnId>;
  cancelRowResize(
    sessionId: DataGridResizeSessionId,
  ): DataGridResizeCancelResult<TRowId, TColumnId>;
  /**
   * Supplies the measured grid-body width so columns with `flex` fill it; a user width makes a
   * column fixed again until `resetColumnWidth`. `null` disables flex layout.
   */
  setContainerWidth(width: number | null): { readonly status: "updated" | "unchanged" };
  setColumnWidth(columnId: TColumnId, width: number): DataGridSetColumnWidthResult<TColumnId>;
  setRowHeight(rowId: TRowId, height: number): DataGridSetRowHeightResult<TRowId>;
  resetColumnWidth(columnId: TColumnId): DataGridResetDimensionResult<TColumnId>;
  resetRowHeight(rowId: TRowId): DataGridResetDimensionResult<TRowId>;
  subscribeSizing(listener: () => void): () => void;
  subscribeColumnSize(columnId: TColumnId, listener: () => void): () => void;
  subscribeRowSize(rowId: TRowId, listener: () => void): () => void;
  getCellAlignment(cell: DataGridCellAddress<TRowId, TColumnId>): CellAlignment | undefined;
  setCellAlignment(
    cell: DataGridCellAddress<TRowId, TColumnId>,
    alignment: CellAlignment | undefined,
  ): void;
  setCellsAlignment(entries: readonly CellAlignmentEntry<TRowId, TColumnId>[]): void;
  clearCellAlignment(cell: DataGridCellAddress<TRowId, TColumnId>): void;
  clearAllCellAlignments(): void;
  readonly embedded: ResolvedDataGridEmbeddedOptions | null;
  dispose(): void;
};
