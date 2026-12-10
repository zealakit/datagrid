import { cellAddressesEqual, createCellAddress } from "@zealakit/datagrid/foundation";
import { getEmbeddedContainerStyle } from "@zealakit/datagrid-dom/grid/embedded-preset";
import {
  createCellStateReader,
  getDataGridCellAttrs,
} from "@zealakit/datagrid-dom/state/cell-state";
import type { CellSnapshot, DataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
import { attachGridInteractions } from "@zealakit/datagrid-dom/interaction/attach-grid";
import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridKeyboardOptions,
} from "@zealakit/datagrid-dom/types/index";

// oxlint-disable-next-line typescript/no-explicit-any -- actions are generic over the application's IDs
type AnyGrid = DataGrid<any, any, any>;

type Action<TParams> = {
  update?: (params: TParams) => void;
  destroy?: () => void;
};

function applyAttributes(
  element: HTMLElement,
  previous: Set<string>,
  next: DataGridCellAttrs,
): Set<string> {
  const names = new Set<string>();

  for (const [name, value] of Object.entries(next)) {
    if (value === undefined) {
      continue;
    }

    names.add(name);

    const text = String(value);

    if (element.getAttribute(name) !== text) {
      element.setAttribute(name, text);
    }
  }

  for (const name of previous) {
    if (!names.has(name)) {
      element.removeAttribute(name);
    }
  }

  return names;
}

export type DataGridContainerActionParams = {
  readonly grid: AnyGrid;
  readonly rowCount?: number;
  readonly columnCount?: number;
  readonly keyboardOptions?: DataGridKeyboardOptions<never, never>;
};

/**
 * `use:dataGridContainer={{ grid, rowCount, columnCount }}` — role/ARIA attributes, the focus-fallback
 * registration, the keyboard bridge, pointer range selection and browser clipboard events.
 */
export function dataGridContainer(
  node: HTMLElement,
  params: DataGridContainerActionParams,
): Action<DataGridContainerActionParams> {
  let current = params;
  let applied = new Set<string>();
  let unsubscribe: (() => void) | null = null;
  let unregister: (() => void) | null = null;
  let detach: (() => void) | null = null;
  let savedEmbeddedStyles: Array<[string, string]> = [];

  const restoreEmbeddedStyles = (): void => {
    for (const [prop, value] of savedEmbeddedStyles) {
      (node.style as unknown as Record<string, string>)[prop] = value;
    }
    savedEmbeddedStyles = [];
  };

  const refresh = (): void => {
    const { grid, rowCount, columnCount } = current;
    const internal = getInternal(grid);
    const order = internal.store.getNavigationOrder();
    const hasCells = order.rowIds.length > 0 && order.columnIds.length > 0;
    const isTree = grid.getModule("tree") !== undefined || grid.getModule("grouping") !== undefined;

    applied = applyAttributes(node, applied, {
      role: isTree ? "treegrid" : "grid",
      tabindex: grid.getState().activeCell !== null || !hasCells ? -1 : 0,
      "aria-multiselectable": true,
      ...(grid.getCapabilities().editable ? {} : { "aria-readonly": true }),
      ...(Number.isInteger(rowCount) && (rowCount as number) >= 0
        ? { "aria-rowcount": rowCount }
        : {}),
      ...(Number.isInteger(columnCount) && (columnCount as number) >= 0
        ? { "aria-colcount": columnCount }
        : {}),
    });
  };
  const bind = (): void => {
    unsubscribe?.();
    unregister?.();
    detach?.();
    restoreEmbeddedStyles();

    const { grid } = current;

    unsubscribe = grid.subscribe(refresh);
    unregister = getInternal(grid).focus.registerContainer(node);
    detach = attachGridInteractions(node, grid, { keyboardOptions: () => current.keyboardOptions });
    if (grid.embedded) {
      const styles = getEmbeddedContainerStyle(grid.embedded);
      const styleMap = node.style as unknown as Record<string, string>;
      for (const [prop, value] of Object.entries(styles)) {
        savedEmbeddedStyles.push([prop, styleMap[prop] ?? ""]);
        styleMap[prop] = value;
      }
    }
    refresh();
  };

  bind();

  return {
    update(next) {
      const gridChanged = next.grid !== current.grid;

      current = next;

      if (gridChanged) {
        bind();
      } else {
        refresh();
      }
    },
    destroy() {
      unsubscribe?.();
      unregister?.();
      detach?.();
      restoreEmbeddedStyles();
    },
  };
}

export type DataGridCellActionParams = {
  readonly grid: AnyGrid;
  readonly cell: DataGridCellAddress<unknown, unknown>;
  /** Diagnostics: called with every state the cell applied (initial and each change). */
  readonly onApply?: (snapshot: CellSnapshot) => void;
};

let nextCellId = 0;

/**
 * `use:dataGridCell={{ grid, cell }}` — keeps the cell's ARIA/data attributes in sync with its own
 * state (roving tabindex, selection, range, editing), registers it with the focus manager, and returns
 * focus to the grid if the focused cell is destroyed.
 */
export function dataGridCellAction(
  node: HTMLElement,
  params: DataGridCellActionParams,
): Action<DataGridCellActionParams> {
  const id = `data-grid-cell-${++nextCellId}`;
  let current = params;
  let address = createCellAddress(params.cell.rowId, params.cell.columnId);
  let applied = new Set<string>();
  let unsubscribe: (() => void) | null = null;
  let unregister: (() => void) | null = null;
  let read = createCellStateReader(getInternal(params.grid), address);
  let last: CellSnapshot | null = null;
  const prevTextAlign = node.style.textAlign;
  const prevVerticalAlign = node.style.verticalAlign;

  const apply = (): void => {
    const snapshot = read();

    if (snapshot === last) {
      return;
    }

    last = snapshot;
    applied = applyAttributes(
      node,
      applied,
      getDataGridCellAttrs(snapshot, {
        id,
        loading: current.grid.server?.isPlaceholder(address.rowId) ?? false,
      }),
    );
    node.style.textAlign = snapshot.align ?? prevTextAlign;
    node.style.verticalAlign = snapshot.verticalAlign ?? prevVerticalAlign;
    current.onApply?.(snapshot);
  };
  const bind = (): void => {
    unsubscribe?.();
    unregister?.();

    const internal = getInternal(current.grid);

    address = createCellAddress(current.cell.rowId, current.cell.columnId);
    read = createCellStateReader(internal, address);
    last = null;
    unsubscribe = internal.store.subscribeCell(address, apply);
    unregister = internal.focus.registerCell(address, node);
    apply();
  };

  bind();

  return {
    update(next) {
      const moved = next.grid !== current.grid || !cellAddressesEqual(next.cell, address);

      current = next;

      if (moved) {
        bind();
      }
    },
    destroy() {
      unsubscribe?.();
      unregister?.();
      node.style.textAlign = prevTextAlign;
      node.style.verticalAlign = prevVerticalAlign;

      const internal = getInternal(current.grid);
      const editing = internal.store.getState().editing;
      const editingThisCell = editing !== null && cellAddressesEqual(editing.cell, address);

      // An edited cell keeps its Core session; the remounted editor restores focus itself.
      if (
        !editingThisCell &&
        (document.activeElement === node || node.contains(document.activeElement))
      ) {
        queueMicrotask(() => internal.focus.focusFallback());
      }
    },
  };
}
