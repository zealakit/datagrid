import { createSubscriber } from "svelte/reactivity";
import { createCellAddress } from "@zealakit/datagrid/foundation";
import {
  createCellStateReader,
  getDataGridCellAttrs,
} from "@zealakit/datagrid-dom/state/cell-state";
import type { CellSnapshot, DataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridEditingSession,
  DataGridResolvedRange,
  DataGridState,
  DataGridView,
} from "@zealakit/datagrid-dom/types/index";

/**
 * A reactive reader over an external store. Reading `current` inside an effect, `$derived` or the
 * template subscribes that reaction (Svelte's `createSubscriber`); outside a reaction it just reads.
 */
export type Reader<T> = { readonly current: T };

function reader<T>(subscribe: (listener: () => void) => () => void, read: () => T): Reader<T> {
  const track = createSubscriber((update) => subscribe(update));

  return {
    get current() {
      track();

      return read();
    },
  };
}

/** Grid state (active/selected cell, range, editing session). */
export function dataGridState<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Reader<DataGridState<TRowId, TColumnId>> {
  return reader(
    (listener) => grid.subscribe(listener),
    () => grid.getState(),
  );
}

export function dataGridView<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Reader<DataGridView<TRow, TRowId, TColumnId>> {
  return reader(
    (listener) => grid.subscribeView(listener),
    () => grid.getView(),
  );
}

export function dataGridEditing<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Reader<DataGridEditingSession<TRowId, TColumnId> | null> {
  return reader(
    (listener) => {
      let last = grid.getState().editing;

      return grid.subscribe(() => {
        const next = grid.getState().editing;

        if (next !== last) {
          last = next;
          listener();
        }
      });
    },
    () => grid.getState().editing,
  );
}

export function dataGridRange<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Reader<DataGridResolvedRange<TRowId, TColumnId> | null> {
  const internal = getInternal(grid);

  return reader(
    (listener) => internal.store.subscribeRange(listener),
    () => internal.store.getRange(),
  );
}

export type DataGridCellReader = {
  readonly state: CellSnapshot;
  /** Attributes for the cell element (spread with `{...cell.attrs}`; Svelte names them as written). */
  readonly attrs: DataGridCellAttrs;
};

/**
 * One cell's reactive state. Only this cell's own changes invalidate the reading reaction, so a
 * one-cell update does not rerun the others.
 */
export function dataGridCell<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  cell: DataGridCellAddress<TRowId, TColumnId>,
): DataGridCellReader {
  const internal = getInternal(grid);
  const address = createCellAddress(cell.rowId, cell.columnId);
  const read = createCellStateReader(internal, address);
  const state = reader((listener) => internal.store.subscribeCell(address, listener), read);

  return {
    get state() {
      return state.current;
    },
    get attrs() {
      return getDataGridCellAttrs(state.current, {
        loading: grid.server?.isPlaceholder(address.rowId) ?? false,
      });
    },
  };
}
