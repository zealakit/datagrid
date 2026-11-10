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

export function isAdvancedColumnId(value: string): value is AdvancedColumnId {
  return Object.hasOwn(COLUMN_DEFINITIONS, value);
}

export function columnOptions(columnId: AdvancedColumnId): readonly string[] {
  return COLUMN_DEFINITIONS[columnId].options ?? [];
}

export type ValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Validation shared by the edit lifecycle and paste validation. Returning the
 * adapter's structural `{ valid, error }` shape keeps the playground free of a
 * second validation state machine.
 */
export function validateColumnValue(columnId: AdvancedColumnId, value: unknown): ValidationResult {
  switch (columnId) {
    case "name": {
      if (typeof value !== "string" || value.trim().length < 2) {
        return { valid: false, error: "Name needs at least 2 characters" };
      }

      return { valid: true };
    }
    case "email": {
      if (typeof value !== "string" || !EMAIL_PATTERN.test(value.trim())) {
        return { valid: false, error: "Enter a valid email address" };
      }

      return { valid: true };
    }
    case "age": {
      if (typeof value !== "number" || !Number.isInteger(value) || value < 18 || value > 70) {
        return { valid: false, error: "Age must be a whole number between 18 and 70" };
      }

      return { valid: true };
    }
    case "salary": {
      if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 1_000_000) {
        return { valid: false, error: "Salary must be between 1 and 1,000,000" };
      }

      return { valid: true };
    }
    case "joinDate": {
      if (typeof value !== "string" || !isValidDate(value)) {
        return { valid: false, error: "Choose a valid date" };
      }

      return { valid: true };
    }
    case "role": {
      if (typeof value !== "string" || !ROLES.some((role) => role === value)) {
        return { valid: false, error: "Choose a role" };
      }

      return { valid: true };
    }
    case "department": {
      if (typeof value !== "string" || !DEPARTMENTS.some((department) => department === value)) {
        return { valid: false, error: "Choose a department" };
      }

      return { valid: true };
    }
    case "status": {
      if (typeof value !== "string" || !EMPLOYMENT_STATUSES.some((status) => status === value)) {
        return { valid: false, error: "Choose a status" };
      }

      return { valid: true };
    }
    case "skills": {
      if (!Array.isArray(value) || value.length === 0) {
        return { valid: false, error: "Select at least one skill" };
      }

      if (
        !value.every(
          (entry) => typeof entry === "string" && SKILLS.some((skill) => skill === entry),
        )
      ) {
        return { valid: false, error: "Skills must come from the list" };
      }

      return { valid: true };
    }
    case "active": {
      if (typeof value !== "boolean") {
        return { valid: false, error: "Choose Active or Inactive" };
      }

      return { valid: true };
    }
  }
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
