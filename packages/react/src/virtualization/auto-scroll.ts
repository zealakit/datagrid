import { useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";

export type DataGridAutoScrollPoint = { readonly x: number; readonly y: number };

export type DataGridAutoScrollOptions = {
  readonly scrollElementRef: RefObject<HTMLElement | null>;
  /** Width of the hot zone inside each edge, in px. Defaults to 40. */
  readonly edgeSize?: number;
  /** Fastest scroll speed in px per frame. Defaults to 24. */
  readonly maxSpeed?: number;
  /** Which axes scroll. Defaults to `"both"`. */
  readonly axis?: "vertical" | "horizontal" | "both";
};

export type DataGridAutoScroll = {
  /**
   * Starts scrolling while the pointer is near or past an edge. `onScroll` runs after every frame
   * that moved the container, with the last pointer position clamped into the container, so the
   * caller can hit-test again and keep a drag extending.
   */
  start(point: DataGridAutoScrollPoint, onScroll?: (point: DataGridAutoScrollPoint) => void): void;
  update(point: DataGridAutoScrollPoint): void;
  stop(): void;
};

function speedFor(distanceInside: number, edge: number, maxSpeed: number): number {
  // `distanceInside` is negative once the pointer is past the edge.
  const overshoot = edge - distanceInside;

  if (overshoot <= 0) {
    return 0;
  }

  // Grows with the distance past the edge, capped at three edge sizes.
  return (Math.min(overshoot / edge, 3) * maxSpeed) / 3;
}

/**
 * Shared edge auto-scroll for drags (range, fill, reorder, header selection). It runs on
 * `requestAnimationFrame` and stops on `stop()`, pointer-up/cancel, window blur and unmount; the
 * window listeners exist only while it is running.
 */
export function useDataGridAutoScroll(options: DataGridAutoScrollOptions): DataGridAutoScroll {
  const optionsRef = useRef(options);

  optionsRef.current = options;

  const controller = useMemo<DataGridAutoScroll>(() => {
    let point: DataGridAutoScrollPoint | null = null;
    let onScroll: ((point: DataGridAutoScrollPoint) => void) | undefined;
    let frame: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cancelFrame = (): void => {
      if (frame !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(frame);
      }

      if (timer !== null) {
        clearTimeout(timer);
      }

      frame = null;
      timer = null;
    };

    const schedule = (): void => {
      if (typeof requestAnimationFrame !== "undefined") {
        frame = requestAnimationFrame(tick);
      } else {
        timer = setTimeout(tick, 16);
      }
    };

    const stop = (): void => {
      cancelFrame();
      point = null;
      onScroll = undefined;
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
    };

    function tick(): void {
      frame = null;
      timer = null;

      const element = optionsRef.current.scrollElementRef.current;

      if (!point || !element) {
        return;
      }

      const { edgeSize = 40, maxSpeed = 24, axis = "both" } = optionsRef.current;
      const rect = element.getBoundingClientRect();
      const before = { top: element.scrollTop, left: element.scrollLeft };

      if (axis !== "horizontal") {
        const up = speedFor(point.y - rect.top, edgeSize, maxSpeed);
        const down = speedFor(rect.bottom - point.y, edgeSize, maxSpeed);

        element.scrollTop += down - up;
      }

      if (axis !== "vertical") {
        const left = speedFor(point.x - rect.left, edgeSize, maxSpeed);
        const right = speedFor(rect.right - point.x, edgeSize, maxSpeed);

        element.scrollLeft += right - left;
      }

      if (onScroll && (element.scrollTop !== before.top || element.scrollLeft !== before.left)) {
        onScroll({
          x: Math.min(Math.max(point.x, rect.left + 1), Math.max(rect.left + 1, rect.right - 1)),
          y: Math.min(Math.max(point.y, rect.top + 1), Math.max(rect.top + 1, rect.bottom - 1)),
        });
      }

      // The callback may have stopped the drag.
      if (point) {
        schedule();
      }
    }

    return {
      start(next, callback) {
        stop();
        point = next;
        onScroll = callback;
        window.addEventListener("pointerup", stop);
        window.addEventListener("pointercancel", stop);
        window.addEventListener("blur", stop);
        schedule();
      },
      update(next) {
        point = next;
      },
      stop,
    };
  }, []);

  useEffect(() => () => controller.stop(), [controller]);

  return controller;
}
