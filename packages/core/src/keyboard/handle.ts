import {
  DEFAULT_KEYBOARD_PAGE_ROW_COUNT,
  resolveKeyboardPageRowCount,
  getNavigationTarget,
} from "./navigation.js";
import { isDefaultChord, matchOptInIntent, resolveKeyboardBindings } from "./bindings.js";
import type { EditingSession } from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";
import type {
  KeyboardInput,
  KeyboardNavigation,
  KeyboardOptions,
  KeyboardResult,
  KeyboardStore,
  NavigationDirection,
} from "./types.js";

function navigate<TRowId, TColumnId>(
  store: KeyboardStore<TRowId, TColumnId>,
  from: CellAddress<TRowId, TColumnId>,
  direction: NavigationDirection,
  pageRowCount: number,
): KeyboardNavigation<TRowId, TColumnId> {
  const navigation = getNavigationTarget(store, from, direction, pageRowCount);

  if (navigation.status === "moved") {
    store.selectCell(navigation.to);
  }

  return navigation;
}

function startEditing<TRowId, TColumnId>(
  store: KeyboardStore<TRowId, TColumnId>,
  cell: CellAddress<TRowId, TColumnId>,
  initialCharacter: string | null,
): KeyboardResult<TRowId, TColumnId> {
  const result =
    initialCharacter === null
      ? store.beginEdit(cell)
      : store.beginEdit(cell, { initialDraftValue: initialCharacter });

  if (result.status === "started") {
    return {
      status: "edit-started",
      session: result.session,
      initialCharacter,
    };
  }

  if (result.status === "session-active") {
    return { status: "noop", reason: "editing-active" };
  }

  if (result.status === "not-editable") {
    return { status: "noop", reason: "read-only" };
  }

  return { status: "noop", reason: "invalid-cell" };
}

async function commitThenNavigate<TRowId, TColumnId>(
  store: KeyboardStore<TRowId, TColumnId>,
  session: EditingSession<TRowId, TColumnId>,
  direction: "down" | "up" | "left" | "right" | "next" | "previous" | "none",
): Promise<KeyboardResult<TRowId, TColumnId>> {
  const commit = await store.commitEdit(session.id);

  if (commit.status === "committed" || commit.status === "unchanged") {
    const from = store.getState().activeCell ?? session.cell;
    const navigation =
      store.getCapabilities().selectable && direction !== "none"
        ? navigate(store, from, direction, DEFAULT_KEYBOARD_PAGE_ROW_COUNT)
        : {
            status: "clamped" as const,
            cell: from,
            direction: direction === "none" ? ("down" as const) : direction,
          };

    return {
      status: "commit-completed",
      commit,
      navigation,
    };
  }

  return { status: "commit-blocked", commit };
}

function startOrEdit<TRowId, TColumnId>(
  store: KeyboardStore<TRowId, TColumnId>,
): KeyboardResult<TRowId, TColumnId> {
  const activeCell = store.getState().activeCell;

  if (!activeCell) {
    return { status: "noop", reason: "no-active-cell" };
  }

  return startEditing(store, activeCell, null);
}

/**
 * Resolves one normalized keyboard input against the store, coordinating the
 * existing selection and editing APIs. Core does not receive DOM events.
 */
