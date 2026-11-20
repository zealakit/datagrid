import type {
  DataGridCellAddress,
  DataGridCommitResult,
  DataGridEditingSession,
  DataGridEditingSessionId,
} from "./editing.js";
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

export type DataGridNavigationDirection =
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
  /**
   * Rows moved by PageUp/PageDown. Defaults to 10 when omitted or invalid.
   * A virtualized grid can pass its viewport row count.
   */
  readonly pageRowCount?: number;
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
};
