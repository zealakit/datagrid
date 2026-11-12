import { describe, expect, it } from "vitest";
import type { Employee } from "./model";
import {
  applyFilters,
  computeViewRows,
  EMPTY_VIEW,
  formatCellValue,
  formatCurrency,
  isFilterReady,
  matchesSearch,
  sortRows,
  type ColumnFilter,
} from "./view-model";

function employee(overrides: Partial<Employee> & { readonly id: number }): Employee {
  return {
    name: "Ada Lovelace",
    age: 36,
    email: "ada.lovelace@example.com",
    role: "Engineer",
    skills: ["TypeScript", "SQL"],
    department: "Engineering",
    status: "Active",
    joinDate: "2020-01-02",
    salary: 120_000,
    active: true,
    ...overrides,
  };
}

const rows: readonly Employee[] = [
  employee({ id: 1 }),
  employee({
    id: 2,
    name: "Grace Hopper",
    age: 45,
    email: "grace.hopper@example.com",
    role: "Designer",
    skills: ["Figma"],
    department: "Design",
    status: "On leave",
    joinDate: "2018-05-04",
    salary: 98_000,
    active: false,
  }),
  employee({
    id: 3,
    name: "Linus Torvalds",
    age: 28,
    email: "linus.torvalds@example.com",
    role: "Engineer",
    skills: ["Node.js", "SQL"],
    department: "Engineering",
    status: "Contract",
    joinDate: "2023-09-11",
    salary: 145_000,
    active: true,
  }),
];

function filter(overrides: Partial<ColumnFilter>): ColumnFilter {
  return {
    id: "f1",
    columnId: "name",
    operator: "contains",
    value: "ada",
    ...overrides,
  };
}

describe("search", () => {
  it("matches text columns and skills case-insensitively", () => {
    expect(matchesSearch(rows[0] as Employee, "LOVE")).toBe(true);
    expect(matchesSearch(rows[0] as Employee, "typeScript")).toBe(true);
    expect(matchesSearch(rows[0] as Employee, "turing")).toBe(false);
  });

  it("returns every row for an empty or whitespace query", () => {
    expect(matchesSearch(rows[0] as Employee, "")).toBe(true);
    expect(matchesSearch(rows[0] as Employee, "   ")).toBe(true);
  });

  it("filters the row list and restores it when the query is cleared", () => {
    const matched = computeViewRows(rows, { ...EMPTY_VIEW, query: "grace" });
    expect(matched.map((row) => row.id)).toEqual([2]);

    const cleared = computeViewRows(rows, EMPTY_VIEW);
    expect(cleared.map((row) => row.id)).toEqual([1, 2, 3]);
  });
});

describe("filters", () => {
  it("supports contains and case-insensitive equals on text", () => {
    expect(
      applyFilters(rows, [filter({ operator: "contains", value: "lin" })]).map((r) => r.id),
    ).toEqual([3]);
    expect(
      applyFilters(rows, [filter({ operator: "equals", value: "ADA LOVELACE" })]).map((r) => r.id),
    ).toEqual([1]);
  });

  it("supports numeric equals, greater than, and less than", () => {
    expect(
      applyFilters(rows, [filter({ columnId: "age", operator: "equals", value: 45 })]).map(
        (row) => row.id,
      ),
    ).toEqual([2]);
    expect(
      applyFilters(rows, [filter({ columnId: "salary", operator: "gt", value: 100_000 })]).map(
        (row) => row.id,
      ),
    ).toEqual([1, 3]);
    expect(
      applyFilters(rows, [filter({ columnId: "salary", operator: "lt", value: 100_000 })]).map(
        (row) => row.id,
      ),
    ).toEqual([2]);
  });

  it("supports enum multi-select and multi-enum intersection", () => {
    expect(
      applyFilters(rows, [
        filter({ columnId: "role", operator: "in", value: ["Engineer", "Designer"] }),
      ]).map((row) => row.id),
    ).toEqual([1, 2, 3]);
    expect(
      applyFilters(rows, [filter({ columnId: "role", operator: "in", value: ["Designer"] })]).map(
        (row) => row.id,
      ),
    ).toEqual([2]);
    expect(
      applyFilters(rows, [filter({ columnId: "skills", operator: "in", value: ["SQL"] })]).map(
        (row) => row.id,
      ),
    ).toEqual([1, 3]);
  });

  it("supports a boolean filter and a date equals filter", () => {
    expect(
      applyFilters(rows, [filter({ columnId: "active", operator: "is", value: true })]).map(
        (row) => row.id,
      ),
    ).toEqual([1, 3]);
    expect(
      applyFilters(rows, [filter({ columnId: "active", operator: "is", value: false })]).map(
        (row) => row.id,
      ),
    ).toEqual([2]);
    expect(
      applyFilters(rows, [
        filter({ columnId: "joinDate", operator: "equals", value: "2018-05-04" }),
      ]).map((row) => row.id),
    ).toEqual([2]);
  });

  it("combines filters with AND", () => {
    const combined = applyFilters(rows, [
      filter({ columnId: "role", operator: "in", value: ["Engineer"] }),
      filter({ columnId: "salary", operator: "gt", value: 130_000 }),
    ]);

    expect(combined.map((row) => row.id)).toEqual([3]);
  });

  it("ignores incomplete filters instead of matching nothing", () => {
    expect(isFilterReady({ operator: "contains", value: "" })).toBe(false);
    expect(isFilterReady({ operator: "in", value: [] })).toBe(false);
    expect(applyFilters(rows, [filter({ value: "   " })])).toHaveLength(3);
  });
});

