export type ResizeSessionId = string & {
  readonly __brand: "ResizeSessionId";
};

export type ColumnSizeConstraints = {
  readonly minWidth?: number;
  readonly maxWidth?: number;
};

export type RowSizeConstraints = {
  readonly minHeight?: number;
  readonly maxHeight?: number;
};

export type ColumnSize = {
  readonly width: number;
  readonly minWidth: number;
  readonly maxWidth: number;
};

export type RowSize = {
  readonly height: number;
  readonly minHeight: number;
  readonly maxHeight: number;
};

export type GridColumnResizeSession<TColumnId> = {
  readonly id: ResizeSessionId;
  readonly axis: "column";
  readonly columnId: TColumnId;
  readonly startSize: number;
  readonly size: number;
  readonly minSize: number;
  readonly maxSize: number;
};

export type GridRowResizeSession<TRowId> = {
  readonly id: ResizeSessionId;
  readonly axis: "row";
  readonly rowId: TRowId;
  readonly startSize: number;
  readonly size: number;
  readonly minSize: number;
  readonly maxSize: number;
};

export type GridResizeSession<TRowId, TColumnId> =
  | GridColumnResizeSession<TColumnId>
  | GridRowResizeSession<TRowId>;

export type GridSizingState<TRowId, TColumnId> = {
  readonly defaultColumnWidth: number;
  readonly defaultRowHeight: number;
  readonly columnWidths: ReadonlyMap<TColumnId, number>;
  readonly rowHeights: ReadonlyMap<TRowId, number>;
  readonly resize: GridResizeSession<TRowId, TColumnId> | null;
  readonly version: number;
};

export type ColumnResizeStartResult<TRowId, TColumnId> =
  | {
      readonly status: "started";
      readonly session: GridColumnResizeSession<TColumnId>;
    }
  | {
      readonly status: "resize-active";
      readonly session: GridResizeSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-column";
      readonly columnId: TColumnId;
    };

export type RowResizeStartResult<TRowId, TColumnId> =
  | {
      readonly status: "started";
      readonly session: GridRowResizeSession<TRowId>;
    }
  | {
      readonly status: "resize-active";
      readonly session: GridResizeSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-row";
      readonly rowId: TRowId;
    };

export type ResizeUpdateResult<TRowId, TColumnId> =
  | {
      readonly status: "updated";
      readonly session: GridResizeSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "unchanged";
      readonly session: GridResizeSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-size";
      readonly session: GridResizeSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: ResizeSessionId;
    };

export type ResizeCommitResult<TRowId, TColumnId> =
  | {
      readonly status: "committed";
      readonly session: GridResizeSession<TRowId, TColumnId>;
      readonly size: number;
    }
  | {
      readonly status: "unchanged";
      readonly session: GridResizeSession<TRowId, TColumnId>;
      readonly size: number;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: ResizeSessionId;
    };

export type ResizeCancelResult<TRowId, TColumnId> =
  | {
      readonly status: "cancelled";
      readonly session: GridResizeSession<TRowId, TColumnId>;
    }
  | {
      readonly status: "invalid-session";
      readonly sessionId: ResizeSessionId;
    };

export type SetColumnWidthResult<TColumnId> =
  | { readonly status: "set"; readonly columnId: TColumnId; readonly width: number }
  | { readonly status: "unchanged"; readonly columnId: TColumnId; readonly width: number }
  | { readonly status: "invalid-column"; readonly columnId: TColumnId }
  | { readonly status: "invalid-size"; readonly columnId: TColumnId; readonly size: number };

export type SetRowHeightResult<TRowId> =
  | { readonly status: "set"; readonly rowId: TRowId; readonly height: number }
  | { readonly status: "unchanged"; readonly rowId: TRowId; readonly height: number }
  | { readonly status: "invalid-row"; readonly rowId: TRowId }
  | { readonly status: "invalid-size"; readonly rowId: TRowId; readonly size: number };

export type ResetDimensionResult<TId> =
  | {
      readonly status: "reset";
      readonly id: TId;
      readonly size: number;
    }
  | {
      readonly status: "unchanged";
      readonly id: TId;
      readonly size: number;
    }
  | {
      readonly status: "invalid-dimension";
      readonly id: TId;
    };

export type SizingChangeHandler<TId> = (sizes: ReadonlyMap<TId, number>) => void;

export type GridSizingOptions<TRow, TRowId, TColumnId> = {
  readonly defaultColumnWidth?: number;
  readonly defaultRowHeight?: number;
  readonly columnWidths?: ReadonlyMap<TColumnId, number>;
  readonly rowHeights?: ReadonlyMap<TRowId, number>;
  readonly minimumColumnWidth?: number;
  readonly maximumColumnWidth?: number;
  readonly minimumRowHeight?: number;
  readonly maximumRowHeight?: number;
  readonly rowSizing?: (row: TRow, index: number) => RowSizeConstraints;
  readonly onColumnWidthsChange?: SizingChangeHandler<TColumnId>;
  readonly onRowHeightsChange?: SizingChangeHandler<TRowId>;
};
