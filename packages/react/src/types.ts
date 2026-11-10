import type {
  ClipboardEventHandler,
  ComponentType,
  KeyboardEvent,
  KeyboardEventHandler,
  PointerEventHandler,
} from "react";

/**
 * Adapter-owned cell identity. It intentionally mirrors the Core shape so the
 * public declaration does not import the private Core package.
 */
export type DataGridCellAddress<TRowId, TColumnId> = {
  readonly rowId: TRowId;
  readonly columnId: TColumnId;
};

export type DataGridCellValue = unknown;

export type DataGridEditingSessionId = string & {
  readonly __brand: "EditingSessionId";
};

export type DataGridEditingStatus = "editing" | "validating" | "committing";

export type DataGridEditError = {
  readonly phase: "validation" | "commit";
  readonly cause: unknown;
};

export type DataGridEditingSession<TRowId, TColumnId> = {
  readonly id: DataGridEditingSessionId;
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly initialValue: DataGridCellValue;
  readonly draftValue: DataGridCellValue;
  readonly revision: number;
  readonly status: DataGridEditingStatus;
  readonly error: DataGridEditError | null;
};

export type DataGridEditContext<TRow, TRowId, TColumnId> = {
  readonly sessionId: DataGridEditingSessionId;
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
  readonly previousValue: DataGridCellValue;
  readonly value: DataGridCellValue;
};

export type DataGridEditValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: unknown };

export type DataGridValidator<TRow, TRowId, TColumnId> = (
  context: DataGridEditContext<TRow, TRowId, TColumnId>,
) => DataGridEditValidationResult | Promise<DataGridEditValidationResult>;

export type DataGridCommitHandler<TRow, TRowId, TColumnId> = (
  context: DataGridEditContext<TRow, TRowId, TColumnId>,
) => void | Promise<void>;

export type DataGridCellChange<TRow, TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
  readonly previousValue: DataGridCellValue;
  readonly value: DataGridCellValue;
};

export type DataGridCellChangeError<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly error: unknown;
};

export type DataGridCellChangeValidator<TRow, TRowId, TColumnId> = (
  change: DataGridCellChange<TRow, TRowId, TColumnId>,
) => DataGridEditValidationResult | Promise<DataGridEditValidationResult>;

export type DataGridCellChangeCommitHandler<TRow, TRowId, TColumnId> = (
  changes: readonly DataGridCellChange<TRow, TRowId, TColumnId>[],
) => void | Promise<void>;

export type DataGridEditChange<TRowId, TColumnId> = {
  readonly type: "edit-committed";
  readonly sessionId: DataGridEditingSessionId;
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly previousValue: DataGridCellValue;
  readonly value: DataGridCellValue;
};

export type DataGridBeginEditOptions = {
  readonly initialDraftValue?: DataGridCellValue;
};

