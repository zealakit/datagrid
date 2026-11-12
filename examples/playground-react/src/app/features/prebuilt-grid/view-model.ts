/**
 * Playground-owned search, filtering and sorting.
 *
 * The published package intentionally has no sorting/filtering API: rows, and
 * therefore the navigation order, are fixed when a grid instance is created.
 * The showcase therefore computes a filtered/sorted *row-id list* here and the
 * App layer recreates the grid over that list, keeping stable row identities.
 */
import { COLUMN_DEFINITIONS, type EmployeeColumnId, type Employee } from "./model";

export type FilterOperator = "contains" | "equals" | "gt" | "lt" | "in" | "is";

export type FilterValue = string | number | boolean | readonly string[] | null;

export type ColumnFilter = {
  readonly id: string;
  readonly columnId: EmployeeColumnId;
  readonly operator: FilterOperator;
  readonly value: FilterValue;
};

export type SortDirection = "asc" | "desc";

export type SortState = {
  readonly columnId: EmployeeColumnId;
  readonly direction: SortDirection;
} | null;

export type GridView = {
  readonly query: string;
  readonly filters: readonly ColumnFilter[];
  readonly sort: SortState;
};

export const EMPTY_VIEW: GridView = { query: "", filters: [], sort: null };

const FILTER_OPERATORS: readonly FilterOperator[] = ["contains", "equals", "gt", "lt", "in", "is"];

export const OPERATOR_LABELS: Readonly<Record<FilterOperator, string>> = {
  contains: "contains",
  equals: "equals",
  gt: "greater than",
  lt: "less than",
  in: "is any of",
  is: "is",
};

export function operatorsForColumn(columnId: EmployeeColumnId): readonly FilterOperator[] {
  const kind = COLUMN_DEFINITIONS[columnId].kind;

  switch (kind) {
    case "text":
    case "email":
      return ["contains", "equals"];
    case "number":
      return ["equals", "gt", "lt"];
    case "enum":
    case "multi-enum":
      return ["in"];
    case "date":
      return ["equals"];
    case "boolean":
      return ["is"];
  }
}

export function defaultOperatorFor(columnId: EmployeeColumnId): FilterOperator {
  return operatorsForColumn(columnId)[0] ?? FILTER_OPERATORS[1] ?? "equals";
}

export type FilterDraft = {
  readonly columnId: EmployeeColumnId;
  readonly operator: FilterOperator;
  readonly value: FilterValue;
};

