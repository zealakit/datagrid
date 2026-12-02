import { useCallback, useEffect, useMemo } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { cellAddressesEqual } from "@zealakit/datagrid-core/foundation";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridEditDismissAction,
  DataGridEditingBehavior,
  DataGridEditInteractionHandlers,
} from "../types/index.js";

const EDITING_CELL_SELECTOR = "[data-data-grid-cell]";
const EDITOR_MARKER_SELECTOR = "[data-datagrid-editor]";
const INTERACTIVE_CELL_CONTENT_SELECTOR =
  'button, a, [role="button"], [role="menu"], [role="dialog"]';

/**
 * Editor-owned dismiss targets are only the marked editor surface (and app
 * `isExempt` callbacks). Page-level form controls such as a toolbar search
 * input must still dismiss via outsideClick.
 */
function isEditorOwnedTarget(target: Element, isExempt?: (target: Element) => boolean): boolean {
  return Boolean(target.closest(EDITOR_MARKER_SELECTOR)) || isExempt?.(target) === true;
}

function isAcceptedCommit(result: { readonly status: string }): boolean {
  return result.status === "committed" || result.status === "unchanged";
}

/**
 * Opt-in editing interaction policy for custom compositions and the Prebuilt
 * DataGrid. It only starts edits on double-click and dismisses an active session
 * according to explicit commit/cancel policies. It never commits on scroll or
 * unmount, and it never switches selection when a commit fails.
 */
export function useDataGridEditInteraction<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  behavior?: DataGridEditingBehavior,
): DataGridEditInteractionHandlers {
  const internal = getInternal(grid);
  const startOnDoubleClick = behavior?.startOnDoubleClick === true;
  const outsideClick = behavior?.dismiss?.outsideClick ?? "none";
  const cellClick = behavior?.dismiss?.cellClick ?? "none";
  const isExempt = behavior?.dismiss?.isExempt;

  const onDoubleClick = useCallback(
    (event: ReactMouseEvent<HTMLElement>) => {
      if (!startOnDoubleClick || event.defaultPrevented) {
        return;
      }

      const target = event.target;

      if (
        !(target instanceof Element) ||
        isEditorOwnedTarget(target, isExempt) ||
        target.closest(INTERACTIVE_CELL_CONTENT_SELECTOR)
      ) {
        return;
      }

      const cellElement = target.closest<HTMLElement>(EDITING_CELL_SELECTOR);

      if (!cellElement) {
        return;
      }

      const cell = internal.focus.getCellForElement(cellElement);

      if (!cell || internal.store.getState().editing !== null) {
        return;
      }

      if (!grid.isCellEditable(cell)) {
        return;
      }

      event.preventDefault();

      try {
        grid.selectCell(cell);
        grid.beginEdit(cell);
      } catch {
        // A concurrent selection or edit session won the race; leave it intact.
      }
    },
    [grid, internal, isExempt, startOnDoubleClick],
  );

  useEffect(() => {
    if (outsideClick === "none" && cellClick === "none") {
      return;
    }

    let inFlight = false;

    const commitAndSelect = (
      sessionId: Parameters<typeof grid.commitEdit>[0],
      cell: { readonly rowId: TRowId; readonly columnId: TColumnId },
    ): void => {
      if (inFlight) {
        return;
      }

      inFlight = true;

      void grid
        .commitEdit(sessionId)
        .then((result) => {
          inFlight = false;

          if (!isAcceptedCommit(result)) {
            return;
          }

          try {
            grid.selectCell(cell);
          } catch {
            return;
          }

          void internal.focus.requestFocus(cell, "restore");
        })
        .catch(() => {
          inFlight = false;
        });
    };

    const handlePointerDown = (event: PointerEvent): void => {
      if (inFlight || event.defaultPrevented || !(event.target instanceof Element)) {
        return;
      }

      const editing = grid.getState().editing;

      if (!editing) {
        return;
      }

      const target = event.target;

      if (isEditorOwnedTarget(target, isExempt)) {
        return;
      }

      const cellElement = target.closest<HTMLElement>(EDITING_CELL_SELECTOR);
      const cell = cellElement ? internal.focus.getCellForElement(cellElement) : null;

      if (cell && cellAddressesEqual(cell, editing.cell)) {
        return;
      }

      const policy: DataGridEditDismissAction = cell ? cellClick : outsideClick;

      if (policy === "none") {
        return;
      }

      if (policy === "cancel") {
        grid.cancelEdit(editing.id);
        return;
      }

      // Keep focus in the editor until the commit settles. If validation fails,
      // the click must not move selection or focus away from the draft.
      if (cell) {
        event.preventDefault();
      }

      if (cell) {
        commitAndSelect(editing.id, cell);
        return;
      }

      if (inFlight) {
        return;
      }

      inFlight = true;

      void grid
        .commitEdit(editing.id)
        .then(() => {
          inFlight = false;
        })
        .catch(() => {
          inFlight = false;
        });
    };

    document.addEventListener("pointerdown", handlePointerDown, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [cellClick, grid, internal, isExempt, outsideClick]);

  return useMemo(() => ({ onDoubleClick }), [onDoubleClick]);
}
