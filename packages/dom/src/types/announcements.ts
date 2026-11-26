import type { DataGridCellAddress } from "./editing.js";
import type { DataGridResolvedRange } from "./range.js";
import type { DataGridClipboardFailureReason } from "./clipboard-commands.js";

export type DataGridAnnouncementEvent<TRowId = unknown, TColumnId = unknown> =
  | {
      readonly type: "active-cell";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly previousCell: DataGridCellAddress<TRowId, TColumnId> | null;
    }
  | {
      readonly type: "range";
      readonly range: DataGridResolvedRange<TRowId, TColumnId> | null;
      readonly previousRange: DataGridResolvedRange<TRowId, TColumnId> | null;
    }
  | { readonly type: "edit-start"; readonly cell: DataGridCellAddress<TRowId, TColumnId> }
  | { readonly type: "edit-end"; readonly cell: DataGridCellAddress<TRowId, TColumnId> }
  | {
      readonly type: "edit-validation-failed";
      readonly cell: DataGridCellAddress<TRowId, TColumnId>;
      readonly error: unknown;
    }
  | {
      readonly type: "clipboard";
      readonly operation: "copy" | "cut" | "paste";
      readonly status: "success" | "failure";
      readonly reason?: DataGridClipboardFailureReason;
      readonly rows?: number;
      readonly columns?: number;
      readonly changes?: number;
    }
  | {
      readonly type: "clear";
      readonly status: "success" | "failure" | "unchanged";
      readonly cells?: number;
      readonly reason?: string;
    }
  | { readonly type: "history"; readonly action: "undo" | "redo" };

export type DataGridAnnouncementFormatter<TRowId = unknown, TColumnId = unknown> = (
  event: DataGridAnnouncementEvent<TRowId, TColumnId>,
) => string | null | undefined;

export type DataGridAnnouncementsOptions<TRowId = unknown, TColumnId = unknown> = {
  readonly enabled?: boolean;
  readonly politeness?: "polite" | "assertive";
  /** Collapse rapid range updates (for example pointer drags) before announcing. */
  readonly rangeDelayMs?: number;
  readonly format?: DataGridAnnouncementFormatter<TRowId, TColumnId>;
};

export type DataGridAnnouncementsResult = {
  /** Speak a message of the application's own through the same page-wide region. */
  readonly announce: (message: string) => void;
};
