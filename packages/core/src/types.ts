// Transitional barrel (plan 00): removed once every consumer imports its domain.
export type {
  CellChange,
  CellChangeCommitHandler,
  CellChangeError,
  CellChangeValidationResult,
  CellChangeValidator,
  ClearCellsResult,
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
} from "./clipboard/types.js";
export type {
  BeginEditOptions,
  CancelEditResult,
  CommitResult,
  EditChange,
  EditCommitHandler,
  EditContext,
  EditValidationResult,
  EditValidator,
  StartEditingResult,
  UpdateDraftResult,
} from "./editing/types.js";
export type { CellValue } from "./foundation/types.js";
export type { GridOptions, GridStore } from "./grid/types.js";
export type {
  HistoryApplyResult,
  HistoryCellChange,
  HistoryConflict,
  HistoryOperation,
  HistoryOperationType,
  HistoryOptions,
  HistoryState,
} from "./history/types.js";
export type {
  ClearRangeResult,
  CollapseRangeResult,
  ExtendRangeResult,
  RangeChangeResult,
} from "./selection/types.js";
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
} from "./store/types.js";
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
  RangeDirection,
  ResolvedCellRange,
  ResolvedGridCapabilities,
} from "./view/types.js";
