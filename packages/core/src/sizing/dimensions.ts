import { clampSize, isFiniteSize } from "./constraints.js";
import type { ResetDimensionResult, SetColumnWidthResult, SetRowHeightResult } from "./types.js";
import type { StoreKernel } from "../store/index.js";
import type { SizingContext } from "./context.js";

/** Reads and writes explicit column widths and row heights. */
export function createDimensions<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  z: SizingContext<TRow, TRowId, TColumnId>,
) {
  const { ensureActive } = k;
  const {
    defaultColumnWidth,
    defaultRowHeight,
    columnWidths,
    rowHeights,
    refreshSizing,
    getColumnSize,
    getRowSize,
    notifyColumnWidths,
    notifyRowHeights,
  } = z;

  function setColumnWidth(columnId: TColumnId, width: number): SetColumnWidthResult<TColumnId> {
    ensureActive();

    if (!isFiniteSize(width) || width <= 0) {
      return { status: "invalid-size", columnId, size: width };
    }

    const size = getColumnSize(columnId);

    if (!size) {
      return { status: "invalid-column", columnId };
    }

    const nextWidth = clampSize(width, size.minWidth, size.maxWidth);

    if (columnWidths.get(columnId) === nextWidth) {
      return { status: "unchanged", columnId, width: nextWidth };
    }

    columnWidths.set(columnId, nextWidth);
    refreshSizing(columnId, undefined, true);
    notifyColumnWidths();

    return { status: "set", columnId, width: nextWidth };
  }

  function setRowHeight(rowId: TRowId, height: number): SetRowHeightResult<TRowId> {
    ensureActive();

    if (!isFiniteSize(height) || height <= 0) {
      return { status: "invalid-size", rowId, size: height };
    }

    const size = getRowSize(rowId);

    if (!size) {
      return { status: "invalid-row", rowId };
    }

    const nextHeight = clampSize(height, size.minHeight, size.maxHeight);

    if (rowHeights.get(rowId) === nextHeight) {
      return { status: "unchanged", rowId, height: nextHeight };
    }

    rowHeights.set(rowId, nextHeight);
    refreshSizing(undefined, rowId, true);
    notifyRowHeights();

    return { status: "set", rowId, height: nextHeight };
  }

  function resetColumnWidth(columnId: TColumnId): ResetDimensionResult<TColumnId> {
    ensureActive();

    const size = getColumnSize(columnId);

    if (!size) {
      return { status: "invalid-dimension", id: columnId };
    }

    if (!columnWidths.has(columnId)) {
      return { status: "unchanged", id: columnId, size: size.width };
    }

    columnWidths.delete(columnId);
    refreshSizing(columnId, undefined, true);
    notifyColumnWidths();
    const nextSize = getColumnSize(columnId);

    return {
      status: "reset",
      id: columnId,
      size: nextSize?.width ?? defaultColumnWidth,
    };
  }

  /**
   * Supplies the measured width of the grid body so `flex` columns can fill it. Pass `null` to
   * go back to fixed widths. Only columns whose resolved width changed are notified.
   */
  function setContainerWidth(width: number | null): { readonly status: "updated" | "unchanged" } {
    ensureActive();

    const next = width !== null && Number.isFinite(width) && width > 0 ? Math.floor(width) : null;

    if (next === z.containerWidth) {
      return { status: "unchanged" };
    }

    const before = new Map(z.getFlexWidths());

    z.containerWidth = next;

    const after = z.getFlexWidths();
    const changed = new Set<TColumnId>();

    for (const column of k.columns) {
      const was = before.get(column.id);
      const now = after.get(column.id);

      if (was !== now && (was !== undefined || now !== undefined)) {
        changed.add(column.id);
      }
    }

    if (changed.size > 0) {
      z.publishSizingView(changed, new Set(), true, false);
      notifyColumnWidths();
    }

    return { status: "updated" };
  }

  function resetRowHeight(rowId: TRowId): ResetDimensionResult<TRowId> {
    ensureActive();

    const size = getRowSize(rowId);

    if (!size) {
      return { status: "invalid-dimension", id: rowId };
    }

    if (!rowHeights.has(rowId)) {
      return { status: "unchanged", id: rowId, size: size.height };
    }

    rowHeights.delete(rowId);
    refreshSizing(undefined, rowId, true);
    notifyRowHeights();
    const nextSize = getRowSize(rowId);

    return {
      status: "reset",
      id: rowId,
      size: nextSize?.height ?? defaultRowHeight,
    };
  }

  return {
    getSizingState() {
      return z.sizingState;
    },
    getColumnWidth(columnId: TColumnId) {
      return getColumnSize(columnId)?.width ?? null;
    },
    getRowHeight(rowId: TRowId) {
      return getRowSize(rowId)?.height ?? null;
    },
    getColumnSize,
    getRowSize,
    setColumnWidth,
    setRowHeight,
    resetColumnWidth,
    setContainerWidth,
    resetRowHeight,
  };
}
