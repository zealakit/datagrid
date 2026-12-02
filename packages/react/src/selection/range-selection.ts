import { useDataGridCapabilities } from "../state/hooks.js";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { cellAddressesEqual } from "@zealakit/datagrid-core/foundation";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridRangeSelectionProps,
  DataGridRangeSelectionResult,
} from "../types/index.js";
import type { DataGridAutoScroll } from "../virtualization/auto-scroll.js";

const TOUCH_SLOP_PX = 10;
const DEFAULT_LONG_PRESS_MS = 500;

export type DataGridRangeSelectionOptions = {
  /**
   * Touch and pen: a tap selects the cell; pressing and holding this long (default 500 ms) starts a
   * range, which then extends as the pointer drags. Moving first leaves the gesture to native
   * panning. `0` disables the long-press range.
   */
  readonly longPressMs?: number;
  /** Scrolls the container while a drag is held near or past its edge (see `useDataGridAutoScroll`). */
  readonly autoScroll?: DataGridAutoScroll;
};

function hitTest(point: { readonly x: number; readonly y: number }): EventTarget | null {
  return typeof document.elementFromPoint === "function"
    ? document.elementFromPoint(point.x, point.y)
    : null;
}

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
 * Pointer activation and range selection for a grid container.
 *
 * Attach `selectionProps` to the same element that hosts the keyboard bridge.
 * A window-level move/up listener exists only for the duration of a drag and is
 * always removed on pointer-up, pointer-cancel, a new interaction, or unmount.
 * Cells are resolved through the adapter's registered DOM element, never by
 * array position.
 *
 * In `double-click` mode an unmodified single click is intentionally inert;
 * native `dblclick` activates the cell. A pointer drag is still recognized when
 * the pointer moves into another cell, which keeps range selection usable
 * without a timer-based click detector. Shift+Click remains an immediate range
 * extension because it is an explicit modifier action.
 */
