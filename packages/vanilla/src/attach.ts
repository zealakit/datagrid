import { announce as announceToPage, createLayer } from "@zealakit/ui-engine";
import { cellAddressesEqual, createCellAddress } from "@zealakit/datagrid/foundation";
import { createDataGrid as createDataGridRuntime } from "@zealakit/datagrid-dom/grid/create-data-grid";
import { getEmbeddedContainerStyle } from "@zealakit/datagrid-dom/grid/embedded-preset";
import { attachGridInteractions } from "@zealakit/datagrid-dom/interaction/attach-grid";
import { subscribeGridAnnouncements } from "@zealakit/datagrid-dom/shared/announcement-events";
import { formatDefaultAnnouncement } from "@zealakit/datagrid-dom/shared/announcements";
import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
import {
  createCellStateReader,
  getDataGridCellAttrs,
} from "@zealakit/datagrid-dom/state/cell-state";
import type { CellSnapshot, DataGridCellAttrs } from "@zealakit/datagrid-dom/state/cell-state";
import type {
  DataGrid,
  DataGridAnnouncementEvent,
  DataGridAnnouncementsOptions,
  DataGridCellAddress,
  DataGridKeyboardOptions,
  DataGridOptions,
} from "@zealakit/datagrid-dom/types/index";

// oxlint-disable-next-line typescript/no-explicit-any -- adapters are generic over app IDs
type AnyGrid = DataGrid<any, any, any>;

export type Cleanup = () => void;

export function createDataGrid<TRow, TRowId, TColumnId>(
  options: DataGridOptions<TRow, TRowId, TColumnId>,
): DataGrid<TRow, TRowId, TColumnId> {
  return createDataGridRuntime(options);
}

