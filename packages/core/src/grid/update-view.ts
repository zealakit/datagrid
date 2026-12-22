import type { CellAlignmentStore } from "../cell-alignment/index.js";
import { createIndexMap, createNavigationOrder } from "../view/index.js";
import {
  cellAddressesEqual,
  createCellAddress,
  sameIdentifier,
  sameIdentifierOrder,
  valuesEqual,
} from "../foundation/index.js";
import type { CellAddress } from "../foundation/index.js";
import type {
  DataViewEditingStatus,
  DataViewSelectionStatus,
  DataViewUpdate,
  DataViewUpdateResult,
  GridColumn,
} from "../view/index.js";
import type { StoreKernel } from "../store/index.js";
import type { createSizing } from "../sizing/index.js";
import { GridError } from "../foundation/index.js";

const NOTIFYING_VIEW_ERROR = "View updates cannot run during store notification.";

/**
 * Replaces the row and/or column model atomically. Validation happens first (duplicate IDs and
 * sizing constraints throw before any state changes); then selection, editing, sizing, and
 * data versions are reconciled in one pass and listeners are notified once.
 */
type RowLookup<TRowId, TRow> = {
  has(rowId: TRowId): boolean;
  get(rowId: TRowId): TRow | undefined;
};

type ColumnLookup<TColumnId, TRow> = {
  has(columnId: TColumnId): boolean;
  get(columnId: TColumnId): GridColumn<TRow, TColumnId> | undefined;
};

/**
 * Finds the rows whose object changed when the new array has the same length and the same IDs in
 * the same order. Returns `null` when the shape differs (the full path then validates everything).
 * Rows with an unchanged object identity are assumed to keep their ID (`getRowId` must be stable).
 */
function findReplacedRows<TRow, TRowId>(
  next: readonly TRow[],
  previous: readonly TRow[],
  previousIds: readonly TRowId[],
  getRowId: (row: TRow, index: number) => TRowId,
): { rowId: TRowId; row: TRow; index: number }[] | null {
  if (next.length !== previous.length) {
    return null;
  }

  const replaced: { rowId: TRowId; row: TRow; index: number }[] = [];

  for (let index = 0; index < next.length; index += 1) {
    const row = next[index] as TRow;

    if (row === previous[index]) {
      continue;
    }

    const rowId = getRowId(row, index);

    if (!sameIdentifier(rowId, previousIds[index] as TRowId)) {
      return null;
    }

    replaced.push({ rowId, row, index });
  }

  return replaced;
}

