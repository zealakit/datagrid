/**
 * Identity of the private, framework-agnostic core.
 *
 * This package is source-only and is never published. Adapters consume it at
 * build time so that its implementation ends up inside their bundled output.
 */
export const CORE_PACKAGE_NAME = "@zealakit/datagrid-core" as const;

/**
 * Builds a stable identity string for an adapter entry point.
 *
 * @internal
 */
export function formatAdapterIdentity(adapterPackageName: string): string {
  return `${adapterPackageName} (core: ${CORE_PACKAGE_NAME})`;
}

export { cellAddressesEqual, createCellAddress } from "./foundation/index.js";
export type { CellAddress } from "./foundation/index.js";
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
export {
  CLIPBOARD_APPLIED_PLAN_LIMIT,
  CLIPBOARD_MAX_CELLS,
  CLIPBOARD_MAX_TEXT_LENGTH,
  parseClipboardText,
  serializeClipboardData,
} from "./clipboard/index.js";
export { columnIndexToLabel, normalizeHeaderConfig } from "./headers/index.js";
export type { GridHeaderConfig, GridHeaderOptions } from "./headers/index.js";
export { createGridStore } from "./grid/index.js";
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
  BeginEditOptions,
  CancelEditResult,
  CellChange,
  CellChangeCommitHandler,
  CellChangeError,
  CellChangeValidationResult,
  CellChangeValidator,
  CellRange,
  CellValue,
  ClearRangeResult,
  ClipboardCell,
  ClipboardCodec,
  ClipboardCopyResult,
  ClipboardCutApplyResult,
  ClipboardCutPlan,
  ClipboardCutPlanResult,
  ClipboardData,
  DataViewEditingStatus,
  DataViewSelectionStatus,
  DataViewUpdate,
  DataViewUpdateResult,
  CellEditabilityResolver,
  GridCapabilities,
  GridCellEditabilityContext,
  ResolvedGridCapabilities,
  ClipboardParseResult,
  ClipboardPasteApplyResult,
  ClipboardPastePlan,
  ClipboardPastePlanResult,
  ClearCellsResult,
  CollapseRangeResult,
  CommitResult,
  EditChange,
  EditCommitHandler,
  EditContext,
  EditError,
  EditValidationResult,
  EditValidator,
  EditingSession,
  ExtendRangeResult,
  EditingSessionId,
  EditingStatus,
  GridCellListener,
  GridColumn,
  GridNavigationOrder,
  GridOptions,
  GridRangeListener,
  GridSelectionState,
  GridState,
  GridStateListener,
  GridStore,
  HistoryApplyResult,
  HistoryCellChange,
  HistoryConflict,
  HistoryOperation,
  HistoryOperationType,
  HistoryOptions,
  HistoryState,
  RangeChangeResult,
  RangeDirection,
  ResolvedCellRange,
  StartEditingResult,
  UpdateDraftResult,
} from "./types.js";
