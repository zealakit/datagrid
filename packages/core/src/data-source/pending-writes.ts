import type { CellAddress } from "../foundation/index.js";
import type { PendingWrite, PendingWrites } from "./types.js";

type Entry<TRowId, TColumnId> = {
  readonly cell: CellAddress<TRowId, TColumnId>;
  readonly value: unknown;
  readonly overlay: boolean;
};

/**
 * Tracks writes that were sent but not confirmed. Overlay entries (optimistic writes) override the
 * displayed value per cell, keyed by stable IDs; the newest pending write for a cell wins. The list is
 * immutable and only replaced on change, so it is safe as a `useSyncExternalStore` snapshot.
 */
export function createPendingWrites<TRowId, TColumnId>(): PendingWrites<TRowId, TColumnId> {
  let nextId = 1;
  const writes = new Map<number, readonly Entry<TRowId, TColumnId>[]>();
  const listeners = new Set<() => void>();
  let snapshot: readonly PendingWrite<TRowId, TColumnId>[] = Object.freeze([]);

  function overlayFor(
    cell: CellAddress<TRowId, TColumnId>,
  ): { readonly value: unknown } | undefined {
    let found: { readonly value: unknown } | undefined;

    // Later writes override earlier ones.
    for (const entries of writes.values()) {
      for (const entry of entries) {
        if (
          entry.overlay &&
          Object.is(entry.cell.rowId, cell.rowId) &&
          Object.is(entry.cell.columnId, cell.columnId)
        ) {
          found = { value: entry.value };
        }
      }
    }

    return found;
  }

  function emit(): void {
    snapshot = Object.freeze(
      [...writes].map(([id, entries]) =>
        Object.freeze({ id, cells: Object.freeze(entries.map((entry) => entry.cell)) }),
      ),
    );

    for (const listener of [...listeners]) {
      listener();
    }
  }

  return {
    begin(entries, options) {
      const id = nextId++;

      writes.set(
        id,
        entries.map((entry) => ({ ...entry, overlay: options?.overlay === true })),
      );
      emit();

      return id;
    },
    settle(id) {
      const entries = writes.get(id);

      if (!entries) {
        return [];
      }

      writes.delete(id);
      emit();

      return entries.filter((entry) => entry.overlay).map((entry) => entry.cell);
    },
    getOverlay: overlayFor,
    hasOverlay() {
      for (const entries of writes.values()) {
        if (entries.some((entry) => entry.overlay)) {
          return true;
        }
      }

      return false;
    },
    list: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
}