export function useDataGridRangeSelection<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options?: DataGridRangeSelectionOptions,
): DataGridRangeSelectionResult {
  const internal = getInternal(grid);
  const autoScroll = options?.autoScroll;
  const longPressMs = options?.longPressMs ?? DEFAULT_LONG_PRESS_MS;
  const capabilities = useDataGridCapabilities(grid);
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
        !capabilities.selectable ||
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

      if (
        (event.pointerType === "touch" || event.pointerType === "pen") &&
        capabilities.rangeSelectable &&
        !event.shiftKey &&
        longPressMs > 0
      ) {
        finish();

        const pointerId = event.pointerId;
        const host = event.currentTarget;
        const startX = event.clientX;
        const startY = event.clientY;
        const previousTouchAction = host.style.touchAction;
        const activation = grid.getCellActivationMode();
        let rangeStarted = false;
        let moved = false;
        let lastCell: DataGridCellAddress<TRowId, TColumnId> = cell;

        const extendTo = (target: EventTarget | null): void => {
          const element = findCellElement(target);
          const next = element ? internal.focus.getCellForElement(element) : null;

          if (!next || cellAddressesEqual(next, lastCell)) {
            return;
          }

          const result = grid.extendRange(next);

          if (result.status === "invalid-cell" || result.status === "disabled") {
            return;
          }

          lastCell = next;
          void internal.focus.requestFocus(next, "navigation");
        };

        const timer = setTimeout(() => {
          if (moved || internal.store.getState().editing !== null) {
            return;
          }

          const result = grid.setRange(cell, cell);

          if (result.status === "invalid-cell" || result.status === "disabled") {
            return;
          }

          rangeStarted = true;
          // The range drag owns the gesture from here on.
          host.style.touchAction = "none";
          void internal.focus.requestFocus(cell, "navigation");
          autoScroll?.start({ x: startX, y: startY }, (point) => extendTo(hitTest(point)));
        }, longPressMs);

        const handleMove = (nativeEvent: PointerEvent): void => {
          if (nativeEvent.pointerId !== pointerId) {
            return;
          }

          if (!rangeStarted) {
            if (
              Math.hypot(nativeEvent.clientX - startX, nativeEvent.clientY - startY) > TOUCH_SLOP_PX
            ) {
              moved = true;
              clearTimeout(timer);
            }

            return;
          }

          nativeEvent.preventDefault();
          autoScroll?.update({ x: nativeEvent.clientX, y: nativeEvent.clientY });
          extendTo(hitTest({ x: nativeEvent.clientX, y: nativeEvent.clientY }));
        };

        const handleUp = (nativeEvent: PointerEvent): void => {
          if (nativeEvent.pointerId !== pointerId) {
            return;
          }

          const tap = !rangeStarted && !moved;

          finish();

          if (tap && activation !== "double-click" && internal.store.getState().editing === null) {
            grid.selectCell(cell);
            void internal.focus.requestFocus(cell, "navigation");
          }
        };

        const handleCancel = (nativeEvent: PointerEvent): void => {
          if (nativeEvent.pointerId === pointerId) {
            finish();
          }
        };

        const handleBlur = (): void => {
          finish();
        };

        window.addEventListener("pointermove", handleMove, { passive: false });
        window.addEventListener("pointerup", handleUp);
        window.addEventListener("pointercancel", handleCancel);
        window.addEventListener("blur", handleBlur);

        cleanupRef.current = () => {
          clearTimeout(timer);
          window.removeEventListener("pointermove", handleMove);
          window.removeEventListener("pointerup", handleUp);
          window.removeEventListener("pointercancel", handleCancel);
          window.removeEventListener("blur", handleBlur);
          host.style.touchAction = previousTouchAction;
          autoScroll?.stop();
        };

        return;
      }

      const state = internal.store.getState();
      const activationMode = grid.getCellActivationMode();

      // In double-click mode, defer unmodified activation until native
      // dblclick. Shift+Click with range support remains the explicit
      // immediate range-extension path below.
      if (activationMode === "double-click" && (!event.shiftKey || !capabilities.rangeSelectable)) {
        event.preventDefault();
        finish();

        if (!capabilities.rangeSelectable) {
          if (state.activeCell && cellAddressesEqual(state.activeCell, cell)) {
            void internal.focus.requestFocus(cell, "navigation");
          }

          return;
        }

        if (state.activeCell && cellAddressesEqual(state.activeCell, cell)) {
          void internal.focus.requestFocus(cell, "navigation");
        }

        const pointerId = event.pointerId;
        const startCell = cell;
        let lastCell: DataGridCellAddress<TRowId, TColumnId> = cell;
        let dragging = false;

        const moveTo = (target: EventTarget | null, nativeEvent: PointerEvent | null): void => {
          const moveElement = findCellElement(target);

          if (!moveElement) {
            return;
          }

          const moveCell = internal.focus.getCellForElement(moveElement);

          if (!moveCell || cellAddressesEqual(moveCell, lastCell)) {
            return;
          }

          const result = dragging ? grid.extendRange(moveCell) : grid.setRange(startCell, moveCell);

          if (result.status === "invalid-cell" || result.status === "disabled") {
            return;
          }

          nativeEvent?.preventDefault();
          dragging = true;
          lastCell = moveCell;
          void internal.focus.requestFocus(moveCell, "navigation");
        };

        const handleMove = (nativeEvent: PointerEvent): void => {
          if (nativeEvent.pointerId !== pointerId) {
            return;
          }

          if (nativeEvent.buttons === 0) {
            finish();
            return;
          }

          autoScroll?.update({ x: nativeEvent.clientX, y: nativeEvent.clientY });
          moveTo(nativeEvent.target, nativeEvent);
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

        // A pointerup outside the window or in another frame never reaches us; losing focus ends the drag.
        const handleBlur = (): void => {
          finish();
        };

        window.addEventListener("pointermove", handleMove, { passive: false });
        window.addEventListener("pointerup", handleUp);
        window.addEventListener("pointercancel", handleCancel);
        window.addEventListener("blur", handleBlur);

        cleanupRef.current = () => {
          window.removeEventListener("pointermove", handleMove);
          window.removeEventListener("pointerup", handleUp);
          window.removeEventListener("pointercancel", handleCancel);
          window.removeEventListener("blur", handleBlur);
          autoScroll?.stop();
        };

        autoScroll?.start({ x: event.clientX, y: event.clientY }, (point) =>
          moveTo(hitTest(point), null),
        );

        return;
      }

      if (!capabilities.rangeSelectable) {
        grid.selectCell(cell);
        event.preventDefault();
        finish();
        void internal.focus.requestFocus(cell, "navigation");
        return;
      }

      if (event.shiftKey) {
        const extension = grid.extendRange(cell);

        if (extension.status === "no-anchor") {
          const selection = grid.setRange(cell, cell);

          if (selection.status === "invalid-cell") {
            return;
          }
        } else if (extension.status === "invalid-cell") {
          return;
        }
      } else {
        const result = grid.setRange(cell, cell);

        if (result.status === "invalid-cell") {
          return;
        }
      }

      event.preventDefault();
      finish();

      const pointerId = event.pointerId;
      let lastCell: DataGridCellAddress<TRowId, TColumnId> = cell;

      const moveTo = (target: EventTarget | null, nativeEvent: PointerEvent | null): void => {
        const moveElement = findCellElement(target);

        if (!moveElement) {
          return;
        }

        const moveCell = internal.focus.getCellForElement(moveElement);

        if (!moveCell || cellAddressesEqual(moveCell, lastCell)) {
          return;
        }

        const extension = grid.extendRange(moveCell);

        if (extension.status === "invalid-cell" || extension.status === "disabled") {
          return;
        }

        nativeEvent?.preventDefault();
        lastCell = moveCell;
        void internal.focus.requestFocus(moveCell, "navigation");
      };

      const handleMove = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId !== pointerId) {
          return;
        }

        if (nativeEvent.buttons === 0) {
          finish();
          return;
        }

        autoScroll?.update({ x: nativeEvent.clientX, y: nativeEvent.clientY });
        moveTo(nativeEvent.target, nativeEvent);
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

      // A pointerup outside the window or in another frame never reaches us; losing focus ends the drag.
      const handleBlur = (): void => {
        finish();
      };

      window.addEventListener("pointermove", handleMove, { passive: false });
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleCancel);
      window.addEventListener("blur", handleBlur);

      cleanupRef.current = () => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleCancel);
        window.removeEventListener("blur", handleBlur);
        autoScroll?.stop();
      };

      autoScroll?.start({ x: event.clientX, y: event.clientY }, (point) =>
        moveTo(hitTest(point), null),
      );

      void internal.focus.requestFocus(cell, "navigation");
    },
    [autoScroll, capabilities, finish, grid, internal, longPressMs],
  );

  const onDoubleClick = useCallback(
    (event: ReactMouseEvent<HTMLElement>) => {
      if (
        grid.getCellActivationMode() !== "double-click" ||
        event.defaultPrevented ||
        !capabilities.selectable ||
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

      event.preventDefault();
      finish();

      const state = internal.store.getState();

      if (state.activeCell && cellAddressesEqual(state.activeCell, cell)) {
        void internal.focus.requestFocus(cell, "navigation");
        return;
      }

      if (capabilities.rangeSelectable) {
        const result = grid.setRange(cell, cell);

        if (result.status === "invalid-cell" || result.status === "disabled") {
          return;
        }
      } else {
        grid.selectCell(cell);
      }

      void internal.focus.requestFocus(cell, "navigation");
    },
    [capabilities, finish, grid, internal],
  );

  useEffect(
    () => () => {
      finish();
    },
    [finish],
  );

  const selectionProps = useMemo<DataGridRangeSelectionProps>(
    () => ({ onPointerDown, onDoubleClick }),
    [onDoubleClick, onPointerDown],
  );

  return useMemo(() => ({ selectionProps }), [selectionProps]);
}
