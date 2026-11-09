import { useCallback, useEffect, useMemo, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { cellAddressesEqual } from "@zealamic/data-grid-core";
import { getInternal } from "./internal";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridRangeSelectionProps,
  DataGridRangeSelectionResult,
} from "./types";

const INTERACTIVE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "button",
  "a",
  '[contenteditable="true"]',
  '[role="textbox"]',
  '[role="button"]',
].join(",");

function findCellElement(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) {
    return null;
  }

  if (target.closest(INTERACTIVE_SELECTOR)) {
    return null;
  }

  const element = target.closest("[data-data-grid-cell]");

  return element instanceof HTMLElement ? element : null;
}

/**
 * Basic pointer range selection for a grid container.
 *
 * Attach `selectionProps` to the same element that hosts the keyboard bridge.
 * A window-level move/up listener exists only for the duration of a drag and is
 * always removed on pointer-up, pointer-cancel, a new interaction, or unmount.
 * Cells are resolved through the adapter's registered DOM element, never by
 * array position.
 */
export function useDataGridRangeSelection<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridRangeSelectionResult {
  const internal = getInternal(grid);
  const cleanupRef = useRef<(() => void) | null>(null);

  const finish = useCallback((): void => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (
        event.button !== 0 ||
        event.isPrimary === false ||
        internal.store.getState().editing !== null
      ) {
        return;
      }

      const element = findCellElement(event.target);

      if (!element) {
        return;
      }

      const cell = internal.focus.getCellForElement(element);

      if (!cell) {
        return;
      }

      const result = grid.setRange(cell, cell);

      if (result.status === "invalid-cell") {
        return;
      }

      event.preventDefault();
      finish();

      const pointerId = event.pointerId;
      let lastCell: DataGridCellAddress<TRowId, TColumnId> = cell;

      const handleMove = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId !== pointerId) {
          return;
        }

        if (nativeEvent.buttons === 0) {
          finish();
          return;
        }

        const moveElement = findCellElement(nativeEvent.target);

        if (!moveElement) {
          return;
        }

        const moveCell = internal.focus.getCellForElement(moveElement);

        if (!moveCell || cellAddressesEqual(moveCell, lastCell)) {
          return;
        }

        const extension = grid.extendRange(moveCell);

        if (extension.status === "invalid-cell") {
          return;
        }

        nativeEvent.preventDefault();
        lastCell = moveCell;
        void internal.focus.requestFocus(moveCell, "navigation");
      };

      const handleUp = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId === pointerId) {
          finish();
        }
      };

      const handleCancel = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId === pointerId) {
          finish();
        }
      };

      window.addEventListener("pointermove", handleMove, { passive: false });
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleCancel);

      cleanupRef.current = () => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleCancel);
      };

      void internal.focus.requestFocus(cell, "navigation");
    },
    [finish, grid, internal],
  );

  useEffect(
    () => () => {
      finish();
    },
    [finish],
  );

  const selectionProps = useMemo<DataGridRangeSelectionProps>(
    () => ({ onPointerDown }),
    [onPointerDown],
  );

  return useMemo(() => ({ selectionProps }), [selectionProps]);
}
