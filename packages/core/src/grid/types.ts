import type { CellAlignment, CellAlignmentEntry } from "../cell-alignment/index.js";
import type {
  ClearCellsResult,
  ClipboardCopyOptions,
  ClipboardCopyResult,
  ClipboardCutOptions,
  ClipboardCutApplyResult,
  ClipboardCutPlan,
  ClipboardCutPlanResult,
  ClipboardData,
  ClipboardPasteApplyResult,
  ClipboardPasteOptions,
  ClipboardPastePlan,
  ClipboardPastePlanResult,
} from "../clipboard/index.js";
import type {
  BeginEditOptions,
  CancelEditResult,
  CellChangeCommitHandler,
  CellChangesValidator,
  CellChangeValidator,
  CommitResult,
  EditCommitHandler,
  EditValidator,
  StartEditingResult,
  UpdateDraftResult,
} from "../editing/index.js";
import type { CellAddress, CellValue, ListenerErrorHandler } from "../foundation/index.js";
import type { GridModule, GridModuleHandle, RowPipelineOptions } from "../modules/index.js";
import type { RowPatch } from "../view/index.js";
import type {
  FillApplyResult,
  FillOptions,
  FillPlan,
  FillPlanResult,
  TransactionContext,
  TransactionOptions,
  WriteResult,
} from "../fill/index.js";
import type { FormulaGuardMode } from "../clipboard/index.js";
import type { GridHeaderConfig, GridHeaderOptions } from "../headers/index.js";
import type { HistoryApplyResult, HistoryOptions, HistoryState } from "../history/index.js";
import type {
  ClearRangeResult,
  CollapseRangeResult,
  ExtendRangeResult,
  RangeChangeResult,
} from "../selection/index.js";
import type {
  ColumnResizeStartResult,
  GridSizingOptions,
  GridSizingState,
  ResetDimensionResult,
  ResizeCancelResult,
  ResizeCommitResult,
  ResizeSessionId,
  ResizeUpdateResult,
  RowResizeStartResult,
  SetColumnWidthResult,
  SetRowHeightResult,
} from "../sizing/index.js";
import type {
  EditingSessionId,
  GridCellListener,
  GridRangeListener,
  GridSelectionState,
  GridState,
  GridStateListener,
} from "../store/index.js";
import type {
  CellEditabilityResolver,
  CellRange,
  CellRangeInfo,
  DataViewUpdate,
  DataViewUpdateResult,
  GridCapabilities,
  GridColumn,
  GridNavigationOrder,
  ResolvedCellRange,
  ResolvedGridCapabilities,
} from "../view/index.js";

/**
 * Inputs required to create an independent grid store.
 */
export type GridOptions<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly GridColumn<TRow, TColumnId>[];
  readonly getRowId: (row: TRow, index: number) => TRowId;
  /**
   * Optional validation, run only when a commit has a real value change.
   * Synchronous and asynchronous results are supported. A thrown/rejected
   * validator is treated as a validation failure with the thrown value as the
   * error.
   */
  readonly validateEdit?: EditValidator<TRow, TRowId, TColumnId>;
  /**
   * Optional asynchronous commit orchestration. When provided, the session
   * remains in `committing` until it resolves. The consumer owns persistence;
   * the core never mutates rows.
   */
  readonly commitEdit?: EditCommitHandler<TRow, TRowId, TColumnId>;
  /**
   * Optional per-cell validation for clipboard paste changes. Cut clearing is
   * not validated; it uses the same batch commit handler.
   */
  readonly validateCellChange?: CellChangeValidator<TRow, TRowId, TColumnId>;
  /**
   * Optional whole-batch validation for paste. It replaces the per-cell validator when both are
   * set, which suits server-side or cross-cell rules.
   */
  readonly validateCellChanges?: CellChangesValidator<TRow, TRowId, TColumnId>;
  /**
   * How many per-cell validations run at once during paste (default 16). Results are still
   * reported in input order.
   */
  readonly pasteValidationConcurrency?: number;
  /**
   * Guards copied/cut text against spreadsheet formula injection: `off` (default),
   * `prefix-quote` or `strip`. Numbers are never guarded and the typed value is untouched, so
   * internal copy→paste keeps it. A column can override it via `clipboardCodec.formulaGuard`.
   */
  readonly formulaGuard?: FormulaGuardMode;
  /**
   * Applies clipboard cut/paste changes to application-owned data. The app is
   * responsible for atomicity. Core never mutates rows.
   */
  readonly commitCellChanges?: CellChangeCommitHandler<TRow, TRowId, TColumnId>;
  /**
   * Operation-based undo/redo. Disabled if no batch commit handler is
   * configured. Defaults to enabled with a 100-operation limit.
   */
  readonly history?: HistoryOptions;
  /** Optional Core-owned row/column sizing configuration. */
  readonly sizing?: GridSizingOptions<TRow, TRowId, TColumnId>;
  /** Optional spreadsheet-style row/column header configuration. */
  readonly headers?: GridHeaderOptions;
  /**
   * Initial interaction capabilities. All default to enabled. Change them later with
   * `setCapabilities`; per-cell editability is evaluated against the current view on every check.
   */
  readonly capabilities?: GridCapabilities;
  /**
   * Optional per-cell editability resolver. Thrown errors are treated as
   * non-editable. Grid-level `editable: false` short-circuits this callback.
   */
  readonly isCellEditable?: CellEditabilityResolver<TRow, TRowId, TColumnId>;
  /**
   * Reports an error thrown by a listener. When set, errors are reported here and never
   * rethrown; when unset, every listener still runs and the first error (or an `AggregateError`)
   * is rethrown after the notification pass. Core never logs.
   */
  readonly onListenerError?: ListenerErrorHandler;
  /**
   * Feature modules composed at creation, in order. Each gets a restricted kernel and exposes a typed
   * API through `getModule(name)`. Names must be unique.
   */
  /** Row pipeline behavior when modules provide filter/sort/group/paginate stages. */
  readonly rowModel?: RowPipelineOptions;
  readonly modules?: readonly GridModule<TRow, TRowId, TColumnId, unknown, unknown>[];
};

