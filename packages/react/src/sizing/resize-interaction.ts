import { useCallback, useEffect, useMemo, useRef } from "react";
import type { KeyboardEventHandler, MouseEventHandler, PointerEventHandler } from "react";
import type {
  DataGrid,
  DataGridColumnResizeStartResult,
  DataGridResizeSessionId,
} from "../types/index.js";

/** True when the element lays out right-to-left (column resize deltas then flip). */
function isRtlElement(element: Element): boolean {
  return typeof getComputedStyle !== "undefined" && getComputedStyle(element).direction === "rtl";
}

export type DataGridResizeHandleProps = {
  readonly role: "separator";
  /**
   * Resize handles are pointer-focusable and keyboard-operable when focused, but
   * are not page tab stops. Header keyboard resizing provides tab-free access.
   */
  readonly tabIndex: -1;
  readonly "aria-orientation": "vertical" | "horizontal";
  readonly "aria-valuenow": number;
  readonly "aria-valuemin": number;
  readonly "aria-valuemax": number;
  readonly "data-data-grid-resize-handle": "column" | "row";
  readonly "data-resizing"?: "true";
  readonly onPointerDown: PointerEventHandler<HTMLElement>;
  readonly onKeyDown: KeyboardEventHandler<HTMLElement>;
  readonly onDoubleClick: MouseEventHandler<HTMLElement>;
};

type ResizeAxis = "column" | "row";

export type ResizeInteractionOptions<TRowId, TColumnId> = {
  readonly axis: ResizeAxis;
  readonly id: TRowId | TColumnId;
  readonly size: number;
  readonly minSize: number;
  readonly maxSize: number;
  readonly resizing: boolean;
  readonly start: () =>
    | DataGridColumnResizeStartResult<TRowId, TColumnId>
    | ReturnType<DataGrid<unknown, TRowId, TColumnId>["startRowResize"]>;
  readonly update: (sessionId: DataGridResizeSessionId, size: number) => void;
  readonly commit: (sessionId: DataGridResizeSessionId) => void;
  readonly cancel: (sessionId: DataGridResizeSessionId) => void;
  readonly setSize: (size: number) => void;
  readonly autoFit: (handle: HTMLElement) => void;
};

