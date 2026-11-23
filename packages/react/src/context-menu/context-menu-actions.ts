import { cellAddressesEqual } from "@zealakit/datagrid-core/foundation";
import type {
  DataGrid,
  DataGridContextMenuAction,
  DataGridContextMenuActionContext,
  DataGridContextMenuState,
} from "../types/index.js";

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

type ActionLabels = Partial<Record<"copy" | "paste" | "cut" | "clear" | "select-all", string>>;

function createBuiltInActions<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  state: DataGridContextMenuState<TRowId, TColumnId>,
  labels: ActionLabels | undefined,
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
      label: labels?.["copy"] ?? "Copy",
      group: "clipboard",
      order: 10,
      shortcut: "Ctrl/Cmd+C",
      disabled: !capabilities.clipboard.copy || !canWriteClipboard,
      onSelect: copyAction,
    },
    {
      id: "paste",
      label: labels?.["paste"] ?? "Paste",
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
      label: labels?.["cut"] ?? "Cut",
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
      label: labels?.["clear"] ?? "Clear contents",
      group: "clipboard",
      order: 40,
      shortcut: "Delete",
      disabled: !capabilities.editable || !canEditSelection,
      onSelect: clearAction,
    },
    {
      id: "select-all",
      label: labels?.["select-all"] ?? "Select all",
      group: "selection",
      order: 100,
      shortcut: "Ctrl/Cmd+A",
      disabled: !capabilities.selectable || !capabilities.rangeSelectable,
      onSelect: selectAllAction,
    },
  ];
}

export function mergeActions<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  state: DataGridContextMenuState<TRowId, TColumnId>,
  custom: readonly DataGridContextMenuAction<TRow, TRowId, TColumnId>[],
  labels?: ActionLabels | undefined,
): DataGridContextMenuAction<TRow, TRowId, TColumnId>[] {
  const merged = new Map<string, DataGridContextMenuAction<TRow, TRowId, TColumnId>>();

  for (const action of createBuiltInActions(grid, state, labels)) {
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