/**
 * Framework-independent store contract for one grid instance.
 */
export type GridStore<TRow, TRowId, TColumnId> = {
  getState(): GridState<TRow, TRowId, TColumnId>;
  getSelectionState(): GridSelectionState<TRowId, TColumnId>;
  /**
   * Returns the current range resolved against navigation order, or null.
   */
  getRange(): ResolvedCellRange<TRowId, TColumnId> | null;
  /**
   * Returns the cached navigation order. The arrays are stable and readonly;
   * later sorting/filtering support can replace the order behind this method.
   */
  getNavigationOrder(): GridNavigationOrder<TRowId, TColumnId>;
  /** The displayed value of a cell (group headers and footers included). */
  getCellValue(cell: CellAddress<TRowId, TColumnId>): unknown;
  /** Current row object for an ID (internal accessor; adapters need not mirror the row map). */
  getRow(rowId: TRowId): TRow | undefined;
  /** Current column object for an ID (internal accessor; reflects committed view updates immediately). */
  getColumn(columnId: TColumnId): GridColumn<TRow, TColumnId> | undefined;
  /** Resolved interaction capabilities; a new frozen object after `setCapabilities`. */
  getCapabilities(): ResolvedGridCapabilities;
  /**
   * Replaces the interaction capabilities without recreating the store. Disabling `editable`
   * cancels an active edit; disabling `rangeSelectable` collapses the range to the active cell.
   * Only observed cells whose editability flipped are notified. Throws during notification.
   */
  setCapabilities(next: GridCapabilities | undefined): { readonly status: "updated" | "unchanged" };
  /**
   * Called after any applied row/column view change, including recomputes from sorting/filtering
   * modules. Returns an unsubscribe function.
   */
  subscribeView(listener: () => void): () => void;
  /** Position of a row in the source data (before filtering/sorting), or `undefined`. */
  getRowSourceIndex(rowId: TRowId): number | undefined;
  /** Number of source rows (before filtering/paging); equals the displayed count without modules. */
  getSourceRowCount(): number;
  /** Looks up a module registered through `GridOptions.modules`. */
  getModule(name: string): GridModuleHandle | undefined;
  /**
   * Row IDs after the module view stages (filter → sort → group → paginate). With no stage modules
   * this is the input unchanged. Not yet wired into the navigation order.
   */
  deriveRowOrder(rowIds: readonly TRowId[]): readonly TRowId[];
  /** Swaps (or removes with `null`) the per-cell editability resolver with targeted notification. */
  setCellEditabilityResolver(resolver: CellEditabilityResolver<TRow, TRowId, TColumnId> | null): {
    readonly status: "updated" | "unchanged";
  };
  /**
   * Authoritative editability decision for a cell in the current view.
   * Unknown cells are not editable.
   */
  isCellEditable(cell: CellAddress<TRowId, TColumnId>): boolean;
  /**
   * Replaces the row and/or column model atomically without recreating the
   * store. Omitted dimensions are preserved. Duplicate IDs throw before any
   * state changes.
   */
  updateView(update: DataViewUpdate<TRow, TColumnId>): DataViewUpdateResult;
  /**
   * Incremental row update: replace (`upsert` with an existing ID), append (new ID), `remove`, and
   * optionally reorder. Replacing rows without changing IDs or order takes the O(replaced) fast
   * path of `updateView`.
   */
  patchRows(patch: RowPatch<TRow, TRowId>): DataViewUpdateResult;
  setActiveCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  setSelectedCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  /**
   * Atomically sets active and selected to the same cell. Useful for
   * navigation and pointer selection; throws while editing.
   */
  selectCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  /**
   * Clears both the active and selected cells. Throws while an editing session
   * is active; commit or cancel the session first.
   */
  clearSelection(): void;
  setRange(
    anchor: CellAddress<TRowId, TColumnId>,
    focus: CellAddress<TRowId, TColumnId>,
  ): RangeChangeResult<TRowId, TColumnId>;
  extendRange(focus: CellAddress<TRowId, TColumnId>): ExtendRangeResult<TRowId, TColumnId>;
  replaceRange(range: CellRange<TRowId, TColumnId>): RangeChangeResult<TRowId, TColumnId>;
  collapseRange(): CollapseRangeResult<TRowId, TColumnId>;
  clearRange(): ClearRangeResult;
  isCellInRange(cell: CellAddress<TRowId, TColumnId>): boolean;
  /** Membership, anchor and perimeter edges of a cell in the current range. */
  getCellRangeInfo(cell: CellAddress<TRowId, TColumnId>): CellRangeInfo;
  getCellVersion(cell: CellAddress<TRowId, TColumnId>): number;
  getHeaderConfig(): GridHeaderConfig;
  getRowHeaderLabel(rowId: TRowId): string | null;
  getColumnHeaderLabel(columnId: TColumnId): string | null;
  selectRow(rowId: TRowId): RangeChangeResult<TRowId, TColumnId>;
  selectRows(anchorRowId: TRowId, focusRowId: TRowId): RangeChangeResult<TRowId, TColumnId>;
  selectColumn(columnId: TColumnId): RangeChangeResult<TRowId, TColumnId>;
  selectColumns(
    anchorColumnId: TColumnId,
    focusColumnId: TColumnId,
  ): RangeChangeResult<TRowId, TColumnId>;
  selectAll(): RangeChangeResult<TRowId, TColumnId>;
  isRowSelected(rowId: TRowId): boolean;
  isColumnSelected(columnId: TColumnId): boolean;
  isAllSelected(): boolean;
  subscribeRowSelection(rowId: TRowId, listener: () => void): () => void;
  subscribeColumnSelection(columnId: TColumnId, listener: () => void): () => void;
  /** Serializes the selection; selections above `maxCells` (default 100 000) return `too-large`. */
  copySelection(options?: ClipboardCopyOptions): ClipboardCopyResult<TRowId, TColumnId>;
  /** Captures a cut; selections above `maxCells` (default 100 000) return `too-large`. */
  createCutPlan(options?: ClipboardCutOptions): ClipboardCutPlanResult<TRow, TRowId, TColumnId>;
  applyCut(
    plan: ClipboardCutPlan<TRow, TRowId, TColumnId>,
  ): Promise<ClipboardCutApplyResult<TRow, TRowId, TColumnId>>;
  planPaste(
    data: ClipboardData,
    target?: CellAddress<TRowId, TColumnId>,
    options?: ClipboardPasteOptions,
  ): ClipboardPastePlanResult<TRow, TRowId, TColumnId>;
  applyPaste(
    plan: ClipboardPastePlan<TRow, TRowId, TColumnId>,
  ): Promise<ClipboardPasteApplyResult<TRow, TRowId, TColumnId>>;
  /**
   * Clears the selected cells (current range, or the selected/active cell)
   * through `commitCellChanges`. Uses the same write lock and history channel
   * as clipboard batches. Clearing is not validated.
   */
  clearSelectedCells(): Promise<ClearCellsResult<TRow, TRowId, TColumnId>>;
  /**
   * Applies queued `tx.set` writes as one grouped write and one history operation (type
   * `"transaction"`). Validation, editability and the write lock behave like paste.
   */
  transaction(
    run: (tx: TransactionContext<TRowId, TColumnId>) => void | Promise<void>,
    options?: TransactionOptions,
  ): Promise<WriteResult<TRow, TRowId, TColumnId>>;
  /**
   * Plans a fill. `target` is the whole resulting range: it must contain `source` and extend it along
   * one axis on one side. `"series"` infers numbers, dates and trailing-number text.
   */
  planFill(
    source: CellRange<TRowId, TColumnId>,
    target: CellRange<TRowId, TColumnId>,
    options?: FillOptions,
  ): FillPlanResult<TRow, TRowId, TColumnId>;
  applyFill(
    plan: FillPlan<TRow, TRowId, TColumnId>,
  ): Promise<FillApplyResult<TRow, TRowId, TColumnId>>;
  /** Ctrl+D / Ctrl+R: copies the first row/column of the selection over the rest of it. */
  fillSelection(
    direction: "down" | "right",
    options?: FillOptions,
  ): Promise<FillApplyResult<TRow, TRowId, TColumnId> | FillPlanResult<TRow, TRowId, TColumnId>>;
  /**
   * Commits the current edit draft to every cell of the range as one write (Ctrl+Enter). The edit
   * session is ended first.
   */
  commitEditToRange(
    sessionId: EditingSessionId,
  ): Promise<
    WriteResult<TRow, TRowId, TColumnId> | { readonly status: "invalid-session" | "no-range" }
  >;
  /** Last validation error of a failed paste/fill/replace on this cell (until its next write). */
  getCellError(cell: CellAddress<TRowId, TColumnId>): unknown;
  /**
   * Marks cells as data-changed (their displayed value is re-read) and notifies exactly them.
   * For adapters whose column accessors read state outside the rows (for example a pending-write overlay).
   */
  touchCells(cells: readonly CellAddress<TRowId, TColumnId>[]): void;
  getCellAlignment(cell: CellAddress<TRowId, TColumnId>): CellAlignment | undefined;
  setCellAlignment(
    cell: CellAddress<TRowId, TColumnId>,
    alignment: CellAlignment | undefined,
  ): void;
  setCellsAlignment(entries: readonly CellAlignmentEntry<TRowId, TColumnId>[]): void;
  clearCellAlignment(cell: CellAddress<TRowId, TColumnId>): void;
  clearAllCellAlignments(): void;
  getHistoryState(): HistoryState;
  subscribeHistory(listener: () => void): () => void;
  undo(): Promise<HistoryApplyResult<TRowId, TColumnId>>;
  redo(): Promise<HistoryApplyResult<TRowId, TColumnId>>;
  clearHistory(): void;
  getSizingState(): GridSizingState<TRowId, TColumnId>;
  getColumnWidth(columnId: TColumnId): number | null;
  getRowHeight(rowId: TRowId): number | null;
  getColumnSize(columnId: TColumnId): { width: number; minWidth: number; maxWidth: number } | null;
  getRowSize(rowId: TRowId): { height: number; minHeight: number; maxHeight: number } | null;
  startColumnResize(columnId: TColumnId): ColumnResizeStartResult<TRowId, TColumnId>;
  updateColumnResize(
    sessionId: ResizeSessionId,
    width: number,
  ): ResizeUpdateResult<TRowId, TColumnId>;
  commitColumnResize(sessionId: ResizeSessionId): ResizeCommitResult<TRowId, TColumnId>;
  cancelColumnResize(sessionId: ResizeSessionId): ResizeCancelResult<TRowId, TColumnId>;
  startRowResize(rowId: TRowId): RowResizeStartResult<TRowId, TColumnId>;
  updateRowResize(
    sessionId: ResizeSessionId,
    height: number,
  ): ResizeUpdateResult<TRowId, TColumnId>;
  commitRowResize(sessionId: ResizeSessionId): ResizeCommitResult<TRowId, TColumnId>;
  cancelRowResize(sessionId: ResizeSessionId): ResizeCancelResult<TRowId, TColumnId>;
  /**
   * Supplies the measured grid-body width so columns with `flex` fill it; a user width makes a
   * column fixed again until `resetColumnWidth`. `null` disables flex layout.
   */
  setContainerWidth(width: number | null): { readonly status: "updated" | "unchanged" };
  setColumnWidth(columnId: TColumnId, width: number): SetColumnWidthResult<TColumnId>;
  setRowHeight(rowId: TRowId, height: number): SetRowHeightResult<TRowId>;
  resetColumnWidth(columnId: TColumnId): ResetDimensionResult<TColumnId>;
  resetRowHeight(rowId: TRowId): ResetDimensionResult<TRowId>;
  subscribeSizing(listener: () => void): () => void;
  subscribeColumnSize(columnId: TColumnId, listener: () => void): () => void;
  subscribeRowSize(rowId: TRowId, listener: () => void): () => void;
  beginEdit(
    cell: CellAddress<TRowId, TColumnId>,
    options?: BeginEditOptions,
  ): StartEditingResult<TRowId, TColumnId>;
  updateDraft(sessionId: EditingSessionId, value: CellValue): UpdateDraftResult<TRowId, TColumnId>;
  commitEdit(sessionId: EditingSessionId): Promise<CommitResult<TRowId, TColumnId>>;
  cancelEdit(sessionId: EditingSessionId): CancelEditResult<TRowId, TColumnId>;
  subscribe(listener: GridStateListener<TRow, TRowId, TColumnId>): () => void;
  subscribeCell(address: CellAddress<TRowId, TColumnId>, listener: GridCellListener): () => void;
  subscribeRange(listener: GridRangeListener): () => void;
  /**
   * Clears listeners and marks the instance disposed.
   */
  dispose(): void;
};