export type DataGridStartEditingResult<TRowId, TColumnId> =
  | {
      readonly status: "started";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "session-active";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-cell";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    };

export type DataGridUpdateDraftResult<TRowId, TColumnId> =
  | {
      readonly status: "updated";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: DataGridEditingSessionId;
    }
  | {
      readonly status: "commit-in-progress";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
    };

export type DataGridCommitResult<TRowId, TColumnId> =
  | {
      readonly status: "committed";
      readonly change: DataGridEditChange<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "validation-failed";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "commit-failed";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: DataGridEditingSessionId;
    }
  | {
      readonly status: "superseded";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-in-progress";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly sessionStatus: "validating" | "committing";
    };

export type DataGridCancelResult<TRowId, TColumnId> =
  | {
      readonly status: "cancelled";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: DataGridEditingSessionId;
    }
  | {
      readonly status: "commit-in-progress";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    };

export type DataGridEditorA11y = {
  /**
   * Spread onto the editor's primary input.
   */
  readonly editorProps: {
    readonly "aria-invalid": boolean;
    readonly "aria-busy"?: true;
    readonly "aria-describedby"?: string;
  };
  /**
   * Spread onto the editor-owned validation/error message element. Null when
   * there is no error to announce.
   */
  readonly errorProps: {
    readonly id: string;
    readonly role: "alert";
  } | null;
};

/**
 * Props supplied to a custom React editor. The adapter never renders a
 * built-in editor; the application provides one per column.
 */
export type DataGridEditorProps<TRow, TRowId, TColumnId> = {
  /** Current draft value, owned by the Core editing session. */
  readonly value: DataGridCellValue;
  /** Value at the start of the session; useful for reset UI. */
  readonly initialValue: DataGridCellValue;
  readonly session: DataGridEditingSession<TRowId, TColumnId>;
  readonly row: TRow;
  readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
  readonly error: DataGridEditError | null;
  readonly a11y: DataGridEditorA11y;
  /**
   * Sends a draft update to the Core session. Editors may keep temporary local
   * input state, but this is the single source of truth for the draft.
   */
  readonly setValue: (value: DataGridCellValue) => void;
  /**
   * Commits through the Core lifecycle. Resolves with the discriminated result
   * after the attempt; validation errors are also available through
   * `error`/`session`.
   */
  readonly commit: () => Promise<DataGridCommitResult<TRowId, TColumnId> | undefined>;
  /**
   * Cancels the Core session. Resolves with the discriminated result when a
   * session was active.
   */
  readonly cancel: () => DataGridCancelResult<TRowId, TColumnId> | undefined;
  /**
   * Registers the element that should receive browser focus. Editors should
   * call this for their primary input on mount and when focus moves into an
   * internally managed popover. Passing `null` is a no-op; the adapter focuses the
   * element when it is supplied and does not retain a stale target.
   */
  readonly registerFocusTarget: (element: HTMLElement | null) => void;
};

export type DataGridEditorComponent<TRow, TRowId, TColumnId> = ComponentType<
  DataGridEditorProps<TRow, TRowId, TColumnId>
>;

export type DataGridColumn<TRow, TRowId, TColumnId> = {
  readonly id: TColumnId;
  readonly getValue: (row: TRow) => DataGridCellValue;
  /**
   * Optional React editor component mounted only in the active editing cell.
   * This is the preferred column editor property.
   */
  readonly component?: DataGridEditorComponent<TRow, TRowId, TColumnId>;
  /**
   * @deprecated Use `component`. Kept as a compatibility alias so existing
   * column definitions continue to work.
   */
  readonly editor?: DataGridEditorComponent<TRow, TRowId, TColumnId>;
  /** Minimum width in pixels for this column. */
  readonly minWidth?: number;
  /** Maximum width in pixels for this column. */
  readonly maxWidth?: number;
};

/**
 * Why the adapter wants a cell focused. Applications can use this to choose a
 * scroll policy without coupling the adapter to a virtualization library.
 */
export type DataGridFocusReason = "navigation" | "restore";

export type DataGridScrollToCellContext<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly reason: DataGridFocusReason;
};

export type DataGridScrollToCell<TRowId, TColumnId> = (
  context: DataGridScrollToCellContext<TRowId, TColumnId>,
) => void | Promise<void>;

/**
 * Optional virtualization integration. The adapter never measures rows,
 * columns, or the scroll container. It asks the application to make an
 * unmounted target available and waits for that target to register.
 */
export type DataGridVirtualizationOptions<TRowId, TColumnId> = {
  readonly scrollToCell?: DataGridScrollToCell<TRowId, TColumnId>;
  /**
   * Maximum time to wait for an unmounted target to register before giving up.
   * Defaults to 1000ms. The active cell state is never rolled back on timeout.
   */
  readonly focusTimeoutMs?: number;
};

export type DataGridRange<TRowId, TColumnId> = {
  readonly anchor: DataGridCellAddress<TRowId, TColumnId>;
  readonly focus: DataGridCellAddress<TRowId, TColumnId>;
};

