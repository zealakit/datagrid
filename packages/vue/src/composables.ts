import {
  computed,
  getCurrentScope,
  onScopeDispose,
  readonly,
  shallowRef,
  toValue,
  watch,
} from "vue";
import type { ComputedRef, MaybeRefOrGetter, Ref } from "vue";
import { cellAddressesEqual, createCellAddress } from "@zealakit/datagrid-core/foundation";
import {
  createCellStateReader,
  getDataGridCellAttrs,
} from "@zealakit/datagrid-dom/state/cell-state";
import type { DataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
import type { CellSnapshot } from "@zealakit/datagrid-dom/state/cell-state";
import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
import {
  fromNativeKeyboardEvent,
  handleGridKeyDown,
} from "@zealakit/datagrid-dom/keyboard/keyboard-handler";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridEditingSession,
  DataGridKeyboardOptions,
  DataGridResolvedRange,
  DataGridState,
  DataGridView,
} from "@zealakit/datagrid-dom/types/index";
import { useStoreRef } from "./use-store.js";

/** Grid state (active/selected cell, range, editing session). A readonly ref. */
export function useDataGridState<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Readonly<Ref<DataGridState<TRowId, TColumnId>>> {
  return useStoreRef(
    (listener) => grid.subscribe(listener),
    () => grid.getState(),
  );
}

/** Rows, columns and IDs of the current view; changes only when the view changes. */
export function useDataGridView<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Readonly<Ref<DataGridView<TRow, TRowId, TColumnId>>> {
  return useStoreRef(
    (listener) => grid.subscribeView(listener),
    () => grid.getView(),
  );
}

export function useDataGridEditing<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Readonly<Ref<DataGridEditingSession<TRowId, TColumnId> | null>> {
  return useStoreRef(
    (listener) => grid.subscribe(listener),
    () => grid.getState().editing,
  );
}

export function useDataGridRange<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): Readonly<Ref<DataGridResolvedRange<TRowId, TColumnId> | null>> {
  const internal = getInternal(grid);

  return useStoreRef(
    (listener) => internal.store.subscribeRange(listener),
    () => internal.store.getRange(),
  );
}

let nextCellId = 0;

export type DataGridCellBinding = {
  /** Reactive cell state (a readonly ref that only changes when this cell's own state changes). */
  readonly state: Readonly<Ref<CellSnapshot>>;
  /** Attributes to `v-bind` on the cell element. */
  readonly cellAttrs: ComputedRef<DataGridCellAttrs>;
  /** Function ref: registers the element with the grid's focus manager (roving focus, scroll-to-cell). */
  readonly registerCell: (element: unknown) => void;
};

/**
 * Subscribes one cell. Only this cell is notified when its own state changes, so a one-cell update
 * does not rerender the others. `cell` may be a ref or getter.
 */
export function useDataGridCell<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  cell: MaybeRefOrGetter<DataGridCellAddress<TRowId, TColumnId>>,
): DataGridCellBinding {
  const internal = getInternal(grid);
  const initial = toValue(cell);
  const address = shallowRef(createCellAddress(initial.rowId, initial.columnId));
  const id = `data-grid-cell-${++nextCellId}`;
  const reader = shallowRef(createCellStateReader(internal, address.value));
  const state = shallowRef<CellSnapshot>(reader.value());
  let unsubscribe: (() => void) | null = null;
  let element: HTMLElement | null = null;
  let unregister: (() => void) | null = null;

  const bind = (): void => {
    unsubscribe?.();
    reader.value = createCellStateReader(internal, address.value);
    state.value = reader.value();
    unsubscribe = internal.store.subscribeCell(address.value, () => {
      const next = reader.value();

      if (next !== state.value) {
        state.value = next;
      }
    });
  };

  bind();

  watch(
    () => toValue(cell),
    (next) => {
      if (!cellAddressesEqual(next, address.value)) {
        address.value = createCellAddress(next.rowId, next.columnId);
        bind();

        if (element) {
          unregister?.();
          unregister = internal.focus.registerCell(address.value, element);
        }
      }
    },
  );

  const registerCell = (next: unknown): void => {
    const previous = element;

    unregister?.();
    unregister = null;
    element = next instanceof HTMLElement ? next : null;

    if (element) {
      unregister = internal.focus.registerCell(address.value, element);
      return;
    }

    // The cell element left the DOM while holding focus: keep keyboard users in the grid. An edited
    // cell keeps its Core session and the remounted editor restores focus itself.
    const editing = internal.store.getState().editing;
    const editingThisCell = editing !== null && cellAddressesEqual(editing.cell, address.value);

    if (
      previous &&
      !editingThisCell &&
      (document.activeElement === previous || previous.contains(document.activeElement))
    ) {
      queueMicrotask(() => internal.focus.focusFallback());
    }
  };

  if (getCurrentScope()) {
    onScopeDispose(() => {
      unsubscribe?.();
      unregister?.();
    });
  }

  const cellAttrs = computed(() =>
    getDataGridCellAttrs(state.value, {
      id,
      loading: grid.server?.isPlaceholder(address.value.rowId) ?? false,
    }),
  );

  return { state: readonly(state) as Readonly<Ref<CellSnapshot>>, cellAttrs, registerCell };
}

/**
 * Container attributes and the function ref that registers it as the focus fallback. Before a cell is
 * active the container is the single tab stop; afterwards the active cell owns it.
 */
export function useDataGridContainer<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: {
    readonly rowCount?: MaybeRefOrGetter<number | undefined>;
    readonly columnCount?: MaybeRefOrGetter<number | undefined>;
  } = {},
): {
  readonly gridAttrs: ComputedRef<Record<string, string | number | boolean | undefined>>;
  readonly registerContainer: (element: unknown) => void;
} {
  const internal = getInternal(grid);
  const state = useDataGridState(grid);
  const capabilities = useStoreRef(
    (listener) => grid.subscribe(listener),
    () => grid.getCapabilities(),
  );
  let unregister: (() => void) | null = null;

  const registerContainer = (element: unknown): void => {
    unregister?.();
    unregister = element instanceof HTMLElement ? internal.focus.registerContainer(element) : null;
  };

  if (getCurrentScope()) {
    onScopeDispose(() => unregister?.());
  }

  const gridAttrs = computed(() => {
    const order = internal.store.getNavigationOrder();
    const hasCells = order.rowIds.length > 0 && order.columnIds.length > 0;
    const rowCount = toValue(options.rowCount);
    const columnCount = toValue(options.columnCount);
    const isTree = grid.getModule("tree") !== undefined || grid.getModule("grouping") !== undefined;

    return {
      role: isTree ? "treegrid" : "grid",
      tabindex: state.value.activeCell !== null || !hasCells ? -1 : 0,
      "aria-multiselectable": true,
      ...(capabilities.value.editable ? {} : { "aria-readonly": true }),
      ...(Number.isInteger(rowCount) && (rowCount as number) >= 0
        ? { "aria-rowcount": rowCount }
        : {}),
      ...(Number.isInteger(columnCount) && (columnCount as number) >= 0
        ? { "aria-colcount": columnCount }
        : {}),
    };
  });

  return { gridAttrs, registerContainer };
}

/** A keydown handler for the grid container: `@keydown="onKeydown"`. */
export function useDataGridKeyboard<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: MaybeRefOrGetter<DataGridKeyboardOptions<TRowId, TColumnId>> = {},
): (event: KeyboardEvent) => void {
  return (event) => {
    handleGridKeyDown(grid, fromNativeKeyboardEvent(event), toValue(options));
  };
}
