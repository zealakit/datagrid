import type {
  ClipboardEventHandler,
  ComponentType,
  CSSProperties,
  KeyboardEvent,
  KeyboardEventHandler,
  MouseEvent as ReactMouseEvent,
  MouseEventHandler,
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

/**
 * Optional per-column conversion between values and TSV text. Serialization is
 * used for copy/cut text; parsing is used for pasted text before validation.
 */
export type DataGridClipboardCodec = {
  readonly serialize?: (value: DataGridCellValue) => string;
  readonly parse?: (text: string) => DataGridCellValue;
};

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
    }
  | {
      readonly status: "not-editable";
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
    }
  | {
      readonly status: "not-editable";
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
    }
  | {
      readonly status: "not-editable";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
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
  /** Optional typed clipboard conversion for this column. */
  readonly clipboardCodec?: DataGridClipboardCodec;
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
    }
  | { readonly status: "disabled" };

export type DataGridExtendRangeResult<TRowId, TColumnId> =
  | DataGridRangeChangeResult<TRowId, TColumnId>
  | { readonly status: "no-anchor" };

export type DataGridCollapseRangeResult<TRowId, TColumnId> =
  | {
      readonly status: "collapsed";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | { readonly status: "no-range" }
  | { readonly status: "disabled" };

export type DataGridClearRangeResult =
  | { readonly status: "cleared" }
  | { readonly status: "no-range" }
  | { readonly status: "disabled" };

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
   * `0` only when the grid has no active cell yet, so keyboard users can tab
   * into the grid. Once a cell is active the container is a programmatic
   * fallback with `tabIndex=-1` and the active cell owns the tab stop.
   */
  readonly tabIndex: 0 | -1;
  readonly "aria-rowcount"?: number;
  readonly "aria-colcount"?: number;
  readonly "aria-multiselectable": true;
  readonly "aria-readonly"?: true;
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
  /**
   * Only the first header in each axis is a tab stop; the rest are reachable
   * with arrow keys while staying out of the page tab order.
   */
  readonly tabIndex: 0 | -1;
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

export type DataGridAutoFitMeasurementContext<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
  /** Mounted header/cell elements for the target column or row. */
  readonly elements: readonly HTMLElement[];
};

export type DataGridAutoFitOptions<TRow, TRowId, TColumnId> = {
  /**
   * Optional full-data measurement hook. Return a content size in pixels, or
   * undefined to let the adapter measure mounted DOM content.
   */
  readonly measureColumn?: (
    context: DataGridAutoFitMeasurementContext<TRow, TRowId, TColumnId> & {
      readonly columnId: TColumnId;
    },
  ) => number | undefined;
  /** Optional full-data height measurement hook for rows. */
  readonly measureRow?: (
    context: DataGridAutoFitMeasurementContext<TRow, TRowId, TColumnId> & {
      readonly rowId: TRowId;
    },
  ) => number | undefined;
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
  /** Optional measurement hooks for virtualized/custom content. */
  readonly autoFit?: DataGridAutoFitOptions<TRow, TRowId, TColumnId>;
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

export type DataGridCapabilities = {
  readonly editable?: boolean;
  readonly selectable?: boolean;
  readonly rangeSelectable?: boolean;
  readonly clipboard?: {
    readonly copy?: boolean;
    readonly cut?: boolean;
    readonly paste?: boolean;
  };
};

export type DataGridResolvedCapabilities = {
  readonly editable: boolean;
  readonly selectable: boolean;
  readonly rangeSelectable: boolean;
  readonly clipboard: {
    readonly copy: boolean;
    readonly cut: boolean;
    readonly paste: boolean;
  };
};

export type DataGridCellEditabilityContext<TRow, TRowId, TColumnId> = {
  readonly row: TRow;
  readonly rowId: TRowId;
  readonly columnId: TColumnId;
};

export type DataGridCellEditabilityResolver<TRow, TRowId, TColumnId> = (
  context: DataGridCellEditabilityContext<TRow, TRowId, TColumnId>,
) => boolean;

export type CellActivationMode = "single-click" | "double-click";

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
  /**
   * Interaction capabilities. All default to enabled. Capabilities are fixed for
   * the lifetime of the instance; per-cell editability is evaluated against the
   * current view.
   */
  readonly capabilities?: DataGridCapabilities;
  /**
   * Per-cell editability. Grid-level `editable: false` short-circuits this
   * callback. Thrown errors are treated as non-editable.
   */
  readonly isCellEditable?: DataGridCellEditabilityResolver<TRow, TRowId, TColumnId>;
  /**
   * Whether a cell becomes active on a single pointer click or on a native
   * double-click. Defaults to `"single-click"`. Keyboard activation is always
   * available regardless of this option.
   */
  readonly cellActivationMode?: CellActivationMode;
};

