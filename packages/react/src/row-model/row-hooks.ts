import { useCallback, useMemo, useSyncExternalStore } from "react";
import type {
  ChangeEvent,
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import type {
  DataGrid,
  DataGridModuleHandle,
  DataGridRowCommandResult,
  DataGridRowPlacement,
  DataGridRowSelectionSummary,
  DataGridRowsApi,
  DataGridRowsState,
} from "../types/index.js";

function requireRows<TRow, TRowId>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridModuleHandle<DataGridRowsApi<TRow, TRowId>, DataGridRowsState<TRowId>> {
  const handle = grid.getModule<DataGridRowsApi<TRow, TRowId>, DataGridRowsState<TRowId>>("rows");

  if (!handle) {
    throw new Error(
      'The "rows" module is not installed. Add rows({ ... }) to createDataGrid({ modules }).',
    );
  }

  return handle;
}

function useRowsState<TRow, TRowId>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): {
  readonly api: DataGridRowsApi<TRow, TRowId>;
  readonly state: DataGridRowsState<TRowId>;
} {
  const handle = requireRows<TRow, TRowId>(grid);
  const subscribe = useCallback((listener: () => void) => handle.subscribe(listener), [handle]);
  const getSnapshot = useCallback(() => handle.getState() as DataGridRowsState<TRowId>, [handle]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return { api: handle.api, state };
}

/** Re-renders when rows are replaced (totals change) without subscribing to cell state. */
function useViewVersion(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): number {
  const subscribe = useCallback((listener: () => void) => grid.subscribeView(listener), [grid]);
  const getSnapshot = useCallback(() => grid.getView().version, [grid]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export type DataGridRowsResult<TRow, TRowId> = DataGridRowsState<TRowId> & {
  readonly summary: DataGridRowSelectionSummary;
  readonly toggleRow: DataGridRowsApi<TRow, TRowId>["toggleRow"];
  readonly selectRows: DataGridRowsApi<TRow, TRowId>["selectRows"];
  readonly selectRowRange: DataGridRowsApi<TRow, TRowId>["selectRowRange"];
  readonly selectAllRows: DataGridRowsApi<TRow, TRowId>["selectAllRows"];
  readonly clearRowSelection: DataGridRowsApi<TRow, TRowId>["clearRowSelection"];
  readonly pinRow: DataGridRowsApi<TRow, TRowId>["pinRow"];
  readonly insertRows: DataGridRowsApi<TRow, TRowId>["insertRows"];
  readonly deleteRows: DataGridRowsApi<TRow, TRowId>["deleteRows"];
  readonly duplicateRows: DataGridRowsApi<TRow, TRowId>["duplicateRows"];
  readonly moveRows: DataGridRowsApi<TRow, TRowId>["moveRows"];
  readonly undoRows: DataGridRowsApi<TRow, TRowId>["undoRows"];
  readonly redoRows: DataGridRowsApi<TRow, TRowId>["redoRows"];
};

/** Row selection summary, pinned rows, expansion and the row commands. Re-renders on any change. */
export function useDataGridRows<TRow = unknown, TRowId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridRowsResult<TRow, TRowId> {
  const { api, state } = useRowsState<TRow, TRowId>(grid);
  const viewVersion = useViewVersion(grid);

  /* oxlint-disable react-hooks/exhaustive-deps -- the summary depends on the row count */
  return useMemo(
    () => ({
      ...state,
      summary: api.getRowSelectionSummary(),
      toggleRow: api.toggleRow,
      selectRows: api.selectRows,
      selectRowRange: api.selectRowRange,
      selectAllRows: api.selectAllRows,
      clearRowSelection: api.clearRowSelection,
      pinRow: api.pinRow,
      insertRows: api.insertRows,
      deleteRows: api.deleteRows,
      duplicateRows: api.duplicateRows,
      moveRows: api.moveRows,
      undoRows: api.undoRows,
      redoRows: api.redoRows,
    }),
    [api, state, viewVersion],
  );
  /* oxlint-enable react-hooks/exhaustive-deps */
}

/** Whether one row is checked. Only that row re-renders when it is toggled. */
export function useDataGridRowChecked<TRowId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  rowId: TRowId,
): boolean {
  const handle = requireRows<unknown, TRowId>(grid);
  const subscribe = useCallback(
    (listener: () => void) => handle.api.subscribeRowChecked(rowId, listener),
    [handle, rowId],
  );
  const getSnapshot = useCallback(() => handle.api.isRowChecked(rowId), [handle, rowId]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export type DataGridRowCheckboxProps = {
  readonly type: "checkbox";
  readonly checked: boolean;
  readonly "aria-checked": boolean;
  readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  /** Shift+click checks the range from the last toggled row (in displayed order). */
  readonly onClick: (event: MouseEvent<HTMLInputElement>) => void;
};

type AnchorState = { anchor: unknown; skipChange: boolean };

const anchors = new WeakMap<object, AnchorState>();

function anchorFor(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): AnchorState {
  let state = anchors.get(grid);

  if (!state) {
    state = { anchor: undefined, skipChange: false };
    anchors.set(grid, state);
  }

  return state;
}

/**
 * Props for a row checkbox from the current state (call `useDataGridRowChecked` or
 * `useDataGridRowCheckbox` to re-render on change). Labels stay app-owned.
 */
export function getDataGridRowCheckboxProps<TRowId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  rowId: TRowId,
): DataGridRowCheckboxProps {
  const { api } = { api: requireRows<unknown, TRowId>(grid).api };
  const anchor = anchorFor(grid);

  return {
    type: "checkbox",
    checked: api.isRowChecked(rowId),
    "aria-checked": api.isRowChecked(rowId),
    onChange() {
      if (anchor.skipChange) {
        anchor.skipChange = false;

        return;
      }

      api.toggleRow(rowId);
      anchor.anchor = rowId;
    },
    onClick(event) {
      if (event.shiftKey && anchor.anchor !== undefined && !Object.is(anchor.anchor, rowId)) {
        anchor.skipChange = true;
        api.selectRowRange(anchor.anchor as TRowId, rowId);
        anchor.anchor = rowId;
      }
    },
  };
}

/** `getDataGridRowCheckboxProps` that re-renders only when this row's checked state changes. */
export function useDataGridRowCheckbox<TRowId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  rowId: TRowId,
): DataGridRowCheckboxProps {
  const checked = useDataGridRowChecked(grid, rowId);

  /* oxlint-disable react-hooks/exhaustive-deps -- `checked` invalidates the snapshot */
  return useMemo(() => getDataGridRowCheckboxProps(grid, rowId), [grid, rowId, checked]);
  /* oxlint-enable react-hooks/exhaustive-deps */
}

export type DataGridSelectAllCheckboxProps = {
  readonly type: "checkbox";
  readonly checked: boolean;
  readonly indeterminate: boolean;
  readonly "aria-checked": boolean | "mixed";
  readonly onChange: () => void;
};

/** Select-all checkbox state: checked, indeterminate (`"mixed"`) or empty. */
export function useDataGridSelectAllCheckbox(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridSelectAllCheckboxProps {
  const { summary, selectAllRows, clearRowSelection } = useDataGridRows(grid);

  return useMemo(() => {
    const all = summary.total > 0 && summary.checked === summary.total;
    const none = summary.checked === 0;

    return {
      type: "checkbox",
      checked: all,
      indeterminate: !all && !none,
      "aria-checked": all ? true : none ? false : "mixed",
      onChange() {
        if (all) {
          clearRowSelection();
        } else {
          selectAllRows();
        }
      },
    };
  }, [summary, selectAllRows, clearRowSelection]);
}

export type DataGridRowDetailResult = {
  readonly expanded: boolean;
  readonly canExpand: boolean;
  readonly toggle: () => void;
  /** Spread on the expand button. */
  readonly buttonProps: {
    readonly "aria-expanded": boolean;
    readonly "aria-controls": string;
    readonly onClick: () => void;
  };
  /** Spread on the detail panel element. */
  readonly panelProps: { readonly id: string };
};

/** Master-detail state for one row. Rendering the panel is up to the application. */
export function useDataGridRowDetail<TRowId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  rowId: TRowId,
): DataGridRowDetailResult {
  const { api, state } = useRowsState<unknown, TRowId>(grid);
  const expanded = state.expanded.has(rowId);

  return useMemo(() => {
    const panelId = api.getDetailPanelId(rowId);
    const toggle = (): void => {
      api.toggleDetail(rowId);
    };

    return {
      expanded,
      canExpand: api.canExpandDetail(rowId),
      toggle,
      buttonProps: { "aria-expanded": expanded, "aria-controls": panelId, onClick: toggle },
      panelProps: { id: panelId },
    };
  }, [api, rowId, expanded]);
}

export type DataGridPinnedRowOffsets<TRowId> = {
  readonly top: ReadonlyMap<TRowId, number>;
  readonly bottom: ReadonlyMap<TRowId, number>;
  /** Sticky style for a pinned row's cells (undefined for body rows). */
  readonly getStyle: (rowId: TRowId) => CSSProperties | undefined;
};

/**
 * Sticky offsets for top/bottom pinned rows. Heights come from `grid.getRowHeight(id)` or
 * `defaultRowHeight`; `topOffset` is the header height pinned rows stack below.
 */
export function useDataGridPinnedRowOffsets<TRowId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  options: { readonly defaultRowHeight: number; readonly topOffset?: number },
): DataGridPinnedRowOffsets<TRowId> {
  const { state } = useRowsState<unknown, TRowId>(grid);
  const subscribe = useCallback((listener: () => void) => grid.subscribeSizing(listener), [grid]);
  const getSnapshot = useCallback(() => grid.getSizingState().version, [grid]);
  const sizingVersion = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const { defaultRowHeight, topOffset = 0 } = options;

  /* oxlint-disable react-hooks/exhaustive-deps -- sizing version invalidates heights */
  return useMemo(() => {
    const heightOf = (id: TRowId): number => grid.getRowHeight(id) ?? defaultRowHeight;
    const top = new Map<TRowId, number>();
    const bottom = new Map<TRowId, number>();
    let used = topOffset;
    let usedBottom = 0;

    for (const id of state.pinned.top) {
      top.set(id, used);
      used += heightOf(id);
    }

    for (const id of [...state.pinned.bottom].reverse()) {
      bottom.set(id, usedBottom);
      usedBottom += heightOf(id);
    }

    return {
      top,
      bottom,
      getStyle(rowId) {
        if (top.has(rowId)) {
          return { position: "sticky", top: top.get(rowId) as number, zIndex: 1 };
        }

        if (bottom.has(rowId)) {
          return { position: "sticky", bottom: bottom.get(rowId) as number, zIndex: 1 };
        }

        return undefined;
      },
    };
  }, [grid, state.pinned, sizingVersion, defaultRowHeight, topOffset]);
  /* oxlint-enable react-hooks/exhaustive-deps */
}

// --- row drag -------------------------------------------------------------------------------

export type DataGridRowDragState<TRowId> = {
  readonly rowId: TRowId;
  readonly overRowId: TRowId | null;
  readonly position: "before" | "after";
};

type RowDragStore = {
  state: DataGridRowDragState<unknown> | null;
  readonly listeners: Set<() => void>;
  readonly ids: Map<string, unknown>;
};

const rowDragStores = new WeakMap<object, RowDragStore>();
const ROW_DRAG_THRESHOLD_PX = 4;

function rowDragStoreFor(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): RowDragStore {
  let store = rowDragStores.get(grid);

  if (!store) {
    store = { state: null, listeners: new Set(), ids: new Map() };
    rowDragStores.set(grid, store);
  }

  return store;
}

function publishRowDrag(store: RowDragStore, next: DataGridRowDragState<unknown> | null): void {
  store.state = next;

  for (const listener of [...store.listeners]) {
    listener();
  }
}

/** The live row drag (or `null`) for drawing a drop indicator. */
export function useDataGridRowDragState<TRowId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): DataGridRowDragState<TRowId> | null {
  const store = rowDragStoreFor(grid);
  const subscribe = useCallback(
    (listener: () => void) => {
      store.listeners.add(listener);

      return () => {
        store.listeners.delete(listener);
      };
    },
    [store],
  );
  const getSnapshot = useCallback(() => store.state, [store]);

  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  ) as DataGridRowDragState<TRowId> | null;
}

