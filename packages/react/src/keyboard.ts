import { useCallback } from "react";
import type { KeyboardEvent } from "react";
import { handleKeyboardInput } from "@zealamic/data-grid-core";
import type { KeyboardInput, KeyboardNavigation, KeyboardResult } from "@zealamic/data-grid-core";
import { isEditorTarget } from "./editor-target";
import { getInternal } from "./internal";
import type { FocusManager } from "./focus-manager";
import type { DataGrid, DataGridKeyboardHandler } from "./types";

const HANDLED_KEYBOARD_EVENT = Symbol("data-grid-keyboard-handled");

type MarkedEvent = Event & {
  [HANDLED_KEYBOARD_EVENT]?: true;
};

function getHistoryShortcut(event: KeyboardEvent<HTMLElement>): "undo" | "redo" | null {
  if (event.altKey || (!event.ctrlKey && !event.metaKey)) {
    return null;
  }

  const key = event.key.toLowerCase();

  if (key === "z") {
    return event.shiftKey ? "redo" : "undo";
  }

  if (key === "y" && event.ctrlKey && !event.metaKey && !event.shiftKey) {
    return "redo";
  }

  return null;
}

function normalizeKeyboardInput(event: KeyboardEvent<HTMLElement>): KeyboardInput {
  const isComposing = event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;
  const isPrintable = !isComposing && Array.from(event.key).length === 1;

  return {
    key: event.key,
    shiftKey: event.shiftKey,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
    metaKey: event.metaKey,
    isPrintable,
    isComposing,
    editorClaimsKey: event.defaultPrevented,
  };
}

/**
 * Prevents browser defaults only when the grid will actually claim the key.
 * In particular, printable characters and unclaimed arrows while editing must
 * remain available to the editor.
 */
function shouldPreventDefault(
  input: KeyboardInput,
  editing: boolean,
  hasActiveCell: boolean,
): boolean {
  if (
    input.isComposing ||
    input.editorClaimsKey ||
    input.ctrlKey ||
    input.altKey ||
    input.metaKey
  ) {
    return false;
  }

  if (editing) {
    return input.key === "Tab" || input.key === "Enter" || input.key === "Escape";
  }

  if (!hasActiveCell) {
    return false;
  }

  if (
    input.key === "ArrowUp" ||
    input.key === "ArrowDown" ||
    input.key === "ArrowLeft" ||
    input.key === "ArrowRight"
  ) {
    return true;
  }

  if (input.key === "Tab" || input.key === "Enter" || input.key === "F2") {
    return true;
  }

  if (input.key === "Escape") {
    return false;
  }

  return input.isPrintable;
}

function focusNavigation<TRowId, TColumnId>(
  navigation: KeyboardNavigation<TRowId, TColumnId>,
  focus: FocusManager<TRowId, TColumnId>,
): void {
  if (navigation.status === "moved") {
    void focus.requestFocus(navigation.to, "navigation");
    return;
  }

  void focus.requestFocus(navigation.cell, "navigation");
}

function applyFocus<TRowId, TColumnId>(
  result: KeyboardResult<TRowId, TColumnId>,
  focus: FocusManager<TRowId, TColumnId>,
): void {
  switch (result.status) {
    case "navigated":
      focusNavigation(result.navigation, focus);
      break;
    case "range-extended":
      focusNavigation(result.navigation, focus);
      break;
    case "commit-completed":
      focusNavigation(result.navigation, focus);
      break;
    case "edit-cancelled":
      void focus.requestFocus(result.cell, "restore");
      break;
    default:
      break;
  }
}

export function useDataGridKeyboard<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
): DataGridKeyboardHandler {
  const internal = getInternal(grid);

  return useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const nativeEvent = event.nativeEvent as MarkedEvent;

      if (nativeEvent[HANDLED_KEYBOARD_EVENT]) {
        return;
      }

      nativeEvent[HANDLED_KEYBOARD_EVENT] = true;

      const historyShortcut = getHistoryShortcut(event);

      if (historyShortcut) {
        if (event.defaultPrevented || isEditorTarget(event.target)) {
          return;
        }

        const history = internal.store.getHistoryState();
        const canApply = historyShortcut === "undo" ? history.canUndo : history.canRedo;

        if (!canApply || internal.store.getState().editing !== null) {
          return;
        }

        event.preventDefault();

        const pending = historyShortcut === "undo" ? internal.store.undo() : internal.store.redo();

        void pending.catch(() => {
          // History failures are surfaced through Core results/history state.
        });

        return;
      }

      const state = internal.store.getState();
      const input = normalizeKeyboardInput(event);

      if (shouldPreventDefault(input, state.editing !== null, state.activeCell !== null)) {
        event.preventDefault();
      }

      void handleKeyboardInput(internal.store, input)
        .then((result) => {
          applyFocus(result, internal.focus);
        })
        .catch(() => {
          // Core only rejects on invalid/disposed-store usage. There is no
          // user-facing error channel for keyboard dispatch.
        });
    },
    [internal],
  );
}