/**
 * Partial view replacement. Omitted dimensions keep their current value.
 * Duplicate row/column IDs throw before any view state changes.
 */
export type DataGridViewUpdate<TRow, TRowId, TColumnId> = {
  readonly rows?: readonly TRow[];
  readonly columns?: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
};

export type DataGridUpdateViewResult = {
  readonly status: "updated" | "unchanged";
  readonly selection: "preserved" | "clamped" | "cleared";
  readonly editing: "preserved" | "cancelled";
  readonly version: number;
};

/**
 * Stable snapshot of the current view. `columns` are adapter-owned definitions
 * (including editor components) and `version` is the store version at the last
 * view update.
 */
export type DataGridView<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly DataGridColumn<TRow, TRowId, TColumnId>[];
  readonly rowIds: readonly TRowId[];
  readonly columnIds: readonly TColumnId[];
  readonly version: number;
};

export type DataGridFrozenLayoutOptions = {
  /** Number of leading data rows kept in view while scrolling vertically. */
  readonly frozenRows?: number;
  /** Number of leading data columns kept in view while scrolling horizontally. */
  readonly frozenColumns?: number;
};

/**
 * Composable sticky-position helpers. The application supplies the scroll
 * container, table/div structure, and stacking context.
 */
export type DataGridFrozenLayout<TRowId, TColumnId> = {
  readonly frozenRows: number;
  readonly frozenColumns: number;
  readonly getRowStyle: (rowId: TRowId) => CSSProperties | undefined;
  readonly getCellStyle: (
    cell: DataGridCellAddress<TRowId, TColumnId>,
  ) => CSSProperties | undefined;
  readonly getHeaderRowStyle: () => CSSProperties;
  readonly getColumnHeaderStyle: (columnId: TColumnId) => CSSProperties | undefined;
  readonly getCornerStyle: () => CSSProperties;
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
  /**
   * Authoritative editability for this cell in the current view. False for a
   * read-only grid, a non-editable cell, or an unknown cell.
   */
  readonly editable: boolean;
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
  readonly "aria-readonly"?: true;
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
  getCapabilities(): DataGridResolvedCapabilities;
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
  readonly onDoubleClick: MouseEventHandler<HTMLElement>;
};

export type DataGridRangeSelectionResult = {
  readonly selectionProps: DataGridRangeSelectionProps;
};

export type DataGridContextMenuState<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly clientX: number;
  readonly clientY: number;
};

export type DataGridContextMenuCloseOptions = {
  readonly restoreFocus?: boolean;
};

export type DataGridContextMenuActionContext<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
  readonly state: DataGridContextMenuState<TRowId, TColumnId>;
  readonly close: (options?: DataGridContextMenuCloseOptions) => void;
};

/**
 * A menu action is presentation-agnostic. The adapter owns invocation and
 * availability metadata; consumers own rendering and styling.
 */
export type DataGridContextMenuAction<TRow, TRowId, TColumnId> = {
  readonly id: string;
  readonly label: string;
  readonly group?: string;
  readonly order?: number;
  readonly disabled?: boolean;
  readonly hidden?: boolean;
  readonly shortcut?: string;
  readonly onSelect: (
    context: DataGridContextMenuActionContext<TRow, TRowId, TColumnId>,
  ) => void | Promise<void>;
};

export type DataGridContextMenuActionResult =
  | { readonly status: "success"; readonly actionId: string }
  | { readonly status: "failed"; readonly actionId: string; readonly error: unknown }
  | {
      readonly status: "unavailable";
      readonly actionId: string;
      readonly reason: "closed" | "disabled" | "unknown" | "busy";
    };

export type DataGridContextMenuOptions<TRow, TRowId, TColumnId> = {
  readonly enabled?: boolean;
  /**
   * Additional actions. Built-in IDs are reserved; duplicate custom IDs are
   * ignored deterministically. The array is reactive: add or remove actions by
   * changing it.
   */
  readonly actions?: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[];
  /** Return false to leave a target's native context menu untouched. */
  readonly shouldOpen?: (context: {
    readonly event: ReactMouseEvent<HTMLElement>;
    readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  }) => boolean;
  readonly onOpen?: (state: DataGridContextMenuState<TRowId, TColumnId>) => void;
  readonly onClose?: (state: DataGridContextMenuState<TRowId, TColumnId>) => void;
  readonly onResult?: (result: DataGridContextMenuActionResult) => void;
};

export type DataGridContextMenuProps = {
  readonly onContextMenu: MouseEventHandler<HTMLElement>;
};

export type DataGridContextMenuResult<TRow, TRowId, TColumnId> = {
  readonly state: DataGridContextMenuState<TRowId, TColumnId> | null;
  readonly actions: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[];
  readonly contextMenuProps: DataGridContextMenuProps;
  readonly close: (options?: DataGridContextMenuCloseOptions) => void;
  readonly execute: (actionId: string) => Promise<DataGridContextMenuActionResult>;
};

