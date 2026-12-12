import { useCallback } from "react";
import type { KeyboardEvent } from "react";
import { handleGridKeyDown } from "@zealakit/datagrid-dom/keyboard/keyboard-handler";
import { layeredGrids } from "../editing/editor-layer.js";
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
    stopPropagation,
    ignoreKey,
    onBoundaryExit,
  } = options;

  return useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      // E13: the editor is an engine layer, so Escape goes to whatever is open above it first.
      if (event.key === "Escape" && layeredGrids.has(grid)) {
        return;
      }

      handleGridKeyDown(grid, event, {
        onResult,
        onCommitBlocked,
        pageRowCount,
        bindings,
        enterDirection,
        tabBehavior,
        direction,
        stopPropagation,
        ignoreKey,
        onBoundaryExit,
      } as DataGridKeyboardOptions<TRowId, TColumnId>);
    },
    [
      bindings,
      direction,
      enterDirection,
      grid,
      ignoreKey,
      onBoundaryExit,
      onCommitBlocked,
      onResult,
      pageRowCount,
      stopPropagation,
      tabBehavior,
    ],
  );
}