export function createFilterDraft(columnId: EmployeeColumnId): FilterDraft {
  return { columnId, operator: defaultOperatorFor(columnId), value: null };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** A draft can only be added once its value makes sense for the operator. */
export function isFilterReady(filter: {
  readonly operator: FilterOperator;
  readonly value: FilterValue;
}): boolean {
  const { operator, value } = filter;

  switch (operator) {
    case "contains":
      return typeof value === "string" && value.trim().length > 0;
    case "equals":
      return isFiniteNumber(value) || (typeof value === "string" && value.trim().length > 0);
    case "gt":
    case "lt":
      return isFiniteNumber(value);
    case "in":
      return Array.isArray(value) && value.length > 0;
    case "is":
      return typeof value === "boolean";
  }
}

function cellValue(
  row: Employee,
  columnId: EmployeeColumnId,
): string | number | boolean | readonly string[] | null {
  switch (columnId) {
    case "name":
      return row.name;
    case "age":
      return row.age;
    case "email":
      return row.email;
    case "role":
      return row.role;
    case "skills":
      return row.skills;
    case "department":
      return row.department;
    case "status":
      return row.status;
    case "joinDate":
      return row.joinDate;
    case "salary":
      return row.salary;
    case "active":
      return row.active;
  }
}

function sameText(value: string, candidate: string): boolean {
  return value.trim().toLowerCase() === candidate.trim().toLowerCase();
}

export function matchesFilter(row: Employee, filter: ColumnFilter): boolean {
  if (!isFilterReady(filter)) {
    return true;
  }

  const value = cellValue(row, filter.columnId);

  switch (filter.operator) {
    case "contains": {
      if (typeof value !== "string" || typeof filter.value !== "string") {
        return false;
      }

      return value.toLowerCase().includes(filter.value.trim().toLowerCase());
    }
    case "equals": {
      if (typeof filter.value === "number") {
        return typeof value === "number" && value === filter.value;
      }

      if (typeof filter.value !== "string") {
        return false;
      }

      if (typeof value === "number") {
        return String(value) === filter.value.trim();
      }

      return typeof value === "string" && sameText(value, filter.value);
    }
    case "gt": {
      return isFiniteNumber(value) && isFiniteNumber(filter.value) && value > filter.value;
    }
    case "lt": {
      return isFiniteNumber(value) && isFiniteNumber(filter.value) && value < filter.value;
    }
    case "in": {
      const selected = Array.isArray(filter.value) ? filter.value : [];

      if (selected.length === 0) {
        return true;
      }

      if (Array.isArray(value)) {
        return value.some((entry) => selected.includes(entry));
      }

      return typeof value === "string" && selected.includes(value);
    }
    case "is": {
      return typeof filter.value === "boolean" && value === filter.value;
    }
  }
}

export function matchesSearch(row: Employee, query: string): boolean {
  const needle = query.trim().toLowerCase();

  if (!needle) {
    return true;
  }

  const haystack = [
    row.name,
    row.email,
    row.role,
    row.department,
    row.status,
    row.joinDate,
    ...row.skills,
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(needle);
}

export function applyFilters(
  rows: readonly Employee[],
  filters: readonly ColumnFilter[],
): Employee[] {
  const ready = filters.filter(isFilterReady);

  if (ready.length === 0) {
    return [...rows];
  }

  return rows.filter((row) => ready.every((filter) => matchesFilter(row, filter)));
}

function compareRows(leftRow: Employee, rightRow: Employee, columnId: EmployeeColumnId): number {
  const left = cellValue(leftRow, columnId);
  const right = cellValue(rightRow, columnId);

  if (typeof left === "number" && typeof right === "number") {
    return left - right;
  }

  if (typeof left === "boolean" && typeof right === "boolean") {
    return Number(left) - Number(right);
  }

  const leftText = Array.isArray(left) ? left.join(", ") : String(left ?? "");
  const rightText = Array.isArray(right) ? right.join(", ") : String(right ?? "");

  if (leftText === "" && rightText !== "") {
    return 1;
  }

  if (rightText === "" && leftText !== "") {
    return -1;
  }

  return leftText.localeCompare(rightText, "en");
}

export function sortRows(rows: readonly Employee[], sort: SortState): Employee[] {
  const sorted = [...rows];

  if (!sort) {
    return sorted;
  }

  const direction = sort.direction === "asc" ? 1 : -1;

  sorted.sort((left, right) => {
    const comparison = compareRows(left, right, sort.columnId);

    // The stable id tie-break keeps the order deterministic for equal values.
    return comparison !== 0 ? comparison * direction : left.id - right.id;
  });

  return sorted;
}

export function computeViewRows(rows: readonly Employee[], view: GridView): Employee[] {
  const searched = view.query.trim() ? rows.filter((row) => matchesSearch(row, view.query)) : rows;
  const filtered = applyFilters(searched, view.filters);

  return sortRows(filtered, view.sort);
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

/** Display text for a cell; also used by the status bar and by tests. */
export function formatCellValue(row: Employee, columnId: EmployeeColumnId): string {
  switch (columnId) {
    case "name":
      return row.name || "—";
    case "age":
      return row.age === null ? "—" : String(row.age);
    case "email":
      return row.email || "—";
    case "role":
      return row.role || "—";
    case "skills":
      return row.skills.length > 0 ? row.skills.join(", ") : "—";
    case "department":
      return row.department || "—";
    case "status":
      return row.status || "—";
    case "joinDate":
      return row.joinDate || "—";
    case "salary":
      return row.salary === null ? "—" : formatCurrency(row.salary);
    case "active":
      return row.active ? "Enabled" : "Disabled";
  }
}

export function describeFilter(filter: ColumnFilter): string {
  const label = COLUMN_DEFINITIONS[filter.columnId].label;
  const operator = OPERATOR_LABELS[filter.operator];
  const value = Array.isArray(filter.value)
    ? filter.value.join(", ")
    : typeof filter.value === "boolean"
      ? filter.value
        ? "yes"
        : "no"
      : String(filter.value ?? "");

  return `${label} ${operator} ${value}`;
}

export function describeSort(sort: SortState): string {
  if (!sort) {
    return "none";
  }

  return `${COLUMN_DEFINITIONS[sort.columnId].label} ${sort.direction === "asc" ? "↑" : "↓"}`;
}
