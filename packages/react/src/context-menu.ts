import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { cellAddressesEqual } from "@zealakit/data-grid-core";
import { getInternal, type InternalGrid } from "./internal";
import type {
  DataGrid,
  DataGridContextMenuAction,
  DataGridContextMenuActionResult,
  DataGridContextMenuActionContext,
  DataGridContextMenuCloseOptions,
  DataGridContextMenuOptions,
  DataGridContextMenuProps,
  DataGridContextMenuResult,
  DataGridContextMenuState,
} from "./types";

const INTERACTIVE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "button",
  "a",
  '[contenteditable="true"]',
  '[role="textbox"]',
  '[role="button"]',
  "[data-context-menu-ignore]",
  '[role="separator"]',
].join(",");

function clipboardApi(): Clipboard | undefined {
  return typeof navigator === "undefined" ? undefined : navigator.clipboard;
}

async function writeClipboardText(text: string): Promise<void> {
  const clipboard = clipboardApi();

  if (!clipboard?.writeText) {
    throw new Error("The Clipboard API is unavailable in this browser.");
  }

  await clipboard.writeText(text);
}

async function readClipboardText(): Promise<string> {
  const clipboard = clipboardApi();

  if (!clipboard?.readText) {
    throw new Error("The Clipboard read API is unavailable in this browser.");
  }

  return clipboard.readText();
}

function failureMessage(status: string): string {
  return status.replaceAll("-", " ");
}

async function copyAction<TRow, TRowId, TColumnId>(
  context: DataGridContextMenuActionContext<TRow, TRowId, TColumnId>,
) {
  const result = context.grid.copySelection();

  if (result.status !== "copied") {
    throw new Error(
      "reason" in result
        ? `Copy failed: ${failureMessage(result.reason)}`
        : `Copy failed: ${failureMessage(result.status)}`,
    );
  }

  await writeClipboardText(result.text);
}

function sameSelection<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  previous: ReturnType<DataGrid<TRow, TRowId, TColumnId>["getState"]>,
): boolean {
  const current = grid.getState();
  const previousRange = previous.range;
  const currentRange = current.range;

  return (
    cellAddressesEqual(previous.activeCell, current.activeCell) &&
    cellAddressesEqual(previous.selectedCell, current.selectedCell) &&
    (previousRange === currentRange ||
      (previousRange !== null &&
        currentRange !== null &&
        cellAddressesEqual(previousRange.anchor, currentRange.anchor) &&
        cellAddressesEqual(previousRange.focus, currentRange.focus)))
  );
}

async function cutAction<TRow, TRowId, TColumnId>(
  context: DataGridContextMenuActionContext<TRow, TRowId, TColumnId>,
) {
  const copy = context.grid.copySelection();

  if (copy.status !== "copied") {
    throw new Error(
      "reason" in copy
        ? `Cut failed: ${failureMessage(copy.reason)}`
        : `Cut failed: ${failureMessage(copy.status)}`,
    );
  }

  const selection = context.grid.getState();

  // Put the payload on the system clipboard before clearing the source. The
  // clear is one Core batch/history operation; a failed write leaves data intact.
  await writeClipboardText(copy.text);

  if (!sameSelection(context.grid, selection)) {
    throw new Error("Cut failed: selection changed before it could be cleared.");
  }

  const result = await context.grid.clearSelectedCells();

  if (result.status !== "cleared" && result.status !== "unchanged") {
    throw new Error(
      `Cut failed: ${"reason" in result ? failureMessage(result.reason) : "unknown"}`,
    );
  }
}

async function pasteAction<TRow, TRowId, TColumnId>(
  context: DataGridContextMenuActionContext<TRow, TRowId, TColumnId>,
) {
  const text = await readClipboardText();
  const result = await context.grid.pasteText(text, context.state.cell);

  if (result.status !== "pasted" && result.status !== "unchanged") {
    throw new Error(
      `Paste failed: ${"reason" in result ? failureMessage(result.reason) : "unknown"}`,
    );
  }
}

async function clearAction<TRow, TRowId, TColumnId>(
  context: DataGridContextMenuActionContext<TRow, TRowId, TColumnId>,
) {
  const result = await context.grid.clearSelectedCells();

  if (result.status !== "cleared" && result.status !== "unchanged") {
    throw new Error(
      `Clear failed: ${"reason" in result ? failureMessage(result.reason) : "unknown"}`,
    );
  }
}

function selectAllAction<TRow, TRowId, TColumnId>(
  context: DataGridContextMenuActionContext<TRow, TRowId, TColumnId>,
) {
  const result = context.grid.selectAll();

  if (result.status !== "set" && result.status !== "unchanged") {
    throw new Error(`Select all failed: ${result.status}`);
  }
}

