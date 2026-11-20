import type { CellAddress } from "./identity.js";
import type { GridHeaderConfig, GridHeaderOptions } from "./headers.js";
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
} from "./sizing.js";

/**
 * A column available to the grid.
 *
 * `id` is the stable column identity used by cell addresses. `getValue` is
 * read-only access used to initialize an editing draft; the core never writes
 * through it.
 */
export type GridColumn<TRow, TColumnId> = {
  readonly id: TColumnId;
  readonly getValue: (row: TRow) => unknown;
  /** Minimum width in pixels for this column. */
  readonly minWidth?: number;
  /** Maximum width in pixels for this column. */
  readonly maxWidth?: number;
  /** Optional typed clipboard conversion for this column. */
  readonly clipboardCodec?: ClipboardCodec;
};

/**
 * Values are treated as opaque by the core. No deep cloning or structural
 * comparison is performed.
 */
export type CellValue = unknown;

/**
 * Optional per-column conversion between application values and TSV text.
 * Serialization affects copy/cut text only; the typed internal clipboard cache
 * keeps the original value. Parsing applies to external text (or internal cells
 * without serialized text) before validation and commit.
 */
export type ClipboardCodec = {
  readonly serialize?: (value: CellValue) => string;
  readonly parse?: (text: string) => CellValue;
};

/**
 * Identifies one editing session within a grid instance.
 */
export type EditingSessionId = string & {
  readonly __brand: "EditingSessionId";
};

export type EditingStatus = "editing" | "validating" | "committing";

export type EditError = {
  readonly phase: "validation" | "commit";
  readonly cause: unknown;
};

/**
 * Immutable snapshot of the single active editing session.
 */
export type EditingSession<TRowId, TColumnId> = {
  readonly id: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly initialValue: CellValue;
  readonly draftValue: CellValue;
  readonly revision: number;
  readonly status: EditingStatus;
  readonly error: EditError | null;
};

/**
 * Options for beginning an editing session.
 */
export type BeginEditOptions = {
  /**
   * Optional draft to seed the session with, used by type-to-edit. The
   * original cell value is still captured as `initialValue`; the character is
   * applied exactly once, atomically, when the session is created.
   */
  readonly initialDraftValue?: CellValue;
};

/**
 * Read-only context supplied to validation and commit orchestration.
 */
export type EditContext<TRow, TRowId, TColumnId> = {
  readonly sessionId: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: GridColumn<TRow, TColumnId>;
  readonly previousValue: CellValue;
  readonly value: CellValue;
};

export type EditValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: unknown };

export type EditValidator<TRow, TRowId, TColumnId> = (
  context: EditContext<TRow, TRowId, TColumnId>,
) => EditValidationResult | Promise<EditValidationResult>;

export type EditCommitHandler<TRow, TRowId, TColumnId> = (
  context: EditContext<TRow, TRowId, TColumnId>,
) => void | Promise<void>;

/**
 * Minimal change event produced only after successful validation and commit
 * orchestration. It is returned in the successful commit result; there is no
 * global event bus.
 */
export type EditChange<TRowId, TColumnId> = {
  readonly type: "edit-committed";
  readonly sessionId: EditingSessionId;
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly previousValue: CellValue;
  readonly value: CellValue;
};

export type StartEditingResult<TRowId, TColumnId> =
  | {
      readonly status: "started";
      readonly session: EditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "session-active";
      readonly session: EditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-cell";
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "not-editable";
      readonly cell: CellAddress<TRowId, TColumnId>;
    };

export type UpdateDraftResult<TRowId, TColumnId> =
  | {
      readonly status: "updated";
      readonly session: EditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly session: EditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: EditingSessionId;
    }
  | {
      readonly status: "commit-in-progress";
      readonly session: EditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "not-editable";
      readonly session: EditingSession<TRowId, TColumnId>;
    };

export type CommitResult<TRowId, TColumnId> =
  | {
      readonly status: "committed";
      readonly change: EditChange<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "validation-failed";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "commit-failed";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: EditingSessionId;
    }
  | {
      readonly status: "superseded";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-in-progress";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly sessionStatus: "validating" | "committing";
    }
  | {
      readonly status: "not-editable";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    };