export async function handleKeyboardInput<TRowId, TColumnId>(
  store: KeyboardStore<TRowId, TColumnId>,
  rawInput: KeyboardInput,
  options?: KeyboardOptions,
): Promise<KeyboardResult<TRowId, TColumnId>> {
  if (rawInput.isComposing) {
    return { status: "ignored", reason: "composing" };
  }

  if (rawInput.editorClaimsKey) {
    return { status: "ignored", reason: "editor-owned" };
  }

  if (rawInput.altKey) {
    return { status: "ignored", reason: "modifier" };
  }

  const optIn = matchOptInIntent(rawInput, options?.bindings);

  if (optIn !== null) {
    if (store.getState().editing !== null) {
      return { status: "noop", reason: "editing-active" };
    }

    return { status: "fill-requested", direction: optIn === "fill-down" ? "down" : "right" };
  }

  const input = resolveKeyboardBindings(rawInput, options?.bindings);

  if (input === null) {
    return { status: "ignored", reason: "unsupported" };
  }

  if ((input.ctrlKey || input.metaKey) && !isDefaultChord(input)) {
    return { status: "ignored", reason: "modifier" };
  }

  if (input.key.length === 0) {
    return { status: "ignored", reason: "unsupported" };
  }

  const state = store.getState();
  const activeCell = state.activeCell;
  const editing = state.editing;
  const capabilities = store.getCapabilities();
  const pageRowCount = resolveKeyboardPageRowCount(options?.pageRowCount);

  switch (input.key) {
    case "Home":
    case "End":
    case "PageUp":
    case "PageDown": {
      if (editing) {
        return { status: "noop", reason: "editing-active" };
      }

      if (!capabilities.selectable) {
        return { status: "noop", reason: "selection-disabled" };
      }

      if (!activeCell) {
        return { status: "noop", reason: "no-active-cell" };
      }

      if (input.shiftKey && !capabilities.rangeSelectable) {
        return { status: "noop", reason: "range-disabled" };
      }

      const commandModifier = input.ctrlKey || input.metaKey;
      const direction: NavigationDirection =
        input.key === "PageUp"
          ? "page-up"
          : input.key === "PageDown"
            ? "page-down"
            : commandModifier
              ? input.key === "Home"
                ? "first"
                : "last"
              : input.key === "Home"
                ? "home"
                : "end";

      if (input.shiftKey) {
        const navigation = getNavigationTarget(store, activeCell, direction, pageRowCount);

        if (navigation.status === "moved") {
          const extension = store.extendRange(navigation.to);

          if (extension.status === "invalid-cell") {
            return { status: "noop", reason: "invalid-cell" };
          }

          if (extension.status === "disabled") {
            return { status: "noop", reason: "range-disabled" };
          }
        }

        return {
          status: "range-extended",
          range: store.getRange(),
          navigation,
        };
      }

      return {
        status: "navigated",
        navigation: navigate(store, activeCell, direction, pageRowCount),
      };
    }

    case "ArrowUp":
    case "ArrowDown":
    case "ArrowLeft":
    case "ArrowRight": {
      if (editing) {
        return { status: "noop", reason: "editing-active" };
      }

      if (!capabilities.selectable) {
        return { status: "noop", reason: "selection-disabled" };
      }

      if (!activeCell) {
        return { status: "noop", reason: "no-active-cell" };
      }

      if (input.shiftKey && !capabilities.rangeSelectable) {
        return { status: "noop", reason: "range-disabled" };
      }

      const edge = input.ctrlKey || input.metaKey;
      const direction: NavigationDirection =
        input.key === "ArrowUp"
          ? edge
            ? "edge-up"
            : "up"
          : input.key === "ArrowDown"
            ? edge
              ? "edge-down"
              : "down"
            : input.key === "ArrowLeft"
              ? edge
                ? "edge-left"
                : "left"
              : edge
                ? "edge-right"
                : "right";

      if (input.shiftKey) {
        const navigation = getNavigationTarget(store, activeCell, direction, pageRowCount);

        if (navigation.status === "moved") {
          const extension = store.extendRange(navigation.to);

          if (extension.status === "invalid-cell") {
            return { status: "noop", reason: "invalid-cell" };
          }

          if (extension.status === "disabled") {
            return { status: "noop", reason: "range-disabled" };
          }
        }

        return {
          status: "range-extended",
          range: store.getRange(),
          navigation,
        };
      }

      return {
        status: "navigated",
        navigation: navigate(store, activeCell, direction, pageRowCount),
      };
    }

    case "Tab": {
      if (editing) {
        return commitThenNavigate(store, editing, input.shiftKey ? "previous" : "next");
      }

      if (!capabilities.selectable) {
        return { status: "noop", reason: "selection-disabled" };
      }

      if (!activeCell) {
        return { status: "noop", reason: "no-active-cell" };
      }

      return {
        status: "navigated",
        navigation: navigate(store, activeCell, input.shiftKey ? "previous" : "next", pageRowCount),
      };
    }

    case "Enter": {
      if (editing) {
        const enter = options?.enterDirection ?? "down";

        return commitThenNavigate(
          store,
          editing,
          enter === "none"
            ? "none"
            : enter === "right"
              ? input.shiftKey
                ? "left"
                : "right"
              : input.shiftKey
                ? "up"
                : "down",
        );
      }

      if (!capabilities.editable) {
        return { status: "noop", reason: "read-only" };
      }

      return startOrEdit(store);
    }

    case "Escape": {
      if (!editing) {
        return { status: "noop", reason: "no-active-session" };
      }

      const result = store.cancelEdit(editing.id);

      if (result.status === "cancelled") {
        return {
          status: "edit-cancelled",
          sessionId: result.sessionId,
          cell: result.cell,
        };
      }

      if (result.status === "commit-in-progress") {
        return { status: "noop", reason: "commit-in-progress" };
      }

      return { status: "noop", reason: "no-active-session" };
    }

    case "Delete":
    case "Backspace": {
      if (editing) {
        return { status: "noop", reason: "editing-active" };
      }

      if (!activeCell) {
        return { status: "noop", reason: "no-active-cell" };
      }

      if (!capabilities.editable) {
        return { status: "noop", reason: "read-only" };
      }

      return { status: "clear-requested" };
    }

    case "F2": {
      if (editing) {
        return { status: "noop", reason: "editing-active" };
      }

      if (!capabilities.editable) {
        return { status: "noop", reason: "read-only" };
      }

      return startOrEdit(store);
    }
  }

  const command = input.ctrlKey || input.metaKey;
  const lowerKey = input.key.toLowerCase();

  if ((input.key === " " && (input.shiftKey || command)) || (command && lowerKey === "a")) {
    if (editing) {
      return { status: "noop", reason: "editing-active" };
    }

    if (!capabilities.selectable) {
      return { status: "noop", reason: "selection-disabled" };
    }

    if (!capabilities.rangeSelectable) {
      return { status: "noop", reason: "range-disabled" };
    }

    if (!activeCell) {
      return { status: "noop", reason: "no-active-cell" };
    }

    const scope = command && lowerKey === "a" ? "all" : command ? "column" : "row";
    const result =
      scope === "all"
        ? store.selectAll()
        : scope === "column"
          ? store.selectColumns(activeCell.columnId, activeCell.columnId)
          : store.selectRows(activeCell.rowId, activeCell.rowId);

    if (result.status === "disabled") {
      return { status: "noop", reason: "range-disabled" };
    }

    if (result.status === "invalid-cell") {
      return { status: "noop", reason: "invalid-cell" };
    }

    return { status: "selection-changed", scope, range: store.getRange() };
  }

  if (!input.isPrintable) {
    return { status: "ignored", reason: "unsupported" };
  }

  if (editing) {
    return { status: "noop", reason: "editing-active" };
  }

  if (!activeCell) {
    return { status: "noop", reason: "no-active-cell" };
  }

  if (!capabilities.editable) {
    return { status: "noop", reason: "read-only" };
  }

  return startEditing(store, activeCell, input.key);
}
