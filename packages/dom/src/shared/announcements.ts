import type { DataGridAnnouncementEvent } from "../types/announcements.js";
import type { DataGridMessages } from "./messages.js";

function formatReason(reason: string | undefined): string {
  return reason ? reason.replaceAll("-", " ") : "unknown";
}

function pluralize(count: number, singular: string): string {
  return count === 1 ? singular : `${singular}s`;
}

export function formatDefaultAnnouncement<TRowId, TColumnId>(
  event: DataGridAnnouncementEvent<TRowId, TColumnId>,
  messages?: Partial<DataGridMessages>,
): string {
  switch (event.type) {
    case "active-cell":
      return `Row ${String(event.cell.rowId)}, column ${String(event.cell.columnId)}`;
    case "range":
      if (!event.range) {
        return "Range cleared";
      }

      return `Range row ${String(event.range.rowStart)} to ${String(
        event.range.rowEnd,
      )}, column ${String(event.range.columnStart)} to ${String(event.range.columnEnd)}`;
    case "edit-start":
      return `Editing row ${String(event.cell.rowId)}, column ${String(event.cell.columnId)}`;
    case "edit-end":
      return "Editing finished";
    case "edit-validation-failed":
      return messages?.invalidValue
        ? `${messages.invalidValue} ${String(event.error)}`
        : `Validation failed: ${String(event.error)}`;
    case "clipboard": {
      if (event.status === "failure") {
        const operation = event.operation.charAt(0).toUpperCase() + event.operation.slice(1);

        return `${operation} failed: ${formatReason(event.reason)}`;
      }

      const dimensions =
        event.rows !== undefined && event.columns !== undefined
          ? ` ${String(event.rows)} ${pluralize(event.rows, "row")} by ${String(event.columns)} ${pluralize(
              event.columns,
              "column",
            )}`
          : "";

      switch (event.operation) {
        case "copy":
          return `Copied${dimensions}`;
        case "cut":
          return `Cut${dimensions}`;
        case "paste":
          return `Pasted${dimensions}`;
        default:
          return "Clipboard updated";
      }
    }
    case "clear":
      if (event.status === "failure") {
        return `Clear failed: ${formatReason(event.reason)}`;
      }

      if (event.status === "unchanged") {
        return "Nothing to clear";
      }

      return `Cleared ${String(event.cells ?? 0)} ${pluralize(event.cells ?? 0, "cell")}`;
    case "history":
      return event.action === "undo" ? "Undo" : "Redo";
  }
}