export type CancelEditResult<TRowId, TColumnId> =
  | {
      readonly status: "cancelled";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: EditingSessionId;
    }
  | {
      readonly status: "commit-in-progress";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    };

export type HistoryOperationType = "edit" | "paste" | "cut" | "clear";

export type HistoryCellChange<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly previousValue: unknown;
  readonly value: unknown;
};

export type HistoryOperation<TRowId, TColumnId> = {
  readonly id: number;
  readonly type: HistoryOperationType;
  readonly changes: readonly HistoryCellChange<TRowId, TColumnId>[];
};

export type HistoryState = {
  readonly enabled: boolean;
  readonly limit: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoDepth: number;
  readonly redoDepth: number;
};

export type HistoryConflict<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly expectedValue: unknown;
  readonly actualValue: unknown;
};

export type HistoryApplyResult<TRowId, TColumnId> =
  | {
      readonly status: "undone";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
    }
  | {
      readonly status: "redone";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
    }
  | { readonly status: "empty" }
  | { readonly status: "disabled" }
  | { readonly status: "editing-active" }
  | { readonly status: "in-progress" }
  | { readonly status: "not-configured" }
  | {
      readonly status: "conflict";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
      readonly conflicts: readonly HistoryConflict<TRowId, TColumnId>[];
    }
  | {
      readonly status: "invalid-cell";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-failed";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "not-editable";
      readonly operation: HistoryOperation<TRowId, TColumnId>;
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    };

export type HistoryOptions = {
  readonly enabled?: boolean;
  readonly limit?: number;
  /**
   * Record the committed target value when the application has not yet
   * reflected the change in the store (for example, an immutable React state
   * update that applies after the commit callback). Defaults to false.
   */
  readonly recordCommittedValues?: boolean;
};

export type ClipboardCell =
  | {
      readonly kind: "value";
      readonly value: unknown;
      /**
       * Text produced by the column serializer. Present on internal copy/cut
       * payloads; absent on external TSV input.
       */
      readonly text?: string;
    }
  | {
      readonly kind: "empty";
    };

export type ClipboardData = {
  readonly rows: readonly (readonly ClipboardCell[])[];
};

export type ClipboardParseResult =
  | { readonly status: "ok"; readonly data: ClipboardData }
  | { readonly status: "invalid"; readonly reason: string }
  | { readonly status: "too-large" };

export type CellChange<TRow, TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: GridColumn<TRow, TColumnId>;
  readonly previousValue: unknown;
  readonly value: unknown;
};

export type CellChangeError<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly error: unknown;
};

export type CellChangeValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: unknown };

export type CellChangeValidator<TRow, TRowId, TColumnId> = (
  change: CellChange<TRow, TRowId, TColumnId>,
) => CellChangeValidationResult | Promise<CellChangeValidationResult>;

export type CellChangeCommitHandler<TRow, TRowId, TColumnId> = (
  changes: readonly CellChange<TRow, TRowId, TColumnId>[],
) => void | Promise<void>;

export type ClipboardCopyResult<TRowId, TColumnId> =
  | {
      readonly status: "copied";
      readonly data: ClipboardData;
      readonly text: string;
    }
  | { readonly status: "no-selection" }
  | { readonly status: "disabled" }
  | {
      readonly status: "codec-failed";
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    };

export type ClipboardCutPlan<TRow, TRowId, TColumnId> = {
  readonly type: "cut";
  readonly id: number;
  readonly version: number;
  readonly data: ClipboardData;
  readonly text: string;
  readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
};

export type ClipboardCutPlanResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "ready";
      readonly plan: ClipboardCutPlan<TRow, TRowId, TColumnId>;
    }
  | { readonly status: "no-selection" }
  | { readonly status: "not-configured" }
  | { readonly status: "editing-active" }
  | { readonly status: "disabled" }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    }
  | {
      readonly status: "codec-failed";
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    };

export type ClipboardCutApplyResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "cut";
      readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
    }
  | { readonly status: "unchanged" }
  | { readonly status: "commit-failed"; readonly error: unknown }
  | { readonly status: "stale" }
  | { readonly status: "in-progress" }
  | { readonly status: "duplicate" }
  | { readonly status: "invalid-plan" }
  | { readonly status: "disabled" }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    };