function selectionIsEditable<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  state: DataGridContextMenuState<TRowId, TColumnId>,
): boolean {
  const range = grid.getRange();

  if (!range) {
    return grid.isCellEditable(state.cell);
  }

  const view = grid.getView();
  const rowStart = view.rowIds.indexOf(range.rowStart);
  const rowEnd = view.rowIds.indexOf(range.rowEnd);
  const columnStart = view.columnIds.indexOf(range.columnStart);
  const columnEnd = view.columnIds.indexOf(range.columnEnd);

  if (rowStart < 0 || rowEnd < 0 || columnStart < 0 || columnEnd < 0) {
    return false;
  }

  for (
    let rowIndex = Math.min(rowStart, rowEnd);
    rowIndex <= Math.max(rowStart, rowEnd);
    rowIndex += 1
  ) {
    const rowId = view.rowIds[rowIndex];

    if (rowId === undefined) {
      return false;
    }

    for (
      let columnIndex = Math.min(columnStart, columnEnd);
      columnIndex <= Math.max(columnStart, columnEnd);
      columnIndex += 1
    ) {
      const columnId = view.columnIds[columnIndex];

      if (columnId === undefined || !grid.isCellEditable({ rowId, columnId })) {
        return false;
      }
    }
  }

  return true;
}

function createBuiltInActions<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  state: DataGridContextMenuState<TRowId, TColumnId>,
): DataGridContextMenuAction<TRow, TRowId, TColumnId>[] {
  const capabilities = grid.getCapabilities();
  const clipboard = clipboardApi();
  const canWriteClipboard = clipboard?.writeText !== undefined;
  const canReadClipboard = clipboard?.readText !== undefined;
  const canEditSelection = selectionIsEditable(grid, state);
  const canPasteTarget = grid.isCellEditable(state.cell);

  return [
    {
      id: "copy",
      label: "Copy",
      group: "clipboard",
      order: 10,
      shortcut: "Ctrl/Cmd+C",
      disabled: !capabilities.clipboard.copy || !canWriteClipboard,
      onSelect: copyAction,
    },
    {
      id: "paste",
      label: "Paste",
      group: "clipboard",
      order: 20,
      shortcut: "Ctrl/Cmd+V",
      disabled:
        !capabilities.clipboard.paste ||
        !capabilities.editable ||
        !canPasteTarget ||
        !canReadClipboard,
      onSelect: pasteAction,
    },
    {
      id: "cut",
      label: "Cut",
      group: "clipboard",
      order: 30,
      shortcut: "Ctrl/Cmd+X",
      disabled:
        !capabilities.clipboard.cut ||
        !capabilities.editable ||
        !canEditSelection ||
        !canWriteClipboard,
      onSelect: cutAction,
    },
    {
      id: "clear",
      label: "Clear contents",
      group: "clipboard",
      order: 40,
      shortcut: "Delete",
      disabled: !capabilities.editable || !canEditSelection,
      onSelect: clearAction,
    },
    {
      id: "select-all",
      label: "Select all",
      group: "selection",
      order: 100,
      shortcut: "Ctrl/Cmd+A",
      disabled: !capabilities.selectable || !capabilities.rangeSelectable,
      onSelect: selectAllAction,
    },
  ];
}

function mergeActions<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  state: DataGridContextMenuState<TRowId, TColumnId>,
  custom: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[],
): DataGridContextMenuAction<TRow, TRowId, TColumnId>[] {
  const merged = new Map<string, DataGridContextMenuAction<TRow, TRowId, TColumnId>>();

  for (const action of createBuiltInActions(grid, state)) {
    merged.set(action.id, action);
  }

  // Built-in IDs are reserved. The first custom action with a duplicate ID wins
  // among custom actions; later duplicates are ignored deterministically.
  for (const action of custom) {
    if (!merged.has(action.id)) {
      merged.set(action.id, action);
    }
  }

  return [...merged.values()]
    .filter((action) => !action.hidden)
    .sort((left, right) => {
      const order = (left.order ?? 200) - (right.order ?? 200);

      return order !== 0 ? order : left.id.localeCompare(right.id);
    });
}

