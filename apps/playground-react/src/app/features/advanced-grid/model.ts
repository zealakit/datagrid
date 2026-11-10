import { z } from "zod";

/**
 * Playground-only data model for the Advanced Data Grid showcase.
 *
 * Nothing here is published: the grid package owns identity, selection,
 * editing and clipboard; this module owns the demo's employee records, its
 * column metadata, and the pure value/validation rules the editors use.
 */

export const ROLES = [
  "Engineer",
  "Designer",
  "Product Manager",
  "Data Analyst",
  "Support Lead",
] as const;

export type Role = (typeof ROLES)[number];

export const DEPARTMENTS = [
  "Engineering",
  "Design",
  "Product",
  "Data",
  "Customer Success",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const EMPLOYMENT_STATUSES = ["Active", "On leave", "Contract", "Probation"] as const;

export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const SKILLS = [
  "React",
  "TypeScript",
  "Node.js",
  "SQL",
  "Figma",
  "GraphQL",
  "Python",
  "Kubernetes",
] as const;

export type Skill = (typeof SKILLS)[number];

/**
 * Demo record. Fields are mutable because the grid never mutates application
 * data itself: the app applies committed values through `commitEdit` and
 * `commitCellChanges`. Empty values are modelled explicitly (`null`/`""`), so a
 * clipboard cut that clears a cell produces a truthful empty cell.
 */
export type Employee = {
  id: number;
  name: string;
  age: number | null;
  email: string;
  role: Role | "";
  skills: Skill[];
  department: Department | "";
  status: EmploymentStatus | "";
  joinDate: string;
  salary: number | null;
  active: boolean;
};

export type AdvancedColumnId =
  | "name"
  | "age"
  | "email"
  | "role"
  | "skills"
  | "department"
  | "status"
  | "joinDate"
  | "salary"
  | "active";

export type ColumnKind = "text" | "email" | "number" | "enum" | "multi-enum" | "date" | "boolean";

export type ColumnDefinition = {
  readonly id: AdvancedColumnId;
  readonly label: string;
  readonly kind: ColumnKind;
  /** Initial width in pixels passed to the grid sizing configuration. */
  readonly width: number;
  readonly minWidth: number;
  readonly maxWidth: number;
  readonly align: "left" | "right" | "center";
  /** Allowed values for enum and multi-enum columns. */
  readonly options?: readonly string[];
  /** Optional UI-library note shown in the column header. */
  readonly provider?: "antd" | "shadcn/ui" | "MUI";
};

/** Visual order. Frozen columns are always taken from the start of this list. */
export const COLUMN_ORDER: readonly AdvancedColumnId[] = [
  "name",
  "age",
  "email",
  "role",
  "skills",
  "department",
  "status",
  "joinDate",
  "salary",
  "active",
];

export const COLUMN_DEFINITIONS: Readonly<Record<AdvancedColumnId, ColumnDefinition>> = {
  name: {
    id: "name",
    label: "Name",
    kind: "text",
    width: 180,
    minWidth: 120,
    maxWidth: 320,
    align: "left",
    provider: "antd",
  },
  age: {
    id: "age",
    label: "Age",
    kind: "number",
    width: 84,
    minWidth: 70,
    maxWidth: 140,
    align: "right",
  },
  email: {
    id: "email",
    label: "Email",
    kind: "email",
    width: 240,
    minWidth: 160,
    maxWidth: 360,
    align: "left",
    provider: "shadcn/ui",
  },
  role: {
    id: "role",
    label: "Role",
    kind: "enum",
    width: 160,
    minWidth: 120,
    maxWidth: 240,
    align: "left",
    options: ROLES,
  },
  skills: {
    id: "skills",
    label: "Skills",
    kind: "multi-enum",
    width: 220,
    minWidth: 150,
    maxWidth: 340,
    align: "left",
    options: SKILLS,
  },
  department: {
    id: "department",
    label: "Department",
    kind: "enum",
    width: 170,
    minWidth: 120,
    maxWidth: 240,
    align: "left",
    options: DEPARTMENTS,
    provider: "MUI",
  },
  status: {
    id: "status",
    label: "Status",
    kind: "enum",
    width: 140,
    minWidth: 110,
    maxWidth: 200,
    align: "left",
    options: EMPLOYMENT_STATUSES,
  },
  joinDate: {
    id: "joinDate",
    label: "Join date",
    kind: "date",
    width: 140,
    minWidth: 120,
    maxWidth: 200,
    align: "left",
  },
  salary: {
    id: "salary",
    label: "Salary",
    kind: "number",
    width: 130,
    minWidth: 100,
    maxWidth: 220,
    align: "right",
  },
  active: {
    id: "active",
    label: "Active",
    kind: "boolean",
    width: 110,
    minWidth: 90,
    maxWidth: 160,
    align: "center",
  },
};

export const COLUMNS_IN_ORDER: readonly ColumnDefinition[] = COLUMN_ORDER.map(
  (id) => COLUMN_DEFINITIONS[id],
);

export function columnHeaderLabel(columnId: AdvancedColumnId): string {
  const definition = COLUMN_DEFINITIONS[columnId];

  return definition.provider ? `${definition.label} (${definition.provider})` : definition.label;
}

export function isAdvancedColumnId(value: string): value is AdvancedColumnId {
  return Object.hasOwn(COLUMN_DEFINITIONS, value);
}

export function columnOptions(columnId: AdvancedColumnId): readonly string[] {
  return COLUMN_DEFINITIONS[columnId].options ?? [];
}

export type ValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: string };