export type DataGridHistoryOptions = {
  readonly enabled?: boolean;
  readonly limit?: number;
  /**
   * Record the committed target value when the application has not yet
   * reflected the change in the store (for example, an immutable React state
   * update that applies after the commit callback). Defaults to false.
   */
  readonly recordCommittedValues?: boolean;
};

export type DataGridHistoryState = {
  readonly enabled: boolean;
  readonly limit: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoDepth: number;
  readonly redoDepth: number;
};

export type DataGridHistoryOperationType = "edit" | "paste" | "cut" | "clear";

export type DataGridHistoryCellChange<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly previousValue: DataGridCellValue;
  readonly value: DataGridCellValue;
};

export type DataGridHistoryOperation<TRowId, TColumnId> = {
  readonly id: number;
  readonly type: DataGridHistoryOperationType;
  readonly changes: readonly DataGridHistoryCellChange<TRowId, TColumnId>[];
};

export type DataGridHistoryConflict<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly expectedValue: DataGridCellValue;
  readonly actualValue: DataGridCellValue;
};

/**
 * Result of a programmatic undo/redo. Mirrors the Core outcome without
 * exposing Core types; failures are explicit and never reported as success.
 */
export type DataGridHistoryResult<TRowId, TColumnId> =
  | {
      readonly status: "undone" | "redone";
      readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
    }
  | { readonly status: "empty" }
  | { readonly status: "disabled" }
  | { readonly status: "editing-active" }
  | { readonly status: "in-progress" }
  | { readonly status: "not-configured" }
  | {
      readonly status: "conflict";
      readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
      readonly conflicts: readonly DataGridHistoryConflict<TRowId, TColumnId>[];
    }
  | {
      readonly status: "invalid-cell";
      readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-failed";
      readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly status: "not-editable";
      readonly operation: DataGridHistoryOperation<TRowId, TColumnId>;
      readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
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
  | "too-large"
  | "disabled"
  | "not-editable"
  | "codec-failed";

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
      readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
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

/**
 * Result of copying the current selection through the adapter command API.
 * The payload is TSV text so applications can write it to the system clipboard
 * from a toolbar or context menu.
 */
export type DataGridCopySelectionResult<TRowId, TColumnId> =
  | {
      readonly status: "copied";
      readonly text: string;
      readonly rows: number;
      readonly columns: number;
    }
  | { readonly status: "no-selection" }
  | { readonly status: "disabled" }
  | {
      readonly status: "failed";
      readonly reason: "codec-failed";
      readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
      readonly error: unknown;
    };

export type DataGridCutSelectionResult<TRowId, TColumnId> =
  | {
      readonly status: "cut";
      readonly text: string;
      readonly rows: number;
      readonly columns: number;
      readonly changes: number;
    }
  | {
      readonly status: "unchanged";
      readonly text: string;
      readonly rows: number;
      readonly columns: number;
      readonly changes: 0;
    }
  | {
      readonly status: "failed";
      readonly reason: DataGridClipboardFailureReason;
      /** Present when a cut plan was created before the clear failed. */
      readonly text?: string;
      readonly rows?: number;
      readonly columns?: number;
      readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
      readonly error?: unknown;
    };

export type DataGridPasteTextResult<TRowId, TColumnId> =
  | {
      readonly status: "pasted";
      readonly rows: number;
      readonly columns: number;
      readonly changes: number;
    }
  | {
      readonly status: "unchanged";
      readonly rows: number;
      readonly columns: number;
      readonly changes: 0;
    }
  | {
      readonly status: "failed";
      readonly reason: DataGridClipboardFailureReason;
      readonly errors?: readonly DataGridCellChangeError<TRowId, TColumnId>[];
      readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
      readonly error?: unknown;
    };

export type DataGridClearCellsResult<TRowId, TColumnId> =
  | { readonly status: "cleared"; readonly cells: number }
  | { readonly status: "unchanged" }
  | {
      readonly status: "failed";
      readonly reason:
        | "no-selection"
        | "not-configured"
        | "editing-active"
        | "in-progress"
        | "commit-failed"
        | "not-editable";
      readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
      readonly error?: unknown;
    };

export type DataGridKeyboardIgnoreReason =
  | "composing"
  | "editor-owned"
  | "modifier"
  | "unsupported";

export type DataGridKeyboardNoopReason =
  | "no-active-cell"
  | "editing-active"
  | "no-active-session"
  | "invalid-cell"
  | "commit-in-progress"
  | "read-only"
  | "selection-disabled"
  | "range-disabled";

export type DataGridNavigationDirection =
  | "up"
  | "down"
  | "left"
  | "right"
  | "next"
  | "previous"
  | "home"
  | "end"
  | "first"
  | "last"
  | "page-up"
  | "page-down";

export type DataGridKeyboardNavigation<TRowId, TColumnId> =
  | {
      readonly status: "moved";
      readonly from: DataGridCellAddress<TRowId, TColumnId>;
      readonly to: DataGridCellAddress<TRowId, TColumnId>;
      readonly direction: DataGridNavigationDirection;
    }
  | {
      readonly status: "clamped";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly direction: DataGridNavigationDirection;
    }
  | {
      readonly status: "unavailable";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly direction: DataGridNavigationDirection;
    };

/**
 * Adapter-owned keyboard outcome. Successful commands are distinct from
 * `noop`/`ignored`, and a blocked commit never appears as navigation.
 */
export type DataGridKeyboardResult<TRowId, TColumnId> =
  | { readonly status: "ignored"; readonly reason: DataGridKeyboardIgnoreReason }
  | { readonly status: "noop"; readonly reason: DataGridKeyboardNoopReason }
  | {
      readonly status: "navigated";
      readonly navigation: DataGridKeyboardNavigation<TRowId, TColumnId>;
    }
  | {
      readonly status: "range-extended";
      readonly range: DataGridResolvedRange<TRowId, TColumnId> | null;
      readonly navigation: DataGridKeyboardNavigation<TRowId, TColumnId>;
    }
  | {
      readonly status: "edit-started";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
      readonly initialCharacter: string | null;
    }
  | {
      readonly status: "edit-cancelled";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-completed";
      readonly commit: DataGridCommitResult<TRowId, TColumnId>;
      readonly navigation: DataGridKeyboardNavigation<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-blocked";
      readonly commit: DataGridCommitResult<TRowId, TColumnId>;
    };

export type DataGridAnnouncementEvent<TRowId = unknown, TColumnId = unknown> =
  | {
      readonly type: "active-cell";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly previousCell: DataGridCellAddress<TRowId, TColumnId> | null;
    }
  | {
      readonly type: "range";
      readonly range: DataGridResolvedRange<TRowId, TColumnId> | null;
      readonly previousRange: DataGridResolvedRange<TRowId, TColumnId> | null;
    }
  | { readonly type: "edit-start"; readonly cell: DataGridCellAddress<TRowId, TColumnId> }
  | { readonly type: "edit-end"; readonly cell: DataGridCellAddress<TRowId, TColumnId> }
  | {
      readonly type: "edit-validation-failed";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly type: "clipboard";
      readonly operation: "copy" | "cut" | "paste";
      readonly status: "success" | "failure";
      readonly reason?: DataGridClipboardFailureReason;
      readonly rows?: number;
      readonly columns?: number;
      readonly changes?: number;
    }
  | {
      readonly type: "clear";
      readonly status: "success" | "failure" | "unchanged";
      readonly cells?: number;
      readonly reason?: string;
    }
  | { readonly type: "history"; readonly action: "undo" | "redo" };

export type DataGridAnnouncementFormatter<TRowId = unknown, TColumnId = unknown> = (
  event: DataGridAnnouncementEvent<TRowId, TColumnId>,
) => string | null | undefined;

export type DataGridAnnouncementsOptions<TRowId = unknown, TColumnId = unknown> = {
  readonly enabled?: boolean;
  readonly politeness?: "polite" | "assertive";
  readonly clearDelayMs?: number;
  /** Collapse rapid range updates (for example pointer drags) before announcing. */
  readonly rangeDelayMs?: number;
  readonly format?: DataGridAnnouncementFormatter<TRowId, TColumnId>;
};

export type DataGridAnnouncementRegionProps = {
  readonly role: "status";
  readonly "aria-live": "polite" | "assertive";
  readonly "aria-atomic": true;
};

export type DataGridAnnouncementsResult = {
  readonly regionProps: DataGridAnnouncementRegionProps;
  readonly message: string | null;
  readonly announce: (message: string) => void;
};

export type DataGridKeyboardOptions<TRowId, TColumnId> = {
  /**
   * Rows moved by PageUp/PageDown. Defaults to 10 when omitted or invalid.
   * A virtualized grid can pass its viewport row count.
   */
  readonly pageRowCount?: number;
  /**
   * Called once per keyboard action, after Core resolves it. Use it for status
   * bars and diagnostics; `ignored`/`noop` outcomes are reported too.
   */
  readonly onResult?: (result: DataGridKeyboardResult<TRowId, TColumnId>) => void;
  /**
   * Convenience callback for a commit blocked by validation, failure, or an
   * in-progress commit. Never called for successful navigation.
   */
  readonly onCommitBlocked?: (result: DataGridCommitResult<TRowId, TColumnId>) => void;
};
