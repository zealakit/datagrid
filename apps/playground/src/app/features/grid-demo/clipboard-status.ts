import type { DataGridClipboardOperationResult } from "@zealamic/data-grid-react";

export function formatClipboardResult<TRowId, TColumnId>(
  result: DataGridClipboardOperationResult<TRowId, TColumnId>,
): string {
  if (result.status === "copied") {
    return `Copied ${result.rows}×${result.columns}`;
  }

  const changes = (count: number): string => `${count} ${count === 1 ? "change" : "changes"}`;

  if (result.status === "cut") {
    return `Cut ${result.rows}×${result.columns} (${changes(result.changes)})`;
  }

  if (result.status === "pasted") {
    return `Pasted ${result.rows}×${result.columns} (${changes(result.changes)})`;
  }

  const reason = result.reason.replaceAll("-", " ");
  const errors =
    result.errors && result.errors.length > 0
      ? ` · ${result.errors.length} validation error${result.errors.length === 1 ? "" : "s"}: ${String(result.errors[0]?.error ?? "")}`
      : "";

  return `Clipboard ${reason}${errors}`;
}
