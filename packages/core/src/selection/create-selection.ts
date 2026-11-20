import { createCellAddress } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { CellRange } from "../view/index.js";
import type {
  ClearRangeResult,
  CollapseRangeResult,
  ExtendRangeResult,
  RangeChangeResult,
} from "./types.js";
import type { StoreKernel } from "../store/index.js";

const NOTIFYING_RANGE_ERROR = "Range commands cannot run during store notification.";

/** Active/selected cell, rectangular range, and whole row/column/all selection commands. */
export function createSelection<TRow, TRowId, TColumnId>(k: StoreKernel<TRow, TRowId, TColumnId>) {
  const {
    capabilities,
    pendingUpdates,
    rowHeaderSelectionListeners,
    columnHeaderSelectionListeners,
    ensureActive,
    getCellModel,
    normalizeCell,
    isWithinRange,
    isFullRowInRange,
    isFullColumnInRange,
    isAllInRange,
    commitState,
  } = k;

  function ensureSelectionMutable(): void {
    if (k.state.editing !== null) {
      throw new Error("Cannot change selection while editing. Commit or cancel the session first.");
    }
  }

  function runSelectionCommand(command: () => void): void {
    ensureActive();
    ensureSelectionMutable();

    if (k.isNotifying) {
      pendingUpdates.push(command);
      return;
    }

    command();
  }

  function ensureRangeMutable(): void {
    ensureActive();
    ensureSelectionMutable();

    if (k.isNotifying) {
      throw new Error(NOTIFYING_RANGE_ERROR);
    }
  }

  function setRange(
    anchor: CellAddress<TRowId, TColumnId>,
    focus: CellAddress<TRowId, TColumnId>,
  ): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    if (!getCellModel(anchor)) {
      return { status: "invalid-cell", cell: anchor };
    }

    if (!getCellModel(focus)) {
      return { status: "invalid-cell", cell: focus };
    }

    const normalizedAnchor = createCellAddress(anchor.rowId, anchor.columnId);
    const normalizedFocus = createCellAddress(focus.rowId, focus.columnId);
    const nextRange = Object.freeze({
      anchor: normalizedAnchor,
      focus: normalizedFocus,
    });
    const changed = commitState(normalizedFocus, normalizedFocus, k.state.editing, nextRange);

    if (!k.cachedRange) {
      return { status: "invalid-cell", cell: focus };
    }

    return {
      status: changed ? "set" : "unchanged",
      range: k.cachedRange,
    };
  }

  function extendRange(
    focus: CellAddress<TRowId, TColumnId>,
  ): ExtendRangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    if (!getCellModel(focus)) {
      return { status: "invalid-cell", cell: focus };
    }

    const anchor = k.state.range?.anchor ?? k.state.activeCell ?? k.state.selectedCell;

    if (!anchor) {
      return { status: "no-anchor" };
    }

    if (!getCellModel(anchor)) {
      return { status: "invalid-cell", cell: anchor };
    }

    const normalizedFocus = createCellAddress(focus.rowId, focus.columnId);
    const nextRange = Object.freeze({
      anchor,
      focus: normalizedFocus,
    });
    const changed = commitState(normalizedFocus, normalizedFocus, k.state.editing, nextRange);

    if (!k.cachedRange) {
      return { status: "invalid-cell", cell: focus };
    }

    return {
      status: changed ? "set" : "unchanged",
      range: k.cachedRange,
    };
  }

  function replaceRange(range: CellRange<TRowId, TColumnId>): RangeChangeResult<TRowId, TColumnId> {
    return setRange(range.anchor, range.focus);
  }

  function collapseRange(): CollapseRangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    if (!k.state.range) {
      return { status: "no-range" };
    }

    const cell = k.state.activeCell ?? k.state.range.focus;
    commitState(cell, cell, k.state.editing, null);

    return { status: "collapsed", cell };
  }

  function clearRange(): ClearRangeResult {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    if (!k.state.range) {
      return { status: "no-range" };
    }

    commitState(k.state.activeCell, null, k.state.editing, null);

    return { status: "cleared" };
  }

  function isCellInRange(cell: CellAddress<TRowId, TColumnId>): boolean {
    return isWithinRange(cell, k.cachedRange);
  }

  function createWholeRange(
    anchorRowId: TRowId,
    focusRowId: TRowId,
    anchorColumnId: TColumnId,
    focusColumnId: TColumnId,
    activeRowId: TRowId,
    activeColumnId: TColumnId,
  ): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    ensureRangeMutable();

    const anchorRowIndex = k.rowOrderIndex.get(anchorRowId);
    const focusRowIndex = k.rowOrderIndex.get(focusRowId);
    const anchorColumnIndex = k.columnOrderIndex.get(anchorColumnId);
    const focusColumnIndex = k.columnOrderIndex.get(focusColumnId);

    if (anchorRowIndex === undefined || focusRowIndex === undefined) {
      return {
        status: "invalid-cell",
        cell: createCellAddress(anchorRowId, anchorColumnId),
      };
    }

    if (anchorColumnIndex === undefined || focusColumnIndex === undefined) {
      return {
        status: "invalid-cell",
        cell: createCellAddress(anchorRowId, anchorColumnId),
      };
    }

    const rowStartIndex = Math.min(anchorRowIndex, focusRowIndex);
    const rowEndIndex = Math.max(anchorRowIndex, focusRowIndex);
    const columnStartIndex = Math.min(anchorColumnIndex, focusColumnIndex);
    const columnEndIndex = Math.max(anchorColumnIndex, focusColumnIndex);
    const rowStartId = k.navigationOrder.rowIds[rowStartIndex] as TRowId;
    const rowEndId = k.navigationOrder.rowIds[rowEndIndex] as TRowId;
    const columnStartId = k.navigationOrder.columnIds[columnStartIndex] as TColumnId;
    const columnEndId = k.navigationOrder.columnIds[columnEndIndex] as TColumnId;
    const anchor = createCellAddress(rowStartId, columnStartId);
    const focus = createCellAddress(rowEndId, columnEndId);
    const active = createCellAddress(activeRowId, activeColumnId);
    const changed = commitState(active, active, k.state.editing, { anchor, focus });

    if (!k.cachedRange) {
      return { status: "invalid-cell", cell: focus };
    }

    return {
      status: changed ? "set" : "unchanged",
      range: k.cachedRange,
    };
  }

  function selectRows(
    anchorRowId: TRowId,
    focusRowId: TRowId,
  ): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    if (k.navigationOrder.columnIds.length === 0) {
      return { status: "invalid-cell", cell: createCellAddress(anchorRowId, "" as TColumnId) };
    }

    const firstColumnId = k.navigationOrder.columnIds[0] as TColumnId;
    const lastColumnId = k.navigationOrder.columnIds[
      k.navigationOrder.columnIds.length - 1
    ] as TColumnId;
    return createWholeRange(
      anchorRowId,
      focusRowId,
      firstColumnId,
      lastColumnId,
      anchorRowId,
      firstColumnId,
    );
  }

  function selectColumns(
    anchorColumnId: TColumnId,
    focusColumnId: TColumnId,
  ): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    if (k.navigationOrder.rowIds.length === 0) {
      return { status: "invalid-cell", cell: createCellAddress("" as TRowId, anchorColumnId) };
    }

    const firstRowId = k.navigationOrder.rowIds[0] as TRowId;
    const lastRowId = k.navigationOrder.rowIds[k.navigationOrder.rowIds.length - 1] as TRowId;
    return createWholeRange(
      firstRowId,
      lastRowId,
      anchorColumnId,
      focusColumnId,
      firstRowId,
      anchorColumnId,
    );
  }

  function selectAll(): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!capabilities.selectable || !capabilities.rangeSelectable) {
      return { status: "disabled" };
    }

    if (k.navigationOrder.rowIds.length === 0 || k.navigationOrder.columnIds.length === 0) {
      return { status: "invalid-cell", cell: createCellAddress("" as TRowId, "" as TColumnId) };
    }

    const firstRowId = k.navigationOrder.rowIds[0] as TRowId;
    const lastRowId = k.navigationOrder.rowIds[k.navigationOrder.rowIds.length - 1] as TRowId;
    const firstColumnId = k.navigationOrder.columnIds[0] as TColumnId;
    const lastColumnId = k.navigationOrder.columnIds[
      k.navigationOrder.columnIds.length - 1
    ] as TColumnId;
    return createWholeRange(
      firstRowId,
      lastRowId,
      firstColumnId,
      lastColumnId,
      firstRowId,
      firstColumnId,
    );
  }

  return {
    selectRow(rowId: TRowId) {
      return selectRows(rowId, rowId);
    },
    selectRows,
    selectColumn(columnId: TColumnId) {
      return selectColumns(columnId, columnId);
    },
    selectColumns,
    selectAll,
    isRowSelected(rowId: TRowId) {
      return isFullRowInRange(k.cachedRange, rowId);
    },
    isColumnSelected(columnId: TColumnId) {
      return isFullColumnInRange(k.cachedRange, columnId);
    },
    isAllSelected() {
      return isAllInRange(k.cachedRange);
    },
    subscribeRowSelection(rowId: TRowId, listener: () => void) {
      ensureActive();

      if (!k.rowOrderIndex.has(rowId)) {
        throw new Error(`Unknown row header: ${String(rowId)}.`);
      }

      let listeners = rowHeaderSelectionListeners.get(rowId);

      if (!listeners) {
        listeners = new Set();
        rowHeaderSelectionListeners.set(rowId, listeners);
      }

      listeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;
        const current = rowHeaderSelectionListeners.get(rowId);

        if (!current) {
          return;
        }

        current.delete(listener);

        if (current.size === 0) {
          rowHeaderSelectionListeners.delete(rowId);
        }
      };
    },
    subscribeColumnSelection(columnId: TColumnId, listener: () => void) {
      ensureActive();

      if (!k.columnOrderIndex.has(columnId)) {
        throw new Error(`Unknown column header: ${String(columnId)}.`);
      }

      let listeners = columnHeaderSelectionListeners.get(columnId);

      if (!listeners) {
        listeners = new Set();
        columnHeaderSelectionListeners.set(columnId, listeners);
      }

      listeners.add(listener);

      let subscribed = true;

      return () => {
        if (!subscribed) {
          return;
        }

        subscribed = false;
        const current = columnHeaderSelectionListeners.get(columnId);

        if (!current) {
          return;
        }

        current.delete(listener);

        if (current.size === 0) {
          columnHeaderSelectionListeners.delete(columnId);
        }
      };
    },
    setActiveCell(cell: CellAddress<TRowId, TColumnId> | null) {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      const nextActiveCell = normalizeCell(cell);

      runSelectionCommand(() =>
        commitState(nextActiveCell, k.state.selectedCell, k.state.editing, null),
      );
    },
    setSelectedCell(cell: CellAddress<TRowId, TColumnId> | null) {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      const nextSelectedCell = normalizeCell(cell);

      runSelectionCommand(() =>
        commitState(k.state.activeCell, nextSelectedCell, k.state.editing, null),
      );
    },
    selectCell(cell: CellAddress<TRowId, TColumnId> | null) {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      const nextCell = normalizeCell(cell);

      runSelectionCommand(() => commitState(nextCell, nextCell, k.state.editing, null));
    },
    clearSelection() {
      ensureActive();

      if (!capabilities.selectable) {
        return;
      }

      runSelectionCommand(() => commitState(null, null, k.state.editing, null));
    },
    setRange,
    extendRange,
    replaceRange,
    collapseRange,
    clearRange,
    isCellInRange,
  };
}
