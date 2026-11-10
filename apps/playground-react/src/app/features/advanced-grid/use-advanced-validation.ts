import { useCallback } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type FieldPath, type Resolver } from "react-hook-form";
import {
  employeeSchema,
  type AdvancedColumnId,
  type AdvancedColumnValidator,
  type Employee,
  type ValidationResult,
} from "./model";

const EMPTY_EMPLOYEE: Employee = {
  id: 0,
  name: "",
  age: null,
  email: "",
  role: "",
  skills: [],
  department: "",
  status: "",
  joinDate: "",
  salary: null,
  active: false,
};

/**
 * The showcase uses React Hook Form + the shared Zod schema as its validation
 * engine. RHF owns the resolver/error state; the grid remains the owner of the
 * editing session and supplies this callback to `validateEdit` and
 * `validateCellChange`.
 */
export function useAdvancedValidation(): AdvancedColumnValidator {
  const form = useForm<Employee>({
    // The form resolver validates the same fields the grid edits; the cast only
    // bridges Zod's narrowed output (non-null numeric fields) to the mutable
    // demo row type, which uses null/empty strings for cleared cells.
    resolver: zodResolver(employeeSchema) as Resolver<Employee>,
    mode: "onChange",
    defaultValues: EMPTY_EMPLOYEE,
  });

  return useCallback(
    async (columnId: AdvancedColumnId, value: unknown): Promise<ValidationResult> => {
      const field = columnId as FieldPath<Employee>;

      form.setValue(field, value as never, {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      });

      const valid = await form.trigger(field, { shouldFocus: false });

      if (valid) {
        return { valid: true };
      }

      const error = form.getFieldState(field).error;

      return {
        valid: false,
        error: typeof error?.message === "string" ? error.message : "Invalid value",
      };
    },
    [form],
  );
}
