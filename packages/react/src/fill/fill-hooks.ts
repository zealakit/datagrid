import { useCallback, useSyncExternalStore } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridFillApplyResult,
  DataGridFillDirection,
  DataGridFillOptions,
  DataGridFillPlanResult,
  DataGridRange,
} from "../types/index.js";

export type DataGridFillPreview<TRowId, TColumnId> = {
  readonly source: DataGridRange<TRowId, TColumnId>;
  /** The whole range the fill would produce (source included); draw the outline from this. */
  readonly target: DataGridRange<TRowId, TColumnId>;
  readonly direction: DataGridFillDirection;
};

type FillStore = {
  preview: DataGridFillPreview<unknown, unknown> | null;
  readonly listeners: Set<() => void>;
};

const stores = new WeakMap<object, FillStore>();
const DRAG_THRESHOLD_PX = 4;

function storeFor(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): FillStore {
  let store = stores.get(grid);

  if (!store) {
    store = { preview: null, listeners: new Set() };
    stores.set(grid, store);
  }

  return store;
}

function publish(store: FillStore, preview: DataGridFillPreview<unknown, unknown> | null): void {
  store.preview = preview;

  for (const listener of [...store.listeners]) {
    listener();
  }
}

/** The live fill drag target (or `null`) for drawing an outline. */
export function useDataGridFillPreview<TRowId = unknown, TColumnId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridFillPreview<TRowId, TColumnId> | null {
  const store = storeFor(grid);
  const subscribe = useCallback(
    (listener: () => void) => {
      store.listeners.add(listener);

      return () => {
        store.listeners.delete(listener);
      };
    },
    [store],
  );
  const getSnapshot = useCallback(() => store.preview, [store]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot) as DataGridFillPreview<
    TRowId,
    TColumnId
  > | null;
}

export type DataGridFillHandleProps = {
  readonly "data-fill-handle": "";
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
};

/** The selection as a range (the active/selected cell when there is no range), or `null`. */
function selectionRange(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridRange<unknown, unknown> | null {
  const range = grid.getRange();

  if (range) {
    return { anchor: range.anchor, focus: range.focus };
  }

  const state = grid.getState();
  const cell = state.selectedCell ?? state.activeCell;

  return cell ? { anchor: cell, focus: cell } : null;
}

/**
 * Props for the small square an app renders at the bottom-right cell of the selection. A pointer
 * drag over cells (they must carry `data-row-id` / `data-column-id`, as Prebuilt cells do) extends
 * the selection along one axis; releasing plans and applies a fill. Listeners are temporary and
 * removed on up/cancel/blur. Auto-scroll is app-owned.
 */
export function getDataGridFillHandleProps(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  options?: DataGridFillOptions & {
    readonly onResult?: (
      result: DataGridFillApplyResult<unknown, unknown> | DataGridFillPlanResult<unknown, unknown>,
    ) => void;
  },
): DataGridFillHandleProps {
  const store = storeFor(grid);

  return {
    "data-fill-handle": "",
    onPointerDown(event) {
      if (event.button !== 0 || event.isPrimary === false) {
        return;
      }

      const source = selectionRange(grid);

      if (!source) {
        return;
      }

      event.stopPropagation();

      const view = grid.getView();
      const rowIndex = new Map<string, number>();
      const columnIndex = new Map<string, number>();

      for (const [index, id] of view.rowIds.entries()) {
        rowIndex.set(String(id), index);
      }

      for (const [index, id] of view.columnIds.entries()) {
        columnIndex.set(String(id), index);
      }

      const indexOfRow = (id: unknown): number => rowIndex.get(String(id)) ?? -1;
      const indexOfColumn = (id: unknown): number => columnIndex.get(String(id)) ?? -1;
      const rows = [indexOfRow(source.anchor.rowId), indexOfRow(source.focus.rowId)];
      const columns = [indexOfColumn(source.anchor.columnId), indexOfColumn(source.focus.columnId)];
      const bounds = {
        r0: Math.min(...rows),
        r1: Math.max(...rows),
        c0: Math.min(...columns),
        c1: Math.max(...columns),
      };
      const startX = event.clientX;
      const startY = event.clientY;
      let dragging = false;

      const at = (row: number, column: number): DataGridCellAddress<unknown, unknown> => ({
        rowId: view.rowIds[row],
        columnId: view.columnIds[column],
      });
      const finish = (apply: boolean): void => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("blur", onCancel);

        const current = store.preview;

        publish(store, null);

        if (apply && dragging && current) {
          void (async () => {
            const planned = grid.planFill(current.source, current.target, {
              ...(options?.mode ? { mode: options.mode } : {}),
              ...(options?.maxCells ? { maxCells: options.maxCells } : {}),
            });
            const result =
              planned.status === "ready" ? await grid.applyFill(planned.plan) : planned;

            options?.onResult?.(result);
          })();
        }
      };
      const onMove = (moveEvent: PointerEvent): void => {
        if (
          !dragging &&
          Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < DRAG_THRESHOLD_PX
        ) {
          return;
        }

        dragging = true;

        const element = document
          .elementFromPoint(moveEvent.clientX, moveEvent.clientY)
          ?.closest<HTMLElement>("[data-row-id][data-column-id]");
        const row = indexOfRow(element?.getAttribute("data-row-id"));
        const column = indexOfColumn(element?.getAttribute("data-column-id"));

        if (!element || row < 0 || column < 0) {
          return;
        }

        const down = Math.max(0, row - bounds.r1);
        const up = Math.max(0, bounds.r0 - row);
        const right = Math.max(0, column - bounds.c1);
        const left = Math.max(0, bounds.c0 - column);
        const best = Math.max(down, up, right, left);

        if (best === 0) {
          publish(store, null);

          return;
        }

        const direction: DataGridFillDirection =
          best === down ? "down" : best === up ? "up" : best === right ? "right" : "left";
        const next = { ...bounds };

        if (direction === "down") {
          next.r1 = row;
        } else if (direction === "up") {
          next.r0 = row;
        } else if (direction === "right") {
          next.c1 = column;
        } else {
          next.c0 = column;
        }

        publish(store, {
          source: { anchor: at(bounds.r0, bounds.c0), focus: at(bounds.r1, bounds.c1) },
          target: { anchor: at(next.r0, next.c0), focus: at(next.r1, next.c1) },
          direction,
        });
      };
      const onUp = (): void => finish(true);
      const onCancel = (): void => finish(false);

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("blur", onCancel);
    },
  };
}

/** The last validation error of a failed paste/fill/replace on this cell, or `undefined`. */
export function useDataGridCellError<TRowId = unknown, TColumnId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  cell: DataGridCellAddress<TRowId, TColumnId>,
): unknown {
  const { rowId, columnId } = cell;
  const subscribe = useCallback(
    (listener: () => void) => grid.subscribeCell({ rowId, columnId }, listener),
    [grid, rowId, columnId],
  );
  const getSnapshot = useCallback(
    () => grid.getCellError({ rowId, columnId }),
    [grid, rowId, columnId],
  );

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