export type DataGridRangeDirection = "forward" | "backward" | "none";

export type DataGridResolvedRange<TRowId, TColumnId> = {
  readonly anchor: DataGridCellAddress<TRowId, TColumnId>;
  readonly focus: DataGridCellAddress<TRowId, TColumnId>;
  readonly rowStart: TRowId;
  readonly rowEnd: TRowId;
  readonly columnStart: TColumnId;
  readonly columnEnd: TColumnId;
  readonly rowDirection: DataGridRangeDirection;
  readonly columnDirection: DataGridRangeDirection;
};

export type DataGridRangeChangeResult<TRowId, TColumnId> =
  | {
      readonly status: "set";
      readonly range: DataGridResolvedRange<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly range: DataGridResolvedRange<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-cell";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    };

export type DataGridExtendRangeResult<TRowId, TColumnId> =
  | DataGridRangeChangeResult<TRowId, TColumnId>
  | { readonly status: "no-anchor" };

export type DataGridCollapseRangeResult<TRowId, TColumnId> =
  | {
      readonly status: "collapsed";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | { readonly status: "no-range" };

export type DataGridClearRangeResult =
  | { readonly status: "cleared" }
  | { readonly status: "no-range" };

export type DataGridContainerOptions = {
  /**
   * Total grid rows when known, including header rows. Omit if unknown.
   */
  readonly rowCount?: number;
  /**
   * Total grid columns when known. Omit if unknown.
   */
  readonly columnCount?: number;
};

export type DataGridContainerProps = {
  readonly role: "grid";
  readonly ref: (element: HTMLElement | null) => void;
  /**
   * The container is a programmatic focus fallback, not a page tab stop.
   */
  readonly tabIndex: -1;
  readonly "aria-rowcount"?: number;
  readonly "aria-colcount"?: number;
  readonly "aria-multiselectable": true;
};

export type DataGridContainerResult = {
  readonly gridProps: DataGridContainerProps;
};

export type DataGridRowOptions = {
  /**
   * One-based row position in the full grid, including header rows.
   */
  readonly rowIndex?: number;
};

export type DataGridRowProps = {
  readonly role: "row";
  readonly "aria-rowindex"?: number;
};

export type DataGridColumnHeaderOptions = {
  /**
   * One-based column position in the full grid.
   */
  readonly columnIndex?: number;
};

export type DataGridColumnHeaderProps = {
  readonly role: "columnheader";
  readonly "aria-colindex"?: number;
};

export type DataGridHeaderOptions = {
  readonly showRowHeaders?: boolean;
  readonly showColumnHeaders?: boolean;
  readonly showCornerHeader?: boolean;
  readonly rowHeaderWidth?: number;
  readonly columnHeaderHeight?: number;
};

export type DataGridHeaderConfig = {
  readonly showRowHeaders: boolean;
  readonly showColumnHeaders: boolean;
  readonly showCornerHeader: boolean;
  readonly rowHeaderWidth: number;
  readonly columnHeaderHeight: number;
};

export type DataGridRowHeaderState<TRowId = unknown> = {
  readonly rowId: TRowId;
  readonly label: string | null;
  readonly selected: boolean;
};

export type DataGridColumnHeaderState<TColumnId = unknown> = {
  readonly columnId: TColumnId;
  readonly label: string | null;
  readonly selected: boolean;
};

export type DataGridHeaderProps = {
  readonly role: "rowheader" | "columnheader";
  readonly "aria-selected": boolean;
  readonly tabIndex: 0;
  readonly "data-data-grid-row-header"?: "";
  readonly "data-data-grid-column-header"?: "";
  readonly "data-data-grid-row-index"?: number;
  readonly "data-data-grid-column-index"?: number;
  readonly "data-data-grid-corner-header"?: "";
  readonly onPointerDown: PointerEventHandler<HTMLElement>;
  readonly onKeyDown: KeyboardEventHandler<HTMLElement>;
};

export type DataGridRowHeaderResult<TRow, TRowId> = DataGridRowHeaderState<TRowId> & {
  readonly row: TRow;
  readonly headerProps: DataGridHeaderProps;
};

export type DataGridColumnHeaderResult<TRow, TRowId, TColumnId> =
  DataGridColumnHeaderState<TColumnId> & {
    readonly column: DataGridColumn<TRow, TRowId, TColumnId>;
    readonly headerProps: DataGridHeaderProps;
  };

export type DataGridCornerHeaderResult = {
  readonly selected: boolean;
  readonly headerProps: DataGridHeaderProps;
};

export type DataGridResizeSessionId = string & {
  readonly __brand: "ResizeSessionId";
};

export type DataGridColumnSize = {
  readonly width: number;
  readonly minWidth: number;
  readonly maxWidth: number;
};

export type DataGridRowSize = {
  readonly height: number;
  readonly minHeight: number;
  readonly maxHeight: number;
};

export type DataGridColumnResizeSession<TColumnId> = {
  readonly id: DataGridResizeSessionId;
  readonly axis: "column";
  readonly columnId: TColumnId;
  readonly startSize: number;
  readonly size: number;
  readonly minSize: number;
  readonly maxSize: number;
};

export type DataGridRowResizeSession<TRowId> = {
  readonly id: DataGridResizeSessionId;
  readonly axis: "row";
  readonly rowId: TRowId;
  readonly startSize: number;
  readonly size: number;
  readonly minSize: number;
  readonly maxSize: number;
};

export type DataGridResizeSession<TRowId, TColumnId> =
  | DataGridColumnResizeSession<TColumnId>
  | DataGridRowResizeSession<TRowId>;

export type DataGridSizingState<TRowId, TColumnId> = {
  readonly defaultColumnWidth: number;
  readonly defaultRowHeight: number;
  readonly columnWidths: ReadonlyMap<TColumnId, number>;
  readonly rowHeights: ReadonlyMap<TRowId, number>;
  readonly resize: DataGridResizeSession<TRowId, TColumnId> | null;
  readonly version: number;
};

export type DataGridSizingOptions<TRow, TRowId, TColumnId> = {
  readonly defaultColumnWidth?: number;
  readonly defaultRowHeight?: number;
  readonly columnWidths?: ReadonlyMap<TColumnId, number>;
  readonly rowHeights?: ReadonlyMap<TRowId, number>;
  readonly minimumColumnWidth?: number;
  readonly maximumColumnWidth?: number;
  readonly minimumRowHeight?: number;
  readonly maximumRowHeight?: number;
  readonly rowSizing?: (
    row: TRow,
    index: number,
  ) => {
    readonly minHeight?: number;
    readonly maxHeight?: number;
  };
  readonly onColumnWidthsChange?: (widths: ReadonlyMap<TColumnId, number>) => void;
  readonly onRowHeightsChange?: (heights: ReadonlyMap<TRowId, number>) => void;
};

export type DataGridColumnResizeStartResult<TRowId, TColumnId> =
  | { readonly status: "started"; readonly session: DataGridColumnResizeSession<TColumnId> }
  | { readonly status: "resize-active"; readonly session: DataGridResizeSession<TRowId, TColumnId> }
  | { readonly status: "invalid-column"; readonly columnId: TColumnId };

export type DataGridRowResizeStartResult<TRowId, TColumnId> =
  | { readonly status: "started"; readonly session: DataGridRowResizeSession<TRowId> }
  | { readonly status: "resize-active"; readonly session: DataGridResizeSession<TRowId, TColumnId> }
  | { readonly status: "invalid-row"; readonly rowId: TRowId };

export type DataGridResizeUpdateResult<TRowId, TColumnId> =
  | { readonly status: "updated"; readonly session: DataGridResizeSession<TRowId, TColumnId> }
  | { readonly status: "unchanged"; readonly session: DataGridResizeSession<TRowId, TColumnId> }
  | { readonly status: "invalid-size"; readonly session: DataGridResizeSession<TRowId, TColumnId> }
  | { readonly status: "invalid-session"; readonly sessionId: DataGridResizeSessionId };

export type DataGridResizeCommitResult<TRowId, TColumnId> =
  | {
      readonly status: "committed";
      readonly session: DataGridResizeSession<TRowId, TColumnId>;
      readonly size: number;
    }
  | {
      readonly status: "unchanged";
      readonly session: DataGridResizeSession<TRowId, TColumnId>;
      readonly size: number;
    }
  | { readonly status: "invalid-session"; readonly sessionId: DataGridResizeSessionId };

export type DataGridResizeCancelResult<TRowId, TColumnId> =
  | { readonly status: "cancelled"; readonly session: DataGridResizeSession<TRowId, TColumnId> }
  | { readonly status: "invalid-session"; readonly sessionId: DataGridResizeSessionId };

export type DataGridSetColumnWidthResult<TColumnId> =
  | { readonly status: "set"; readonly columnId: TColumnId; readonly width: number }
  | { readonly status: "unchanged"; readonly columnId: TColumnId; readonly width: number }
  | { readonly status: "invalid-column"; readonly columnId: TColumnId }
  | { readonly status: "invalid-size"; readonly columnId: TColumnId; readonly size: number };

export type DataGridSetRowHeightResult<TRowId> =
  | { readonly status: "set"; readonly rowId: TRowId; readonly height: number }
  | { readonly status: "unchanged"; readonly rowId: TRowId; readonly height: number }
  | { readonly status: "invalid-row"; readonly rowId: TRowId }
  | { readonly status: "invalid-size"; readonly rowId: TRowId; readonly size: number };

export type DataGridResetDimensionResult<TId> =
  | { readonly status: "reset"; readonly id: TId; readonly size: number }
  | { readonly status: "unchanged"; readonly id: TId; readonly size: number }
  | { readonly status: "invalid-dimension"; readonly id: TId };

export type DataGridOptions<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
  readonly getRowId: (row: TRow, index: number) => TRowId;
  readonly validateEdit?: DataGridValidator<TRow, TRowId, TColumnId>;
  readonly commitEdit?: DataGridCommitHandler<TRow, TRowId, TColumnId>;
  /**
   * Validates each proposed paste change. Cut clearing is not validated.
   */
  readonly validateCellChange?: DataGridCellChangeValidator<TRow, TRowId, TColumnId>;
  /**
   * Applies clipboard cut/paste changes to application-owned data. The
   * application is responsible for atomicity.
   */
  readonly commitCellChanges?: DataGridCellChangeCommitHandler<TRow, TRowId, TColumnId>;
  readonly history?: DataGridHistoryOptions;
  readonly virtualization?: DataGridVirtualizationOptions<TRowId, TColumnId>;
  readonly sizing?: DataGridSizingOptions<TRow, TRowId, TColumnId>;
  readonly headers?: DataGridHeaderOptions;
};

export type DataGridSelectionState<TRowId, TColumnId> = {
  readonly activeCell: DataGridCellAddress<TRowId, TColumnId> | null;
  readonly selectedCell: DataGridCellAddress<TRowId, TColumnId> | null;
  readonly range: DataGridRange<TRowId, TColumnId> | null;
};

export type DataGridState<TRowId, TColumnId> = DataGridSelectionState<TRowId, TColumnId> & {
  readonly editing: DataGridEditingSession<TRowId, TColumnId> | null;
  readonly version: number;
};

export type DataGridCellState = {
  readonly active: boolean;
  /**
   * True when this cell is `selectedCell` or inside the current range.
   */
  readonly selected: boolean;
  readonly editing: boolean;
};

export type DataGridCellProps = {
  readonly id: string;
  /**
   * Internal pointer-selection marker. Do not depend on its value.
   */
  readonly "data-data-grid-cell": "";
  readonly ref: (element: HTMLElement | null) => void;
  readonly role: "gridcell";
  readonly "aria-selected": boolean;
  readonly tabIndex: number;
};

export type DataGridCellResult = DataGridCellState & {
  readonly cellProps: DataGridCellProps;
};

/**
 * The React-facing grid instance. It owns one private Core store and exposes
 * only the actions needed by adapters/applications.
 */
export type DataGrid<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
  getState(): DataGridState<TRowId, TColumnId>;
  subscribe(listener: () => void): () => void;
  subscribeCell(cell: DataGridCellAddress<TRowId, TColumnId>, listener: () => void): () => void;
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
  setColumnWidth(columnId: TColumnId, width: number): DataGridSetColumnWidthResult<TColumnId>;
  setRowHeight(rowId: TRowId, height: number): DataGridSetRowHeightResult<TRowId>;
  resetColumnWidth(columnId: TColumnId): DataGridResetDimensionResult<TColumnId>;
  resetRowHeight(rowId: TRowId): DataGridResetDimensionResult<TRowId>;
  subscribeSizing(listener: () => void): () => void;
  subscribeColumnSize(columnId: TColumnId, listener: () => void): () => void;
  subscribeRowSize(rowId: TRowId, listener: () => void): () => void;
  dispose(): void;
};

