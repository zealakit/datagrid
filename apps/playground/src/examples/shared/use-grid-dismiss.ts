import { useEffect } from "react";
import type { RefObject } from "react";
import type { DataGrid } from "@zealamic/data-grid-react";

type GridDismissOptions<TRowId> = {
  readonly parseRowId?: (value: string) => TRowId;
};

/**
 * App-level editing dismissal for examples:
 * - clicking another cell commits the active edit, selects that cell and focuses it;
 * - clicking outside the table commits, blurs grid-owned focus and clears selection.
 *
 * The grid package itself intentionally does not commit on blur.
 */
export function useGridDismiss<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  containerRef: RefObject<HTMLElement | null>,
  options: GridDismissOptions<TRowId> = {},
): void {
  const parseRowId = options.parseRowId;

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) {
        return;
      }

      const floatingTarget = event.target.closest(
        [
          "[data-radix-popper-content-wrapper]",
          "[data-excel-multiselect]",
          "[data-radix-select-content]",
          '[role="listbox"]',
          '[role="option"]',
          '[role="menu"]',
          '[role="dialog"]',
          ".ant-select-dropdown",
          ".ant-picker-dropdown",
          ".MuiPopover-root",
          ".MuiAutocomplete-popper",
          ".MuiMenu-root",
        ].join(","),
      );

      if (floatingTarget) {
        return;
      }

      const targetCell = event.target.closest<HTMLElement>("[data-data-grid-cell]");
      const editing = grid.getState().editing;
      const container = containerRef.current;

      if (targetCell) {
        if (!editing) {
          return;
        }

        const rawRowId = targetCell.dataset.rowId;
        const columnId = targetCell.dataset.columnId as TColumnId | undefined;

        if (!rawRowId || !columnId) {
          return;
        }

        const rowId = parseRowId ? parseRowId(rawRowId) : (rawRowId as TRowId);

        if (editing.cell.rowId === rowId && editing.cell.columnId === columnId) {
          return;
        }

        event.preventDefault();

        void grid.commitEdit(editing.id).then((result) => {
          if (result.status === "committed" || result.status === "unchanged") {
            grid.selectCell({ rowId, columnId });
            window.setTimeout(() => targetCell.focus(), 0);
          }
        });

        return;
      }

      if (container?.contains(event.target)) {
        return;
      }

      const clearFocus = () => {
        const activeElement = document.activeElement;

        if (
          activeElement instanceof HTMLElement &&
          activeElement.closest("[data-data-grid-cell]")
        ) {
          activeElement.blur();
        }

        grid.selectCell(null);
      };

      if (!editing) {
        clearFocus();
        return;
      }

      void grid.commitEdit(editing.id).then((result) => {
        if (result.status === "committed" || result.status === "unchanged") {
          clearFocus();
        }
      });
    };

    document.addEventListener("pointerdown", handlePointerDown, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [containerRef, grid, parseRowId]);
}
