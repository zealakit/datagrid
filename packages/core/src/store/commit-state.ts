import { cellAddressesEqual } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { CellRange } from "../view/index.js";
import type { EditingSession } from "./types.js";
import type { RangeGeometryApi } from "../view/index.js";
import type { NotifierApi } from "./notify.js";
import type { StoreKernelData } from "./types.js";

/** One store transaction: active/selected/editing/range commit with targeted notification. */
export function createCommitState<TRow, TRowId, TColumnId>(
  k: StoreKernelData<TRow, TRowId, TColumnId> &
    RangeGeometryApi<TRowId, TColumnId> &
    NotifierApi<TRow, TRowId, TColumnId>,
) {
  const {
    sameRange,
    resolveRange,
    collectRangeMembershipChanges,
    notify,
    notifyHeaderSelectionChanges,
  } = k;

  /**
   * Commits one store transaction. Active/selected/editing changes are
   * evaluated together so callers cannot produce inconsistent snapshots.
   */
  function commitState(
    nextActiveCell: CellAddress<TRowId, TColumnId> | null,
    nextSelectedCell: CellAddress<TRowId, TColumnId> | null,
    nextEditing: EditingSession<TRowId, TColumnId> | null,
    nextRange: CellRange<TRowId, TColumnId> | null = k.state.range,
  ): boolean {
    const activeChanged = !cellAddressesEqual(k.state.activeCell, nextActiveCell);
    const selectedChanged = !cellAddressesEqual(k.state.selectedCell, nextSelectedCell);
    const editingChanged = k.state.editing !== nextEditing;
    const rangeChanged = !sameRange(k.state.range, nextRange);

    if (!activeChanged && !selectedChanged && !editingChanged && !rangeChanged) {
      return false;
    }

    const previousActiveCell = k.state.activeCell;
    const previousSelectedCell = k.state.selectedCell;
    const previousEditing = k.state.editing;
    const previousRange = k.cachedRange;
    const nextRangeResolved = resolveRange(nextRange);

    k.state = Object.freeze({
      rows: k.state.rows,
      columns: k.state.columns,
      activeCell: nextActiveCell,
      selectedCell: nextSelectedCell,
      range: nextRange,
      editing: nextEditing,
      version: k.state.version + 1,
      dataVersion: k.state.dataVersion,
    });

    if (activeChanged || selectedChanged || rangeChanged) {
      k.selectionState = Object.freeze({
        activeCell: nextActiveCell,
        selectedCell: nextSelectedCell,
        range: nextRange,
      });
    }

    k.cachedRange = nextRangeResolved;

    const affectedCells: Array<CellAddress<TRowId, TColumnId> | null> = [];

    if (activeChanged) {
      affectedCells.push(previousActiveCell, nextActiveCell);
    }

    if (selectedChanged) {
      affectedCells.push(previousSelectedCell, nextSelectedCell);
    }

    if (editingChanged) {
      affectedCells.push(previousEditing?.cell ?? null, nextEditing?.cell ?? null);
    }

    if (rangeChanged) {
      for (const cell of collectRangeMembershipChanges(previousRange, nextRangeResolved)) {
        affectedCells.push(cell);
      }
    }

    notify(affectedCells, rangeChanged);

    if (rangeChanged) {
      notifyHeaderSelectionChanges(previousRange, nextRangeResolved);
    }

    return true;
  }

  return { commitState };
}

export type CommitStateApi<TRow, TRowId, TColumnId> = ReturnType<
  typeof createCommitState<TRow, TRowId, TColumnId>
>;
