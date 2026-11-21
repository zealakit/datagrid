import {
  DEFAULT_COLUMN_WIDTH,
  DEFAULT_ROW_HEIGHT,
  MAX_COLUMN_WIDTH,
  MAX_ROW_HEIGHT,
  MIN_COLUMN_WIDTH,
  MIN_ROW_HEIGHT,
  clampSize,
  isFiniteSize,
  validateConstraintRange,
  validatePositiveSize,
} from "./constraints.js";
import type { GridColumn } from "../view/index.js";
import type {
  ColumnSize,
  GridResizeSession,
  GridSizingOptions,
  GridSizingState,
  RowSize,
  SizingChangeHandler,
} from "./types.js";
import type { StoreKernel } from "../store/index.js";
import { GridRangeError } from "../foundation/index.js";

export type SizingContext<TRow, TRowId, TColumnId> = {
  readonly rowSizing: GridSizingOptions<TRow, TRowId, TColumnId>["rowSizing"];
  readonly defaultColumnWidth: number;
  readonly defaultRowHeight: number;
  readonly minimumColumnWidth: number;
  readonly maximumColumnWidth: number;
  readonly minimumRowHeight: number;
  readonly maximumRowHeight: number;
  readonly onColumnWidthsChange: SizingChangeHandler<TColumnId> | undefined;
  readonly onRowHeightsChange: SizingChangeHandler<TRowId> | undefined;
  readonly columnWidths: Map<TColumnId, number>;
  readonly rowHeights: Map<TRowId, number>;
  readonly sizingListeners: Set<() => void>;
  readonly columnSizeListeners: Map<TColumnId, Set<() => void>>;
  readonly rowSizeListeners: Map<TRowId, Set<() => void>>;
  columnConstraints: Map<TColumnId, { minWidth: number; maxWidth: number }>;
  rowConstraints: Map<TRowId, { minHeight: number; maxHeight: number }>;
  resizeSession: GridResizeSession<TRowId, TColumnId> | null;
  sizingState: GridSizingState<TRowId, TColumnId>;
  sizingVersion: number;
  resizeSequence: number;
  /** Width the adapter measured for the grid body; `null` until supplied (no flex layout). */
  containerWidth: number | null;
  /** Resolved widths of flex columns for the current container width and columns. */
  getFlexWidths(): ReadonlyMap<TColumnId, number>;
  buildColumnConstraints(
    sourceColumns: readonly GridColumn<TRow, TColumnId>[],
  ): Map<TColumnId, { minWidth: number; maxWidth: number }>;
  buildRowConstraints(
    sourceRows: readonly TRow[],
    ids?: readonly TRowId[],
  ): Map<TRowId, { minHeight: number; maxHeight: number }>;
  /** Validated constraints for one row (throws on invalid limits). */
  rowConstraintFor(
    row: TRow,
    index: number,
    rowId: TRowId,
  ): { minHeight: number; maxHeight: number };
  createSizingState(): GridSizingState<TRowId, TColumnId>;
  refreshSizing(columnId?: TColumnId, rowId?: TRowId, mapsChanged?: boolean): void;
  publishSizingView(
    changedColumnIds: ReadonlySet<TColumnId>,
    changedRowIds: ReadonlySet<TRowId>,
    mapsChanged: boolean,
    resizeChanged: boolean,
  ): void;
  getColumnConstraints(columnId: TColumnId): { minWidth: number; maxWidth: number } | null;
  getRowConstraints(rowId: TRowId): { minHeight: number; maxHeight: number } | null;
  getColumnSize(columnId: TColumnId): ColumnSize | null;
  getRowSize(rowId: TRowId): RowSize | null;
  notifyColumnWidths(): void;
  notifyRowHeights(): void;
};