export function createUpdateView<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  getRowId: (row: TRow, index: number) => TRowId,
  sizing: ReturnType<typeof createSizing<TRow, TRowId, TColumnId>>,
  cellAlignment?: CellAlignmentStore<TRowId, TColumnId>,
  shouldPruneAlignments?: () => boolean,
) {
  const {
    rowsById,
    columnsById,
    cellSubscriptions,
    cellDataVersions,
    rowHeaderSelectionListeners,
    columnHeaderSelectionListeners,
    ensureActive,
    canEditCellModel,
    sameRange,
    sameResolvedRange,
    resolveRange,
    notify,
    collectRangeMembershipChanges,
    notifyHeaderSelectionChanges,
  } = k;

  function updateView(update: DataViewUpdate<TRow, TColumnId>): DataViewUpdateResult {
    ensureActive();

    if (k.isNotifying) {
      throw new GridError("DG0004", NOTIFYING_VIEW_ERROR);
    }

    const rowsProvided = update.rows !== undefined;
    const columnsProvided = update.columns !== undefined;

    if (
      (!rowsProvided || update.rows === k.rows) &&
      (!columnsProvided || update.columns === k.columns)
    ) {
      return Object.freeze({
        status: "unchanged",
        selection: "preserved",
        editing: "preserved",
        version: k.state.version,
      });
    }

    const nextRowsSource = update.rows ?? k.rows;
    const nextColumnsSource = update.columns ?? k.columns;
    const previousRowIds = k.navigationOrder.rowIds;
    const previousColumnIds = k.navigationOrder.columnIds;

    // Fast path: rows only, same length, same IDs in the same order. Rows whose object identity is
    // unchanged are skipped without calling `getRowId`, so the cost is O(rows identity checks +
    // replaced rows) instead of rebuilding every map.
    const replaced =
      rowsProvided && (!columnsProvided || update.columns === k.columns)
        ? findReplacedRows(nextRowsSource as readonly TRow[], k.rows, previousRowIds, getRowId)
        : null;
    const fast = replaced !== null;

    let nextRowsById: RowLookup<TRowId, TRow>;
    let nextColumnsById: ColumnLookup<TColumnId, TRow>;
    let nextRowIds: readonly TRowId[];
    let nextColumnIds: readonly TColumnId[];
    let nextRowOrderIndex: Map<TRowId, number>;
    let nextColumnOrderIndex: Map<TColumnId, number>;
    let nextRows: readonly TRow[];
    let nextColumns: readonly GridColumn<TRow, TColumnId>[];
    let rowOrderChanged: boolean;
    let columnOrderChanged: boolean;
    let sizingPlan: { commit(): boolean; publish(resizeChanged: boolean): void };
    const changedCells: CellAddress<TRowId, TColumnId>[] = [];
    const permissionChangedCells: CellAddress<TRowId, TColumnId>[] = [];
    const alignmentChangedCells: CellAddress<TRowId, TColumnId>[] = [];

    if (replaced !== null) {
      const replacedById = new Map<TRowId, TRow>();

      for (const entry of replaced) {
        replacedById.set(entry.rowId, entry.row);
      }

      nextRowsById = {
        has: (rowId) => rowsById.has(rowId),
        get: (rowId) => replacedById.get(rowId) ?? rowsById.get(rowId),
      };
      nextColumnsById = columnsById;
      nextRowIds = previousRowIds;
      nextColumnIds = previousColumnIds;
      nextRowOrderIndex = k.rowOrderIndex;
      nextColumnOrderIndex = k.columnOrderIndex;
      nextRows = Object.freeze(nextRowsSource.slice());
      nextColumns = k.columns;
      rowOrderChanged = false;
      columnOrderChanged = false;
      sizingPlan = sizing.planViewUpdate.planRowsReplaced(replaced);

      for (const { rowId, row } of replaced) {
        const previousRow = rowsById.get(rowId) as TRow;

        for (const columnId of nextColumnIds) {
          const column = columnsById.get(columnId) as GridColumn<TRow, TColumnId>;

          if (!valuesEqual(column.getValue(previousRow), column.getValue(row))) {
            changedCells.push(createCellAddress(rowId, columnId));
          }
        }

        // Only observed cells of replaced rows can change editability.
        const observedColumns = cellSubscriptions.get(rowId);

        if (observedColumns) {
          for (const columnId of observedColumns.keys()) {
            if (
              canEditCellModel(rowId, previousRow, columnId) !==
              canEditCellModel(rowId, row, columnId)
            ) {
              permissionChangedCells.push(createCellAddress(rowId, columnId));
            }
          }
        }
      }
    } else {
      const slowRowsById = new Map<TRowId, TRow>();
      nextRowsSource.forEach((row, index) => {
        const rowId = getRowId(row, index);

        if (slowRowsById.has(rowId)) {
          throw new GridError("DG0001", "Duplicate row ID.", { details: { index, rowId } });
        }

        slowRowsById.set(rowId, row);
      });

      const slowColumnsById = new Map<TColumnId, GridColumn<TRow, TColumnId>>();
      nextColumnsSource.forEach((column, index) => {
        if (slowColumnsById.has(column.id)) {
          throw new GridError("DG0002", "Duplicate column ID.", {
            details: { index, columnId: column.id },
          });
        }

        slowColumnsById.set(column.id, column);
      });

      nextRowsById = slowRowsById;
      nextColumnsById = slowColumnsById;
      nextRows =
        rowsProvided && update.rows !== k.rows ? Object.freeze([...nextRowsSource]) : k.rows;
      nextColumns =
        columnsProvided && update.columns !== k.columns
          ? Object.freeze([...nextColumnsSource])
          : k.columns;
      nextRowIds = Object.freeze([...slowRowsById.keys()]);
      nextColumnIds = Object.freeze([...slowColumnsById.keys()]);
      nextRowOrderIndex = createIndexMap(nextRowIds);
      nextColumnOrderIndex = createIndexMap(nextColumnIds);
      rowOrderChanged = !sameIdentifierOrder(previousRowIds, nextRowIds);
      columnOrderChanged = !sameIdentifierOrder(previousColumnIds, nextColumnIds);

      // Keep array/map identity when the order did not change so ID-based consumers skip work.
      if (!rowOrderChanged) {
        nextRowIds = previousRowIds;
        nextRowOrderIndex = k.rowOrderIndex;
      }

      if (!columnOrderChanged) {
        nextColumnIds = previousColumnIds;
        nextColumnOrderIndex = k.columnOrderIndex;
      }

      sizingPlan = sizing.planViewUpdate({
        columns: columnsProvided ? nextColumnsSource : undefined,
        rows: rowsProvided ? nextRowsSource : undefined,
        nextColumnsById: slowColumnsById,
        nextRowsById: slowRowsById,
        nextColumnIds,
        nextRowIds,
      });

      const changedAccessorColumns = new Set<TColumnId>();
      const changedAlignmentColumns = new Set<TColumnId>();

      for (const columnId of nextColumnIds) {
        const previousColumn = columnsById.get(columnId);
        const nextColumn = slowColumnsById.get(columnId) as GridColumn<TRow, TColumnId>;

        if (previousColumn && previousColumn.getValue !== nextColumn.getValue) {
          changedAccessorColumns.add(columnId);
        }

        if (
          previousColumn &&
          (previousColumn.align !== nextColumn.align ||
            previousColumn.verticalAlign !== nextColumn.verticalAlign)
        ) {
          changedAlignmentColumns.add(columnId);
        }
      }

      for (const rowId of nextRowIds) {
        const previousRow = rowsById.get(rowId);

        if (previousRow === undefined) {
          continue;
        }

        const nextRow = slowRowsById.get(rowId) as TRow;
        const rowReplaced = previousRow !== nextRow;

        // An untouched row cannot change a value unless some accessor changed.
        if (!rowReplaced && changedAccessorColumns.size === 0) {
          continue;
        }

        for (const columnId of nextColumnIds) {
          const previousColumn = columnsById.get(columnId);

          if (!previousColumn) {
            continue;
          }

          const accessorChanged = changedAccessorColumns.has(columnId);

          // Same row object and unchanged accessor means the effective value is
          // necessarily unchanged. Metadata-only column changes do not affect values.
          if (!rowReplaced && !accessorChanged) {
            continue;
          }

          const nextColumn = slowColumnsById.get(columnId) as GridColumn<TRow, TColumnId>;

          if (!valuesEqual(previousColumn.getValue(previousRow), nextColumn.getValue(nextRow))) {
            changedCells.push(createCellAddress(rowId, columnId));
          }
        }
      }

      for (const [rowId, observedColumns] of cellSubscriptions) {
        for (const columnId of observedColumns.keys()) {
          const previousRow = rowsById.get(rowId);
          const previousColumn = columnsById.get(columnId);
          const nextRow = slowRowsById.get(rowId);
          const nextColumn = slowColumnsById.get(columnId);

          if (!previousRow || !previousColumn || !nextRow || !nextColumn) {
            continue;
          }

          const wasEditable = canEditCellModel(rowId, previousRow, columnId);
          const isEditable = canEditCellModel(rowId, nextRow, columnId);

          if (wasEditable !== isEditable) {
            permissionChangedCells.push(createCellAddress(rowId, columnId));
          }

          if (changedAlignmentColumns.has(columnId)) {
            alignmentChangedCells.push(createCellAddress(rowId, columnId));
          }
        }
      }
    }

    const previousActiveCell = k.state.activeCell;
    const previousSelectedCell = k.state.selectedCell;
    const previousEditing = k.state.editing;
    const previousRange = k.state.range;
    const previousRangeResolved = k.cachedRange;
    const previousRowOrderIndex = k.rowOrderIndex;
    const previousColumnOrderIndex = k.columnOrderIndex;

    const clampCell = (
      cell: CellAddress<TRowId, TColumnId> | null,
    ): CellAddress<TRowId, TColumnId> | null => {
      if (cell === null) {
        return null;
      }

      if (nextRowsById.has(cell.rowId) && nextColumnsById.has(cell.columnId)) {
        return cell;
      }

      if (nextRowIds.length === 0 || nextColumnIds.length === 0) {
        return null;
      }

      const previousRowIndex = k.rowOrderIndex.get(cell.rowId);
      const previousColumnIndex = k.columnOrderIndex.get(cell.columnId);
      const rowIndex =
        previousRowIndex === undefined
          ? 0
          : Math.min(Math.max(previousRowIndex, 0), nextRowIds.length - 1);
      const columnIndex =
        previousColumnIndex === undefined
          ? 0
          : Math.min(Math.max(previousColumnIndex, 0), nextColumnIds.length - 1);

      return createCellAddress(
        nextRowIds[rowIndex] as TRowId,
        nextColumnIds[columnIndex] as TColumnId,
      );
    };

    const nextActiveCell = clampCell(previousActiveCell);
    let nextSelectedCell = clampCell(previousSelectedCell);
    const activeChanged = !cellAddressesEqual(previousActiveCell, nextActiveCell);
    const selectedChanged = !cellAddressesEqual(previousSelectedCell, nextSelectedCell);
    let selectionChanged = activeChanged || selectedChanged;

    if ((activeChanged || selectedChanged) && nextActiveCell && nextSelectedCell) {
      nextSelectedCell = nextActiveCell;
    }

    let nextRange = previousRange;

    if (nextRange) {
      const anchorValid =
        nextRowsById.has(nextRange.anchor.rowId) && nextColumnsById.has(nextRange.anchor.columnId);
      const focusValid =
        nextRowsById.has(nextRange.focus.rowId) && nextColumnsById.has(nextRange.focus.columnId);

      if (!anchorValid || !focusValid || nextActiveCell === null) {
        nextRange = null;
        selectionChanged = true;
      }
    }

    let nextEditing = previousEditing;
    let editingStatus: DataViewEditingStatus = "preserved";

    if (previousEditing) {
      const cell = previousEditing.cell;
      const nextRow = nextRowsById.get(cell.rowId);
      const nextColumn = nextColumnsById.get(cell.columnId);
      let cancelEditing = nextRow === undefined || nextColumn === undefined;

      if (!cancelEditing) {
        const previousRow = rowsById.get(cell.rowId);
        const previousColumn = columnsById.get(cell.columnId);
        const modelChanged = previousRow !== nextRow || previousColumn !== nextColumn;

        // An in-flight async phase captured row/column references. Replacing
        // either object would make its eventual commit target a stale model, so
        // invalidate the session instead. Idle drafts survive model replacement.
        if (modelChanged && previousEditing.status !== "editing") {
          cancelEditing = true;
        }

        if (!canEditCellModel(cell.rowId, nextRow as TRow, cell.columnId)) {
          cancelEditing = true;
        }
      }

      if (cancelEditing) {
        nextEditing = null;
        editingStatus = "cancelled";
      }
    }

    const hadSelection =
      previousActiveCell !== null || previousSelectedCell !== null || previousRange !== null;
    let selectionStatus: DataViewSelectionStatus = "preserved";

    if (
      hadSelection &&
      nextActiveCell === null &&
      nextSelectedCell === null &&
      nextRange === null
    ) {
      selectionStatus = "cleared";
    } else if (selectionChanged) {
      selectionStatus = "clamped";
    }

    const nextVersion = k.state.version + 1;

    if (replaced !== null) {
      for (const { rowId, row } of replaced) {
        rowsById.set(rowId, row);
      }

      k.rows = nextRows;
    } else {
      rowsById.clear();
      (nextRowsById as Map<TRowId, TRow>).forEach((row, rowId) => {
        rowsById.set(rowId, row);
      });
      columnsById.clear();
      (nextColumnsById as Map<TColumnId, GridColumn<TRow, TColumnId>>).forEach(
        (column, columnId) => {
          columnsById.set(columnId, column);
        },
      );
      k.rows = nextRows;
      k.columns = nextColumns;
      k.rowOrderIndex = nextRowOrderIndex;
      k.columnOrderIndex = nextColumnOrderIndex;
      k.navigationOrder = createNavigationOrder(
        nextRowIds,
        nextColumnIds,
        nextRowOrderIndex,
        nextColumnOrderIndex,
      );
    }
    const resizeChanged = sizingPlan.commit();

    const nextRangeResolved = resolveRange(nextRange);
    const rangeChanged =
      !sameRange(previousRange, nextRange) ||
      !sameResolvedRange(previousRangeResolved, nextRangeResolved);
    const selectionStateChanged =
      activeChanged || selectedChanged || !sameRange(previousRange, nextRange);

    k.state = Object.freeze({
      rows: nextRows,
      columns: nextColumns,
      activeCell: nextActiveCell,
      selectedCell: nextSelectedCell,
      range: nextRange,
      editing: nextEditing,
      version: nextVersion,
      dataVersion: k.state.dataVersion + 1,
    });

    if (selectionStateChanged) {
      k.selectionState = Object.freeze({
        activeCell: nextActiveCell,
        selectedCell: nextSelectedCell,
        range: nextRange,
      });
    }

    k.cachedRange = nextRangeResolved;

    for (const cell of changedCells) {
      let columnVersions = cellDataVersions.get(cell.rowId);

      if (!columnVersions) {
        columnVersions = new Map();
        cellDataVersions.set(cell.rowId, columnVersions);
      }

      columnVersions.set(cell.columnId, nextVersion);
    }

    for (const rowId of fast ? [] : previousRowIds) {
      if (nextRowsById.has(rowId)) {
        continue;
      }

      cellDataVersions.delete(rowId);
      const rowSubscriptions = cellSubscriptions.get(rowId);
      if (rowSubscriptions) {
        k.observedCellCount = Math.max(0, k.observedCellCount - rowSubscriptions.size);
        cellSubscriptions.delete(rowId);
      }
      rowHeaderSelectionListeners.delete(rowId);
    }

    if (!fast) {
      for (const columnId of previousColumnIds) {
        if (nextColumnsById.has(columnId)) {
          continue;
        }

        columnHeaderSelectionListeners.delete(columnId);

        for (const rowId of nextRowIds) {
          cellDataVersions.get(rowId)?.delete(columnId);
          if (cellSubscriptions.get(rowId)?.delete(columnId)) {
            k.observedCellCount = Math.max(0, k.observedCellCount - 1);
          }
        }
      }

      if (shouldPruneAlignments === undefined || shouldPruneAlignments()) {
        cellAlignment?.prune(nextRowsById, nextColumnsById);
      }

      for (const rowId of nextRowIds) {
        const columnVersions = cellDataVersions.get(rowId);
        const subscriptions = cellSubscriptions.get(rowId);

        if (columnVersions?.size === 0) {
          cellDataVersions.delete(rowId);
        }

        if (subscriptions?.size === 0) {
          cellSubscriptions.delete(rowId);
        }
      }
    }

    const affectedCells: Array<CellAddress<TRowId, TColumnId> | null> = [];

    if (activeChanged) {
      affectedCells.push(previousActiveCell, nextActiveCell);
    }

    if (selectedChanged) {
      affectedCells.push(previousSelectedCell, nextSelectedCell);
    }

    if (previousEditing !== nextEditing) {
      affectedCells.push(previousEditing?.cell ?? null, nextEditing?.cell ?? null);
    }

    if (rangeChanged || rowOrderChanged || columnOrderChanged) {
      for (const cell of collectRangeMembershipChanges(
        previousRangeResolved,
        nextRangeResolved,
        previousRowOrderIndex,
        previousColumnOrderIndex,
      )) {
        affectedCells.push(cell);
      }
    }

    for (const cell of changedCells) {
      affectedCells.push(cell);
    }

    for (const cell of permissionChangedCells) {
      affectedCells.push(cell);
    }

    for (const cell of alignmentChangedCells) {
      affectedCells.push(cell);
    }

    notify(affectedCells, rangeChanged);

    if (rowOrderChanged || columnOrderChanged || rangeChanged) {
      notifyHeaderSelectionChanges(
        previousRangeResolved,
        nextRangeResolved,
        rowOrderChanged,
        columnOrderChanged,
      );
    }

    sizingPlan.publish(resizeChanged);

    return Object.freeze({
      status: "updated",
      selection: selectionStatus,
      editing: editingStatus,
      version: nextVersion,
    });
  }

  return updateView;
}
