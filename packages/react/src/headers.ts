import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { KeyboardEventHandler, PointerEventHandler } from "react";
import { columnIndexToLabel as coreColumnIndexToLabel } from "@zealakit/data-grid-core";
import { getInternal } from "./internal";
import type {
  DataGrid,
  DataGridColumnHeaderResult,
  DataGridCornerHeaderResult,
  DataGridHeaderConfig,
  DataGridHeaderProps,
  DataGridRowHeaderResult,
} from "./types";

const ROW_HEADER_SELECTOR = "[data-data-grid-row-header]";
const COLUMN_HEADER_SELECTOR = "[data-data-grid-column-header]";
const HEADER_RESIZE_STEP = 8;

/** Converts a one-based visual column position into A, B, ..., AA, ... */
export function getDataGridColumnLabel(columnIndex: number): string {
  return coreColumnIndexToLabel(columnIndex);
}

export function useDataGridHeaderConfig<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridHeaderConfig {
  return grid.getHeaderConfig();
}

type HeaderSelectionKind = "row" | "column";

type HeaderInteractionOptions<TRowId, TColumnId> = {
  readonly kind: HeaderSelectionKind;
  readonly id: TRowId | TColumnId;
  readonly index: number;
  readonly selected: boolean;
};

function useHeaderSelectionInteraction<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: HeaderInteractionOptions<TRowId, TColumnId>,
): DataGridHeaderProps {
  const internal = getInternal(grid);
  const capabilities = grid.getCapabilities();
  const cleanupRef = useRef<(() => void) | null>(null);
  const { kind, id, index, selected } = options;

  const finish = useCallback((): void => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  useEffect(() => () => finish(), [finish]);

  const selectCurrent = useCallback((): void => {
    if (
      !capabilities.selectable ||
      !capabilities.rangeSelectable ||
      internal.store.getState().editing
    ) {
      return;
    }

    if (kind === "row") {
      grid.selectRow(id as TRowId);
    } else {
      grid.selectColumn(id as TColumnId);
    }
  }, [capabilities, grid, id, internal, kind]);

  const onPointerDown = useCallback<PointerEventHandler<HTMLElement>>(
    (event) => {
      if (
        event.button !== 0 ||
        event.isPrimary === false ||
        !capabilities.selectable ||
        !capabilities.rangeSelectable ||
        internal.store.getState().editing !== null
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.focus({ preventScroll: true });
      selectCurrent();

      const anchorId = id;
      const pointerId = event.pointerId;
      const selector = kind === "row" ? ROW_HEADER_SELECTOR : COLUMN_HEADER_SELECTOR;
      const dataKey = kind === "row" ? "data-data-grid-row-index" : "data-data-grid-column-index";
      const previousUserSelect = document.body.style.userSelect;
      document.body.style.userSelect = "none";

      const handleMove = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId !== pointerId) {
          return;
        }

        const target = document
          .elementFromPoint(nativeEvent.clientX, nativeEvent.clientY)
          ?.closest<HTMLElement>(selector);
        const rawIndex =
          target?.dataset[
            dataKey === "data-data-grid-row-index" ? "dataGridRowIndex" : "dataGridColumnIndex"
          ];

        if (rawIndex === undefined) {
          return;
        }

        const index = Number(rawIndex);

        if (!Number.isInteger(index)) {
          return;
        }

        if (kind === "row") {
          const rowId = internal.store.getNavigationOrder().rowIds[index];

          if (rowId !== undefined) {
            grid.selectRows(anchorId as TRowId, rowId);
          }
        } else {
          const columnId = internal.store.getNavigationOrder().columnIds[index];

          if (columnId !== undefined) {
            grid.selectColumns(anchorId as TColumnId, columnId);
          }
        }
      };

      const handleUp = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId === pointerId) {
          cleanup();
        }
      };

      const handleCancel = (nativeEvent: PointerEvent): void => {
        if (nativeEvent.pointerId === pointerId) {
          cleanup();
        }
      };

      const cleanup = (): void => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleCancel);
        document.body.style.userSelect = previousUserSelect;
      };

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleCancel);
      cleanupRef.current = cleanup;
    },
    [capabilities, grid, id, internal, kind, selectCurrent],
  );

  const onKeyDown = useCallback<KeyboardEventHandler<HTMLElement>>(
    (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        selectCurrent();
        return;
      }

      if (event.shiftKey) {
        let delta = 0;

        if (kind === "column") {
          if (event.key === "ArrowLeft") {
            delta = -HEADER_RESIZE_STEP;
          } else if (event.key === "ArrowRight") {
            delta = HEADER_RESIZE_STEP;
          }
        } else if (event.key === "ArrowUp") {
          delta = -HEADER_RESIZE_STEP;
        } else if (event.key === "ArrowDown") {
          delta = HEADER_RESIZE_STEP;
        }

        if (delta === 0) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();

        if (kind === "column") {
          const size = grid.getColumnSize(id as TColumnId);

          if (size) {
            grid.setColumnWidth(id as TColumnId, size.width + delta);
          }
        } else {
          const size = grid.getRowSize(id as TRowId);

          if (size) {
            grid.setRowHeight(id as TRowId, size.height + delta);
          }
        }

        return;
      }

      const delta =
        kind === "row"
          ? event.key === "ArrowDown"
            ? 1
            : event.key === "ArrowUp"
              ? -1
              : 0
          : event.key === "ArrowRight"
            ? 1
            : event.key === "ArrowLeft"
              ? -1
              : 0;

      if (delta === 0) {
        return;
      }

      const gridElement = event.currentTarget.closest('[role="grid"]');
      const headers = gridElement
        ? Array.from(
            gridElement.querySelectorAll<HTMLElement>(
              kind === "row" ? ROW_HEADER_SELECTOR : COLUMN_HEADER_SELECTOR,
            ),
          )
        : [];
      const currentIndex = headers.indexOf(event.currentTarget);
      const next = headers[currentIndex + delta];

      if (next) {
        event.preventDefault();
        event.stopPropagation();
        next.focus();
      }
    },
    [grid, id, kind, selectCurrent],
  );

  return useMemo(
    () => ({
      role: kind === "row" ? "rowheader" : "columnheader",
      "aria-selected": selected,
      tabIndex: index === 0 ? 0 : -1,
      ...(kind === "row"
        ? {
            "data-data-grid-row-header": "" as const,
            "data-data-grid-row-index": index,
          }
        : {
            "data-data-grid-column-header": "" as const,
            "data-data-grid-column-index": index,
          }),
      onPointerDown,
      onKeyDown,
    }),
    [index, kind, onKeyDown, onPointerDown, selected],
  );
}

