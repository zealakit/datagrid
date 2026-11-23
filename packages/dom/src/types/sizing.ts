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

/**
 * Measurement context for optional auto-fit hooks. `grid` is typed structurally
 * so this module can stay independent of the `DataGrid` instance type (avoids a
 * types-layer import cycle). Callers still pass the real adapter instance.
 */
export type DataGridAutoFitMeasurementContext<TRow, TRowId, TColumnId> = {
  readonly grid: {
    readonly rows: readonly TRow[];
    readonly columns: readonly { readonly id: TColumnId }[];
    getColumnSize(columnId: TColumnId): DataGridColumnSize | null;
    getRowSize(rowId: TRowId): DataGridRowSize | null;
    setColumnWidth(columnId: TColumnId, width: number): DataGridSetColumnWidthResult<TColumnId>;
    setRowHeight(rowId: TRowId, height: number): DataGridSetRowHeightResult<TRowId>;
  };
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
