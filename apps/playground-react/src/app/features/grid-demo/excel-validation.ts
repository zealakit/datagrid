import type {
  DataGridCellChange,
  DataGridEditContext,
  DataGridEditValidationResult,
} from "@zealakit/data-grid-react";
import { isOrderStatus, orderStatuses } from "./excel-types";
import type { Order } from "./excel-types";

const statusError = `Status must be one of: ${orderStatuses.join(", ")}.`;

export function validateOrderValue(columnId: string, value: unknown): DataGridEditValidationResult {
  if (columnId === "status") {
    return isOrderStatus(value) ? { valid: true } : { valid: false, error: statusError };
  }

  return String(value ?? "").trim()
    ? { valid: true }
    : { valid: false, error: `${columnId} is required` };
}

export function validateOrderEdit(
  context: DataGridEditContext<Order, number, string>,
): DataGridEditValidationResult {
  return validateOrderValue(String(context.column.id), context.value);
}

export function validateOrderCellChange(
  change: DataGridCellChange<Order, number, string>,
): DataGridEditValidationResult {
  return validateOrderValue(String(change.column.id), change.value);
}
