// Public entry. Re-exports each domain's index; nothing else lives here.

export {
  GridError,
  GridRangeError,
  cellAddressesEqual,
  createCellAddress,
} from "./foundation/index.js";
export type { ClipboardSerializePolicy, FormulaGuardMode } from "./clipboard/index.js";
export type {
  GridModule,
  GridModuleHandle,
  ModuleKernel,
  ViewStage,
  ViewStageName,
} from "./modules/index.js";
export type {
  CellAddress,
  CellValue,
  GridErrorCode,
  ListenerErrorContext,
  ListenerErrorHandler,
  ListenerErrorSource,
} from "./foundation/index.js";
export type {
  CellEditabilityResolver,
  CellRange,
  ClipboardCodec,
  DataViewEditingStatus,
  DataViewSelectionStatus,
  DataViewUpdate,
  DataViewUpdateResult,
  GridCapabilities,
  GridCellEditabilityContext,
  GridColumn,
  GridNavigationOrder,
  CellRangeInfo,
  ColumnFilterOptions,
  ColumnSortOptions,
  RowPatch,
  RangeDirection,
  ResolvedCellRange,
  ResolvedGridCapabilities,
} from "./view/index.js";
export type {
  EditError,
  EditingSession,
  EditingSessionId,
  EditingStatus,
  GridCellListener,
  GridRangeListener,
  GridSelectionState,
  GridState,
  GridStateListener,
} from "./store/index.js";
export { columnIndexToLabel, normalizeHeaderConfig } from "./headers/index.js";
export type { GridHeaderConfig, GridHeaderOptions } from "./headers/index.js";
export {
  DEFAULT_COLUMN_WIDTH,
  DEFAULT_ROW_HEIGHT,
  MAX_COLUMN_WIDTH,
  MAX_ROW_HEIGHT,
  MIN_COLUMN_WIDTH,
  MIN_ROW_HEIGHT,
  clampSize,
  isFiniteSize,
} from "./sizing/index.js";
export type {
  ColumnResizeStartResult,
  ColumnSize,
  ColumnSizeConstraints,
  GridColumnResizeSession,
  GridResizeSession,
  GridRowResizeSession,
  GridSizingOptions,
  GridSizingState,
  ResetDimensionResult,
  ResizeCancelResult,
  ResizeCommitResult,
  ResizeSessionId,
  ResizeUpdateResult,
  RowResizeStartResult,
  RowSize,
  RowSizeConstraints,
  SetColumnWidthResult,
  SetRowHeightResult,
  SizingChangeHandler,
} from "./sizing/index.js";
export type {
  ClearRangeResult,
  CollapseRangeResult,
  ExtendRangeResult,
  RangeChangeResult,
} from "./selection/index.js";
export type {
  BeginEditOptions,
  CancelEditResult,
  CellChange,
  CellChangeCommitHandler,
  CellChangeError,
  CellChangeValidationResult,
  CellChangesValidator,
  CellChangeValidator,
  CommitResult,
  EditChange,
  EditCommitHandler,
  EditContext,
  EditValidationResult,
  EditValidator,
  StartEditingResult,
  UpdateDraftResult,
} from "./editing/index.js";
export type {
  HistoryApplyResult,
  HistoryCellChange,
  HistoryConflict,
  HistoryOperation,
  HistoryOperationType,
  HistoryOptions,
  HistoryState,
} from "./history/index.js";
export {
  CLIPBOARD_APPLIED_PLAN_LIMIT,
  CLIPBOARD_MAX_CELLS,
  CLIPBOARD_MAX_TEXT_LENGTH,
  parseClipboardText,
  serializeClipboardData,
} from "./clipboard/index.js";
export type {
  ClearCellsResult,
  ClipboardCell,
  ClipboardCopyOptions,
  ClipboardCopyResult,
  ClipboardCutOptions,
  ClipboardCutApplyResult,
  ClipboardCutPlan,
  ClipboardCutPlanResult,
  ClipboardData,
  ClipboardParseOptions,
  ClipboardParseResult,
  ClipboardPasteApplyResult,
  ClipboardPasteOptions,
  ClipboardPastePlan,
  ClipboardPastePlanResult,
} from "./clipboard/index.js";
export {
  DEFAULT_KEYBOARD_PAGE_ROW_COUNT,
  getKeyboardIntent,
  handleKeyboardInput,
} from "./keyboard/index.js";
export type {
  KeyboardIgnoreReason,
  KeyboardInput,
  KeyboardIntent,
  KeyboardIntentState,
  KeyboardNavigation,
  KeyboardNoopReason,
  KeyboardOptions,
  KeyboardResult,
  NavigationDirection,
} from "./keyboard/index.js";
export { createGridStore } from "./grid/index.js";
export type { GridOptions, GridStore } from "./grid/index.js";
export {
  areCellAlignmentsEqual,
  normalizeCellAlignment,
  parseCellHorizontalAlign,
  parseCellVerticalAlign,
} from "./cell-alignment/index.js";
export type {
  CellAlignment,
  CellAlignmentApi,
  CellAlignmentEntry,
  CellHorizontalAlign,
  CellVerticalAlign,
} from "./cell-alignment/index.js";
