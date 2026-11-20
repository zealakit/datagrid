import { createCellAddress, subscribeKeyed } from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { CellRange } from "../view/index.js";
import type {
  ClearRangeResult,
  CollapseRangeResult,
  ExtendRangeResult,
  RangeChangeResult,
} from "./types.js";
import {
  RANGE_ANCHOR,
  RANGE_EDGE_BOTTOM,
  RANGE_EDGE_LEFT,
  RANGE_EDGE_RIGHT,
  RANGE_EDGE_TOP,
  RANGE_IN,
} from "../view/index.js";
import type { CellRangeInfo } from "../view/index.js";
import type { StoreKernel } from "../store/index.js";
import { GridError } from "../foundation/index.js";

const OUTSIDE_RANGE: CellRangeInfo = Object.freeze({
  inRange: false,
  isAnchor: false,
  edges: null,
});

const NOTIFYING_RANGE_ERROR = "Range commands cannot run during store notification.";

/** Active/selected cell, rectangular range, and whole row/column/all selection commands. */
export function createSelection<TRow, TRowId, TColumnId>(k: StoreKernel<TRow, TRowId, TColumnId>) {
  const {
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
      throw new GridError(
        "DG0005",
        "Cannot change selection while editing. Commit or cancel the session first.",
      );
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
      throw new GridError("DG0004", NOTIFYING_RANGE_ERROR);
    }
  }

  function setRange(
    anchor: CellAddress<TRowId, TColumnId>,
    focus: CellAddress<TRowId, TColumnId>,
  ): RangeChangeResult<TRowId, TColumnId> {
    ensureActive();

    if (!k.capabilities.selectable || !k.capabilities.rangeSelectable) {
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

    if (!k.capabilities.selectable || !k.capabilities.rangeSelectable) {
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

    if (!k.capabilities.selectable || !k.capabilities.rangeSelectable) {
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

    if (!k.capabilities.selectable || !k.capabilities.rangeSelectable) {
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

  function getCellRangeInfo(cell: CellAddress<TRowId, TColumnId>): CellRangeInfo {
    const flags = k.rangeFlagsWithOrder(cell, k.cachedRange, k.rowOrderIndex, k.columnOrderIndex);

    if ((flags & RANGE_IN) === 0) {
      return OUTSIDE_RANGE;
    }

    return Object.freeze({
      inRange: true,
      isAnchor: (flags & RANGE_ANCHOR) !== 0,
      edges: Object.freeze({
        top: (flags & RANGE_EDGE_TOP) !== 0,
        right: (flags & RANGE_EDGE_RIGHT) !== 0,
        bottom: (flags & RANGE_EDGE_BOTTOM) !== 0,
        left: (flags & RANGE_EDGE_LEFT) !== 0,
      }),
    });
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

    if (!k.capabilities.selectable || !k.capabilities.rangeSelectable) {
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

    if (!k.capabilities.selectable || !k.capabilities.rangeSelectable) {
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

    if (!k.capabilities.selectable || !k.capabilities.rangeSelectable) {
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

    if (!k.capabilities.selectable || !k.capabilities.rangeSelectable) {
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
        throw new GridError("DG0007", "Unknown row header.", { details: { rowId } });
      }

      return subscribeKeyed(rowHeaderSelectionListeners, rowId, listener);
    },
    subscribeColumnSelection(columnId: TColumnId, listener: () => void) {
      ensureActive();

      if (!k.columnOrderIndex.has(columnId)) {
        throw new GridError("DG0007", "Unknown column header.", { details: { columnId } });
      }

      return subscribeKeyed(columnHeaderSelectionListeners, columnId, listener);
    },
    setActiveCell(cell: CellAddress<TRowId, TColumnId> | null) {
      ensureActive();

      if (!k.capabilities.selectable) {
        return;
      }

      const nextActiveCell = normalizeCell(cell);

      runSelectionCommand(() =>
        commitState(nextActiveCell, k.state.selectedCell, k.state.editing, null),
      );
    },
    setSelectedCell(cell: CellAddress<TRowId, TColumnId> | null) {
      ensureActive();

      if (!k.capabilities.selectable) {
        return;
      }

      const nextSelectedCell = normalizeCell(cell);

      runSelectionCommand(() =>
        commitState(k.state.activeCell, nextSelectedCell, k.state.editing, null),
      );
    },
    selectCell(cell: CellAddress<TRowId, TColumnId> | null) {
      ensureActive();

      if (!k.capabilities.selectable) {
        return;
      }

      const nextCell = normalizeCell(cell);

      runSelectionCommand(() => commitState(nextCell, nextCell, k.state.editing, null));
    },
    clearSelection() {
      ensureActive();

      if (!k.capabilities.selectable) {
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
    getCellRangeInfo,
  };
}