export type DataGridEditorSlotProps<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
};

export type DataGridKeyboardHandler = (event: KeyboardEvent<HTMLElement>) => void;

export type DataGridRangeSelectionProps = {
  readonly onPointerDown: PointerEventHandler<HTMLElement>;
};

export type DataGridRangeSelectionResult = {
  readonly selectionProps: DataGridRangeSelectionProps;
};

export type DataGridHistoryOptions = {
  readonly enabled?: boolean;
  readonly limit?: number;
};

export type DataGridHistoryState = {
  readonly enabled: boolean;
  readonly limit: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoDepth: number;
  readonly redoDepth: number;
};

export type DataGridClipboardFailureReason =
  | "no-selection"
  | "no-data"
  | "no-target"
  | "invalid-target"
  | "not-configured"
  | "editing-active"
  | "in-progress"
  | "stale"
  | "commit-failed"
  | "validation-failed"
  | "duplicate"
  | "invalid-plan"
  | "unavailable"
  | "parse-failed"
  | "too-large";

export type DataGridClipboardOperationResult<TRowId, TColumnId> =
  | {
      readonly operation: "copy";
      readonly status: "copied";
      readonly rows: number;
      readonly columns: number;
    }
  | {
      readonly operation: "cut";
      readonly status: "cut";
      readonly rows: number;
      readonly columns: number;
      readonly changes: number;
    }
  | {
      readonly operation: "paste";
      readonly status: "pasted";
      readonly rows: number;
      readonly columns: number;
      readonly changes: number;
    }
  | {
      readonly operation: "copy" | "cut" | "paste";
      readonly status: "failed";
      readonly reason: DataGridClipboardFailureReason;
      readonly errors?: readonly DataGridCellChangeError<TRowId, TColumnId>[];
      readonly error?: unknown;
    };

export type DataGridClipboardOptions<TRowId, TColumnId> = {
  readonly onResult?: (result: DataGridClipboardOperationResult<TRowId, TColumnId>) => void;
};

export type DataGridClipboardProps = {
  readonly onCopy: ClipboardEventHandler<HTMLElement>;
  readonly onCut: ClipboardEventHandler<HTMLElement>;
  readonly onPaste: ClipboardEventHandler<HTMLElement>;
};

export type DataGridClipboardResult = {
  readonly clipboardProps: DataGridClipboardProps;
};