export function useDataGridContextMenu<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  options: DataGridContextMenuOptions<TRow, TRowId, TColumnId> = {},
): DataGridContextMenuResult<TRow, TRowId, TColumnId> {
  const internalRef = useRef<InternalGrid<TRow, TRowId, TColumnId> | null>(null);

  if (!internalRef.current) {
    internalRef.current = getInternal(grid);
  }

  const internal = internalRef.current;
  const disposedRef = useRef(false);
  const [state, setState] = useState<DataGridContextMenuState<TRowId, TColumnId> | null>(null);
  const stateRef = useRef<DataGridContextMenuState<TRowId, TColumnId> | null>(null);
  const optionsRef = useRef(options);
  const mountedRef = useRef(true);
  const executingRef = useRef(false);
  const customActions = options.actions ?? [];
  const actions = useMemo(
    () => (state ? mergeActions(grid, state, customActions) : []),
    [customActions, grid, state],
  );
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  optionsRef.current = options;

  useEffect(
    () => () => {
      mountedRef.current = false;
      stateRef.current = null;
    },
    [],
  );

  const close = useCallback(
    (closeOptions?: DataGridContextMenuCloseOptions) => {
      const current = stateRef.current;

      if (!current) {
        return;
      }

      stateRef.current = null;
      setState(null);
      optionsRef.current.onClose?.(current);

      if (closeOptions?.restoreFocus !== false) {
        const activeCell = grid.getState().activeCell;

        void internal.focus.requestFocus(activeCell ?? current.cell, "restore");
      }
    },
    [grid, internal],
  );

  const execute = useCallback(
    async (actionId: string): Promise<DataGridContextMenuActionResult> => {
      const current = stateRef.current;

      if (!current) {
        return { status: "unavailable", actionId, reason: "closed" };
      }

      if (executingRef.current) {
        return { status: "unavailable", actionId, reason: "busy" };
      }

      const action = actionsRef.current.find((entry) => entry.id === actionId);

      if (!action) {
        return { status: "unavailable", actionId, reason: "unknown" };
      }

      if (action.disabled) {
        return { status: "unavailable", actionId, reason: "disabled" };
      }

      executingRef.current = true;
      close();

      let result: DataGridContextMenuActionResult;

      try {
        await action.onSelect({ grid, state: current, close });

        // Select All intentionally moves the active cell to the first cell. The
        // menu closed before the action ran, so move focus to the new active cell.
        if (actionId === "select-all") {
          const activeCell = grid.getState().activeCell;

          if (activeCell) {
            void internal.focus.requestFocus(activeCell, "restore");
          }
        }

        result = { status: "success", actionId };
      } catch (error) {
        result = { status: "failed", actionId, error };
      } finally {
        executingRef.current = false;
      }

      if (mountedRef.current) {
        optionsRef.current.onResult?.(result);
      }

      return result;
    },
    [close, grid, internal],
  );

  const onContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLElement>) => {
      if (optionsRef.current.enabled === false || event.defaultPrevented) {
        return;
      }

      if (internal.store.getState().editing !== null) {
        return;
      }

      const target = event.target;

      if (!(target instanceof Element) || target.closest(INTERACTIVE_SELECTOR)) {
        return;
      }

      const cellElement = target.closest<HTMLElement>("[data-data-grid-cell]");

      if (!cellElement) {
        return;
      }

      const cell = internal.focus.getCellForElement(cellElement);

      if (!cell) {
        return;
      }

      const selected = optionsRef.current.shouldOpen?.({
        event,
        cell,
      });

      if (selected === false) {
        return;
      }

      const current = grid.getState();
      const capabilities = grid.getCapabilities();
      const insideRange = grid.isCellInRange(cell);
      const isActive = current.activeCell ? cellAddressesEqual(current.activeCell, cell) : false;
      const isSelected = current.selectedCell
        ? cellAddressesEqual(current.selectedCell, cell)
        : false;

      if (!insideRange && !isActive && !isSelected) {
        if (!capabilities.selectable) {
          return;
        }

        grid.selectCell(cell);
      }

      event.preventDefault();

      if (stateRef.current) {
        close({ restoreFocus: false });
      }

      const next: DataGridContextMenuState<TRowId, TColumnId> = {
        cell,
        clientX: event.clientX,
        clientY: event.clientY,
      };

      stateRef.current = next;
      setState(next);
      optionsRef.current.onOpen?.(next);
    },
    [close, grid, internal],
  );

  useEffect(() => {
    if (options.enabled === false) {
      close({ restoreFocus: false });
    }
  }, [close, options.enabled]);

  useEffect(
    () =>
      internal.subscribeDispose(() => {
        disposedRef.current = true;
        const current = stateRef.current;

        stateRef.current = null;
        setState(null);

        if (current) {
          optionsRef.current.onClose?.(current);
        }
      }),
    [internal],
  );

  useEffect(
    () =>
      grid.subscribeView(() => {
        const current = stateRef.current;

        if (!current) {
          return;
        }

        const view = grid.getView();

        if (
          !view.rowIds.includes(current.cell.rowId) ||
          !view.columnIds.includes(current.cell.columnId)
        ) {
          close({ restoreFocus: false });
        }
      }),
    [close, grid],
  );

  const contextMenuProps = useMemo<DataGridContextMenuProps>(
    () => ({ onContextMenu }),
    [onContextMenu],
  );

  return useMemo(
    () => ({ state, actions, contextMenuProps, close, execute }),
    [actions, close, contextMenuProps, execute, state],
  );
}

export type {
  DataGridContextMenuAction,
  DataGridContextMenuActionResult,
  DataGridContextMenuActionContext,
  DataGridContextMenuCloseOptions,
  DataGridContextMenuOptions,
  DataGridContextMenuProps,
  DataGridContextMenuResult,
  DataGridContextMenuState,
};
