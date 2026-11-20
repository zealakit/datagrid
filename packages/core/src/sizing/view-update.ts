import { clampSize } from "./constraints.js";
import type { GridColumn } from "../view/index.js";
import type { SizingContext } from "./context.js";

/**
 * Phase 1 of a view update. Validates constraints (throws before any state changes) and
 * computes which sizes change. `commit` applies them; `publish` notifies after the store has
 * published its own transaction.
 */
export function createSizingViewUpdate<TRow, TRowId, TColumnId>(
  z: SizingContext<TRow, TRowId, TColumnId>,
) {
  const {
    columnWidths,
    rowHeights,
    columnSizeListeners,
    rowSizeListeners,
    buildColumnConstraints,
    buildRowConstraints,
    publishSizingView,
    notifyColumnWidths,
    notifyRowHeights,
  } = z;

  type SizingViewInput = {
    /** Present only when the column model is being replaced. */
    readonly columns: readonly GridColumn<TRow, TColumnId>[] | undefined;
    /** Present only when the row model is being replaced. */
    readonly rows: readonly TRow[] | undefined;
    readonly nextColumnsById: ReadonlyMap<TColumnId, unknown>;
    readonly nextRowsById: ReadonlyMap<TRowId, unknown>;
    readonly nextColumnIds: readonly TColumnId[];
    readonly nextRowIds: readonly TRowId[];
  };

  /**
   * Phase 1 of a view update. Validates constraints (throws before any state changes) and
   * computes which sizes change. `commit` applies them; `publish` notifies after the store has
   * published its own transaction.
   */
  function planViewUpdate(input: SizingViewInput) {
    const { nextColumnsById, nextRowsById, nextColumnIds, nextRowIds } = input;
    // Omitted dimensions keep their existing constraints.
    const nextColumnConstraints = input.columns
      ? buildColumnConstraints(input.columns)
      : z.columnConstraints;
    const nextRowConstraints = input.rows ? buildRowConstraints(input.rows) : z.rowConstraints;

    const nextColumnWidths = new Map<TColumnId, number>();
    let widthsChanged = false;

    for (const [columnId, width] of columnWidths) {
      if (!nextColumnsById.has(columnId)) {
        widthsChanged = true;
        continue;
      }

      const constraints = nextColumnConstraints.get(columnId);
      const nextWidth = constraints
        ? clampSize(width, constraints.minWidth, constraints.maxWidth)
        : width;

      if (nextWidth !== width) {
        widthsChanged = true;
      }

      nextColumnWidths.set(columnId, nextWidth);
    }

    const nextRowHeights = new Map<TRowId, number>();
    let heightsChanged = false;

    for (const [rowId, height] of rowHeights) {
      if (!nextRowsById.has(rowId)) {
        heightsChanged = true;
        continue;
      }

      const constraints = nextRowConstraints.get(rowId);
      const nextHeight = constraints
        ? clampSize(height, constraints.minHeight, constraints.maxHeight)
        : height;

      if (nextHeight !== height) {
        heightsChanged = true;
      }

      nextRowHeights.set(rowId, nextHeight);
    }

    const changedColumnIds = new Set<TColumnId>();

    for (const columnId of nextColumnIds) {
      const previousConstraints = z.columnConstraints.get(columnId);
      const nextConstraints = nextColumnConstraints.get(columnId);

      if (!nextConstraints) {
        continue;
      }

      if (
        !previousConstraints ||
        previousConstraints.minWidth !== nextConstraints.minWidth ||
        previousConstraints.maxWidth !== nextConstraints.maxWidth ||
        columnWidths.get(columnId) !== nextColumnWidths.get(columnId)
      ) {
        changedColumnIds.add(columnId);
      }
    }

    const changedRowIds = new Set<TRowId>();

    for (const rowId of nextRowIds) {
      const previousConstraints = z.rowConstraints.get(rowId);
      const nextConstraints = nextRowConstraints.get(rowId);

      if (!nextConstraints) {
        continue;
      }

      if (
        !previousConstraints ||
        previousConstraints.minHeight !== nextConstraints.minHeight ||
        previousConstraints.maxHeight !== nextConstraints.maxHeight ||
        rowHeights.get(rowId) !== nextRowHeights.get(rowId)
      ) {
        changedRowIds.add(rowId);
      }
    }

    function commit(): boolean {
      z.columnConstraints = nextColumnConstraints;
      z.rowConstraints = nextRowConstraints;
      columnWidths.clear();
      nextColumnWidths.forEach((width, columnId) => {
        columnWidths.set(columnId, width);
      });
      rowHeights.clear();
      nextRowHeights.forEach((height, rowId) => {
        rowHeights.set(rowId, height);
      });

      let resizeChanged = false;

      if (z.resizeSession) {
        const targetValid =
          z.resizeSession.axis === "column"
            ? nextColumnsById.has(z.resizeSession.columnId)
            : nextRowsById.has(z.resizeSession.rowId);
        const targetConstraintsChanged =
          z.resizeSession.axis === "column"
            ? changedColumnIds.has(z.resizeSession.columnId)
            : changedRowIds.has(z.resizeSession.rowId);

        if (!targetValid || targetConstraintsChanged) {
          z.resizeSession = null;
          resizeChanged = true;
        }
      }

      for (const rowId of rowSizeListeners.keys()) {
        if (!nextRowsById.has(rowId)) {
          rowSizeListeners.delete(rowId);
        }
      }

      for (const columnId of columnSizeListeners.keys()) {
        if (!nextColumnsById.has(columnId)) {
          columnSizeListeners.delete(columnId);
        }
      }

      return resizeChanged;
    }

    function publish(resizeChanged: boolean): void {
      publishSizingView(
        changedColumnIds,
        changedRowIds,
        widthsChanged || heightsChanged,
        resizeChanged,
      );

      if (widthsChanged) {
        notifyColumnWidths();
      }

      if (heightsChanged) {
        notifyRowHeights();
      }
    }

    return { changedColumnIds, changedRowIds, commit, publish };
  }

  return planViewUpdate;
}