export type ClipboardPastePlan<TRow, TRowId, TColumnId> = {
  readonly type: "paste";
  readonly id: number;
  readonly version: number;
  readonly data: ClipboardData;
  readonly target: CellAddress<TRowId, TColumnId>;
  readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
};

export type ClipboardPastePlanResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "ready";
      readonly plan: ClipboardPastePlan<TRow, TRowId, TColumnId>;
    }
  | { readonly status: "no-data" }
  | { readonly status: "no-target" }
  | { readonly status: "invalid-target" }
  | { readonly status: "not-configured" }
  | { readonly status: "editing-active" }
  | { readonly status: "disabled" }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    }
  | {
      readonly status: "codec-failed";
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    };

export type ClipboardPasteApplyResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "pasted";
      readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
    }
  | { readonly status: "unchanged" }
  | {
      readonly status: "validation-failed";
      readonly errors: readonly CellChangeError<TRowId, TColumnId>[];
    }
  | { readonly status: "commit-failed"; readonly error: unknown }
  | { readonly status: "stale" }
  | { readonly status: "in-progress" }
  | { readonly status: "duplicate" }
  | { readonly status: "invalid-plan" }
  | { readonly status: "disabled" }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    };

/**
 * Result of clearing the selected cells through the application batch callback.
 * Clearing uses the same write lock and history channel as cut/paste, but it is
 * not a clipboard plan and is never validated.
 */
export type ClearCellsResult<TRow, TRowId, TColumnId> =
  | {
      readonly status: "cleared";
      readonly changes: readonly CellChange<TRow, TRowId, TColumnId>[];
    }
  | { readonly status: "unchanged" }
  | { readonly status: "no-selection" }
  | { readonly status: "not-configured" }
  | { readonly status: "editing-active" }
  | { readonly status: "in-progress" }
  | { readonly status: "commit-failed"; readonly error: unknown }
  | {
      readonly status: "not-editable";
      readonly cells: readonly CellAddress<TRowId, TColumnId>[];
    };

/**
 * Interaction capabilities. Omitted fields default to enabled so existing
 * applications keep their current behavior.
 */
export type GridCapabilities = {
  readonly editable?: boolean;
  readonly selectable?: boolean;
  readonly rangeSelectable?: boolean;
  readonly clipboard?: {
    readonly copy?: boolean;
    readonly cut?: boolean;
    readonly paste?: boolean;
  };
};

export type ResolvedGridCapabilities = {
  readonly editable: boolean;
  readonly selectable: boolean;
  readonly rangeSelectable: boolean;
  readonly clipboard: {
    readonly copy: boolean;
    readonly cut: boolean;
    readonly paste: boolean;
  };
};

export type GridCellEditabilityContext<TRow, TRowId, TColumnId> = {
  readonly row: TRow;
  readonly rowId: TRowId;
  readonly columnId: TColumnId;
};

export type CellEditabilityResolver<TRow, TRowId, TColumnId> = (
  context: GridCellEditabilityContext<TRow, TRowId, TColumnId>,
) => boolean;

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
   * Interaction capabilities. All default to enabled. Capabilities are fixed
   * for the lifetime of the instance; per-cell editability is evaluated against
   * the current data view on every check.
   */
  readonly capabilities?: GridCapabilities;
  /**
   * Optional per-cell editability resolver. Thrown errors are treated as
   * non-editable. Grid-level `editable: false` short-circuits this callback.
   */
  readonly isCellEditable?: CellEditabilityResolver<TRow, TRowId, TColumnId>;
};

/**
 * Partial data view replacement. An omitted dimension keeps its current value.
 * The arrays are validated and committed atomically before any state is
 * mutated.
 */
export type DataViewUpdate<TRow, TColumnId> = {
  readonly rows?: readonly TRow[];
  readonly columns?: readonly GridColumn<TRow, TColumnId>[];
};

export type DataViewSelectionStatus = "preserved" | "clamped" | "cleared";
export type DataViewEditingStatus = "preserved" | "cancelled";

/**
 * Outcome of `updateView`.
 *
 * - `status`: `unchanged` means neither dimension array was provided as a
 *   different reference and no state was touched.
 * - `selection`: `clamped` means a removed active/selected/range endpoint was
 *   moved to the nearest surviving row/column (or the range was collapsed);
 *   `cleared` means no valid cell remains.
 * - `editing`: `cancelled` means the editing cell disappeared or its row/column
 *   object was replaced while an async validation/commit was in flight.
 */
