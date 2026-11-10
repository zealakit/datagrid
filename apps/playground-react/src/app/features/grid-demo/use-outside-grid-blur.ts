import { useEffect } from "react";
import type { RefObject } from "react";
import type { DataGrid } from "@zealakit/data-grid-react";

/**
 * Application-level Excel-like dismissal: clicking outside the table commits an
 * active edit, blurs grid-owned focus, and clears active/selection state.
 * This is intentionally not part of the headless adapter.
 */
export function useOutsideGridBlur<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  containerRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const container = containerRef.current;

      if (!container || (event.target instanceof Node && container.contains(event.target))) {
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

      const editing = grid.getState().editing;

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
  }, [containerRef, grid]);
}