export function useResizeInteraction<TRowId, TColumnId>(
  options: ResizeInteractionOptions<TRowId, TColumnId>,
): DataGridResizeHandleProps {
  const cleanupRef = useRef<(() => void) | null>(null);
  const activeSessionRef = useRef<DataGridResizeSessionId | null>(null);
  const {
    axis,
    size,
    minSize,
    maxSize,
    resizing,
    start,
    update,
    commit,
    cancel,
    setSize,
    autoFit,
  } = options;

  const finish = useCallback((): void => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  useEffect(
    () => () => {
      finish();
      const activeSession = activeSessionRef.current;
      activeSessionRef.current = null;

      if (activeSession) {
        try {
          cancel(activeSession);
        } catch {
          // The grid may already be disposed while the handle unmounts.
        }
      }
    },
    [cancel, finish],
  );

  const onPointerDown = useCallback<PointerEventHandler<HTMLElement>>(
    (event) => {
      if (event.button !== 0 || event.isPrimary === false) {
        return;
      }

      finish();
      event.preventDefault();
      event.stopPropagation();

      const pointerId = event.pointerId;
      const target = event.currentTarget;
      const startCoordinate = axis === "column" ? event.clientX : event.clientY;
      // In RTL a column grows towards the left, so the pointer delta flips.
      const directionSign = axis === "column" && isRtlElement(target) ? -1 : 1;
      const previousUserSelect = document.body.style.userSelect;
      const previousCursor = document.body.style.cursor;
      let sessionId: DataGridResizeSessionId | null = null;
      let sessionStartSize = 0;

      document.body.style.userSelect = "none";
      document.body.style.cursor = axis === "column" ? "col-resize" : "row-resize";

      try {
        target.setPointerCapture(pointerId);
      } catch {
        // Pointer capture is unavailable in some environments; window listeners
        // still keep the drag alive.
      }

      const cleanup = (): void => {
        window.removeEventListener("blur", handleBlur);
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleCancel);
        document.body.style.userSelect = previousUserSelect;
        document.body.style.cursor = previousCursor;

        try {
          if (target.hasPointerCapture(pointerId)) {
            target.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore environments without pointer capture.
        }
      };

      const startSession = (): boolean => {
        if (sessionId) {
          return true;
        }

        const result = start();

        if (result.status !== "started") {
          return false;
        }

        sessionId = result.session.id;
        sessionStartSize = result.session.startSize;
        activeSessionRef.current = sessionId;

        return true;
      };

      const handleMove = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId !== pointerId) {
          return;
        }

        if (nativeEvent.buttons === 0) {
          cleanup();
          cleanupRef.current = null;
          activeSessionRef.current = null;

          if (sessionId) {
            commit(sessionId);
          }

          return;
        }

        if (!startSession()) {
          cleanup();
          cleanupRef.current = null;
          return;
        }

        const coordinate = axis === "column" ? nativeEvent.clientX : nativeEvent.clientY;

        update(
          sessionId as DataGridResizeSessionId,
          sessionStartSize + (coordinate - startCoordinate) * directionSign,
        );
      };

      const handleUp = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId !== pointerId) {
          return;
        }

        cleanup();
        cleanupRef.current = null;
        activeSessionRef.current = null;

        if (sessionId) {
          commit(sessionId);
        }
      };

      const handleCancel = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId !== pointerId) {
          return;
        }

        cleanup();
        cleanupRef.current = null;
        activeSessionRef.current = null;

        if (sessionId) {
          cancel(sessionId);
        }
      };

      // A pointerup outside the window or in another frame never reaches us; losing focus cancels.
      const handleBlur = (): void => {
        cleanup();
        cleanupRef.current = null;
        activeSessionRef.current = null;

        if (sessionId) {
          cancel(sessionId);
        }
      };

      window.addEventListener("pointermove", handleMove, { passive: true });
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleCancel);
      window.addEventListener("blur", handleBlur);
      cleanupRef.current = cleanup;
    },
    [axis, cancel, commit, finish, start, update],
  );

  const onDoubleClick = useCallback<MouseEventHandler<HTMLElement>>(
    (event) => {
      if (event.button !== 0) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (!resizing) {
        autoFit(event.currentTarget);
      }
    },
    [autoFit, resizing],
  );

  const onKeyDown = useCallback<KeyboardEventHandler<HTMLElement>>(
    (event) => {
      const step = event.shiftKey ? 24 : 8;
      let delta = 0;

      if (axis === "column") {
        // Arrow keys are physical: in RTL the right arrow shrinks the column.
        const sign = isRtlElement(event.currentTarget) ? -1 : 1;

        if (event.key === "ArrowLeft") {
          delta = -step * sign;
        } else if (event.key === "ArrowRight") {
          delta = step * sign;
        }
      } else if (event.key === "ArrowUp") {
        delta = -step;
      } else if (event.key === "ArrowDown") {
        delta = step;
      }

      if (delta === 0) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      setSize(size + delta);
    },
    [axis, setSize, size],
  );

  return useMemo(
    () => ({
      role: "separator",
      tabIndex: -1,
      "aria-orientation": axis === "column" ? "vertical" : "horizontal",
      "aria-valuenow": size,
      "aria-valuemin": minSize,
      "aria-valuemax": maxSize,
      "data-data-grid-resize-handle": axis,
      ...(resizing ? { "data-resizing": "true" as const } : {}),
      onPointerDown,
      onKeyDown,
      onDoubleClick,
    }),
    [axis, maxSize, minSize, onDoubleClick, onKeyDown, onPointerDown, resizing, size],
  );
}
