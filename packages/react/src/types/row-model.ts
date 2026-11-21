import type { DataGridCellAddress } from "./editing.js";

/*
 * Public mirrors of the row-model contracts. They are structurally identical to the private Core
 * types (a type test keeps them in sync) so the published declarations never reference Core.
 */

export type DataGridSortDirection = "asc" | "desc";

export type DataGridSortItem<TColumnId> = {
  readonly columnId: TColumnId;
  readonly direction: DataGridSortDirection;
};

/** Multi-column sort in priority order (first item is the primary key). */
export type DataGridSortingModel<TColumnId> = readonly DataGridSortItem<TColumnId>[];

export type DataGridSortingApi<TColumnId> = {
  setSorting(model: DataGridSortingModel<TColumnId>): void;
  /**
   * Cycles a column `asc → desc → none` (or `desc → asc → none` with `sort.descFirst`). With
   * `multi` the other sort keys are kept; otherwise the column replaces the whole model.
   */
  toggleSort(columnId: TColumnId, options?: { readonly multi?: boolean }): void;
  clearSorting(): void;
  getSorting(): DataGridSortingModel<TColumnId>;
};

export type DataGridSortingOptions<TColumnId> = {
  readonly initial?: DataGridSortingModel<TColumnId>;
  /** Locale for text comparison (`Intl.Collator`). Defaults to the runtime locale. */
  readonly locale?: string;
  /** The app (or server) orders rows; the grid only stores the model and reports changes. */
  readonly manual?: boolean;
};

export type DataGridColumnSortOptions<TRow> = {
  /** Defaults to `true` when the sorting module is installed. */
  readonly sortable?: boolean;
  readonly comparator?: (a: unknown, b: unknown, rowA: TRow, rowB: TRow) => number;
  /** Value to sort by; defaults to `getValue`. */
  readonly value?: (row: TRow) => unknown;
  /** Where empty values go regardless of direction. Defaults to `"last"`. */
  readonly undefined?: "first" | "last";
  /** First click sorts descending. */
  readonly descFirst?: boolean;
};

export type DataGridBuiltinFilterName =
  | "includesText"
  | "equals"
  | "notEquals"
  | "inSet"
  | "between"
  | "isEmpty"
  | "isNotEmpty"
  | "startsWith"
  | "regex"
  | "expression";

export type DataGridFilterFn<TRow = unknown> = (
  cellValue: unknown,
  filterValue: unknown,
  row: TRow,
) => boolean;

export type DataGridColumnGroupOptions<TRow> = {
  /** Value that defines the group (for example a month bucket); defaults to `getValue`. */
  readonly value?: (row: TRow) => unknown;
};

export type DataGridColumnFilterOptions<TRow> = {
  /** A built-in filter name or a custom function. Defaults to `"includesText"`. */
  readonly fn?: DataGridBuiltinFilterName | DataGridFilterFn<TRow>;
  /** Value to filter on; defaults to `getValue`. */
  readonly value?: (row: TRow) => unknown;
  /** Include the column in the quick filter. Defaults to `true`. */
  readonly global?: boolean;
};

export type DataGridFilterExpression<TColumnId = unknown> =
  | { readonly op: "and" | "or"; readonly args: readonly DataGridFilterExpression<TColumnId>[] }
  | { readonly op: "not"; readonly arg: DataGridFilterExpression<TColumnId> }
  | {
      readonly columnId: TColumnId;
      readonly fn?: Exclude<DataGridBuiltinFilterName, "expression"> | DataGridFilterFn;
      readonly value?: unknown;
    };

export type DataGridColumnFilter<TColumnId, TValue = unknown> = {
  readonly columnId: TColumnId;
  readonly value: TValue;
};

export type DataGridFilterModel<TColumnId> = {
  readonly columns: readonly DataGridColumnFilter<TColumnId>[];
  /** Quick filter applied across every column that has not opted out. */
  readonly global?: unknown;
};

export type DataGridColumnFacet = { readonly value: unknown; readonly count: number };

export type DataGridFilteringApi<TColumnId> = {
  setFilters(model: DataGridFilterModel<TColumnId>): void;
  /** `undefined`, `null` or `""` removes the column's filter. */
  setColumnFilter(columnId: TColumnId, value: unknown): void;
  setGlobalFilter(value: unknown): void;
  clearFilters(): void;
  getFilters(): DataGridFilterModel<TColumnId>;
  /** Rows that pass the filters (before paging). */
  getFilteredRowCount(): number;
  getSourceRowCount(): number;
  /** Unique values and counts over rows passing every filter except this column's own. */
  getColumnFacets(
    columnId: TColumnId,
    options?: { readonly limit?: number },
  ): readonly DataGridColumnFacet[];
};

