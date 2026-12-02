import { validate as veeValidate } from "vee-validate";
import type { OrderRow } from "../data/orders.js";

export const ORDER_REGION_VALUES = [
  "APAC-VN",
  "APAC-SG",
  "NA-West",
  "NA-East",
  "EU-Central",
] as const;

export const ORDER_STATUS_VALUES = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;

export type VeeRuleFn = (value: unknown) => true | string;

export const orderFieldRules: Readonly<Record<string, VeeRuleFn>> = {
  customer: (value) => {
    const text = String(value ?? "").trim();
    if (text.length < 2) return "Customer must be at least 2 characters.";
    if (text.length > 80) return "Customer must be at most 80 characters.";
    return true;
  },
  region: (value) =>
    (ORDER_REGION_VALUES as readonly string[]).includes(String(value ?? ""))
      ? true
      : "Select a valid region.",
  status: (value) =>
    (ORDER_STATUS_VALUES as readonly string[]).includes(String(value ?? ""))
      ? true
      : "Select a valid status.",
  itemsCount: (value) => {
    const num = Number(value);
    if (!Number.isFinite(num) || !Number.isInteger(num)) return "Quantity must be a whole integer.";
    if (num < 1) return "Quantity must be at least 1.";
    if (num > 500) return "Quantity cannot exceed 500.";
    return true;
  },
  unitPrice: (value) => {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return "Unit price must be greater than $0.";
    if (num > 100_000) return "Unit price cannot exceed $100,000.";
    return true;
  },
  orderDate: (value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? "")) ? true : "Date must use YYYY-MM-DD format.",
  notes: (value) =>
    String(value ?? "").length <= 160 ? true : "Notes cannot exceed 160 characters.",
};

export function createRowRule(row: OrderRow, columnId: string): VeeRuleFn {
  const baseRule = orderFieldRules[columnId];
  return (value: unknown) => {
    if (baseRule) {
      const baseResult = baseRule(value);
      if (baseResult !== true) return baseResult;
    }
    if (columnId === "itemsCount" && row.express && Number(value) > 250) {
      return "Express orders are capped at 250 items.";
    }
    return true;
  };
}

export type VeeValidationResult = {
  readonly ok: boolean;
  readonly message: string | null;
  readonly durationMs: number;
};

/**
 * Validates a cell value using VeeValidate (`validate`) + cross-field row rules.
 */
export async function validateOrderFieldVee(
  row: OrderRow,
  columnId: string,
  candidateValue: unknown,
): Promise<VeeValidationResult> {
  const start = performance.now();
  const rule = createRowRule(row, columnId);
  const result = await veeValidate(candidateValue, rule, { name: columnId });

  return {
    ok: result.valid,
    message: result.errors[0] ?? null,
    durationMs: performance.now() - start,
  };
}
