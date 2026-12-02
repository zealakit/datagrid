import type { DataGridAnnouncementEvent } from "../types/index.js";

type AnyAnnouncementEvent = DataGridAnnouncementEvent<unknown, unknown>;
type AnyAnnouncementListener = (event: AnyAnnouncementEvent) => void;

const listeners = new WeakMap<object, Set<AnyAnnouncementListener>>();

export function subscribeGridAnnouncements<TRowId, TColumnId>(
  grid: object,
  listener: (event: DataGridAnnouncementEvent<TRowId, TColumnId>) => void,
): () => void {
  let gridListeners = listeners.get(grid);

  if (!gridListeners) {
    gridListeners = new Set();
    listeners.set(grid, gridListeners);
  }

  const untypedListener = listener as AnyAnnouncementListener;

  gridListeners.add(untypedListener);

  return () => {
    const current = listeners.get(grid);

    if (!current) {
      return;
    }

    current.delete(untypedListener);

    if (current.size === 0) {
      listeners.delete(grid);
    }
  };
}

export function emitGridAnnouncement<TRowId, TColumnId>(
  grid: object,
  event: DataGridAnnouncementEvent<TRowId, TColumnId>,
): void {
  const current = listeners.get(grid);

  if (!current) {
    return;
  }

  for (const listener of [...current]) {
    listener(event as AnyAnnouncementEvent);
  }
}