export type DataGridFilteringOptions<TColumnId> = {
  readonly initial?: DataGridFilterModel<TColumnId>;
  /** The app (or server) filters; the grid only stores the model and reports changes. */
  readonly manual?: boolean;
};

export type DataGridSearchOptions<TColumnId> = {
  /** Restrict the search to these columns. Defaults to every column. */
  readonly columns?: readonly TColumnId[];
  readonly matchCase?: boolean;
  /** Match only cells whose whole text equals the query. */
  readonly wholeCell?: boolean;
  /** Stop collecting after this many matches (default 10 000). */
  readonly maxMatches?: number;
};

export type DataGridSearchState = {
  readonly query: string;
  readonly matchCount: number;
  /** Index of the current match, or -1. */
  readonly currentIndex: number;
  readonly truncated: boolean;
};

export type DataGridReplaceResult<TRowId, TColumnId> = {
  readonly status: "replaced" | "no-match" | "failed";
  /** Number of cells written. */
  readonly replaced: number;
  /** Matches left alone: not editable, or the column codec rejected the new text. */
  readonly skipped: readonly DataGridCellAddress<TRowId, TColumnId>[];
  /** The grouped write's own status when it did not commit. */
  readonly writeStatus?: string;
};

export type DataGridSearchApi<TRowId, TColumnId> = {
  /** An empty query clears the search. */
  setQuery(query: string, options?: DataGridSearchOptions<TColumnId>): void;
  clearSearch(): void;
  /** Moves the active cell to the next match (wrapping) and focuses it. */
  next(): DataGridCellAddress<TRowId, TColumnId> | null;
  previous(): DataGridCellAddress<TRowId, TColumnId> | null;
  getMatches(): readonly DataGridCellAddress<TRowId, TColumnId>[];
  isMatch(cell: DataGridCellAddress<TRowId, TColumnId>): boolean;
  isCurrent(cell: DataGridCellAddress<TRowId, TColumnId>): boolean;
  getSearchState(): DataGridSearchState;
  /** Replaces the query in the current match: one history operation, typed through the column codec. */
  replaceCurrent(replacement: string): Promise<DataGridReplaceResult<TRowId, TColumnId>>;
  /** Replaces in every editable match as one grouped write. Not bound to any shortcut. */
  replaceAll(replacement: string): Promise<DataGridReplaceResult<TRowId, TColumnId>>;
};

/** Row pipeline behavior when sorting/filtering modules are installed. */
export type DataGridRowModelOptions = {
  /** What happens to the active cell when its row is filtered out. Defaults to `"clamp"`. */
  readonly selectionOnHide?: "clamp" | "clear";
  /** Keep the row being edited in place until the edit ends. Defaults to `true`. */
  readonly deferReorderWhileEditing?: boolean;
};

export type DataGridPaginationModel = {
  readonly pageIndex: number;
  readonly pageSize: number;
};

export type DataGridPaginationState = DataGridPaginationModel & {
  /** At least 1, even for an empty grid. */
  readonly pageCount: number;
  /** Rows across all pages (after filtering and tree flattening). */
  readonly rowCount: number;
  readonly canPreviousPage: boolean;
  readonly canNextPage: boolean;
};

export type DataGridPaginationApi = {
  setPageIndex(pageIndex: number): void;
  /** Keeps the first visible row on screen where possible. */
  setPageSize(pageSize: number): void;
  nextPage(): void;
  previousPage(): void;
  getPageCount(): number;
  getPaginationState(): DataGridPaginationState;
  /** Manual mode only: the total number of rows on the server. */
  setRowCount(rowCount: number): void;
};

export type DataGridPaginationOptions = {
  readonly initial?: Partial<DataGridPaginationModel>;
  /** The app (or server) supplies the page of rows; the grid stores the model only. */
  readonly manual?: boolean;
  /** Total rows in manual mode. */
  readonly rowCount?: number;
};

export type DataGridTreeFilterMode = "keep-ancestors" | "leaf-only";

export type DataGridTreeRowInfo<TRowId> = {
  /** Zero-based nesting depth (roots are 0). */
  readonly depth: number;
  readonly parentId: TRowId | null;
  readonly canExpand: boolean;
  readonly expanded: boolean;
  /** Visible siblings including this row (`aria-setsize`). */
  readonly setSize: number;
  /** One-based position among visible siblings (`aria-posinset`). */
  readonly posInSet: number;
};

