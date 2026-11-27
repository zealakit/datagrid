import { getContext, setContext } from "svelte";
import type { DataGrid } from "@zealakit/datagrid-dom/types/index";

// oxlint-disable-next-line typescript/no-explicit-any -- generic over app IDs
export type AnyGrid = DataGrid<any, any, any>;

const GRID_KEY = Symbol("datagrid-svelte");

export function setDataGridContext(grid: AnyGrid): void {
  setContext(GRID_KEY, grid);
}

export function getDataGridContext(): AnyGrid | undefined {
  return getContext<AnyGrid | undefined>(GRID_KEY);
}