export type DataGridRowDragHandleProps = {
  readonly "data-row-drag-id": string;
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  /** Alt+Shift+ArrowUp/ArrowDown moves the row one slot. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
};

/**
 * Pointer drag (temporary window listeners, removed on up/cancel/blur) and Alt+Shift+Arrow keys
 * for a row handle. Put `data-row-drag-id` on the drop targets (the handle props do). The result
 * of `moveRows` goes to `onResult`; moves while sorting are reported as `reorder-blocked-by-sort`.
 */
export function getDataGridRowDragHandleProps<TRowId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
  rowId: TRowId,
  options?: { readonly onResult?: (result: DataGridRowCommandResult) => void },
): DataGridRowDragHandleProps {
  const api = requireRows<unknown, TRowId>(grid).api;
  const store = rowDragStoreFor(grid);
  const key = String(rowId);

  store.ids.set(key, rowId);

  const move = async (placement: DataGridRowPlacement<TRowId>): Promise<void> => {
    const result = await api.moveRows([rowId], placement);

    options?.onResult?.(result);
  };

  return {
    "data-row-drag-id": key,
    onPointerDown(event) {
      if (event.button !== 0 || event.isPrimary === false) {
        return;
      }

      const startX = event.clientX;
      const startY = event.clientY;
      let dragging = false;

      const finish = (apply: boolean): void => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("blur", onCancel);

        const current = store.state;

        publishRowDrag(store, null);

        if (apply && dragging && current && current.overRowId !== null) {
          void move(
            current.position === "before"
              ? { before: current.overRowId as TRowId }
              : { after: current.overRowId as TRowId },
          );
        }
      };
      const onMove = (moveEvent: PointerEvent): void => {
        if (
          !dragging &&
          Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < ROW_DRAG_THRESHOLD_PX
        ) {
          return;
        }

        dragging = true;

        const target = document
          .elementFromPoint(moveEvent.clientX, moveEvent.clientY)
          ?.closest<HTMLElement>("[data-row-drag-id]");
        const overKey = target?.getAttribute("data-row-drag-id");
        const over = overKey !== null && overKey !== undefined ? store.ids.get(overKey) : undefined;
        const rect = target?.getBoundingClientRect();

        publishRowDrag(store, {
          rowId,
          overRowId: over === undefined || Object.is(over, rowId) ? null : over,
          position: rect && moveEvent.clientY < rect.top + rect.height / 2 ? "before" : "after",
        });
      };
      const onUp = (): void => finish(true);
      const onCancel = (): void => finish(false);

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("blur", onCancel);
    },
    onKeyDown(event) {
      if (
        !event.altKey ||
        !event.shiftKey ||
        (event.key !== "ArrowUp" && event.key !== "ArrowDown")
      ) {
        return;
      }

      const order = grid.getView().rowIds as readonly TRowId[];
      const index = order.findIndex((id) => Object.is(id, rowId));
      const neighbor = order[index + (event.key === "ArrowUp" ? -1 : 1)];

      if (index < 0 || neighbor === undefined) {
        return;
      }

      event.preventDefault();
      void move(event.key === "ArrowUp" ? { before: neighbor } : { after: neighbor });
    },
  };
}

const NO_PINNED_ROWS = Object.freeze({ top: Object.freeze([]), bottom: Object.freeze([]) });

/**
 * Pinned rows, inert (empty) when the `rows` module is not installed. Re-renders only when the
 * pinned rows change, not on selection or expansion.
 */
export function useOptionalPinnedRows<TRowId = unknown>(
  grid: // oxlint-disable-next-line typescript/no-explicit-any -- any grid instance
  DataGrid<any, any, any>,
): { readonly top: readonly TRowId[]; readonly bottom: readonly TRowId[] } {
  const handle = grid.getModule<unknown, DataGridRowsState<TRowId>>("rows");
  const subscribe = useCallback(
    (listener: () => void) => handle?.subscribe(listener) ?? (() => {}),
    [handle],
  );
  const getSnapshot = useCallback(() => handle?.getState()?.pinned ?? NO_PINNED_ROWS, [handle]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot) as {
    readonly top: readonly TRowId[];
    readonly bottom: readonly TRowId[];
  };
}