export type DataGridTreeState<TRowId> = {
  readonly expanded: ReadonlySet<TRowId> | "all";
  readonly filterMode: DataGridTreeFilterMode;
};

export type DataGridTreeApi<TRowId> = {
  toggleExpanded(rowId: TRowId): void;
  setExpanded(rowId: TRowId, expanded: boolean): void;
  expandAll(): void;
  collapseAll(): void;
  isExpanded(rowId: TRowId): boolean;
  /** Layout facts for a displayed row, or `undefined` when it is not displayed. */
  getRowInfo(rowId: TRowId): DataGridTreeRowInfo<TRowId> | undefined;
  getParentId(rowId: TRowId): TRowId | null;
  getTreeState(): DataGridTreeState<TRowId>;
};

export type DataGridTreeOptions<TRow, TRowId> = {
  /** Parent pointer of a row (`null`/`undefined` for roots) over a flat row list. */
  readonly getParentId: (row: TRow) => TRowId | null | undefined;
  /** `"all"`, specific row IDs, or nothing (default). */
  readonly defaultExpanded?: "all" | readonly TRowId[];
  /** `"keep-ancestors"` (default) also shows ancestors of filter matches; `"leaf-only"` does not. */
  readonly filterMode?: DataGridTreeFilterMode;
};

/**
 * Identity of a group header or footer row. Equal paths give the identical (interned) object, so
 * it works as a `Map`/`Set` key. With the grouping module, `rowId`s you receive from the view,
 * selection and cell callbacks can be `DataGridGroupRowId`s.
 */
export type DataGridGroupRowId = {
  readonly kind: "group" | "footer";
  readonly path: readonly unknown[];
};

export type DataGridRowKind = "data" | "group" | "footer";

export type DataGridGroupRowInfo<TRowId> = {
  readonly kind: DataGridRowKind;
  /** Zero-based nesting depth (top-level groups are 0; data rows sit below their last group). */
  readonly depth: number;
  readonly parentId: TRowId | DataGridGroupRowId | null;
  readonly canExpand: boolean;
  readonly expanded: boolean;
  readonly setSize: number;
  readonly posInSet: number;
  /** Group key (group rows only). */
  readonly key?: unknown;
  /** Column the group was made from (group rows only). */
  readonly columnId?: unknown;
  /** Data rows below the group (group and footer rows). */
  readonly count?: number;
};

export type DataGridGroupingState = {
  readonly grouping: readonly unknown[];
  readonly expanded: ReadonlySet<DataGridGroupRowId> | "all";
  readonly footer: boolean;
};

export type DataGridGroupingApi<TRowId, TColumnId> = {
  setGrouping(columns: readonly TColumnId[]): void;
  toggleGroupExpanded(groupRowId: DataGridGroupRowId): void;
  setGroupExpanded(groupRowId: DataGridGroupRowId, expanded: boolean): void;
  expandAll(): void;
  collapseAll(): void;
  isExpanded(groupRowId: DataGridGroupRowId): boolean;
  getGrouping(): readonly TColumnId[];
  getRowKind(rowId: TRowId | DataGridGroupRowId): DataGridRowKind;
  /** Direct children (groups, then data rows) of a group, in display order. */
  getGroupChildren(groupRowId: DataGridGroupRowId): readonly (TRowId | DataGridGroupRowId)[];
  /** Layout facts for a displayed row, or `undefined` when it is not displayed. */
  getRowInfo(rowId: TRowId | DataGridGroupRowId): DataGridGroupRowInfo<TRowId> | undefined;
  /** A column's aggregate over a group (or the footer), computed lazily and cached. */
  getAggregate(groupRowId: DataGridGroupRowId, columnId: TColumnId): unknown;
  getGroupingState(): DataGridGroupingState;
};

export type DataGridGroupingOptions<TColumnId> = {
  /** Nesting order of the grouped columns. */
  readonly initial?: readonly TColumnId[];
  /** `true` / `"all"` expands every group; the default is collapsed. */
  readonly defaultExpanded?: boolean | "all";
  /** Add a totals row at the end of the (filtered) rows; `label` fills its first column. */
  readonly footer?: boolean | { readonly label?: unknown };
};

export type DataGridAggregateName = "sum" | "avg" | "min" | "max" | "count" | "countDistinct";

export type DataGridAggregateFn<TRow = unknown> = (
  values: readonly unknown[],
  rows: readonly TRow[],
) => unknown;

