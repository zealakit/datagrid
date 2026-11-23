import { useCallback } from "react";
import type { KeyboardEvent } from "react";
import { handleGridKeyDown } from "@zealakit/datagrid-dom/keyboard/keyboard-handler";
import type { DataGrid, DataGridKeyboardHandler, DataGridKeyboardOptions } from "../types/index.js";

export function useDataGridKeyboard<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridKeyboardOptions<TRowId, TColumnId> = {},
): DataGridKeyboardHandler {
  const {
    onResult,
    onCommitBlocked,
    pageRowCount,
    bindings,
    enterDirection,
    tabBehavior,
    direction,
  } = options;

  return useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      handleGridKeyDown(grid, event, {
        onResult,
        onCommitBlocked,
        pageRowCount,
        bindings,
        enterDirection,
        tabBehavior,
        direction,
      } as DataGridKeyboardOptions<TRowId, TColumnId>);
    },
    [
      bindings,
      direction,
      enterDirection,
      grid,
      onCommitBlocked,
      onResult,
      pageRowCount,
      tabBehavior,
    ],
  );
}
