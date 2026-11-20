import { createCellAddress } from "./foundation/index.js";
import type { CellAddress } from "./foundation/index.js";
import type {
  CommitResult,
  EditingSession,
  EditingSessionId,
  GridStore,
  ResolvedCellRange,
} from "./types.js";

/**
 * Normalized keyboard input. Adapters translate browser events into this
 * shape; Core never imports DOM types.
 */
export type KeyboardInput = {
  /** Normalized key name (`ArrowUp`, `Tab`, …) or the printable character. */
  readonly key: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
  /**
   * True when the adapter considers the key a printable character. The
   * character itself is carried in `key`.
   */
  readonly isPrintable: boolean;
  /**
   * True while an IME composition is active. Composition input is never
   * treated as a grid command or type-to-edit.
   */
  readonly isComposing: boolean;
  /**
   * True when the active editor has claimed this key. Editor-owned input is
   * never processed by the grid.
   */
  readonly editorClaimsKey: boolean;
};

export type KeyboardIgnoreReason = "composing" | "editor-owned" | "modifier" | "unsupported";

export type KeyboardNoopReason =
  | "no-active-cell"
  | "editing-active"
  | "no-active-session"
  | "invalid-cell"
  | "commit-in-progress"
  | "read-only"
  | "selection-disabled"
  | "range-disabled";

/**
 * Minimal interaction state needed to decide whether a normalized key should be
 * claimed by the grid before command resolution runs.
 */
export type KeyboardIntentState = {
  readonly editing: boolean;
  readonly hasActiveCell: boolean;
};

/**
 * Synchronous keyboard policy shared by Core and adapters.
 *
 * Adapters must call `preventDefault` only when `intent.preventDefault` is true.
 * Command resolution still happens in `handleKeyboardInput`; this contract only
 * owns the browser-default claim decision.
 */
export type KeyboardIntent = {
  readonly preventDefault: boolean;
};

const NO_INTENT: KeyboardIntent = Object.freeze({ preventDefault: false });
const CLAIM_INTENT: KeyboardIntent = Object.freeze({ preventDefault: true });

/**
 * Resolves whether the grid claims a key before the asynchronous command runs.
 * Mirrors the `handleKeyboardInput` guards: composition, editor ownership,
 * modifiers, and missing active cells are never claimed.
 */
export function getKeyboardIntent(
  input: KeyboardInput,
  state: KeyboardIntentState,
): KeyboardIntent {
  if (input.isComposing || input.editorClaimsKey || input.altKey) {
    return NO_INTENT;
  }

  if ((input.ctrlKey || input.metaKey) && input.key !== "Home" && input.key !== "End") {
    return NO_INTENT;
  }

  if (state.editing) {
    return input.key === "Tab" || input.key === "Enter" || input.key === "Escape"
      ? CLAIM_INTENT
      : NO_INTENT;
  }

  if (!state.hasActiveCell) {
    return NO_INTENT;
  }

  if (
    input.key === "ArrowUp" ||
    input.key === "ArrowDown" ||
    input.key === "ArrowLeft" ||
    input.key === "ArrowRight" ||
    input.key === "Tab" ||
    input.key === "Enter" ||
    input.key === "F2" ||
    input.key === "Home" ||
    input.key === "End" ||
    input.key === "PageUp" ||
    input.key === "PageDown"
  ) {
    return CLAIM_INTENT;
  }

  if (input.key === "Escape") {
    return NO_INTENT;
  }

  return input.isPrintable ? CLAIM_INTENT : NO_INTENT;
}

export type NavigationDirection =
  | "up"
  | "down"
  | "left"
  | "right"
  | "next"
  | "previous"
  | "home"
  | "end"
  | "first"
  | "last"
  | "page-up"
  | "page-down";

export const DEFAULT_KEYBOARD_PAGE_ROW_COUNT = 10;

export type KeyboardOptions = {
  /**
   * Rows moved by PageUp/PageDown. Missing, non-finite, or non-positive values
   * fall back to `DEFAULT_KEYBOARD_PAGE_ROW_COUNT`.
   */
  readonly pageRowCount?: number;
};

export type KeyboardNavigation<TRowId, TColumnId> =
  | {
      readonly status: "moved";
      readonly from: CellAddress<TRowId, TColumnId>;
      readonly to: CellAddress<TRowId, TColumnId>;
      readonly direction: NavigationDirection;
    }
  | {
      readonly status: "clamped";
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly direction: NavigationDirection;
    }
  | {
      readonly status: "unavailable";
      readonly cell: CellAddress<TRowId, TColumnId>;
      readonly direction: NavigationDirection;
    };