export type AdvancedColumnValidator = (
  columnId: AdvancedColumnId,
  value: unknown,
) => ValidationResult | Promise<ValidationResult>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const roleSchema = z.custom<Role | "">(
  (value) => typeof value === "string" && ROLES.some((role) => role === value),
  { message: "Choose a role" },
);
const departmentSchema = z.custom<Department | "">(
  (value) => typeof value === "string" && DEPARTMENTS.some((department) => department === value),
  { message: "Choose a department" },
);
const statusSchema = z.custom<EmploymentStatus | "">(
  (value) => typeof value === "string" && EMPLOYMENT_STATUSES.some((status) => status === value),
  { message: "Choose a status" },
);
const skillSchema = z.custom<Skill>(
  (value) => typeof value === "string" && SKILLS.some((skill) => skill === value),
  { message: "Skills must come from the list" },
);

/**
 * One schema is the source of truth for edit validation, paste validation, and
 * the React Hook Form resolver used by the showcase.
 */
export const employeeSchema = z.object({
  id: z.number().int(),
  name: z.string().trim().min(2, "Name needs at least 2 characters"),
  age: z
    .number()
    .int("Age must be a whole number between 18 and 70")
    .min(18, "Age must be a whole number between 18 and 70")
    .max(70, "Age must be a whole number between 18 and 70"),
  email: z.string().trim().regex(EMAIL_PATTERN, "Enter a valid email address"),
  role: roleSchema,
  skills: z.array(skillSchema).min(1, "Select at least one skill"),
  department: departmentSchema,
  status: statusSchema,
  joinDate: z.string().refine(isValidDate, "Choose a valid date"),
  salary: z
    .number()
    .min(1, "Salary must be between 1 and 1,000,000")
    .max(1_000_000, "Salary must be between 1 and 1,000,000"),
  active: z.boolean(),
});

/** Per-column fields reused for single-cell validation. */
export const COLUMN_SCHEMAS = {
  name: employeeSchema.shape.name,
  age: employeeSchema.shape.age,
  email: employeeSchema.shape.email,
  role: employeeSchema.shape.role,
  skills: employeeSchema.shape.skills,
  department: employeeSchema.shape.department,
  status: employeeSchema.shape.status,
  joinDate: employeeSchema.shape.joinDate,
  salary: employeeSchema.shape.salary,
  active: employeeSchema.shape.active,
} satisfies Record<AdvancedColumnId, z.ZodTypeAny>;

/**
 * Validation shared by the edit lifecycle and paste validation. The adapter
 * receives its structural `{ valid, error }` shape; Zod supplies the messages.
 */
export function validateColumnValue(columnId: AdvancedColumnId, value: unknown): ValidationResult {
  const result = COLUMN_SCHEMAS[columnId].safeParse(value);

  if (result.success) {
    return { valid: true };
  }

  const issue = result.error.issues[0];

  return { valid: false, error: issue?.message ?? "Invalid value" };
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

/**
 * Applies one committed value to a row in place.
 *
 * `null` is what the grid's cut/paste batch contract uses for a cleared cell,
 * so it maps to the column's empty representation. Returns `false` when the
 * value does not fit the column, in which case the row is left untouched.
 */
export function applyCellValue(row: Employee, columnId: AdvancedColumnId, value: unknown): boolean {
  switch (columnId) {
    case "name": {
      if (value === null) {
        row.name = "";
        return true;
      }

      if (typeof value !== "string") {
        return false;
      }

      row.name = value;
      return true;
    }
    case "email": {
      if (value === null) {
        row.email = "";
        return true;
      }

      if (typeof value !== "string") {
        return false;
      }

      row.email = value;
      return true;
    }
    case "age": {
      if (value === null) {
        row.age = null;
        return true;
      }

      if (typeof value !== "number" || !Number.isFinite(value)) {
        return false;
      }

      row.age = value;
      return true;
    }
    case "salary": {
      if (value === null) {
        row.salary = null;
        return true;
      }

      if (typeof value !== "number" || !Number.isFinite(value)) {
        return false;
      }

      row.salary = value;
      return true;
    }
    case "joinDate": {
      if (value === null) {
        row.joinDate = "";
        return true;
      }

      if (typeof value !== "string") {
        return false;
      }

      row.joinDate = value;
      return true;
    }
    case "role": {
      if (value === null) {
        row.role = "";
        return true;
      }

      if (typeof value !== "string" || !ROLES.some((role) => role === value)) {
        return false;
      }

      row.role = value as Role;
      return true;
    }
    case "department": {
      if (value === null) {
        row.department = "";
        return true;
      }

      if (typeof value !== "string" || !DEPARTMENTS.some((department) => department === value)) {
        return false;
      }

      row.department = value as Department;
      return true;
    }
    case "status": {
      if (value === null) {
        row.status = "";
        return true;
      }

      if (typeof value !== "string" || !EMPLOYMENT_STATUSES.some((status) => status === value)) {
        return false;
      }

      row.status = value as EmploymentStatus;
      return true;
    }
    case "skills": {
      if (value === null) {
        row.skills = [];
        return true;
      }

      if (
        !isStringArray(value) ||
        !value.every((entry) => SKILLS.some((skill) => skill === entry))
      ) {
        return false;
      }

      row.skills = [...value] as Skill[];
      return true;
    }
    case "active": {
      if (value === null) {
        row.active = false;
        return true;
      }

      if (typeof value !== "boolean") {
        return false;
      }

      row.active = value;
      return true;
    }
  }
}