function useHeaderSnapshot<TSnapshot>(
  subscribe: (listener: () => void) => () => void,
  read: () => TSnapshot,
  equals: (left: TSnapshot, right: TSnapshot) => boolean,
): TSnapshot {
  const snapshotRef = useRef<TSnapshot | null>(null);
  const getSnapshot = useCallback((): TSnapshot => {
    const next = read();
    const cached = snapshotRef.current;

    if (cached !== null && equals(cached, next)) {
      return cached;
    }

    snapshotRef.current = next;
    return next;
  }, [equals, read]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useDataGridRowHeader<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  rowId: TRowId,
): DataGridRowHeaderResult<TRow, TRowId> {
  const internal = getInternal(grid);
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribeRowSelection(rowId, listener),
    [internal, rowId],
  );
  const read = useCallback(
    () => ({
      rowId,
      label: grid.getRowHeaderLabel(rowId),
      selected: grid.isRowSelected(rowId),
    }),
    [grid, rowId],
  );
  const equals = useCallback(
    (
      left: { rowId: TRowId; label: string | null; selected: boolean },
      right: { rowId: TRowId; label: string | null; selected: boolean },
    ) =>
      left.rowId === right.rowId && left.label === right.label && left.selected === right.selected,
    [],
  );
  const state = useHeaderSnapshot(subscribe, read, equals);
  const rowIndex = internal.store.getNavigationOrder().getRowIndex(rowId);
  const headerProps = useHeaderSelectionInteraction(grid, {
    kind: "row",
    id: rowId,
    index: rowIndex,
    selected: state.selected,
  });
  const row = internal.rowsById.get(rowId);

  if (row === undefined) {
    throw new Error(`Unknown row header: ${String(rowId)}.`);
  }

  return useMemo(() => ({ ...state, row, headerProps }), [headerProps, row, state]);
}

export function useDataGridColumnHeader<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  columnId: TColumnId,
): DataGridColumnHeaderResult<TRow, TRowId, TColumnId> {
  const internal = getInternal(grid);
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribeColumnSelection(columnId, listener),
    [internal, columnId],
  );
  const read = useCallback(
    () => ({
      columnId,
      label: grid.getColumnHeaderLabel(columnId),
      selected: grid.isColumnSelected(columnId),
    }),
    [grid, columnId],
  );
  const equals = useCallback(
    (
      left: { columnId: TColumnId; label: string | null; selected: boolean },
      right: { columnId: TColumnId; label: string | null; selected: boolean },
    ) =>
      left.columnId === right.columnId &&
      left.label === right.label &&
      left.selected === right.selected,
    [],
  );
  const state = useHeaderSnapshot(subscribe, read, equals);
  const columnIndex = internal.store.getNavigationOrder().getColumnIndex(columnId);
  const headerProps = useHeaderSelectionInteraction(grid, {
    kind: "column",
    id: columnId,
    index: columnIndex,
    selected: state.selected,
  });
  const column = internal.columnsById.get(columnId);

  if (!column) {
    throw new Error(`Unknown column header: ${String(columnId)}.`);
  }

  return useMemo(() => ({ ...state, column, headerProps }), [column, headerProps, state]);
}

export function useDataGridCornerHeader<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridCornerHeaderResult {
  const internal = getInternal(grid);
  const capabilities = grid.getCapabilities();
  const subscribe = useCallback(
    (listener: () => void) => internal.store.subscribeRange(listener),
    [internal],
  );
  const getSnapshot = useCallback(() => grid.isAllSelected(), [grid]);
  const selected = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const onPointerDown = useCallback<PointerEventHandler<HTMLElement>>(
    (event) => {
      if (
        event.button !== 0 ||
        event.isPrimary === false ||
        !capabilities.selectable ||
        !capabilities.rangeSelectable ||
        internal.store.getState().editing !== null
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.focus({ preventScroll: true });
      grid.selectAll();
    },
    [capabilities, grid, internal],
  );

  const onKeyDown = useCallback<KeyboardEventHandler<HTMLElement>>(
    (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();

        if (capabilities.selectable && capabilities.rangeSelectable) {
          grid.selectAll();
        }
      }
    },
    [capabilities, grid],
  );

  const headerProps = useMemo<DataGridHeaderProps>(
    () => ({
      role: "columnheader",
      "aria-selected": selected,
      tabIndex: -1,
      "data-data-grid-corner-header": "",
      onPointerDown,
      onKeyDown,
    }),
    [onKeyDown, onPointerDown, selected],
  );

  return useMemo(() => ({ selected, headerProps }), [headerProps, selected]);
}
