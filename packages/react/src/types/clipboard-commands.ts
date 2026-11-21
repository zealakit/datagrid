import type { ClipboardEventHandler } from "react";
import type { DataGridCellAddress, DataGridCellChangeError } from "./editing.js";

export type DataGridClipboardFailureReason =
  | "no-selection"
  | "no-data"
  | "no-target"
  | "invalid-target"
  | "not-configured"
  | "editing-active"
  | "in-progress"
  | "stale"
  | "commit-failed"
  | "validation-failed"
  | "duplicate"
  | "invalid-plan"
  | "unavailable"
  | "parse-failed"
  | "too-large"
  | "disabled"
  | "not-editable"
  | "codec-failed";

export type DataGridClipboardOperationResult<TRowId, TColumnId> =
  | {
      readonly operation: "copy";
      readonly status: "copied";
      readonly rows: number;
      readonly columns: number;
    }
  | {
      readonly operation: "cut";
      readonly status: "cut";
      readonly rows: number;
      readonly columns: number;
      readonly changes: number;
    }
  | {
      readonly operation: "paste";
      readonly status: "pasted";
      readonly rows: number;
      readonly columns: number;
      readonly changes: number;
      /** Rows/columns dropped by `pasteOverflow: "clip"`; absent when everything fit. */
      readonly clipped?: { readonly rows: number; readonly columns: number };
    }
  | {
      readonly operation: "copy" | "cut" | "paste";
      readonly status: "failed";
      readonly reason: DataGridClipboardFailureReason;
      readonly errors?: readonly DataGridCellChangeError<TRowId, TColumnId>[];
      readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
      readonly error?: unknown;
    };

export type DataGridClipboardOptions<TRowId, TColumnId> = {
  /**
   * What to do when pasted data does not fit below/right of the target. `"reject"` (default for
   * hooks and Base) fails with `invalid-target`; `"clip"` pastes the part that fits.
   */
  readonly pasteOverflow?: "reject" | "clip";
  /**
   * Formats written on copy/cut and read on paste. `"text"` (TSV) is always written; `"html"` also
   * writes a `<table>` and reads one on paste (Excel, Google Sheets, LibreOffice). The typed cache of
   * our own copies always wins. Defaults to `["text"]` for hooks and Base, `["text", "html"]` in Prebuilt.
   */
  readonly formats?: readonly ("text" | "html")[];
  /**
   * `"tile"` repeats a pasted block over a larger selected range that is a whole multiple of it.
   * Defaults to `"none"` for hooks and Base, `"tile"` in Prebuilt.
   */
  readonly pasteFill?: "none" | "tile";
  readonly onResult?: (result: DataGridClipboardOperationResult<TRowId, TColumnId>) => void;
};

export type DataGridClipboardProps = {
  readonly onCopy: ClipboardEventHandler<HTMLElement>;
  readonly onCut: ClipboardEventHandler<HTMLElement>;
  readonly onPaste: ClipboardEventHandler<HTMLElement>;
};

export type DataGridClipboardResult = {
  readonly clipboardProps: DataGridClipboardProps;
};

/**
 * Result of copying the current selection through the adapter command API.
 * The payload is TSV text so applications can write it to the system clipboard
 * from a toolbar or context menu.
 */
export type DataGridCopySelectionResult<TRowId, TColumnId> =
  | {
      readonly status: "copied";
      readonly text: string;
      readonly rows: number;
      readonly columns: number;
    }
  | { readonly status: "no-selection" }
  | { readonly status: "disabled" }
  /** The selection exceeds the copy limit (100 000 cells); `cells` is its size. */
  | { readonly status: "too-large"; readonly cells: number }
  | {
      readonly status: "failed";
      readonly reason: "codec-failed";
      readonly cells: readonly DataGridCellAddress<TRowId, TColumnId>[];
      readonly error: unknown;
    };

export type DataGridCutSelectionResult<TRowId, TColumnId> =
  | {
      readonly status: "cut";
      readonly text: string;
      readonly rows: number;
      readonly columns: number;
      readonly changes: number;
    }
  | {
      readonly status: "unchanged";
      readonly text: string;
      readonly rows: number;
      readonly columns: number;
      readonly changes: 0;
    }
  | {
      readonly status: "failed";
      readonly reason: DataGridClipboardFailureReason;
      /** Present when a cut plan was created before the clear failed. */
      readonly text?: string;
      readonly rows?: number;
      readonly columns?: number;
      readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
      readonly error?: unknown;
    };

export type DataGridPasteTextResult<TRowId, TColumnId> =
  | {
      readonly status: "pasted";
      readonly rows: number;
      readonly columns: number;
      readonly changes: number;
    }
  | {
      readonly status: "unchanged";
      readonly rows: number;
      readonly columns: number;
      readonly changes: 0;
    }
  | {
      readonly status: "failed";
      readonly reason: DataGridClipboardFailureReason;
      readonly errors?: readonly DataGridCellChangeError<TRowId, TColumnId>[];
      readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
      readonly error?: unknown;
    };

export type DataGridClearCellsResult<TRowId, TColumnId> =
  | { readonly status: "cleared"; readonly cells: number }
  | { readonly status: "unchanged" }
  | {
      readonly status: "failed";
      readonly reason:
        | "no-selection"
        | "not-configured"
        | "editing-active"
        | "in-progress"
        | "commit-failed"
        | "not-editable";
      readonly cells?: readonly DataGridCellAddress<TRowId, TColumnId>[];
      readonly error?: unknown;
    };
