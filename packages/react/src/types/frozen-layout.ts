import type { CSSProperties } from "react";
import type { DataGridCellAddress } from "@zealakit/datagrid-dom/types/index";

/**
 * Column pin target: a visible column index (`0`, `1`, …) or a column id
 * (`"code"`, `"actions"`). Numbers are always treated as visible indices.
 */
export type DataGridFrozenColumnRef = string | number;

export type DataGridFrozenLayoutOptions = {
  /** Number of leading data rows kept in view while scrolling vertically. */
  readonly frozenRows?: number;
  /**
   * Columns to keep visible while scrolling horizontally.
   * Pass visible indices and/or column ids — e.g. `[0, 1]`, `["code", "name"]`,
   * or both ends with `["code", "actions"]`.
   */
  readonly frozenColumns?: readonly DataGridFrozenColumnRef[];
  /**
   * Width reserved for an application-rendered row header/gutter. Defaults to
   * the grid header config; pass 0 when no row header is rendered.
   */
  readonly rowHeaderWidth?: number;
  /**
   * Height reserved for the application-rendered column header. Defaults to the
   * grid header config; pass 0 when column headers are hidden.
   */
  readonly columnHeaderHeight?: number;
};

export type DataGridFrozenRegion = "frozen-row" | "frozen-column" | "intersection";

export type DataGridFrozenColumnEdge = "start" | "end";

export type DataGridFrozenCellLayout<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly region: DataGridFrozenRegion;
  readonly frozenRow: boolean;
  readonly frozenColumn: boolean;
  readonly frozenColumnEdge?: DataGridFrozenColumnEdge;
  readonly top?: number;
  readonly left?: number;
  readonly right?: number;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

export type DataGridFrozenRowLayout<TRowId> = {
  readonly rowId: TRowId;
  readonly top: number;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

export type DataGridFrozenHeaderCellLayout<TColumnId> = {
  readonly columnId: TColumnId;
  readonly frozen: boolean;
  readonly frozenColumnEdge?: DataGridFrozenColumnEdge;
  readonly left?: number;
  readonly right?: number;
  readonly top: 0;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

export type DataGridFrozenRowHeaderLayout<TRowId> = {
  readonly rowId: TRowId;
  readonly frozenRow: boolean;
  readonly top?: number;
  readonly left: 0;
  readonly zIndex: number;
  readonly style: CSSProperties;
};

/**
 * Composable sticky-position helpers. The application supplies the scroll
 * container, table/div structure, backgrounds, and visual styling.
 */
export type DataGridFrozenLayout<TRowId, TColumnId> = {
  readonly frozenRows: number;
  readonly frozenColumns: number;
  readonly frozenEndColumns: number;
  readonly getRowLayout: (rowId: TRowId) => DataGridFrozenRowLayout<TRowId> | undefined;
  readonly getCellLayout: (
    cell: DataGridCellAddress<TRowId, TColumnId>,
  ) => DataGridFrozenCellLayout<TRowId, TColumnId> | undefined;
  readonly getHeaderCellLayout: (columnId: TColumnId) => DataGridFrozenHeaderCellLayout<TColumnId>;
  readonly getRowHeaderLayout: (rowId: TRowId) => DataGridFrozenRowHeaderLayout<TRowId>;
  readonly getRowStyle: (rowId: TRowId) => CSSProperties | undefined;
  readonly getCellStyle: (
    cell: DataGridCellAddress<TRowId, TColumnId>,
  ) => CSSProperties | undefined;
  readonly getHeaderRowStyle: () => CSSProperties;
  readonly getHeaderCellStyle: (columnId: TColumnId) => CSSProperties;
  readonly getColumnHeaderStyle: (columnId: TColumnId) => CSSProperties | undefined;
  readonly getRowHeaderStyle: (rowId: TRowId) => CSSProperties;
  readonly getCornerStyle: () => CSSProperties;
};