export type DataViewUpdateResult = {
  readonly status: "updated" | "unchanged";
  readonly selection: DataViewSelectionStatus;
  readonly editing: DataViewEditingStatus;
  readonly version: number;
};

export type CellRange<TRowId, TColumnId> = {
  readonly anchor: CellAddress<TRowId, TColumnId>;
  readonly focus: CellAddress<TRowId, TColumnId>;
};

export type RangeDirection = "forward" | "backward" | "none";

/**
 * A range resolved against the current navigation order. Boundaries are stable
 * cell IDs; indexes are intentionally not exposed as persistent state.
 */
export type ResolvedCellRange<TRowId, TColumnId> = {
  readonly anchor: CellAddress<TRowId, TColumnId>;
  readonly focus: CellAddress<TRowId, TColumnId>;
  readonly rowStart: TRowId;
  readonly rowEnd: TRowId;
  readonly columnStart: TColumnId;
  readonly columnEnd: TColumnId;
  readonly rowDirection: RangeDirection;
  readonly columnDirection: RangeDirection;
};

export type RangeChangeResult<TRowId, TColumnId> =
  | {
      readonly status: "set";
      readonly range: ResolvedCellRange<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly range: ResolvedCellRange<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-cell";
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | { readonly status: "disabled" };

export type ExtendRangeResult<TRowId, TColumnId> =
  | RangeChangeResult<TRowId, TColumnId>
  | { readonly status: "no-anchor" };

export type CollapseRangeResult<TRowId, TColumnId> =
  | {
      readonly status: "collapsed";
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | { readonly status: "no-range" }
  | { readonly status: "disabled" };

export type ClearRangeResult =
  | { readonly status: "cleared" }
  | { readonly status: "no-range" }
  | { readonly status: "disabled" };

/**
 * The selection state exposed to adapters. `selectedCell` remains the
 * single-cell selection/focus cell; `range` describes a multi-cell selection
 * when present.
 */
export type GridSelectionState<TRowId, TColumnId> = {
  readonly activeCell: CellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: CellAddress<TRowId, TColumnId> | null;
  readonly range: CellRange<TRowId, TColumnId> | null;
};

/**
 * Stable navigation order derived from the current grid model. Keyboard
 * navigation treats this as the source of truth for row/column order.
 */
export type GridNavigationOrder<TRowId, TColumnId> = {
  readonly rowIds: readonly TRowId[];
  readonly columnIds: readonly TColumnId[];
  /**
   * O(1) position lookup in `rowIds`. Returns `-1` when the row is not in the
   * current navigation order.
   */
  readonly getRowIndex: (rowId: TRowId) => number;
  /**
   * O(1) position lookup in `columnIds`. Returns `-1` when the column is not in
   * the current navigation order.
   */
  readonly getColumnIndex: (columnId: TColumnId) => number;
};

/**
 * Immutable snapshot for one grid instance.
 */
export type GridState<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly GridColumn<TRow, TColumnId>[];
  readonly activeCell: CellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: CellAddress<TRowId, TColumnId> | null;
  readonly range: CellRange<TRowId, TColumnId> | null;
  readonly editing: EditingSession<TRowId, TColumnId> | null;
  readonly version: number;
};

export type GridStateListener<TRow, TRowId, TColumnId> = (
  state: GridState<TRow, TRowId, TColumnId>,
) => void;

export type GridCellListener = () => void;
export type GridRangeListener = () => void;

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
  /** Resolved, immutable interaction capabilities. */
  getCapabilities(): ResolvedGridCapabilities;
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
  copySelection(): ClipboardCopyResult<TRowId, TColumnId>;
  createCutPlan(): ClipboardCutPlanResult<TRow, TRowId, TColumnId>;
  applyCut(
    plan: ClipboardCutPlan<TRow, TRowId, TColumnId>,
  ): Promise<ClipboardCutApplyResult<TRow, TRowId, TColumnId>>;
  planPaste(
    data: ClipboardData,
    target?: CellAddress<TRowId, TColumnId>,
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