export type KeyboardResult<TRowId, TColumnId> =
  | {
      readonly status: "ignored";
      readonly reason: KeyboardIgnoreReason;
    }
  | {
      readonly status: "noop";
      readonly reason: KeyboardNoopReason;
    }
  | {
      readonly status: "navigated";
      readonly navigation: KeyboardNavigation<TRowId, TColumnId>;
    }
  | {
      readonly status: "range-extended";
      readonly range: ResolvedCellRange<TRowId, TColumnId> | null;
      readonly navigation: KeyboardNavigation<TRowId, TColumnId>;
    }
  | {
      readonly status: "edit-started";
      readonly session: EditingSession<TRowId, TColumnId>;
      /**
       * The printable character that seeded the draft, or `null` for F2/Enter.
       * The session's `draftValue` is already authoritative; this is a handoff
       * hint for the adapter/editor.
       */
      readonly initialCharacter: string | null;
    }
  | {
      readonly status: "edit-cancelled";
      readonly sessionId: EditingSessionId;
      readonly cell: CellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-completed";
      readonly commit: CommitResult<TRowId, TColumnId>;
      readonly navigation: KeyboardNavigation<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-blocked";
      readonly commit: CommitResult<TRowId, TColumnId>;
    };

function resolveKeyboardPageRowCount(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 1
    ? Math.floor(value)
    : DEFAULT_KEYBOARD_PAGE_ROW_COUNT;
}

function getNavigationTarget<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
  from: CellAddress<TRowId, TColumnId>,
  direction: NavigationDirection,
  pageRowCount: number,
): KeyboardNavigation<TRowId, TColumnId> {
  const order = store.getNavigationOrder();
  const rowIndex = order.getRowIndex(from.rowId);
  const columnIndex = order.getColumnIndex(from.columnId);

  if (rowIndex === -1 || columnIndex === -1) {
    return { status: "unavailable", cell: from, direction };
  }

  const lastRowIndex = order.rowIds.length - 1;
  const lastColumnIndex = order.columnIds.length - 1;
  let nextRowIndex = rowIndex;
  let nextColumnIndex = columnIndex;

  switch (direction) {
    case "up":
      nextRowIndex -= 1;
      break;
    case "down":
      nextRowIndex += 1;
      break;
    case "left":
      nextColumnIndex -= 1;
      break;
    case "right":
      nextColumnIndex += 1;
      break;
    case "next":
      nextColumnIndex += 1;
      break;
    case "previous":
      nextColumnIndex -= 1;
      break;
    case "home":
      nextColumnIndex = 0;
      break;
    case "end":
      nextColumnIndex = lastColumnIndex;
      break;
    case "first":
      nextRowIndex = 0;
      nextColumnIndex = 0;
      break;
    case "last":
      nextRowIndex = lastRowIndex;
      nextColumnIndex = lastColumnIndex;
      break;
    case "page-up":
      nextRowIndex = Math.max(0, rowIndex - pageRowCount);
      break;
    case "page-down":
      nextRowIndex = Math.min(lastRowIndex, rowIndex + pageRowCount);
      break;
  }

  if (
    nextRowIndex < 0 ||
    nextRowIndex > lastRowIndex ||
    nextColumnIndex < 0 ||
    nextColumnIndex > lastColumnIndex
  ) {
    return { status: "clamped", cell: from, direction };
  }

  if (nextRowIndex === rowIndex && nextColumnIndex === columnIndex) {
    return { status: "clamped", cell: from, direction };
  }

  return {
    status: "moved",
    from,
    to: createCellAddress(
      order.rowIds[nextRowIndex] as TRowId,
      order.columnIds[nextColumnIndex] as TColumnId,
    ),
    direction,
  };
}

function navigate<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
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

function startEditing<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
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

async function commitThenNavigate<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
  session: EditingSession<TRowId, TColumnId>,
  direction: "down" | "up" | "next" | "previous",
): Promise<KeyboardResult<TRowId, TColumnId>> {
  const commit = await store.commitEdit(session.id);

  if (commit.status === "committed" || commit.status === "unchanged") {
    const from = store.getState().activeCell ?? session.cell;
    const navigation = store.getCapabilities().selectable
      ? navigate(store, from, direction, DEFAULT_KEYBOARD_PAGE_ROW_COUNT)
      : { status: "clamped" as const, cell: from, direction };

    return {
      status: "commit-completed",
      commit,
      navigation,
    };
  }

  return { status: "commit-blocked", commit };
}

function startOrEdit<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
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
export async function handleKeyboardInput<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
  input: KeyboardInput,
  options?: KeyboardOptions,
): Promise<KeyboardResult<TRowId, TColumnId>> {
  if (input.isComposing) {
    return { status: "ignored", reason: "composing" };
  }

  if (input.editorClaimsKey) {
    return { status: "ignored", reason: "editor-owned" };
  }

  if (input.altKey) {
    return { status: "ignored", reason: "modifier" };
  }

  if ((input.ctrlKey || input.metaKey) && input.key !== "Home" && input.key !== "End") {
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

      const direction: NavigationDirection =
        input.key === "ArrowUp"
          ? "up"
          : input.key === "ArrowDown"
            ? "down"
            : input.key === "ArrowLeft"
              ? "left"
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
        return commitThenNavigate(store, editing, input.shiftKey ? "up" : "down");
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