function applyAttributes(
  element: HTMLElement,
  previous: Set<string>,
  next: DataGridCellAttrs,
): Set<string> {
  const names = new Set<string>();
  for (const [name, value] of Object.entries(next)) {
    if (value === undefined) continue;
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

export type AttachDataGridContainerOptions = {
  readonly grid: AnyGrid;
  readonly rowCount?: number;
  readonly columnCount?: number;
  readonly keyboardOptions?: DataGridKeyboardOptions<never, never>;
};

export function attachDataGridContainer(
  element: HTMLElement,
  options: AttachDataGridContainerOptions,
): Cleanup {
  const { grid, rowCount, columnCount, keyboardOptions } = options;
  const internal = getInternal(grid);
  let applied = new Set<string>();

  const refresh = (): void => {
    const order = internal.store.getNavigationOrder();
    const hasCells = order.rowIds.length > 0 && order.columnIds.length > 0;
    const isTree = grid.getModule("tree") !== undefined || grid.getModule("grouping") !== undefined;
    applied = applyAttributes(element, applied, {
      role: isTree ? "treegrid" : "grid",
      tabindex: grid.getState().activeCell !== null || !hasCells ? -1 : 0,
      "aria-multiselectable": true,
      ...(grid.getCapabilities().editable ? {} : { "aria-readonly": true }),
      ...(rowCount !== undefined && Number.isInteger(rowCount) && rowCount >= 0
        ? { "aria-rowcount": rowCount }
        : {}),
      ...(columnCount !== undefined && Number.isInteger(columnCount) && columnCount >= 0
        ? { "aria-colcount": columnCount }
        : {}),
    });
  };

  const unsubscribe = grid.subscribe(refresh);
  const unregister = internal.focus.registerContainer(element);
  const detach = attachGridInteractions(element, grid, {
    keyboardOptions: () => keyboardOptions,
  });
  const savedEmbeddedStyles: Array<[string, string]> = [];
  if (grid.embedded) {
    const styles = getEmbeddedContainerStyle(grid.embedded);
    const styleMap = element.style as unknown as Record<string, string>;
    for (const [prop, value] of Object.entries(styles)) {
      savedEmbeddedStyles.push([prop, styleMap[prop] ?? ""]);
      styleMap[prop] = value;
    }
  }
  refresh();

  return () => {
    unsubscribe();
    unregister();
    detach();
    const styleMap = element.style as unknown as Record<string, string>;
    for (const [prop, value] of savedEmbeddedStyles) {
      styleMap[prop] = value;
    }
    applied = applyAttributes(element, applied, {});
  };
}

let nextCellId = 0;

export type AttachDataGridCellOptions = {
  readonly grid: AnyGrid;
  readonly cell: DataGridCellAddress<unknown, unknown>;
  readonly onChange?: (snapshot: CellSnapshot) => void;
};

export function attachDataGridCell(
  element: HTMLElement,
  options: AttachDataGridCellOptions,
): Cleanup {
  const id = `data-grid-cell-${++nextCellId}`;
  const { grid, cell, onChange } = options;
  const internal = getInternal(grid);
  const address = createCellAddress(cell.rowId, cell.columnId);
  const read = createCellStateReader(internal, address);
  let applied = new Set<string>();
  let last: CellSnapshot | null = null;
  const prevTextAlign = element.style.textAlign;
  const prevVerticalAlign = element.style.verticalAlign;

  const apply = (): void => {
    const snapshot = read();
    if (snapshot === last) return;
    last = snapshot;
    applied = applyAttributes(
      element,
      applied,
      getDataGridCellAttrs(snapshot, {
        id,
        loading: grid.server?.isPlaceholder(address.rowId) ?? false,
      }),
    );
    element.style.textAlign = snapshot.align ?? prevTextAlign;
    element.style.verticalAlign = snapshot.verticalAlign ?? prevVerticalAlign;
    onChange?.(snapshot);
  };

  const unsubscribe = internal.store.subscribeCell(address, apply);
  const unregister = internal.focus.registerCell(address, element);
  apply();

  return () => {
    unsubscribe();
    unregister();
    element.style.textAlign = prevTextAlign;
    element.style.verticalAlign = prevVerticalAlign;
    const editing = internal.store.getState().editing;
    const editingThisCell = editing !== null && cellAddressesEqual(editing.cell, address);
    if (
      !editingThisCell &&
      (document.activeElement === element || element.contains(document.activeElement))
    ) {
      queueMicrotask(() => internal.focus.focusFallback());
    }
    applied = applyAttributes(element, applied, {});
  };
}

export function attachDataGridEditor(
  grid: AnyGrid,
  cell: DataGridCellAddress<unknown, unknown>,
  input: HTMLElement,
): Cleanup {
  const internal = getInternal(grid);
  const unregister = internal.focus.registerCell(cell, input);
  const layer = createLayer({
    element: input,
    modal: false,
    dismiss: { escapeKey: true, outsidePress: false },
    onDismiss: () => {
      const current = grid.getState().editing;
      if (current && cellAddressesEqual(current.cell, cell)) {
        const res = grid.cancelEdit(current.id);
        if (res.status === "cancelled") {
          void internal.focus.requestFocus(cell, "restore");
        }
      }
    },
  });
  queueMicrotask(() => {
    if (input.isConnected) {
      input.focus({ preventScroll: true });
    }
  });
  return () => {
    layer.release();
    unregister();
  };
}

export function announceDataGrid<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridAnnouncementsOptions<TRowId, TColumnId> = {},
): Cleanup {
  if (options.enabled === false) {
    return () => undefined;
  }
  return subscribeGridAnnouncements(grid, (event: DataGridAnnouncementEvent<TRowId, TColumnId>) => {
    const message = options.format ? options.format(event) : formatDefaultAnnouncement(event);
    if (typeof document !== "undefined" && typeof message === "string" && message !== "") {
      announceToPage(message, {
        politeness: event.type === "edit-validation-failed" ? "assertive" : "polite",
      });
    }
  });
}
