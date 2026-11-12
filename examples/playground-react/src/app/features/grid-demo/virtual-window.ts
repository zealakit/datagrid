import type { Person } from "./types";

export const VIRTUAL_WINDOW_SIZE = 8;
export const VIRTUAL_ROW_COUNT = 500;

const rows: Person[] = Array.from({ length: VIRTUAL_ROW_COUNT }, (_, index) => ({
  id: index + 1,
  name: `Person ${index + 1}`,
  role: index % 3 === 0 ? "Engineer" : index % 3 === 1 ? "Admiral" : "Maintainer",
}));

let start = 0;
const listeners = new Set<() => void>();
const maxStart = Math.max(0, rows.length - VIRTUAL_WINDOW_SIZE);

function setStart(nextStart: number): void {
  const clamped = Math.max(0, Math.min(maxStart, nextStart));

  if (clamped === start) {
    return;
  }

  start = clamped;

  for (const listener of listeners) {
    listener();
  }
}

/**
 * Tiny application-owned windowing store. This is deliberately not a grid
 * feature: it only demonstrates how an application can respond to the
 * adapter's scroll-to-cell request.
 */
export const virtualWindow = {
  rows,
  size: VIRTUAL_WINDOW_SIZE,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
  getStart(): number {
    return start;
  },
  scrollToRow(rowId: number): void {
    const index = rows.findIndex((row) => row.id === rowId);

    if (index < 0) {
      return;
    }

    setStart(index - Math.floor(VIRTUAL_WINDOW_SIZE / 2));
  },
  moveBy(delta: number): void {
    setStart(start + delta);
  },
};
