import { z } from "zod";
import { ROLES } from "@mock-data/employees";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const nameSchema = z.object({
  value: z.string().trim().min(2, "Name needs at least 2 characters"),
});

export const emailSchema = z.object({
  value: z.string().trim().regex(EMAIL_PATTERN, "Enter a valid email address"),
});

export const roleSchema = z.object({
  value: z.enum(ROLES),
});

export function schemaForColumn(columnId: string) {
  if (columnId === "email") {
    return emailSchema;
  }
  if (columnId === "name") {
    return nameSchema;
  }
  return roleSchema;
}

/** Shared Zod check for the editor form and grid `validateEdit`. */
export function validateEmployeeField(
  columnId: string,
  value: unknown,
): { readonly valid: true } | { readonly valid: false; readonly error: string } {
  const result = schemaForColumn(columnId).safeParse({ value: String(value ?? "") });
  if (result.success) {
    return { valid: true };
  }
  return {
    valid: false,
    error: result.error.issues[0]?.message ?? "Invalid value",
  };
}