/** Column layout state, keyed by column ID and independent of the column definitions. */
export type DataGridColumnViewState<TColumnId> = {
  /** Full order including hidden columns. */
  readonly order: readonly TColumnId[];
  readonly hidden: ReadonlySet<TColumnId>;
  readonly pinned: {
    readonly left: readonly TColumnId[];
    readonly right: readonly TColumnId[];
  };
};

/** A header group; children are column IDs or nested groups. */
export type DataGridColumnGroup<TColumnId> = {
  readonly id: string;
  readonly children: readonly (TColumnId | DataGridColumnGroup<TColumnId>)[];
};

export type DataGridHeaderCell<TColumnId> = {
  /** Column ID, group ID, or `null` for the empty cell above an ungrouped column. */
  readonly id: TColumnId | string | null;
  readonly kind: "group" | "column" | "empty";
  /** One-based start position among the displayed columns (`aria-colindex`). */
  readonly colStart: number;
  readonly colSpan: number;
  /** Zero-based header row. */
  readonly depth: number;
  /** Displayed column IDs the cell covers (select a group's span with these). */
  readonly columnIds: readonly TColumnId[];
};

export type DataGridHeaderRow<TColumnId> = {
  readonly cells: readonly DataGridHeaderCell<TColumnId>[];
};

export type DataGridColumnMoveTarget<TColumnId> =
  | number
  | { readonly before: TColumnId }
  | { readonly after: TColumnId };

export type DataGridColumnCommandStatus =
  | "updated"
  | "unchanged"
  | "unknown-column"
  | "not-hideable"
  | "not-reorderable"
  | "last-visible";

export type DataGridColumnLayoutApi<TColumnId> = {
  getColumnView(): DataGridColumnViewState<TColumnId>;
  /** Replaces the layout (controlled mode). Unknown IDs are ignored. */
  setColumnView(view: Partial<DataGridColumnViewState<TColumnId>>): void;
  /** Displayed column IDs: left pinned, centre, right pinned. */
  getDisplayedColumnIds(): readonly TColumnId[];
  setColumnHidden(columnId: TColumnId, hidden: boolean): DataGridColumnCommandStatus;
  toggleColumn(columnId: TColumnId): DataGridColumnCommandStatus;
  showAllColumns(): DataGridColumnCommandStatus;
  /** `toIndex` is a position among displayed columns, clamped to the column's pin group. */
  moveColumn(
    columnId: TColumnId,
    target: DataGridColumnMoveTarget<TColumnId>,
  ): DataGridColumnCommandStatus;
  setColumnOrder(order: readonly TColumnId[]): DataGridColumnCommandStatus;
  pinColumn(columnId: TColumnId, side: "left" | "right" | null): DataGridColumnCommandStatus;
  /** Header rows for the current layout. */
  getHeaderRows(): readonly DataGridHeaderRow<TColumnId>[];
};

export type DataGridColumnLayoutOptions<TColumnId> = {
  readonly initial?: Partial<DataGridColumnViewState<TColumnId>>;
  readonly groups?: readonly DataGridColumnGroup<TColumnId>[];
  /** Called after every layout change, for persistence or controlled state. */
  readonly onChange?: (view: DataGridColumnViewState<TColumnId>) => void;
};

// --- row features ---------------------------------------------------------------------------

/** Checked-row selection, separate from the cell range. `exclude` means "all except". */
export type DataGridRowSelectionState<TRowId> =
  | { readonly mode: "include"; readonly ids: ReadonlySet<TRowId> }
  | { readonly mode: "exclude"; readonly ids: ReadonlySet<TRowId> };

export type DataGridRowSelectionSummary = { readonly checked: number; readonly total: number };

export type DataGridRowPlacement<TRowId> =
  | "start"
  | "end"
  | { readonly before: TRowId }
  | { readonly after: TRowId };

/** What `commitRowChanges` is asked to apply. The grid never mutates rows. */
export type DataGridRowOp<TRow, TRowId> =
  | {
      readonly type: "insert";
      readonly rows: readonly TRow[];
      readonly placement: DataGridRowPlacement<TRowId>;
    }
  | { readonly type: "delete"; readonly ids: readonly TRowId[] }
  | {
      readonly type: "move";
      readonly ids: readonly TRowId[];
      readonly placement: DataGridRowPlacement<TRowId>;
    };

export type DataGridRowCommandResult =
  | { readonly status: "committed" }
  | { readonly status: "not-configured" }
  | { readonly status: "in-progress" }
  | { readonly status: "empty" }
  | { readonly status: "unknown-row" }
  | { readonly status: "invalid-target" }
  | { readonly status: "reorder-blocked-by-sort" }
  | { readonly status: "commit-failed"; readonly error: unknown };

