import { useDataGridCapabilities } from "../state/hooks.js";
import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import type { KeyboardEventHandler, PointerEventHandler } from "react";
import { columnIndexToLabel as coreColumnIndexToLabel } from "@zealakit/datagrid-core/headers";
import { useHeaderSelectionInteraction } from "./header-selection-interaction.js";
import { getInternal } from "../shared/internal.js";
import type {
  DataGrid,
  DataGridColumnHeaderResult,
  DataGridCornerHeaderResult,
  DataGridHeaderConfig,
  DataGridHeaderProps,
  DataGridRowHeaderResult,
} from "../types/index.js";

/** Converts a one-based visual column position into A, B, ..., AA, ... */
export function getDataGridColumnLabel(columnIndex: number): string {
  return coreColumnIndexToLabel(columnIndex);
}

export function useDataGridHeaderConfig<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridHeaderConfig {
  return grid.getHeaderConfig();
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
  const capabilities = useDataGridCapabilities(grid);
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
