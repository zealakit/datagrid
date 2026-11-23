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
  /** `"treegrid"` when the tree module is installed. */
  readonly role: "grid" | "treegrid";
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
