import { parseClipboardText } from "@zealakit/datagrid-core/clipboard";
import type { GridStore } from "@zealakit/datagrid-core/grid";
import { emitGridAnnouncement } from "../shared/announcement-events.js";
import {
  clipboardDimensions,
  failedPaste,
  pasteValidationErrors,
  toClearCellsResult,
  toCopySelectionResult,
} from "../shared/commands.js";
import type { DataGrid, DataGridAnnouncementEvent } from "../types/index.js";

export function createClipboardMethods<TRow, TRowId, TColumnId>(
  store: GridStore<TRow, TRowId, TColumnId>,
  getGrid: () => DataGrid<TRow, TRowId, TColumnId>,
): Pick<
  DataGrid<TRow, TRowId, TColumnId>,
  "copySelection" | "cutSelection" | "pasteText" | "clearSelectedCells"
> {
  function announce(event: DataGridAnnouncementEvent<TRowId, TColumnId>): void {
    emitGridAnnouncement(getGrid(), event);
  }

  return {
    copySelection() {
      const result = store.copySelection();

      if (result.status === "copied") {
        const dimensions = clipboardDimensions(result.data);
        announce({
          type: "clipboard",
          operation: "copy",
          status: "success",
          ...dimensions,
        });
      } else {
        announce({
          type: "clipboard",
          operation: "copy",
          status: "failure",
          reason:
            result.status === "codec-failed"
              ? "codec-failed"
              : result.status === "disabled"
                ? "disabled"
                : result.status === "too-large"
                  ? "too-large"
                  : "no-selection",
        });
      }

      return toCopySelectionResult(result);
    },
    async cutSelection() {
      const planned = store.createCutPlan();

      if (planned.status !== "ready") {
        announce({
          type: "clipboard",
          operation: "cut",
          status: "failure",
          reason: planned.status === "not-editable" ? "not-editable" : planned.status,
        });

        if (planned.status === "not-editable") {
          return { status: "failed", reason: "not-editable", cells: planned.cells };
        }

        if (planned.status === "codec-failed") {
          return {
            status: "failed",
            reason: "codec-failed",
            cells: [planned.cell],
            error: planned.error,
          };
        }

        return { status: "failed", reason: planned.status };
      }

      const dimensions = clipboardDimensions(planned.plan.data);
      const result = await store.applyCut(planned.plan);

      if (result.status === "cut") {
        announce({
          type: "clipboard",
          operation: "cut",
          status: "success",
          ...dimensions,
          changes: result.changes.length,
        });

        return {
          status: "cut",
          text: planned.plan.text,
          ...dimensions,
          changes: result.changes.length,
        };
      }

      if (result.status === "unchanged") {
        announce({
          type: "clipboard",
          operation: "cut",
          status: "success",
          ...dimensions,
          changes: 0,
        });

        return {
          status: "unchanged",
          text: planned.plan.text,
          ...dimensions,
          changes: 0,
        };
      }

      if (result.status === "commit-failed") {
        announce({
          type: "clipboard",
          operation: "cut",
          status: "failure",
          reason: "commit-failed",
        });

        return {
          status: "failed",
          reason: "commit-failed",
          text: planned.plan.text,
          ...dimensions,
          error: result.error,
        };
      }

      if (result.status === "not-editable") {
        announce({
          type: "clipboard",
          operation: "cut",
          status: "failure",
          reason: "not-editable",
        });

        return {
          status: "failed",
          reason: "not-editable",
          text: planned.plan.text,
          ...dimensions,
          cells: result.cells,
        };
      }

      announce({
        type: "clipboard",
        operation: "cut",
        status: "failure",
        reason: result.status,
      });

      return {
        status: "failed",
        reason: result.status,
        text: planned.plan.text,
        ...dimensions,
      };
    },
    async pasteText(text, target) {
      const parsed = parseClipboardText(text, { mode: "lenient" });

      if (parsed.status === "invalid") {
        return failedPaste("parse-failed");
      }

      if (parsed.status === "too-large") {
        return failedPaste("too-large");
      }

      if (parsed.data.rows.length === 0) {
        return failedPaste("no-data");
      }

      const planned = target ? store.planPaste(parsed.data, target) : store.planPaste(parsed.data);

      if (planned.status !== "ready") {
        announce({
          type: "clipboard",
          operation: "paste",
          status: "failure",
          reason:
            planned.status === "not-editable"
              ? "not-editable"
              : planned.status === "codec-failed"
                ? "codec-failed"
                : planned.status,
        });

        if (planned.status === "not-editable") {
          return failedPaste("not-editable", undefined, planned.cells);
        }

        if (planned.status === "codec-failed") {
          return failedPaste("codec-failed", planned.error, [planned.cell]);
        }

        return failedPaste(planned.status);
      }

      const dimensions = clipboardDimensions(planned.plan.data);
      const result = await store.applyPaste(planned.plan);

      if (result.status === "pasted") {
        announce({
          type: "clipboard",
          operation: "paste",
          status: "success",
          ...dimensions,
          changes: result.changes.length,
        });

        return {
          status: "pasted",
          ...dimensions,
          changes: result.changes.length,
        };
      }

      if (result.status === "unchanged") {
        announce({
          type: "clipboard",
          operation: "paste",
          status: "success",
          ...dimensions,
          changes: 0,
        });

        return { status: "unchanged", ...dimensions, changes: 0 };
      }

      if (result.status === "validation-failed") {
        announce({
          type: "clipboard",
          operation: "paste",
          status: "failure",
          reason: "validation-failed",
        });

        return {
          status: "failed",
          reason: "validation-failed",
          errors: pasteValidationErrors(result.errors),
        };
      }

      if (result.status === "commit-failed") {
        announce({
          type: "clipboard",
          operation: "paste",
          status: "failure",
          reason: "commit-failed",
        });

        return { status: "failed", reason: "commit-failed", error: result.error };
      }

      if (result.status === "not-editable") {
        announce({
          type: "clipboard",
          operation: "paste",
          status: "failure",
          reason: "not-editable",
        });

        return failedPaste("not-editable", undefined, result.cells);
      }

      announce({
        type: "clipboard",
        operation: "paste",
        status: "failure",
        reason: result.status,
      });

      return failedPaste(result.status);
    },
    async clearSelectedCells() {
      const result = await store.clearSelectedCells();

      if (result.status === "cleared") {
        announce({
          type: "clear",
          status: "success",
          cells: result.changes.length,
        });
      } else if (result.status === "unchanged") {
        announce({ type: "clear", status: "unchanged" });
      } else if (result.status === "commit-failed") {
        announce({
          type: "clear",
          status: "failure",
          reason: "commit-failed",
        });
      } else if (result.status === "not-editable") {
        announce({
          type: "clear",
          status: "failure",
          reason: "not-editable",
        });
      } else {
        announce({
          type: "clear",
          status: "failure",
          reason: result.status,
        });
      }

      return toClearCellsResult(result);
    },
  };
}
