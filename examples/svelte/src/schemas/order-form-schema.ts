import { z } from "zod";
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

export const orderFieldSchemas = {
  customer: z
    .string({ error: "Customer must be text." })
    .trim()
    .min(2, "Customer must be at least 2 characters.")
    .max(80, "Customer must be at most 80 characters."),
  region: z.enum(ORDER_REGION_VALUES, {
    error: "Select a valid region.",
  }),
  status: z.enum(ORDER_STATUS_VALUES, {
    error: "Select a valid status.",
  }),
  itemsCount: z.coerce
    .number({ error: "Quantity must be a number." })
    .int("Quantity must be a whole integer.")
    .min(1, "Quantity must be at least 1.")
    .max(500, "Quantity cannot exceed 500."),
  unitPrice: z.coerce
    .number({ error: "Unit price must be a number." })
    .finite("Unit price must be finite.")
    .positive("Unit price must be greater than $0.")
    .max(100_000, "Unit price cannot exceed $100,000."),
  orderDate: z
    .string({ error: "Order date is required." })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format."),
  express: z.boolean(),
  notes: z.string().max(160, "Notes cannot exceed 160 characters."),
} as const;

export const orderRowSchema = z
  .object({
    id: z.string().min(1),
    orderCode: z.string().min(1),
    ...orderFieldSchemas,
  })
  .superRefine((data, ctx) => {
    if (data.express && data.itemsCount > 250) {
      ctx.addIssue({
        code: "custom",
        path: ["itemsCount"],
        message: "Express orders are capped at 250 items.",
      });
    }
  });

export type ZodFieldValidationResult = {
  readonly ok: boolean;
  readonly message: string | null;
  readonly durationMs: number;
};

/**
 * Validates a single cell candidate against its field schema and cross-field
 * row invariants, returning measured validation time in milliseconds.
 */
export function validateOrderField(
  row: OrderRow,
  columnId: string,
  candidateValue: unknown,
): ZodFieldValidationResult {
  const start = performance.now();

  if (!(columnId in orderFieldSchemas)) {
    return { ok: true, message: null, durationMs: performance.now() - start };
  }

  const fieldSchema = orderFieldSchemas[columnId as keyof typeof orderFieldSchemas];
  const fieldResult = fieldSchema.safeParse(candidateValue);

  if (!fieldResult.success) {
    return {
      ok: false,
      message: fieldResult.error.issues[0]?.message ?? "Invalid value.",
      durationMs: performance.now() - start,
    };
  }

  // Cross-field check (e.g. express + itemsCount > 250)
  const candidateRow: OrderRow = {
    ...row,
    [columnId]: fieldResult.data,
  };
  const rowResult = orderRowSchema.safeParse(candidateRow);

  if (!rowResult.success) {
    return {
      ok: false,
      message: rowResult.error.issues[0]?.message ?? "Row constraint failed.",
      durationMs: performance.now() - start,
    };
  }

  return { ok: true, message: null, durationMs: performance.now() - start };
}
