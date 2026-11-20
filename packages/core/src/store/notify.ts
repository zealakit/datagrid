import { createCellAddress } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { ResolvedCellRange } from "../view/index.js";
import type { RangeGeometryApi } from "../view/index.js";
import type { KernelBasicsApi, StoreKernelData } from "./types.js";

/** Notification passes: state/range/cell listeners, header selection, and deferred commands. */
export function createNotifier<TRow, TRowId, TColumnId>(
  k: StoreKernelData<TRow, TRowId, TColumnId> &
    KernelBasicsApi<TRowId, TColumnId> &
    RangeGeometryApi<TRowId, TColumnId>,
) {
  const {
    rangeListeners,
    stateListeners,
    cellSubscriptions,
    cellDataVersions,
    pendingUpdates,
    listenerGuard: guard,
    rowHeaderSelectionListeners,
    columnHeaderSelectionListeners,
    getCellSubscriptions,
    rangeFlagsWithOrder,
    isFullRowInRange,
    isFullColumnInRange,
  } = k;

  function getAffectedCells(
    cells: readonly (CellAddress<TRowId, TColumnId> | null)[],
  ): CellAddress<TRowId, TColumnId>[] {
    const affected: CellAddress<TRowId, TColumnId>[] = [];
    const seen = new Map<TRowId, Set<TColumnId>>();

    for (const cell of cells) {
      if (cell === null) {
        continue;
      }

      let columns = seen.get(cell.rowId);

      if (!columns) {
        columns = new Set();
        seen.set(cell.rowId, columns);
      }

      if (columns.has(cell.columnId)) {
        continue;
      }

      columns.add(cell.columnId);
      affected.push(cell);
    }

    return affected;
  }

  function notify(
    cells: readonly (CellAddress<TRowId, TColumnId> | null)[],
    rangeChanged = false,
  ): void {
    const affectedCells = getAffectedCells(cells);

    // Snapshot the listeners before notifying anyone. A listener that
    // subscribes during this transaction must not receive it.
    const cellListenerSnapshots = affectedCells.map((cell) => [
      ...(getCellSubscriptions(cell) ?? []),
    ]);
    const rangeListenerSnapshot = rangeChanged ? [...rangeListeners] : [];

    k.isNotifying = true;

    try {
      for (const listener of [...stateListeners]) {
        if (k.disposed) {
          break;
        }

        guard.runWith("state", listener, k.state);
      }

      if (!k.disposed) {
        for (const listener of rangeListenerSnapshot) {
          if (k.disposed) {
            break;
          }

          guard.run("range", listener);
        }
      }

      if (!k.disposed) {
        for (const listeners of cellListenerSnapshots) {
          if (k.disposed) {
            break;
          }

          for (const listener of listeners) {
            if (k.disposed) {
              break;
            }

            guard.run("cell", listener);
          }
        }
      }
    } finally {
      k.isNotifying = false;
    }

    // Deferred commands always drain in this pass, even when a listener threw, so they can never
    // leak into a later unrelated pass. An index cursor keeps the drain linear.
    if (!k.disposed) {
      for (let index = 0; index < pendingUpdates.length; index += 1) {
        const update = pendingUpdates[index];

        if (update) {
          guard.run("state", update);
        }
      }
    }

    pendingUpdates.length = 0;
    guard.settle();
  }

  function collectRangeMembershipChanges(
    previousRange: ResolvedCellRange<TRowId, TColumnId> | null,
    nextRange: ResolvedCellRange<TRowId, TColumnId> | null,
    previousRowIndexMap: Map<TRowId, number> = k.rowOrderIndex,
    previousColumnIndexMap: Map<TColumnId, number> = k.columnOrderIndex,
  ): CellAddress<TRowId, TColumnId>[] {
    const changed: CellAddress<TRowId, TColumnId>[] = [];

    for (const [rowId, columns] of cellSubscriptions) {
      for (const columnId of columns.keys()) {
        const cell = createCellAddress(rowId, columnId);
        // Membership, anchor and perimeter edges all flip a cell's range state, so compare the
        // whole flag set: extending a range touches only new members and the old perimeter.
        const before = rangeFlagsWithOrder(
          cell,
          previousRange,
          previousRowIndexMap,
          previousColumnIndexMap,
        );
        const after = rangeFlagsWithOrder(cell, nextRange, k.rowOrderIndex, k.columnOrderIndex);

        if (before !== after) {
          changed.push(cell);
        }
      }
    }

    return changed;
  }

  function notifyHeaderSelectionChanges(
    previousRange: ResolvedCellRange<TRowId, TColumnId> | null,
    nextRange: ResolvedCellRange<TRowId, TColumnId> | null,
    rowOrderChanged = false,
    columnOrderChanged = false,
  ): void {
    const rowChanges: Array<[TRowId, Set<() => void>]> = [];
    const columnChanges: Array<[TColumnId, Set<() => void>]> = [];

    for (const [rowId, listeners] of rowHeaderSelectionListeners) {
      if (
        rowOrderChanged ||
        isFullRowInRange(previousRange, rowId) !== isFullRowInRange(nextRange, rowId)
      ) {
        rowChanges.push([rowId, new Set(listeners)]);
      }
    }

    for (const [columnId, listeners] of columnHeaderSelectionListeners) {
      if (
        columnOrderChanged ||
        isFullColumnInRange(previousRange, columnId) !== isFullColumnInRange(nextRange, columnId)
      ) {
        columnChanges.push([columnId, new Set(listeners)]);
      }
    }

    for (const [, listeners] of rowChanges) {
      for (const listener of listeners) {
        if (k.disposed) {
          break;
        }

        guard.run("header-selection", listener);
      }
    }

    for (const [, listeners] of columnChanges) {
      for (const listener of listeners) {
        if (k.disposed) {
          break;
        }

        guard.run("header-selection", listener);
      }
    }

    guard.settle();
  }

  function touchDataCells(
    changes: readonly { readonly cell: CellAddress<TRowId, TColumnId> }[],
  ): void {
    if (k.disposed || changes.length === 0) {
      return;
    }

    k.state = Object.freeze({
      rows: k.state.rows,
      columns: k.state.columns,
      activeCell: k.state.activeCell,
      selectedCell: k.state.selectedCell,
      range: k.state.range,
      editing: k.state.editing,
      version: k.state.version + 1,
      dataVersion: k.state.dataVersion + 1,
    });

    for (const change of changes) {
      let columns = cellDataVersions.get(change.cell.rowId);

      if (!columns) {
        columns = new Map();
        cellDataVersions.set(change.cell.rowId, columns);
      }

      columns.set(change.cell.columnId, k.state.version);
    }

    notify(
      changes.map((change) => change.cell),
      false,
    );
  }

  return { notify, collectRangeMembershipChanges, notifyHeaderSelectionChanges, touchDataCells };
}

export type NotifierApi<TRow, TRowId, TColumnId> = ReturnType<
  typeof createNotifier<TRow, TRowId, TColumnId>
>;
