import type {
  DataGridCellAddress,
  DataGridCommitResult,
  DataGridEditingSession,
  DataGridEditingSessionId,
} from "./editing.js";
import type { DataGridBoundaryEdge } from "./embedded.js";
import type { DataGridResolvedRange } from "./range.js";

export type DataGridKeyboardIgnoreReason =
  | "composing"
  | "editor-owned"
  | "modifier"
  | "unsupported";

export type DataGridKeyboardNoopReason =
  | "no-active-cell"
  | "editing-active"
  | "no-active-session"
  | "invalid-cell"
  | "commit-in-progress"
  | "read-only"
  | "selection-disabled"
  | "range-disabled";

export type DataGridKeyChord = {
  readonly key: string;
  readonly shift?: boolean;
  /** Ctrl or Cmd. */
  readonly mod?: boolean;
};

/** Intents that stay unbound until you bind them, so browser shortcuts keep working. */
export type DataGridKeyboardOptInIntentName = "fill-down" | "fill-right";

export type DataGridKeyboardIntentName =
  | "move-up"
  | "move-down"
  | "move-left"
  | "move-right"
  | "extend-up"
  | "extend-down"
  | "extend-left"
  | "extend-right"
  | "edge-up"
  | "edge-down"
  | "edge-left"
  | "edge-right"
  | "extend-edge-up"
  | "extend-edge-down"
  | "extend-edge-left"
  | "extend-edge-right"
  | "page-up"
  | "page-down"
  | "extend-page-up"
  | "extend-page-down"
  | "home"
  | "end"
  | "extend-home"
  | "extend-end"
  | "grid-start"
  | "grid-end"
  | "extend-grid-start"
  | "extend-grid-end"
  | "clear"
  | "select-row"
  | "select-column"
  | "select-all";

/**
 * Key binding overrides. A listed intent is bound to exactly the given chords (`null` or an empty
 * list disables it); unlisted intents keep their defaults.
 */
export type DataGridKeyboardBindings = Partial<
  Record<
    DataGridKeyboardIntentName | DataGridKeyboardOptInIntentName,
    readonly DataGridKeyChord[] | null
  >
>;

export type DataGridNavigationDirection =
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

export type DataGridKeyboardNavigation<TRowId, TColumnId> =
  | {
      readonly status: "moved";
      readonly from: DataGridCellAddress<TRowId, TColumnId>;
      readonly to: DataGridCellAddress<TRowId, TColumnId>;
      readonly direction: DataGridNavigationDirection;
    }
  | {
      readonly status: "clamped";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly direction: DataGridNavigationDirection;
    }
  | {
      readonly status: "unavailable";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly direction: DataGridNavigationDirection;
    };

/**
 * Adapter-owned keyboard outcome. Successful commands are distinct from
 * `noop`/`ignored`, and a blocked commit never appears as navigation.
 */
export type DataGridKeyboardResult<TRowId, TColumnId> =
  | {
      /** Delete/Backspace was pressed; the adapter started `clearSelectedCells`. */
      readonly status: "clear-requested";
    }
  | {
      /** An opt-in fill binding was pressed; the adapter started `fillSelection`. */
      readonly status: "fill-requested";
      readonly direction: "down" | "right";
    }
  | {
      readonly status: "selection-changed";
      readonly scope: "row" | "column" | "all";
      readonly range: DataGridResolvedRange<TRowId, TColumnId> | null;
    }
  | { readonly status: "ignored"; readonly reason: DataGridKeyboardIgnoreReason }
  | { readonly status: "noop"; readonly reason: DataGridKeyboardNoopReason }
  | {
      readonly status: "navigated";
      readonly navigation: DataGridKeyboardNavigation<TRowId, TColumnId>;
    }
  | {
      readonly status: "range-extended";
      readonly range: DataGridResolvedRange<TRowId, TColumnId> | null;
      readonly navigation: DataGridKeyboardNavigation<TRowId, TColumnId>;
    }
  | {
      readonly status: "edit-started";
      readonly session: DataGridEditingSession<TRowId, TColumnId>;
      readonly initialCharacter: string | null;
    }
  | {
      readonly status: "edit-cancelled";
      readonly sessionId: DataGridEditingSessionId;
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-completed";
      readonly commit: DataGridCommitResult<TRowId, TColumnId>;
      readonly navigation: DataGridKeyboardNavigation<TRowId, TColumnId>;
    }
  | {
      readonly status: "commit-blocked";
      readonly commit: DataGridCommitResult<TRowId, TColumnId>;
    };

export type DataGridKeyboardOptions<TRowId, TColumnId> = {
  /** Overrides for the default key bindings. */
  readonly bindings?: DataGridKeyboardBindings;
  /**
   * Rows moved by PageUp/PageDown. Defaults to 10 when omitted or invalid.
   * A virtualized grid can pass its viewport row count.
   */
  readonly pageRowCount?: number;
  /**
   * `"navigate"` (default) keeps Tab/Shift+Tab as grid navigation (the documented tradeoff).
   * `"exit"` leaves them to the browser while not editing, so focus moves out of the grid (the
   * WAI-ARIA data-grid default); the roving tabIndex makes the active cell the only tab stop.
   */
  readonly tabBehavior?: "navigate" | "exit";
  /**
   * Text direction used to swap ArrowLeft/ArrowRight before Core sees them. `"auto"` (default)
   * reads the computed `direction` of the focused container; Home/End stay logical.
   */
  readonly direction?: "ltr" | "rtl" | "auto";
  /** Where Enter moves after committing an edit (Shift+Enter reverses). Defaults to `"down"`. */
  readonly enterDirection?: "down" | "right" | "none";
  /**
   * Called once per keyboard action, after Core resolves it. Use it for status
   * bars and diagnostics; `ignored`/`noop` outcomes are reported too.
   */
  readonly onResult?: (result: DataGridKeyboardResult<TRowId, TColumnId>) => void;
  /**
   * Convenience callback for a commit blocked by validation, failure, or an
   * in-progress commit. Never called for successful navigation.
   */
  readonly onCommitBlocked?: (result: DataGridCommitResult<TRowId, TColumnId>) => void;
  /** When true, stops propagation of keyboard events consumed by the grid. */
  readonly stopPropagation?: boolean;
  /** Return true to let host containers handle the key event untouched. */
  readonly ignoreKey?: (event: KeyboardEvent) => boolean;
  /** Called when navigation hits a boundary edge or Escape is pressed outside editing. */
  readonly onBoundaryExit?: (edge: DataGridBoundaryEdge, event: KeyboardEvent) => void;
};
