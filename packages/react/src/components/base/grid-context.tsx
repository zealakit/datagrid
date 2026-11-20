import { createContext, useContext } from "react";
import type { ElementType, ReactNode } from "react";
import type { DataGrid, DataGridCellAddress, DataGridColumn } from "../../types/index.js";

export type GridContextValue<TRow, TRowId, TColumnId> = {
  readonly grid: DataGrid<TRow, TRowId, TColumnId>;
  readonly rowsById: ReadonlyMap<TRowId, TRow>;
  readonly columnsById: ReadonlyMap<TColumnId, DataGridColumn<TRow, TRowId, TColumnId>>;
};

export const GridContext = createContext<GridContextValue<unknown, unknown, unknown> | null>(null);

export const GridRowContext = createContext<{
  readonly row: unknown;
  readonly rowId: unknown;
  readonly rowIndex?: number;
} | null>(null);

export const GridCellContext = createContext<DataGridCellAddress<unknown, unknown> | null>(null);

export const GridColumnHeaderContext = createContext<unknown>(null);

export function useGridContext<TRow, TRowId, TColumnId>(): GridContextValue<
  TRow,
  TRowId,
  TColumnId
> {
  const context = useContext(GridContext);

  if (!context) {
    throw new Error("Data grid components must be rendered inside <Grid>.");
  }

  return context as unknown as GridContextValue<TRow, TRowId, TColumnId>;
}

export function elementType(as: ElementType | undefined, fallback: ElementType): ElementType {
  return as ?? fallback;
}

export function isRenderFunction<T>(
  children: ReactNode | ((state: T) => ReactNode) | undefined,
): children is (state: T) => ReactNode {
  return typeof children === "function";
}

export const GRID_ROOT_MANAGED_KEYS = [
  "role",
  "tabIndex",
  "aria-multiselectable",
  "aria-readonly",
  "aria-rowcount",
  "aria-colcount",
] as const;

export const ROW_MANAGED_KEYS = ["role", "aria-rowindex"] as const;
export const COLUMN_HEADER_MANAGED_KEYS = ["role", "aria-colindex"] as const;
export const RESIZE_HANDLE_MANAGED_KEYS = [
  "role",
  "tabIndex",
  "aria-orientation",
  "aria-valuenow",
  "aria-valuemin",
  "aria-valuemax",
  "data-data-grid-resize-handle",
  "data-resizing",
] as const;
