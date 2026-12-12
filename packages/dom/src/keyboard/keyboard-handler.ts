import { getKeyboardIntent, handleKeyboardInput } from "@zealakit/datagrid/keyboard";
import type {
  KeyboardInput,
  KeyboardNavigation,
  KeyboardResult,
} from "@zealakit/datagrid/keyboard";
import { emitGridAnnouncement } from "../shared/announcement-events.js";
import { isEditorTarget } from "../shared/editor-target.js";
import { getInternal } from "../shared/internal.js";
import type { FocusManager } from "../shared/focus-manager.js";
import type { DataGrid, DataGridKeyboardOptions, DataGridKeyboardResult } from "../types/index.js";

/**
 * What the shared handler needs from a keyboard event. React synthetic events and native DOM events
 * (Vue, Svelte) both fit; `nativeEvent` is the underlying DOM event (it carries `isComposing` and the
 * "already handled" marker).
 */
export type GridKeyboardEvent = {
  readonly key: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
  readonly defaultPrevented: boolean;
  readonly target: EventTarget | null;
  readonly currentTarget: EventTarget | null;
  readonly nativeEvent: { readonly isComposing: boolean; readonly keyCode: number };
  preventDefault(): void;
  stopPropagation?(): void;
};

/** Wraps a native DOM keyboard event for `handleGridKeyDown` (Vue, Svelte, plain DOM). */
export function fromNativeKeyboardEvent(event: KeyboardEvent): GridKeyboardEvent {
  return {
    key: event.key,
    shiftKey: event.shiftKey,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
    metaKey: event.metaKey,
    get defaultPrevented() {
      return event.defaultPrevented;
    },
    target: event.target,
    currentTarget: event.currentTarget,
    nativeEvent: event,
    preventDefault: () => event.preventDefault(),
    stopPropagation: () => event.stopPropagation(),
  };
}

const HANDLED_KEYBOARD_EVENT = Symbol("data-grid-keyboard-handled");

type MarkedEvent = Event & {
  [HANDLED_KEYBOARD_EVENT]?: true;
};

