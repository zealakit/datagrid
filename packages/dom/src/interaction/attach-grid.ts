import { cellAddressesEqual } from "@zealakit/datagrid/foundation";
import { fromNativeKeyboardEvent, handleGridKeyDown } from "../keyboard/keyboard-handler.js";
import { isEditorTarget } from "../shared/editor-target.js";
import { getInternal } from "../shared/internal.js";
import type { DataGrid, DataGridCellAddress, DataGridKeyboardOptions } from "../types/index.js";

const INTERACTIVE =
  'input,textarea,select,button,a,[contenteditable="true"],[role="textbox"],[role="button"]';

// oxlint-disable-next-line typescript/no-explicit-any -- the handlers are generic over the application's IDs
type AnyGrid = DataGrid<any, any, any>;

function findCell(
  grid: AnyGrid,
  target: EventTarget | null,
): DataGridCellAddress<unknown, unknown> | null {
  if (!(target instanceof Element) || target.closest(INTERACTIVE)) {
    return null;
  }

  const element = target.closest("[data-data-grid-cell]");

  return element instanceof HTMLElement ? getInternal(grid).focus.getCellForElement(element) : null;
}

export type AttachGridOptions = {
  readonly keyboardOptions?: () => DataGridKeyboardOptions<never, never> | undefined;
};

/**
 * Wires the grid's DOM interactions onto its container for adapters without a render-time event system
 * (Vue, Svelte, plain DOM): the keyboard bridge, pointer range selection with a temporary window drag
 * (cleaned up on up/cancel/blur/detach) and browser clipboard events. Editor-owned events stay native.
 * Returns the detach function.
 */
export function attachGridInteractions(
  element: HTMLElement,
  grid: AnyGrid,
  options: AttachGridOptions = {},
): () => void {
  const internal = getInternal(grid);
  let stopDrag: (() => void) | null = null;

  const onKeydown = (event: KeyboardEvent): void => {
    handleGridKeyDown(
      grid,
      fromNativeKeyboardEvent(event),
      (options.keyboardOptions?.() ?? {}) as never,
    );
  };

  const onPointerdown = (event: PointerEvent): void => {
    if (
      event.button !== 0 ||
      event.isPrimary === false ||
      internal.store.getState().editing !== null
    ) {
      return;
    }

    const cell = findCell(grid, event.target);

    if (!cell) {
      return;
    }

    const capabilities = grid.getCapabilities();

    if (!capabilities.selectable) {
      return;
    }

    stopDrag?.();
    event.preventDefault();

    if (!capabilities.rangeSelectable) {
      grid.selectCell(cell);
      void internal.focus.requestFocus(cell, "navigation");
      return;
    }

    if (event.shiftKey) {
      if (grid.extendRange(cell).status === "no-anchor") {
        grid.setRange(cell, cell);
      }
    } else {
      grid.setRange(cell, cell);
    }

    void internal.focus.requestFocus(cell, "navigation");

    const pointerId = event.pointerId;
    let last = cell;
    const onMove = (move: PointerEvent): void => {
      if (move.pointerId !== pointerId) {
        return;
      }

      if (move.buttons === 0) {
        stopDrag?.();
        return;
      }

      const next = findCell(grid, move.target);

      if (
        next &&
        !cellAddressesEqual(next, last) &&
        ["set", "unchanged"].includes(grid.extendRange(next).status)
      ) {
        last = next;
        void internal.focus.requestFocus(next, "navigation");
      }
    };
    const stop = (): void => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
      stopDrag = null;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    stopDrag = stop;
  };

  const onCopy = (event: ClipboardEvent): void => {
    if (isEditorTarget(event.target) || !event.clipboardData) {
      return;
    }

    const result = grid.copySelection();

    if (result.status === "copied") {
      event.clipboardData.setData("text/plain", result.text);
      event.preventDefault();
    }
  };

  const onCut = (event: ClipboardEvent): void => {
    if (isEditorTarget(event.target) || !event.clipboardData) {
      return;
    }

    const planned = internal.store.createCutPlan();

    if (planned.status === "ready") {
      try {
        event.clipboardData.setData("text/plain", planned.plan.text);
        event.preventDefault();
      } catch {
        return;
      }
    }

    void grid.cutSelection();
  };

  const onPaste = (event: ClipboardEvent): void => {
    if (isEditorTarget(event.target) || !event.clipboardData) {
      return;
    }

    event.preventDefault();
    void grid.pasteText(event.clipboardData.getData("text/plain"));
  };

  element.addEventListener("keydown", onKeydown);
  element.addEventListener("pointerdown", onPointerdown);
  element.addEventListener("copy", onCopy);
  element.addEventListener("cut", onCut);
  element.addEventListener("paste", onPaste);

  return () => {
    stopDrag?.();
    element.removeEventListener("keydown", onKeydown);
    element.removeEventListener("pointerdown", onPointerdown);
    element.removeEventListener("copy", onCopy);
    element.removeEventListener("cut", onCut);
    element.removeEventListener("paste", onPaste);
  };
}
