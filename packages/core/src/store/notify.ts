import { createCellAddress } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { ResolvedCellRange } from "../view/index.js";
import { rangeFlagsAt } from "../view/index.js";
import type { RangeBounds, RangeGeometryApi } from "../view/index.js";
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
    resolveRangeBounds,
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

  /** Rectangles (inclusive integer bounds) covering every cell whose range flags can differ. */
  function candidateRects(a: RangeBounds | null, b: RangeBounds | null): RangeBounds[] {
    const rects: RangeBounds[] = [];
    const rect = (r0: number, r1: number, c0: number, c1: number): void => {
      if (r0 <= r1 && c0 <= c1) {
        rects.push({ r0, r1, c0, c1, ar: -1, ac: -1 });
      }
    };
    const subtract = (x: RangeBounds, y: RangeBounds | null): void => {
      if (!y || y.r1 < x.r0 || y.r0 > x.r1 || y.c1 < x.c0 || y.c0 > x.c1) {
        rect(x.r0, x.r1, x.c0, x.c1);
        return;
      }

      const midTop = Math.max(x.r0, y.r0);
      const midBottom = Math.min(x.r1, y.r1);

      rect(x.r0, y.r0 - 1, x.c0, x.c1);
      rect(y.r1 + 1, x.r1, x.c0, x.c1);
      rect(midTop, midBottom, x.c0, y.c0 - 1);
      rect(midTop, midBottom, y.c1 + 1, x.c1);
    };
    const outline = (x: RangeBounds | null): void => {
      if (!x) {
        return;
      }

      rect(x.r0, x.r0, x.c0, x.c1);
      rect(x.r1, x.r1, x.c0, x.c1);
      rect(x.r0, x.r1, x.c0, x.c0);
      rect(x.r0, x.r1, x.c1, x.c1);
      rect(x.ar, x.ar, x.ac, x.ac);
    };

    if (a) {
      subtract(a, b);
    }

    if (b) {
      subtract(b, a);
    }

    outline(a);
    outline(b);

    return rects;
  }

  function collectRangeMembershipChanges(
    previousRange: ResolvedCellRange<TRowId, TColumnId> | null,
    nextRange: ResolvedCellRange<TRowId, TColumnId> | null,
    previousRowIndexMap: Map<TRowId, number> = k.rowOrderIndex,
    previousColumnIndexMap: Map<TColumnId, number> = k.columnOrderIndex,
  ): CellAddress<TRowId, TColumnId>[] {
    const changed: CellAddress<TRowId, TColumnId>[] = [];
    // Membership, anchor and perimeter edges all flip a cell's range state, so compare the whole
    // flag set: extending a range touches only new members and the old perimeter.
    const previousBounds = resolveRangeBounds(
      previousRange,
      previousRowIndexMap,
      previousColumnIndexMap,
    );
    const nextBounds = resolveRangeBounds(nextRange, k.rowOrderIndex, k.columnOrderIndex);

    if (previousBounds === null && nextBounds === null) {
      return changed;
    }

    const sameOrder =
      previousRowIndexMap === k.rowOrderIndex && previousColumnIndexMap === k.columnOrderIndex;

    if (sameOrder) {
      const rects = candidateRects(previousBounds, nextBounds);
      let area = 0;

      for (const rect of rects) {
        area += (rect.r1 - rect.r0 + 1) * (rect.c1 - rect.c0 + 1);
      }

      // Visit only the changed region when it is smaller than the set of observed cells.
      if (area < k.observedCellCount) {
        const { rowIds, columnIds } = k.navigationOrder;
        const columnCount = columnIds.length;
        const seen = new Set<number>();

        for (const rect of rects) {
          for (let row = rect.r0; row <= rect.r1; row += 1) {
            const rowId = rowIds[row] as TRowId;
            const columns = cellSubscriptions.get(rowId);

            if (!columns) {
              continue;
            }

            for (let column = rect.c0; column <= rect.c1; column += 1) {
              const columnId = columnIds[column] as TColumnId;

              if (!columns.has(columnId)) {
                continue;
              }

              const key = row * columnCount + column;

              if (
                seen.has(key) ||
                rangeFlagsAt(row, column, previousBounds) === rangeFlagsAt(row, column, nextBounds)
              ) {
                continue;
              }

              seen.add(key);
              changed.push(createCellAddress(rowId, columnId));
            }
          }
        }

        return changed;
      }
    }

    for (const [rowId, columns] of cellSubscriptions) {
      const previousRow = previousRowIndexMap.get(rowId);
      const nextRow = k.rowOrderIndex.get(rowId);

      for (const columnId of columns.keys()) {
        const previousColumn = previousColumnIndexMap.get(columnId);
        const nextColumn = k.columnOrderIndex.get(columnId);
        const before =
          previousRow === undefined || previousColumn === undefined
            ? 0
            : rangeFlagsAt(previousRow, previousColumn, previousBounds);
        const after =
          nextRow === undefined || nextColumn === undefined
            ? 0
            : rangeFlagsAt(nextRow, nextColumn, nextBounds);

        if (before !== after) {
          changed.push(createCellAddress(rowId, columnId));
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

    const cells = changes.map((change) => change.cell);

    notify(cells, false);
    emitDataChanged(cells);
  }

  /** Tells observers (the row pipeline) which cells' values changed. */
  function emitDataChanged(cells: readonly CellAddress<TRowId, TColumnId>[]): void {
    if (k.disposed || cells.length === 0) {
      return;
    }

    for (const hook of [...k.dataChangeHooks]) {
      hook(cells);
    }
  }

  function emitEditEnded(): void {
    if (k.disposed) {
      return;
    }

    for (const hook of [...k.editEndHooks]) {
      hook();
    }
  }

  return {
    notify,
    collectRangeMembershipChanges,
    notifyHeaderSelectionChanges,
    touchDataCells,
    emitDataChanged,
    emitEditEnded,
  };
}

export type NotifierApi<TRow, TRowId, TColumnId> = ReturnType<
  typeof createNotifier<TRow, TRowId, TColumnId>
>;
