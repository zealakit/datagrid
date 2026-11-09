/**
 * Identity of the private, framework-agnostic core.
 *
 * This package is source-only and is never published. Adapters consume it at
 * build time so that its implementation ends up inside their bundled output.
 */
export const CORE_PACKAGE_NAME = "@zealamic/data-grid-core" as const;

/**
 * Builds a stable identity string for an adapter entry point.
 *
 * @internal
 */
export function formatAdapterIdentity(adapterPackageName: string): string {
  return `${adapterPackageName} (core: ${CORE_PACKAGE_NAME})`;
}

export { cellAddressesEqual, createCellAddress } from "./identity";
export type { CellAddress } from "./identity";
export { handleKeyboardInput } from "./keyboard";
export type {
  KeyboardIgnoreReason,
  KeyboardInput,
  KeyboardNavigation,
  KeyboardNoopReason,
  KeyboardResult,
  NavigationDirection,
} from "./keyboard";
export {
  CLIPBOARD_MAX_CELLS,
  CLIPBOARD_MAX_TEXT_LENGTH,
  parseClipboardText,
  serializeClipboardData,
} from "./clipboard";
export { createGridStore } from "./store";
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
  ClipboardCopyResult,
  ClipboardCutApplyResult,
  ClipboardCutPlan,
  ClipboardCutPlanResult,
  ClipboardData,
  ClipboardParseResult,
  ClipboardPasteApplyResult,
  ClipboardPastePlan,
  ClipboardPastePlanResult,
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
} from "./types";