function getHistoryShortcut(event: GridKeyboardEvent): "undo" | "redo" | null {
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

function isRtl(event: GridKeyboardEvent, direction: "ltr" | "rtl" | "auto" | undefined): boolean {
  if (direction === "rtl") {
    return true;
  }

  if (direction === "ltr" || typeof getComputedStyle === "undefined") {
    return false;
  }

  const element = event.currentTarget ?? (event.target instanceof Element ? event.target : null);

  return element instanceof Element && getComputedStyle(element).direction === "rtl";
}

/** Logical arrow keys: in RTL the physical left/right arrows swap. */
function logicalKey(key: string, rtl: boolean): string {
  if (!rtl) {
    return key;
  }

  return key === "ArrowLeft" ? "ArrowRight" : key === "ArrowRight" ? "ArrowLeft" : key;
}

function normalizeKeyboardInput(event: GridKeyboardEvent, key: string): KeyboardInput {
  const isComposing = event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;
  const isPrintable = !isComposing && Array.from(event.key).length === 1;

  return {
    key,
    shiftKey: event.shiftKey,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
    metaKey: event.metaKey,
    isPrintable,
    isComposing,
    editorClaimsKey: event.defaultPrevented,
  };
}

function isGridEntryKey(key: string): boolean {
  return (
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "ArrowLeft" ||
    key === "ArrowRight" ||
    key === "Enter" ||
    key === "F2"
  );
}

type TreeHandle = {
  getRowInfo(
    rowId: unknown,
  ): { canExpand: boolean; expanded: boolean; parentId: unknown } | undefined;
  /** `setExpanded` (tree) or `setGroupExpanded` (grouping). */
  setExpanded?(rowId: unknown, expanded: boolean): void;
  setGroupExpanded?(rowId: unknown, expanded: boolean): void;
};

/**
 * Treegrid keys (WAI-ARIA): on a tree row's first cell, ArrowRight expands a collapsed node and
 * ArrowLeft collapses an expanded one or moves to the parent. Everywhere else arrows navigate.
 */
function handleTreeKey<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  internal: ReturnType<typeof getInternal<TRow, TRowId, TColumnId>>,
  event: GridKeyboardEvent,
  state: ReturnType<typeof internal.store.getState>,
  key: string,
): boolean {
  if (
    (key !== "ArrowRight" && key !== "ArrowLeft") ||
    event.shiftKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.defaultPrevented ||
    state.editing !== null ||
    state.activeCell === null
  ) {
    return false;
  }

  const tree = (grid.getModule<TreeHandle>("tree") ?? grid.getModule<TreeHandle>("grouping"))?.api;
  const setExpanded = (id: unknown, open: boolean): void =>
    (tree?.setExpanded ?? tree?.setGroupExpanded)?.call(tree, id, open);
  const firstColumn = internal.store.getNavigationOrder().columnIds[0];

  if (!tree || !Object.is(state.activeCell.columnId, firstColumn)) {
    return false;
  }

  const rowId = state.activeCell.rowId;
  const info = tree.getRowInfo(rowId);

  if (!info) {
    return false;
  }

  if (key === "ArrowRight" && info.canExpand && !info.expanded) {
    event.preventDefault();
    setExpanded(rowId, true);
    return true;
  }

  if (key === "ArrowLeft") {
    if (info.canExpand && info.expanded) {
      event.preventDefault();
      setExpanded(rowId, false);
      return true;
    }

    if (info.parentId !== null && info.parentId !== undefined) {
      const parent = { rowId: info.parentId as TRowId, columnId: state.activeCell.columnId };

      event.preventDefault();
      internal.store.selectCell(parent);
      void internal.focus.requestFocus(parent, "navigation");
      return true;
    }
  }

  return false;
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

function toDataGridKeyboardResult<TRowId, TColumnId>(
  result: KeyboardResult<TRowId, TColumnId>,
): DataGridKeyboardResult<TRowId, TColumnId> {
  switch (result.status) {
    case "clear-requested":
      return { status: "clear-requested" };
    case "fill-requested":
      return { status: "fill-requested", direction: result.direction };
    case "selection-changed":
      return { status: "selection-changed", scope: result.scope, range: result.range };
    case "ignored":
      return { status: "ignored", reason: result.reason };
    case "noop":
      return { status: "noop", reason: result.reason };
    case "navigated":
      return { status: "navigated", navigation: result.navigation };
    case "range-extended":
      return {
        status: "range-extended",
        range: result.range,
        navigation: result.navigation,
      };
    case "edit-started":
      return {
        status: "edit-started",
        session: result.session,
        initialCharacter: result.initialCharacter,
      };
    case "edit-cancelled":
      return {
        status: "edit-cancelled",
        sessionId: result.sessionId,
        cell: result.cell,
      };
    case "commit-completed":
      return {
        status: "commit-completed",
        commit: result.commit,
        navigation: result.navigation,
      };
    case "commit-blocked":
      return { status: "commit-blocked", commit: result.commit };
  }
}

/**
 * The keyboard bridge shared by every adapter: normalizes the event, resolves Core intents, moves
 * focus and reports results. Returns without effect when another grid handler already handled the event.
 */
export function handleGridKeyDown<TRow, TRowId, TColumnId>(
  grid: DataGrid<TRow, TRowId, TColumnId>,
  event: GridKeyboardEvent,
  options: DataGridKeyboardOptions<TRowId, TColumnId> = {},
): void {
  const internal = getInternal(grid);
  const embedded = grid.embedded;
  const {
    onResult,
    onCommitBlocked,
    pageRowCount,
    bindings,
    enterDirection,
    tabBehavior = embedded?.tabBehavior,
    direction,
    stopPropagation = embedded?.stopKeyPropagation ?? false,
    ignoreKey = embedded?.ignoreKey,
    onBoundaryExit = embedded?.onBoundaryExit,
  } = options;

  if (ignoreKey?.(event.nativeEvent as KeyboardEvent)) {
    return;
  }

  const nativeEvent = event.nativeEvent as unknown as MarkedEvent;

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
    if (stopPropagation) {
      event.stopPropagation?.();
    }

    const pending = historyShortcut === "undo" ? internal.store.undo() : internal.store.redo();

    void pending
      .then((result) => {
        if (result.status === "undone" || result.status === "redone") {
          emitGridAnnouncement(grid, {
            type: "history",
            action: result.status === "undone" ? "undo" : "redo",
          });
        }
      })
      .catch(() => {
        // History failures are surfaced through Core results/history state.
      });

    return;
  }

  const state = internal.store.getState();
  const key = logicalKey(event.key, isRtl(event, direction));
  const input = normalizeKeyboardInput(event, key);

  if (
    tabBehavior === "exit" &&
    input.key === "Tab" &&
    state.editing === null &&
    !input.isComposing &&
    !input.editorClaimsKey &&
    !input.ctrlKey &&
    !input.altKey &&
    !input.metaKey
  ) {
    // Leave Tab to the browser: the roving tabIndex lets focus move out of the grid.
    return;
  }

  if (
    state.activeCell === null &&
    state.editing === null &&
    isGridEntryKey(input.key) &&
    !input.isComposing &&
    !input.editorClaimsKey &&
    !input.ctrlKey &&
    !input.altKey &&
    !input.metaKey
  ) {
    const order = internal.store.getNavigationOrder();
    const rowId = order.rowIds[0];
    const columnId = order.columnIds[0];

    if (rowId !== undefined && columnId !== undefined) {
      const cell = { rowId, columnId };
      event.preventDefault();
      if (stopPropagation) {
        event.stopPropagation?.();
      }
      internal.store.selectCell(cell);
      void internal.focus.requestFocus(cell, "navigation");
      return;
    }
  }

  if (handleTreeKey(grid, internal, event, state, key)) {
    if (stopPropagation) {
      event.stopPropagation?.();
    }
    return;
  }

  if (onBoundaryExit && state.editing === null && !input.isComposing && !input.editorClaimsKey) {
    if (input.key === "Escape" && !input.ctrlKey && !input.altKey && !input.metaKey) {
      event.preventDefault();
      if (stopPropagation) {
        event.stopPropagation?.();
      }
      onBoundaryExit("escape", event.nativeEvent as KeyboardEvent);
      return;
    }

    if (
      state.activeCell !== null &&
      !input.shiftKey &&
      !input.ctrlKey &&
      !input.altKey &&
      !input.metaKey
    ) {
      const order = internal.store.getNavigationOrder();
      const rIdx = order.getRowIndex(state.activeCell.rowId);
      const cIdx = order.getColumnIndex(state.activeCell.columnId);
      let edge: "top" | "bottom" | "left" | "right" | null = null;
      if (input.key === "ArrowUp" && rIdx === 0) edge = "top";
      else if (input.key === "ArrowDown" && rIdx === order.rowIds.length - 1) edge = "bottom";
      else if (input.key === "ArrowLeft" && cIdx === 0) edge = "left";
      else if (input.key === "ArrowRight" && cIdx === order.columnIds.length - 1) edge = "right";
      if (edge !== null) {
        event.preventDefault();
        if (stopPropagation) {
          event.stopPropagation?.();
        }
        onBoundaryExit(edge, event.nativeEvent as KeyboardEvent);
        return;
      }
    }
  }

  const intent = getKeyboardIntent(
    input,
    {
      editing: state.editing !== null,
      hasActiveCell: state.activeCell !== null,
    },
    bindings ? { bindings } : undefined,
  );

  if (intent.preventDefault) {
    event.preventDefault();
    if (stopPropagation) {
      event.stopPropagation?.();
    }
  }

  void handleKeyboardInput(
    internal.store,
    input,
    pageRowCount === undefined && bindings === undefined && enterDirection === undefined
      ? undefined
      : {
          ...(pageRowCount === undefined ? {} : { pageRowCount }),
          ...(bindings === undefined ? {} : { bindings }),
          ...(enterDirection === undefined ? {} : { enterDirection }),
        },
  )
    .then((result) => {
      applyFocus(result, internal.focus);

      if (result.status === "clear-requested") {
        void internal.store.clearSelectedCells().catch(() => {
          // Clear failures surface through Core results and application data callbacks.
        });
      }

      if (result.status === "fill-requested") {
        void internal.store.fillSelection(result.direction).catch(() => {
          // Fill failures surface through Core results.
        });
      }

      const publicResult = toDataGridKeyboardResult(result);

      onResult?.(publicResult);

      if (publicResult.status === "commit-blocked") {
        onCommitBlocked?.(publicResult.commit);
      }
    })
    .catch(() => {
      // Core only rejects on invalid/disposed-store usage. There is no
      // user-facing error channel for keyboard dispatch.
    });
}