describe("sorting", () => {
  it("sorts ascending and descending without mutating the input", () => {
    const ascending = sortRows(rows, { columnId: "name", direction: "asc" });

    expect(ascending.map((row) => row.id)).toEqual([1, 2, 3]);
    expect(rows.map((row) => row.id)).toEqual([1, 2, 3]);

    const descending = sortRows(rows, { columnId: "name", direction: "desc" });

    expect(descending.map((row) => row.id)).toEqual([3, 2, 1]);
  });

  it("sorts numbers numerically and booleans by value", () => {
    expect(sortRows(rows, { columnId: "salary", direction: "asc" }).map((row) => row.id)).toEqual([
      2, 1, 3,
    ]);
    expect(sortRows(rows, { columnId: "active", direction: "desc" }).map((row) => row.id)).toEqual([
      1, 3, 2,
    ]);
  });

  it("breaks ties by stable id so the order is deterministic", () => {
    const tied = [
      employee({ id: 9, name: "Zed", role: "Engineer" }),
      employee({ id: 4, name: "Amy", role: "Engineer" }),
      employee({ id: 7, name: "Bob", role: "Engineer" }),
    ];

    expect(sortRows(tied, { columnId: "role", direction: "asc" }).map((row) => row.id)).toEqual([
      4, 7, 9,
    ]);
  });

  it("keeps empty values last when ascending", () => {
    const withEmpty = [employee({ id: 1, age: null }), employee({ id: 2, age: 30 })];

    expect(sortRows(withEmpty, { columnId: "age", direction: "asc" }).map((row) => row.id)).toEqual(
      [2, 1],
    );
  });

  it("returns the original order when no sort is active", () => {
    expect(sortRows(rows, null).map((row) => row.id)).toEqual([1, 2, 3]);
  });
});

describe("stable identity", () => {
  it("returns the same row objects after filtering and sorting", () => {
    const view = computeViewRows(rows, {
      query: "engineer",
      filters: [filter({ columnId: "status", operator: "in", value: ["Contract", "Active"] })],
      sort: { columnId: "salary", direction: "desc" },
    });

    expect(view.map((row) => row.id)).toEqual([3, 1]);
    expect(view[0]).toBe(rows[2]);
    expect(view[1]).toBe(rows[0]);
  });
});

describe("formatting", () => {
  it("formats currency and empty values", () => {
    expect(formatCurrency(120_000)).toBe("$120,000");
    expect(formatCellValue(employee({ id: 1, salary: null }), "salary")).toBe("—");
    expect(formatCellValue(employee({ id: 1, role: "" }), "role")).toBe("—");
    expect(formatCellValue(employee({ id: 1, active: false }), "active")).toBe("Disabled");
  });
});
