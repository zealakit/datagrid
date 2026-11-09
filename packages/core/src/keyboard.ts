import { createCellAddress } from "./identity";
import type { CellAddress } from "./identity";
import type {
  CommitResult,
  EditingSession,
  EditingSessionId,
  GridStore,
  ResolvedCellRange,
} from "./types";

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
  | "commit-in-progress";

export type NavigationDirection = "up" | "down" | "left" | "right" | "next" | "previous";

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

function sameValueZero(left: unknown, right: unknown): boolean {
  return (
    left === right ||
    (typeof left === "number" &&
      typeof right === "number" &&
      Number.isNaN(left) &&
      Number.isNaN(right))
  );
}

function findIdIndex(ids: readonly unknown[], id: unknown): number {
  return ids.findIndex((candidate) => sameValueZero(candidate, id));
}

function getNavigationTarget<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
  from: CellAddress<TRowId, TColumnId>,
  direction: NavigationDirection,
): KeyboardNavigation<TRowId, TColumnId> {
  const { rowIds, columnIds } = store.getNavigationOrder();
  const rowIndex = findIdIndex(rowIds, from.rowId);
  const columnIndex = findIdIndex(columnIds, from.columnId);

  if (rowIndex === -1 || columnIndex === -1) {
    return { status: "unavailable", cell: from, direction };
  }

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
  }

  if (
    nextRowIndex < 0 ||
    nextRowIndex >= rowIds.length ||
    nextColumnIndex < 0 ||
    nextColumnIndex >= columnIds.length
  ) {
    return { status: "clamped", cell: from, direction };
  }

  return {
    status: "moved",
    from,
    to: createCellAddress(rowIds[nextRowIndex] as TRowId, columnIds[nextColumnIndex] as TColumnId),
    direction,
  };
}

function navigate<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
  from: CellAddress<TRowId, TColumnId>,
  direction: NavigationDirection,
): KeyboardNavigation<TRowId, TColumnId> {
  const navigation = getNavigationTarget(store, from, direction);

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

    return {
      status: "commit-completed",
      commit,
      navigation: navigate(store, from, direction),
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
): Promise<KeyboardResult<TRowId, TColumnId>> {
  if (input.isComposing) {
    return { status: "ignored", reason: "composing" };
  }

  if (input.editorClaimsKey) {
    return { status: "ignored", reason: "editor-owned" };
  }

  if (input.ctrlKey || input.altKey || input.metaKey) {
    return { status: "ignored", reason: "modifier" };
  }

  if (input.key.length === 0) {
    return { status: "ignored", reason: "unsupported" };
  }

  const state = store.getState();
  const activeCell = state.activeCell;
  const editing = state.editing;

  switch (input.key) {
    case "ArrowUp":
    case "ArrowDown":
    case "ArrowLeft":
    case "ArrowRight": {
      if (editing) {
        return { status: "noop", reason: "editing-active" };
      }

      if (!activeCell) {
        return { status: "noop", reason: "no-active-cell" };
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
        const navigation = getNavigationTarget(store, activeCell, direction);

        if (navigation.status === "moved") {
          const extension = store.extendRange(navigation.to);

          if (extension.status === "invalid-cell") {
            return { status: "noop", reason: "invalid-cell" };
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
        navigation: navigate(store, activeCell, direction),
      };
    }

    case "Tab": {
      if (editing) {
        return commitThenNavigate(store, editing, input.shiftKey ? "previous" : "next");
      }

      if (!activeCell) {
        return { status: "noop", reason: "no-active-cell" };
      }

      return {
        status: "navigated",
        navigation: navigate(store, activeCell, input.shiftKey ? "previous" : "next"),
      };
    }

    case "Enter": {
      if (editing) {
        return commitThenNavigate(store, editing, input.shiftKey ? "up" : "down");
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

  return startEditing(store, activeCell, input.key);
}
