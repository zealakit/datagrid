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
    rowConstraintFor,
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
    // Without `rowSizing` every row shares the default limits, so a pure reorder/replace keeps the
    // existing constraints and rebuilding the 100k-entry map would be wasted work.
    const constraintsReusable =
      input.rows !== undefined &&
      !z.rowSizing &&
      input.nextRowIds.length === z.rowConstraints.size &&
      input.nextRowIds.every((rowId) => z.rowConstraints.has(rowId));
    const nextRowConstraints =
      input.rows && !constraintsReusable
        ? buildRowConstraints(input.rows, input.nextRowIds)
        : z.rowConstraints;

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

    // Same constraints object: only rows with an explicit height can have changed.
    for (const rowId of nextRowConstraints === z.rowConstraints ? rowHeights.keys() : nextRowIds) {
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

  /**
   * Fast path for a rows-only update where IDs and order are unchanged and only `replaced` row
   * objects differ: validates and applies constraints for those rows alone (O(replaced)).
   */
  function planRowsReplaced(
    replaced: readonly { readonly rowId: TRowId; readonly row: TRow; readonly index: number }[],
  ) {
    const nextConstraints = new Map<TRowId, { minHeight: number; maxHeight: number }>();
    const nextHeights = new Map<TRowId, number>();
    const changedRowIds = new Set<TRowId>();

    // Without `rowSizing`, every row shares the default limits, so replacement cannot change them.
    if (z.rowSizing) {
      for (const { rowId, row, index } of replaced) {
        const constraint = rowConstraintFor(row, index, rowId);
        const previous = z.rowConstraints.get(rowId);
        const height = rowHeights.get(rowId);
        const nextHeight =
          height === undefined
            ? undefined
            : clampSize(height, constraint.minHeight, constraint.maxHeight);

        nextConstraints.set(rowId, constraint);

        if (nextHeight !== undefined) {
          nextHeights.set(rowId, nextHeight);
        }

        if (
          !previous ||
          previous.minHeight !== constraint.minHeight ||
          previous.maxHeight !== constraint.maxHeight ||
          nextHeight !== height
        ) {
          changedRowIds.add(rowId);
        }
      }
    }

    let heightsChanged = false;

    for (const [rowId, height] of nextHeights) {
      if (rowHeights.get(rowId) !== height) {
        heightsChanged = true;
      }
    }

    function commit(): boolean {
      nextConstraints.forEach((constraint, rowId) => {
        z.rowConstraints.set(rowId, constraint);
      });
      nextHeights.forEach((height, rowId) => {
        rowHeights.set(rowId, height);
      });

      if (z.resizeSession?.axis === "row" && changedRowIds.has(z.resizeSession.rowId)) {
        z.resizeSession = null;

        return true;
      }

      return false;
    }

    function publish(resizeChanged: boolean): void {
      if (changedRowIds.size === 0 && !heightsChanged && !resizeChanged) {
        return;
      }

      publishSizingView(new Set(), changedRowIds, heightsChanged, resizeChanged);

      if (heightsChanged) {
        notifyRowHeights();
      }
    }

    return { commit, publish };
  }

  return Object.assign(planViewUpdate, { planRowsReplaced });
}