/** Resolves and validates sizing options and owns the state shared by the sizing modules. */
export function createSizingContext<TRow, TRowId, TColumnId>(
  k: StoreKernel<TRow, TRowId, TColumnId>,
  sizingOptions: GridSizingOptions<TRow, TRowId, TColumnId> | undefined,
  getRowId: (row: TRow, index: number) => TRowId,
): SizingContext<TRow, TRowId, TColumnId> {
  const { rowsById, columnsById } = k;

  const rowSizing = sizingOptions?.rowSizing;
  const defaultColumnWidth = validatePositiveSize(
    sizingOptions?.defaultColumnWidth,
    DEFAULT_COLUMN_WIDTH,
    "defaultColumnWidth",
  );
  const defaultRowHeight = validatePositiveSize(
    sizingOptions?.defaultRowHeight,
    DEFAULT_ROW_HEIGHT,
    "defaultRowHeight",
  );
  const minimumColumnWidth = validatePositiveSize(
    sizingOptions?.minimumColumnWidth,
    MIN_COLUMN_WIDTH,
    "minimumColumnWidth",
  );
  const maximumColumnWidth = validatePositiveSize(
    sizingOptions?.maximumColumnWidth,
    MAX_COLUMN_WIDTH,
    "maximumColumnWidth",
  );
  const minimumRowHeight = validatePositiveSize(
    sizingOptions?.minimumRowHeight,
    MIN_ROW_HEIGHT,
    "minimumRowHeight",
  );
  const maximumRowHeight = validatePositiveSize(
    sizingOptions?.maximumRowHeight,
    MAX_ROW_HEIGHT,
    "maximumRowHeight",
  );

  validateConstraintRange(minimumColumnWidth, maximumColumnWidth, "Column width");
  validateConstraintRange(minimumRowHeight, maximumRowHeight, "Row height");

  if (defaultColumnWidth < minimumColumnWidth || defaultColumnWidth > maximumColumnWidth) {
    throw new GridRangeError(
      "DG0008",
      "defaultColumnWidth must be within the configured column width range.",
    );
  }

  if (defaultRowHeight < minimumRowHeight || defaultRowHeight > maximumRowHeight) {
    throw new GridRangeError(
      "DG0008",
      "defaultRowHeight must be within the configured row height range.",
    );
  }

  const columnWidths = new Map<TColumnId, number>();
  const rowHeights = new Map<TRowId, number>();
  const sizingListeners = new Set<() => void>();
  const columnSizeListeners = new Map<TColumnId, Set<() => void>>();
  const rowSizeListeners = new Map<TRowId, Set<() => void>>();
  const onColumnWidthsChange = sizingOptions?.onColumnWidthsChange;
  const onRowHeightsChange = sizingOptions?.onRowHeightsChange;

  // Shared by every sizing module. Fields below that change over time are read as `z.field`.
  const z = {
    rowSizing,
    defaultColumnWidth,
    defaultRowHeight,
    minimumColumnWidth,
    maximumColumnWidth,
    minimumRowHeight,
    maximumRowHeight,
    onColumnWidthsChange,
    onRowHeightsChange,
    columnWidths,
    rowHeights,
    sizingListeners,
    columnSizeListeners,
    rowSizeListeners,
    columnConstraints: new Map(),
    rowConstraints: new Map(),
    resizeSession: null,
    sizingVersion: 0,
    containerWidth: null,
    resizeSequence: 0,
  } as unknown as SizingContext<TRow, TRowId, TColumnId>;

  function buildColumnConstraints(
    sourceColumns: readonly GridColumn<TRow, TColumnId>[],
  ): Map<TColumnId, { minWidth: number; maxWidth: number }> {
    const constraints = new Map<TColumnId, { minWidth: number; maxWidth: number }>();

    sourceColumns.forEach((column) => {
      const minWidth = validatePositiveSize(column.minWidth, minimumColumnWidth, "column.minWidth");
      const maxWidth = validatePositiveSize(column.maxWidth, maximumColumnWidth, "column.maxWidth");
      validateConstraintRange(minWidth, maxWidth, `Column ${String(column.id)}`);
      constraints.set(column.id, { minWidth, maxWidth });
    });

    return constraints;
  }

  function rowConstraintFor(
    row: TRow,
    index: number,
    rowId: TRowId,
  ): { minHeight: number; maxHeight: number } {
    // Synthetic rows (group headers) are not application rows: they use the default limits.
    const rowLimits = k.isSyntheticRow(row) ? undefined : rowSizing?.(row, index);
    const minHeight = validatePositiveSize(rowLimits?.minHeight, minimumRowHeight, "row.minHeight");
    const maxHeight = validatePositiveSize(rowLimits?.maxHeight, maximumRowHeight, "row.maxHeight");

    validateConstraintRange(minHeight, maxHeight, `Row ${String(rowId)}`);

    return { minHeight, maxHeight };
  }

  /** `ids` lets callers that already resolved row IDs skip a second `getRowId` pass. */
  function buildRowConstraints(
    sourceRows: readonly TRow[],
    ids?: readonly TRowId[],
  ): Map<TRowId, { minHeight: number; maxHeight: number }> {
    const constraints = new Map<TRowId, { minHeight: number; maxHeight: number }>();

    sourceRows.forEach((row, index) => {
      const rowId = ids ? (ids[index] as TRowId) : getRowId(row, index);

      constraints.set(rowId, rowConstraintFor(row, index, rowId));
    });

    return constraints;
  }

  function createSizingState(): GridSizingState<TRowId, TColumnId> {
    return Object.freeze({
      defaultColumnWidth,
      defaultRowHeight,
      columnWidths: new Map(columnWidths),
      rowHeights: new Map(rowHeights),
      resize: z.resizeSession,
      version: z.sizingVersion,
    });
  }

  function refreshSizing(columnId?: TColumnId, rowId?: TRowId, mapsChanged = false): void {
    z.sizingVersion += 1;
    z.sizingState = Object.freeze({
      defaultColumnWidth,
      defaultRowHeight,
      columnWidths: mapsChanged ? new Map(columnWidths) : z.sizingState.columnWidths,
      rowHeights: mapsChanged ? new Map(rowHeights) : z.sizingState.rowHeights,
      resize: z.resizeSession,
      version: z.sizingVersion,
    });

    const sizingSnapshot = [...sizingListeners];
    const columnSnapshot =
      columnId !== undefined ? [...(columnSizeListeners.get(columnId) ?? [])] : [];
    const rowSnapshot = rowId !== undefined ? [...(rowSizeListeners.get(rowId) ?? [])] : [];

    for (const listener of sizingSnapshot) {
      if (k.disposed) {
        break;
      }

      k.listenerGuard.run("sizing", listener);
    }

    if (!k.disposed) {
      for (const listener of columnSnapshot) {
        if (k.disposed) {
          break;
        }

        k.listenerGuard.run("sizing", listener);
      }
    }

    if (!k.disposed) {
      for (const listener of rowSnapshot) {
        if (k.disposed) {
          break;
        }

        k.listenerGuard.run("sizing", listener);
      }
    }

    k.listenerGuard.settle();
  }

  function publishSizingView(
    changedColumnIds: ReadonlySet<TColumnId>,
    changedRowIds: ReadonlySet<TRowId>,
    mapsChanged: boolean,
    resizeChanged: boolean,
  ): void {
    if (!mapsChanged && !resizeChanged && changedColumnIds.size === 0 && changedRowIds.size === 0) {
      return;
    }

    z.sizingVersion += 1;
    z.sizingState = Object.freeze({
      defaultColumnWidth,
      defaultRowHeight,
      columnWidths: mapsChanged ? new Map(columnWidths) : z.sizingState.columnWidths,
      rowHeights: mapsChanged ? new Map(rowHeights) : z.sizingState.rowHeights,
      resize: z.resizeSession,
      version: z.sizingVersion,
    });

    const sizingSnapshot = [...sizingListeners];
    const columnSnapshots = [...changedColumnIds].map(
      (columnId) => [...(columnSizeListeners.get(columnId) ?? [])] as const,
    );
    const rowSnapshots = [...changedRowIds].map(
      (rowId) => [...(rowSizeListeners.get(rowId) ?? [])] as const,
    );

    for (const listener of sizingSnapshot) {
      if (k.disposed) {
        break;
      }

      k.listenerGuard.run("sizing", listener);
    }

    if (!k.disposed) {
      for (const listeners of columnSnapshots) {
        for (const listener of listeners) {
          if (k.disposed) {
            break;
          }

          k.listenerGuard.run("sizing", listener);
        }
      }
    }

    if (!k.disposed) {
      for (const listeners of rowSnapshots) {
        for (const listener of listeners) {
          if (k.disposed) {
            break;
          }

          k.listenerGuard.run("sizing", listener);
        }
      }
    }

    k.listenerGuard.settle();
  }

  function getColumnConstraints(
    columnId: TColumnId,
  ): { minWidth: number; maxWidth: number } | null {
    return z.columnConstraints.get(columnId) ?? null;
  }

  function getRowConstraints(rowId: TRowId): { minHeight: number; maxHeight: number } | null {
    return z.rowConstraints.get(rowId) ?? null;
  }

  let flexCache: {
    readonly columns: unknown;
    readonly width: number | null;
    readonly widths: ReadonlyMap<TColumnId, number>;
    readonly explicit: number;
    readonly version: number;
  } | null = null;

  /**
   * Resolves `flex` columns: fixed columns (explicit width, or no `flex`) take their width first,
   * the rest of the container is shared by flex weight, and min/max limits redistribute the
   * difference. A column with an explicit width (set or resized by the user) is fixed.
   */
  function getFlexWidths(): ReadonlyMap<TColumnId, number> {
    if (
      flexCache &&
      flexCache.columns === k.columns &&
      flexCache.width === z.containerWidth &&
      flexCache.explicit === columnWidths.size &&
      flexCache.version === z.sizingVersion
    ) {
      return flexCache.widths;
    }

    const widths = new Map<TColumnId, number>();

    if (z.containerWidth !== null) {
      const flexColumns: Array<{ id: TColumnId; flex: number; min: number; max: number }> = [];
      let remaining = z.containerWidth;

      for (const column of k.columns) {
        const constraints = z.columnConstraints.get(column.id);

        if (!constraints) {
          continue;
        }

        const explicit = columnWidths.get(column.id);

        if (explicit === undefined && typeof column.flex === "number" && column.flex > 0) {
          flexColumns.push({
            id: column.id,
            flex: column.flex,
            min: constraints.minWidth,
            max: constraints.maxWidth,
          });
        } else {
          remaining -=
            explicit ?? clampSize(defaultColumnWidth, constraints.minWidth, constraints.maxWidth);
        }
      }

      let pool = flexColumns;

      // Clamp violators, remove them from the pool, and share what is left again.
      for (let pass = 0; pass <= flexColumns.length && pool.length > 0; pass += 1) {
        const totalFlex = pool.reduce((sum, entry) => sum + entry.flex, 0);
        const share = Math.max(remaining, 0) / totalFlex;
        const violators = pool.filter((entry) => {
          const width = share * entry.flex;

          return width < entry.min || width > entry.max;
        });

        if (violators.length === 0) {
          for (const entry of pool) {
            widths.set(entry.id, share * entry.flex);
          }

          pool = [];
          break;
        }

        for (const entry of violators) {
          const width = share * entry.flex < entry.min ? entry.min : entry.max;

          widths.set(entry.id, width);
          remaining -= width;
        }

        pool = pool.filter((entry) => !violators.includes(entry));
      }
    }

    flexCache = {
      columns: k.columns,
      width: z.containerWidth,
      widths,
      explicit: columnWidths.size,
      version: z.sizingVersion,
    };

    return widths;
  }

  function getColumnSize(columnId: TColumnId): ColumnSize | null {
    const constraints = getColumnConstraints(columnId);

    if (!constraints) {
      return null;
    }

    if (z.resizeSession?.axis === "column" && z.resizeSession.columnId === columnId) {
      return {
        width: z.resizeSession.size,
        minWidth: z.resizeSession.minSize,
        maxWidth: z.resizeSession.maxSize,
      };
    }

    const width =
      columnWidths.get(columnId) ??
      (z.containerWidth !== null ? getFlexWidths().get(columnId) : undefined) ??
      clampSize(defaultColumnWidth, constraints.minWidth, constraints.maxWidth);

    return {
      width,
      minWidth: constraints.minWidth,
      maxWidth: constraints.maxWidth,
    };
  }

  function getRowSize(rowId: TRowId): RowSize | null {
    const constraints = getRowConstraints(rowId);

    if (!constraints) {
      return null;
    }

    if (z.resizeSession?.axis === "row" && z.resizeSession.rowId === rowId) {
      return {
        height: z.resizeSession.size,
        minHeight: z.resizeSession.minSize,
        maxHeight: z.resizeSession.maxSize,
      };
    }

    const height =
      rowHeights.get(rowId) ??
      clampSize(defaultRowHeight, constraints.minHeight, constraints.maxHeight);

    return {
      height,
      minHeight: constraints.minHeight,
      maxHeight: constraints.maxHeight,
    };
  }

  function notifyColumnWidths(): void {
    onColumnWidthsChange?.(new Map(columnWidths));
  }

  function notifyRowHeights(): void {
    onRowHeightsChange?.(new Map(rowHeights));
  }

  Object.assign(z, {
    buildColumnConstraints,
    buildRowConstraints,
    rowConstraintFor,
    createSizingState,
    refreshSizing,
    publishSizingView,
    getColumnConstraints,
    getRowConstraints,
    getColumnSize,
    getFlexWidths,
    getRowSize,
    notifyColumnWidths,
    notifyRowHeights,
  });

  z.columnConstraints = buildColumnConstraints(k.columns);
  z.rowConstraints = buildRowConstraints(k.rows);

  sizingOptions?.columnWidths?.forEach((width, columnId) => {
    if (!columnsById.has(columnId)) {
      return;
    }

    if (!isFiniteSize(width) || width <= 0) {
      throw new GridRangeError("DG0008", "Column width must be a finite positive number.", {
        details: { columnId },
      });
    }

    const constraints = z.columnConstraints.get(columnId);
    columnWidths.set(
      columnId,
      constraints ? clampSize(width, constraints.minWidth, constraints.maxWidth) : width,
    );
  });

  sizingOptions?.rowHeights?.forEach((height, rowId) => {
    if (!rowsById.has(rowId)) {
      return;
    }

    if (!isFiniteSize(height) || height <= 0) {
      throw new GridRangeError("DG0008", "Row height must be a finite positive number.", {
        details: { rowId },
      });
    }

    const constraints = z.rowConstraints.get(rowId);
    rowHeights.set(
      rowId,
      constraints ? clampSize(height, constraints.minHeight, constraints.maxHeight) : height,
    );
  });

  z.sizingState = createSizingState();

  return z;
}