export type DataGridRowHistoryResult =
  | { readonly status: "undone" | "redone" }
  | { readonly status: "empty" | "not-configured" | "in-progress" }
  | { readonly status: "conflict" }
  | { readonly status: "commit-failed"; readonly error: unknown };

export type DataGridRowsState<TRowId> = {
  readonly selection: DataGridRowSelectionState<TRowId>;
  readonly expanded: ReadonlySet<TRowId>;
  readonly pinned: { readonly top: readonly TRowId[]; readonly bottom: readonly TRowId[] };
  readonly rowHistory: {
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    readonly undoDepth: number;
    readonly redoDepth: number;
  };
};

export type DataGridRowsOptions<TRow, TRowId> = {
  readonly selection?: {
    readonly mode?: "single" | "multiple";
    readonly isRowSelectable?: (row: TRow) => boolean;
    readonly initial?: DataGridRowSelectionState<TRowId>;
    readonly onChange?: (selection: DataGridRowSelectionState<TRowId>) => void;
  };
  readonly detail?: {
    readonly canExpand?: (row: TRow) => boolean;
    readonly initialExpanded?: Iterable<TRowId>;
    readonly onChange?: (expanded: ReadonlySet<TRowId>) => void;
  };
  readonly pinnedRows?: {
    readonly top?: readonly TRowId[];
    readonly bottom?: readonly TRowId[];
  };
  /** Applies row operations to your data. Required for insert, delete, duplicate and move. */
  readonly commitRowChanges?: (ops: readonly DataGridRowOp<TRow, TRowId>[]) => void | Promise<void>;
  /** Creates an empty row for `insertRows({ count })`. */
  readonly createRow?: () => TRow;
  /** Copies a row for `duplicateRows`; the copy needs a new ID. */
  readonly cloneRow?: (row: TRow) => TRow;
  /** Allow `moveRows` while a sort is active. */
  readonly allowReorderWhileSorted?: boolean;
  /** Row-operation undo depth (default 100; `0` disables). */
  readonly historyLimit?: number;
};

export type DataGridRowsApi<TRow, TRowId> = {
  getRowSelection(): DataGridRowSelectionState<TRowId>;
  setRowSelection(selection: DataGridRowSelectionState<TRowId>): void;
  isRowChecked(rowId: TRowId): boolean;
  toggleRow(rowId: TRowId): "updated" | "unchanged" | "not-selectable";
  selectRows(rowIds: readonly TRowId[]): "updated" | "unchanged";
  selectRowRange(anchorRowId: TRowId, focusRowId: TRowId): "updated" | "unchanged" | "unknown-row";
  selectAllRows(options?: {
    readonly scope?: "all" | "filtered" | "page";
  }): "updated" | "unchanged";
  clearRowSelection(): "updated" | "unchanged";
  getRowSelectionSummary(): DataGridRowSelectionSummary;
  subscribeRowChecked(rowId: TRowId, listener: () => void): () => void;
  getCheckedRowIds(): readonly TRowId[];
  isDetailExpanded(rowId: TRowId): boolean;
  canExpandDetail(rowId: TRowId): boolean;
  toggleDetail(rowId: TRowId): "updated" | "unchanged" | "not-expandable";
  setDetailExpanded(rowId: TRowId, expanded: boolean): "updated" | "unchanged" | "not-expandable";
  getDetailPanelId(rowId: TRowId): string;
  setRowDetailHeight(rowId: TRowId, height: number | null): void;
  getRowDetailHeight(rowId: TRowId): number | null;
  setPinnedRows(pinned: {
    readonly top?: readonly TRowId[];
    readonly bottom?: readonly TRowId[];
  }): void;
  pinRow(rowId: TRowId, side: "top" | "bottom" | null): "updated" | "unchanged" | "unknown-row";
  insertRows(options?: {
    readonly rows?: readonly TRow[];
    readonly count?: number;
    readonly placement?: DataGridRowPlacement<TRowId>;
  }): Promise<DataGridRowCommandResult>;
  deleteRows(ids: readonly TRowId[] | "selected"): Promise<DataGridRowCommandResult>;
  duplicateRows(ids: readonly TRowId[] | "selected"): Promise<DataGridRowCommandResult>;
  moveRows(
    ids: readonly TRowId[],
    placement: DataGridRowPlacement<TRowId>,
  ): Promise<DataGridRowCommandResult>;
  undoRows(): Promise<DataGridRowHistoryResult>;
  redoRows(): Promise<DataGridRowHistoryResult>;
  clearRowHistory(): void;
};
