import type {
  BeginEditOptions,
  CancelEditResult,
  CommitResult,
  EditingSession,
  EditingSessionId,
  StartEditingResult,
} from "../editing/index.js";
import type { CellAddress } from "../foundation/index.js";
import type { KeyboardBindings } from "./bindings.js";
import type { ExtendRangeResult, RangeChangeResult } from "../selection/index.js";
import type {
  GridNavigationOrder,
  ResolvedCellRange,
  ResolvedGridCapabilities,
} from "../view/index.js";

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

export type NavigationDirection =
  | "edge-up"
  | "edge-down"
  | "edge-left"
  | "edge-right"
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

export type KeyboardOptions = {
  /** Overrides for the default key bindings; see `KeyboardBindings`. */
  readonly bindings?: KeyboardBindings;
  /**
   * Rows moved by PageUp/PageDown. Missing, non-finite, or non-positive values
   * fall back to `DEFAULT_KEYBOARD_PAGE_ROW_COUNT`.
   */
  readonly pageRowCount?: number;
  /**
   * Where Enter moves after committing an edit: `"down"` (default; Shift+Enter goes up), `"right"`
   * (Shift+Enter left) or `"none"` (stay on the cell).
   */
  readonly enterDirection?: "down" | "right" | "none";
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
      /** Delete/Backspace on the selection; the adapter runs `clearSelectedCells`. */
      readonly status: "clear-requested";
    }
  | {
      /** An opt-in `fill-down` / `fill-right` binding; the adapter runs `fillSelection`. */
      readonly status: "fill-requested";
      readonly direction: "down" | "right";
    }
  | {
      readonly status: "selection-changed";
      readonly scope: "row" | "column" | "all";
      readonly range: ResolvedCellRange<TRowId, TColumnId> | null;
    }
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

/**
 * The slice of a grid store that keyboard handling reads and writes. A full `GridStore` satisfies
 * it, which keeps this domain independent of the composition root.
 */
export type KeyboardStore<TRowId, TColumnId> = {
  beginEdit(
    cell: CellAddress<TRowId, TColumnId>,
    options?: BeginEditOptions,
  ): StartEditingResult<TRowId, TColumnId>;
  cancelEdit(sessionId: EditingSessionId): CancelEditResult<TRowId, TColumnId>;
  commitEdit(sessionId: EditingSessionId): Promise<CommitResult<TRowId, TColumnId>>;
  extendRange(focus: CellAddress<TRowId, TColumnId>): ExtendRangeResult<TRowId, TColumnId>;
  getCapabilities(): ResolvedGridCapabilities;
  getNavigationOrder(): GridNavigationOrder<TRowId, TColumnId>;
  getRange(): ResolvedCellRange<TRowId, TColumnId> | null;
  getState(): {
    readonly activeCell: CellAddress<TRowId, TColumnId> | null;
    readonly editing: EditingSession<TRowId, TColumnId> | null;
  };
  selectCell(cell: CellAddress<TRowId, TColumnId> | null): void;
  selectRows(anchorRowId: TRowId, focusRowId: TRowId): RangeChangeResult<TRowId, TColumnId>;
  selectColumns(
    anchorColumnId: TColumnId,
    focusColumnId: TColumnId,
  ): RangeChangeResult<TRowId, TColumnId>;
  selectAll(): RangeChangeResult<TRowId, TColumnId>;
};
