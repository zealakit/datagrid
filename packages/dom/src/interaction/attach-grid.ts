import { parseClipboardHtml, serializeClipboardHtml } from "@zealakit/datagrid/clipboard";
import type { ClipboardData } from "@zealakit/datagrid/clipboard";
import { cellAddressesEqual } from "@zealakit/datagrid/foundation";
import { fromNativeKeyboardEvent, handleGridKeyDown } from "../keyboard/keyboard-handler.js";
import { emitGridAnnouncement } from "../shared/announcement-events.js";
import { clipboardDimensions } from "../shared/commands.js";
import { isEditorTarget } from "../shared/editor-target.js";
import { getInternal } from "../shared/internal.js";
import type { DataGrid, DataGridCellAddress, DataGridKeyboardOptions } from "../types/index.js";

const INTERACTIVE =
  'input,textarea,select,button,a,[contenteditable="true"],[role="textbox"],[role="button"]';
let nextClipboardInstanceId = 0;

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

  const INTERNAL_CLIPBOARD_MIME = "application/x-zealakit-datagrid";
  const clipboardInstanceId = ++nextClipboardInstanceId;
  let internalCopySeq = 0;
  let lastInternalCopy: {
    readonly token: string;
    readonly text: string;
    readonly normalizedText: string;
    readonly html: string;
    readonly data: ClipboardData;
  } | null = null;

  const writeInternalClipboard = (
    clipboardData: DataTransfer,
    text: string,
    data: ClipboardData,
  ): void => {
    const html = serializeClipboardHtml(data);
    const token = `${clipboardInstanceId}:${++internalCopySeq}`;
    lastInternalCopy = {
      token,
      text,
      normalizedText: text.replace(/\r\n/g, "\n"),
      html,
      data,
    };
    clipboardData.setData("text/plain", text);
    clipboardData.setData("text/html", html);
    try {
      clipboardData.setData(INTERNAL_CLIPBOARD_MIME, token);
    } catch {
      // Custom MIME types may be disallowed by restricted clipboard shims; html/text fallback still matches.
    }
  };

  const pasteClipboardData = (data: ClipboardData): void => {
    const planned = internal.store.planPaste(data);
    if (planned.status !== "ready") {
      emitGridAnnouncement(grid, {
        type: "clipboard",
        operation: "paste",
        status: "failure",
        reason: planned.status,
      });
      return;
    }
    const dimensions = clipboardDimensions(planned.plan.data);
    void internal.store
      .applyPaste(planned.plan)
      .then((result) => {
        if (result.status === "pasted" || result.status === "unchanged") {
          emitGridAnnouncement(grid, {
            type: "clipboard",
            operation: "paste",
            status: "success",
            ...dimensions,
            changes: result.status === "pasted" ? result.changes.length : 0,
          });
        } else {
          emitGridAnnouncement(grid, {
            type: "clipboard",
            operation: "paste",
            status: "failure",
            reason: result.status,
          });
        }
      })
      .catch(() => {});
  };

  const onCopy = (event: ClipboardEvent): void => {
    if (isEditorTarget(event.target) || !event.clipboardData) {
      return;
    }

    const result = internal.store.copySelection();

    if (result.status === "copied") {
      writeInternalClipboard(event.clipboardData, result.text, result.data);
      event.preventDefault();
      emitGridAnnouncement(grid, {
        type: "clipboard",
        operation: "copy",
        status: "success",
        ...clipboardDimensions(result.data),
      });
    } else {
      emitGridAnnouncement(grid, {
        type: "clipboard",
        operation: "copy",
        status: "failure",
        reason:
          result.status === "codec-failed"
            ? "codec-failed"
            : result.status === "disabled"
              ? "disabled"
              : result.status === "too-large"
                ? "too-large"
                : "no-selection",
      });
    }
  };

  const onCut = (event: ClipboardEvent): void => {
    if (isEditorTarget(event.target) || !event.clipboardData) {
      return;
    }

    const planned = internal.store.createCutPlan();

    if (planned.status !== "ready") {
      emitGridAnnouncement(grid, {
        type: "clipboard",
        operation: "cut",
        status: "failure",
        reason: planned.status === "not-editable" ? "not-editable" : planned.status,
      });
      return;
    }

    try {
      writeInternalClipboard(event.clipboardData, planned.plan.text, planned.plan.data);
      event.preventDefault();
    } catch {
      return;
    }

    const dimensions = clipboardDimensions(planned.plan.data);
    void internal.store
      .applyCut(planned.plan)
      .then((result) => {
        if (result.status === "cut" || result.status === "unchanged") {
          emitGridAnnouncement(grid, {
            type: "clipboard",
            operation: "cut",
            status: "success",
            ...dimensions,
            changes: result.status === "cut" ? result.changes.length : 0,
          });
        } else {
          emitGridAnnouncement(grid, {
            type: "clipboard",
            operation: "cut",
            status: "failure",
            reason: result.status,
          });
        }
      })
      .catch(() => {});
  };

  const onPaste = (event: ClipboardEvent): void => {
    if (isEditorTarget(event.target) || !event.clipboardData) {
      return;
    }
    if (!internal.store.getCapabilities().clipboard.paste) {
      return;
    }

    event.preventDefault();
    const internalToken = event.clipboardData.getData(INTERNAL_CLIPBOARD_MIME);
    const html = event.clipboardData.getData("text/html");
    const plain = event.clipboardData.getData("text/plain");
    const normalizedPlain = plain.replace(/\r\n/g, "\n");
    if (
      lastInternalCopy !== null &&
      (internalToken === lastInternalCopy.token
        ? normalizedPlain === lastInternalCopy.normalizedText ||
          (html.length > 0 && html === lastInternalCopy.html)
        : !internalToken &&
          ((html && html === lastInternalCopy.html) ||
            (!html && normalizedPlain === lastInternalCopy.normalizedText)))
    ) {
      pasteClipboardData(lastInternalCopy.data);
      return;
    }
    if (html) {
      const parsed = parseClipboardHtml(html);
      if (parsed.status === "too-large") {
        emitGridAnnouncement(grid, {
          type: "clipboard",
          operation: "paste",
          status: "failure",
          reason: "too-large",
        });
        return;
      }
      if (parsed.status === "ok") {
        pasteClipboardData(parsed.data);
        return;
      }
    }
    void grid.pasteText(plain).catch(() => {});
  };

  let outsideCommitInFlight = false;
  const handleOutsideInteraction = (): void => {
    const embedded = grid.embedded;
    if (!embedded || outsideCommitInFlight) {
      return;
    }
    const editing = internal.store.getState().editing;
    if (editing !== null) {
      if (!embedded.commitOnBlurOutside) {
        return;
      }
      outsideCommitInFlight = true;
      void grid
        .commitEdit(editing.id)
        .then((res) => {
          if (res.status === "validation-failed" || res.status === "commit-failed") {
            grid.cancelEdit(editing.id);
          }
          if (embedded.clearSelectionOnBlurOutside && internal.store.getState().editing === null) {
            grid.selectCell(null);
            grid.clearRange();
          }
        })
        .catch(() => {})
        .finally(() => {
          outsideCommitInFlight = false;
        });
      return;
    }
    if (embedded.clearSelectionOnBlurOutside) {
      grid.selectCell(null);
      grid.clearRange();
    }
  };

  const onFocusOut = (event: FocusEvent): void => {
    if (!grid.embedded) {
      return;
    }
    const next = event.relatedTarget;
    if (next instanceof Node && element.contains(next)) {
      return;
    }
    handleOutsideInteraction();
  };

  const onDocumentPointerDown = (event: PointerEvent): void => {
    if (!grid.embedded) {
      return;
    }
    if (event.target instanceof Node && element.contains(event.target)) {
      return;
    }
    handleOutsideInteraction();
  };

  element.addEventListener("keydown", onKeydown);
  element.addEventListener("pointerdown", onPointerdown);
  element.addEventListener("copy", onCopy);
  element.addEventListener("cut", onCut);
  element.addEventListener("paste", onPaste);
  element.addEventListener("focusout", onFocusOut);
  document.addEventListener("pointerdown", onDocumentPointerDown, true);

  return () => {
    stopDrag?.();
    element.removeEventListener("keydown", onKeydown);
    element.removeEventListener("pointerdown", onPointerdown);
    element.removeEventListener("copy", onCopy);
    element.removeEventListener("cut", onCut);
    element.removeEventListener("paste", onPaste);
    element.removeEventListener("focusout", onFocusOut);
    document.removeEventListener("pointerdown", onDocumentPointerDown, true);
  };
}
