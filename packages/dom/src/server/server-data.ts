import { createDataSourceController, createPendingWrites } from "@zealakit/datagrid/data-source";
import type { DataSourceController } from "@zealakit/datagrid/data-source";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridCellValue,
  DataGridColumn,
  DataGridOptions,
  DataGridServerApi,
} from "../types/index.js";

type Builder<TRow, TRowId, TColumnId> = (
  options: DataGridOptions<TRow, TRowId, TColumnId>,
  extra: { readonly server: DataGridServerApi<TRowId, TColumnId> },
) => DataGrid<TRow, TRowId, TColumnId>;

type WriteEntry<TRowId, TColumnId> = {
  readonly cell: DataGridCellAddress<TRowId, TColumnId>;
  readonly value: unknown;
};

/**
 * Server-side rows for `createDataGrid({ dataSource })`. A Core block cache owns loading, eviction and
 * stale-response guards; this adapter feeds its row array (loaded rows plus interned placeholder
 * rows) to the one Core store through `updateView`, so there is still a single selection, edit and
 * history model. Placeholders are navigable but never editable and copy as empty. Writes can show an
 * optimistic per-cell overlay; history records a write only after the server confirmed it, because
 * the commit handler's promise (which Core awaits) settles after the server call.
 */
export function createServerDataGrid<TRow, TRowId, TColumnId>(
  options: DataGridOptions<TRow, TRowId, TColumnId>,
  build: Builder<TRow, TRowId, TColumnId>,
): DataGrid<TRow, TRowId, TColumnId> {
  const dataSource = options.dataSource as NonNullable<typeof options.dataSource>;
  const holder: { grid: DataGrid<TRow, TRowId, TColumnId> | null } = { grid: null };
  const rowIdByRow = new WeakMap<object, TRowId>();
  const pending = createPendingWrites<TRowId, TColumnId>();
  const optimistic = options.writes === "optimistic";
  let disposed = false;
  const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
  let lastRows: readonly TRow[] | null = null;
  let scheduled = false;

  const controller: DataSourceController<TRow, TRowId, TColumnId> = createDataSourceController<
    TRow,
    TRowId,
    TColumnId
  >({
    dataSource: dataSource as never,
    getRowId: options.getRowId,
    ...(options.rowCount !== undefined ? { rowCount: options.rowCount } : {}),
    ...(options.blockSize !== undefined ? { blockSize: options.blockSize } : {}),
    ...(options.maxBlocksInCache !== undefined
      ? { maxBlocksInCache: options.maxBlocksInCache }
      : {}),
    getProtectedIndex() {
      const state = holder.grid?.getState();
      const cell = state?.editing?.cell ?? state?.activeCell;

      if (!cell) {
        return null;
      }

      if (controller.isPlaceholderId(cell.rowId)) {
        return (cell.rowId as { index: number }).index;
      }

      const index = controller.indexOfRow(cell.rowId);

      return index < 0 ? null : index;
    },
    onChange: scheduleSync,
  });

  function toRowId(row: TRow, index: number): TRowId {
    const id = controller.getRowId(row, index) as TRowId;

    if (typeof row === "object" && row !== null) {
      rowIdByRow.set(row, id);
    }

    return id;
  }

  function touch(cells: readonly DataGridCellAddress<TRowId, TColumnId>[]): void {
    const grid = holder.grid;

    if (grid && !disposed && cells.length > 0) {
      getInternal(grid).store.touchCells(cells);
    }
  }

  function flushRows(): void {
    const grid = holder.grid;

    if (!grid || disposed) {
      return;
    }

    const rows = controller.getRows();

    if (rows === lastRows) {
      return;
    }

    lastRows = rows;

    const previous = grid.getState().activeCell;
    const previousIndex =
      previous && controller.isPlaceholderId(previous.rowId)
        ? (previous.rowId as { index: number }).index
        : null;

    grid.updateView({ rows });

    // The active cell sat on a placeholder: it follows the real row at the same position.
    if (previous && previousIndex !== null) {
      const row = rows[previousIndex];

      if (row !== undefined && !controller.isPlaceholderRow(row)) {
        const next = { rowId: toRowId(row, previousIndex), columnId: previous.columnId };

        try {
          grid.selectCell(next);
          void getInternal(grid).focus.requestFocus(next, "restore");
        } catch {
          // Selection is locked while an edit is active; placeholders are never edited.
        }
      }
    }
  }

  function scheduleSync(): void {
    if (scheduled) {
      return;
    }

    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      flushRows();
    });
  }

  function wrapColumn(
    column: DataGridColumn<TRow, TRowId, TColumnId>,
  ): DataGridColumn<TRow, TRowId, TColumnId> {
    return {
      ...column,
      getValue(row) {
        if (controller.isPlaceholderRow(row)) {
          return null;
        }

        if (pending.hasOverlay() && typeof row === "object" && row !== null) {
          const rowId = rowIdByRow.get(row);
          const overlay =
            rowId === undefined ? undefined : pending.getOverlay({ rowId, columnId: column.id });

          if (overlay) {
            return overlay.value as DataGridCellValue;
          }
        }

        return column.getValue(row);
      },
    };
  }

  async function confirm(
    id: number,
    entries: readonly WriteEntry<TRowId, TColumnId>[],
  ): Promise<void> {
    const apply = options.applyCellChange;

    try {
      if (apply) {
        for (const entry of entries) {
          controller.replaceRow(entry.cell.rowId, (row) =>
            apply(row, entry.cell.columnId, entry.value as DataGridCellValue),
          );
        }
      } else {
        await controller.refetchRows(entries.map((entry) => entry.cell.rowId));
      }
    } finally {
      // Show the server rows before the overlay goes away so the value never flashes back.
      flushRows();
      touch(pending.settle(id));
    }
  }

  async function runWrite<TResult>(
    entries: readonly WriteEntry<TRowId, TColumnId>[],
    send: () => TResult | Promise<TResult>,
  ): Promise<TResult> {
    const id = pending.begin(entries, { overlay: optimistic });

    if (optimistic) {
      touch(entries.map((entry) => entry.cell));
    }

    let result: TResult;

    try {
      result = await send();
    } catch (error) {
      const cells = pending.settle(id);

      touch(cells);
      options.onWriteError?.({ cells: entries.map((entry) => entry.cell), error });
      // Core treats a rejected commit as failed work: nothing is recorded in history.
      throw error;
    }

    // Core is still finishing the commit (and recording history). Replacing rows now would cancel the
    // edit session, so the cache is updated on the next task.
    const timer = setTimeout(() => {
      pendingTimers.delete(timer);
      if (!disposed) {
        void confirm(id, entries);
      }
    }, 0);
    pendingTimers.add(timer);

    return result;
  }

  const userEditable = options.isCellEditable;
  const userCommitEdit = options.commitEdit;
  const userCommitChanges = options.commitCellChanges;
  const server: DataGridServerApi<TRowId, TColumnId> = {
    ensureRange: (start, end) => controller.ensureRange(start, end),
    getLoadingState: () => controller.getLoadingState(),
    subscribeLoading: (listener) => controller.subscribeLoading(listener),
    retryBlock: (blockIndex) => controller.retryBlock(blockIndex),
    refresh: (refreshOptions) => controller.refresh(refreshOptions),
    getRowCount: () => controller.getRowCount(),
    isPlaceholder: (rowId) => controller.isPlaceholderId(rowId),
    getPendingWrites: () => pending.list(),
    subscribePendingWrites: (listener) => pending.subscribe(listener),
  };
  const { dataSource: _dataSource, rows: _rows, ...rest } = options;
  const grid = build(
    {
      ...rest,
      rows: controller.getRows(),
      // The rows only reflect a write once the server confirmed it, so history records the committed value.
      ...(options.history ? { history: { recordCommittedValues: true, ...options.history } } : {}),
      getRowId: toRowId,
      columns: options.columns.map(wrapColumn),
      isCellEditable: (context) =>
        !controller.isPlaceholderRow(context.row) && (userEditable ? userEditable(context) : true),
      ...(userCommitEdit
        ? {
            commitEdit: (context) =>
              runWrite([{ cell: context.cell, value: context.value }], () =>
                userCommitEdit(context),
              ),
          }
        : {}),
      ...(userCommitChanges
        ? {
            commitCellChanges: (changes, context) =>
              runWrite(
                changes.map((change) => ({ cell: change.cell, value: change.value })),
                () => userCommitChanges(changes, context),
              ),
          }
        : {}),
    },
    { server },
  );

  holder.grid = grid;
  lastRows = controller.getRows();

  const subscriptions: (() => void)[] = [];
  const sortingHandle = grid.getModule<unknown, unknown>("sorting");
  const filteringHandle = grid.getModule<unknown, unknown>("filtering");
  const pushModel = (): void => {
    controller.setModel({
      sorting: (sortingHandle?.getState() ?? []) as never,
      filters: (filteringHandle?.getState() ?? { columns: [] }) as never,
    });
  };

  pushModel();

  for (const handle of [sortingHandle, filteringHandle]) {
    if (handle) {
      subscriptions.push(handle.subscribe(pushModel));
    }
  }

  // Navigating onto a placeholder loads its block.
  subscriptions.push(
    grid.subscribe(() => {
      const cell = grid.getState().activeCell;

      if (cell && controller.isPlaceholderId(cell.rowId)) {
        const index = (cell.rowId as { index: number }).index;

        controller.ensureRange(index, index + 1);
      }
    }),
  );

  getInternal(grid).subscribeDispose(() => {
    disposed = true;

    for (const timer of pendingTimers) {
      clearTimeout(timer);
    }
    pendingTimers.clear();

    for (const unsubscribe of subscriptions) {
      unsubscribe();
    }

    controller.dispose();
  });

  controller.ensureRange(0, 1);

  return grid;
}
