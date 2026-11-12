import { useEffect } from "react";
import { parseCellAddress } from "./grid-interactions";
import type { Employee } from "./model";
import type { DataGrid as DataGridInstance } from "@zealakit/datagrid-react";

/**
 * App-owned editing dismissal policy for the showcase.
 *
 * The package deliberately has no commit-on-blur. This demo opts into one
 * explicit rule: clicking outside the edited cell commits the draft once.
 * Clicking another cell also moves selection to that cell. Clicks inside the
 * editor's own popover never dismiss it, and clicking the edited cell itself is
 * left alone so text selection keeps working.
 */
export function usePrebuiltDismiss(
  grid: DataGridInstance<Employee, number, string> | null,
  enabled: boolean,
): void {
  useEffect(() => {
    if (!enabled || !grid) {
      return;
    }

    const handlePointerDown = (event: PointerEvent): void => {
      if (!(event.target instanceof Element)) {
        return;
      }

      const editing = grid.getState().editing;

      if (!editing) {
        return;
      }

      if (
        event.target.closest(
          [
            "[data-adg-popover]",
            "[data-radix-popper-content-wrapper]",
            ".ant-select-dropdown",
            ".ant-picker-dropdown",
            ".MuiPopover-root",
            ".MuiMenu-root",
            '[role="listbox"]',
            '[role="option"]',
            '[role="menu"]',
            '[role="dialog"]',
          ].join(","),
        )
      ) {
        return;
      }

      const targetCell = event.target.closest<HTMLElement>("[data-data-grid-cell]");

      if (!targetCell) {
        // Toolbar, feature panel, or anywhere outside the grid: commit once and
        // keep the current selection so the status strip stays useful.
        void grid.commitEdit(editing.id);
        return;
      }

      const address = parseCellAddress({
        rowId: targetCell.dataset.rowId,
        columnId: targetCell.dataset.columnId,
      });

      if (!address) {
        return;
      }

      if (address.rowId === editing.cell.rowId && address.columnId === editing.cell.columnId) {
        return;
      }

      event.preventDefault();

      void grid.commitEdit(editing.id).then((result) => {
        if (result.status === "committed" || result.status === "unchanged") {
          grid.selectCell(address);
          window.setTimeout(() => targetCell.focus(), 0);
        }
      });
    };

    document.addEventListener("pointerdown", handlePointerDown, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [grid, enabled]);
}
