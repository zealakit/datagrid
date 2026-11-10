import { describe, expect, it } from "vitest";
import type { Employee } from "./model";
import { applyCellValue, COLUMNS_IN_ORDER, COLUMN_ORDER, validateColumnValue } from "./model";

function employee(overrides: Partial<Employee> = {}): Employee {
  return {
    id: 1,
    name: "Ada Lovelace",
    age: 36,
    email: "ada.lovelace@example.com",
    role: "Engineer",
    skills: ["TypeScript"],
    department: "Engineering",
    status: "Active",
    joinDate: "2020-01-02",
    salary: 120_000,
    active: true,
    ...overrides,
  };
}

describe("column metadata", () => {
  it("lists every column once in visual order", () => {
    expect(COLUMN_ORDER).toHaveLength(10);
    expect(new Set(COLUMN_ORDER).size).toBe(COLUMN_ORDER.length);
    expect(COLUMNS_IN_ORDER.map((column) => column.id)).toEqual([...COLUMN_ORDER]);
  });

  it("declares options for enum columns only", () => {
    for (const column of COLUMNS_IN_ORDER) {
      if (column.kind === "enum" || column.kind === "multi-enum") {
        expect(column.options?.length).toBeGreaterThan(1);
      } else {
        expect(column.options).toBeUndefined();
      }
    }
  });
});

describe("validation", () => {
  it("accepts valid values for every column", () => {
    const row = employee();

    for (const columnId of COLUMN_ORDER) {
      const result = validateColumnValue(columnId, row[columnId]);

      expect(result, columnId).toEqual({ valid: true });
    }
  });

  it("rejects invalid text, email, and numbers with readable messages", () => {
    expect(validateColumnValue("name", " A ")).toMatchObject({ valid: false });
    expect(validateColumnValue("name", 12)).toMatchObject({ valid: false });
    expect(validateColumnValue("email", "ada@example")).toMatchObject({ valid: false });
    expect(validateColumnValue("age", 17)).toMatchObject({ valid: false });
    expect(validateColumnValue("age", 36.5)).toMatchObject({ valid: false });
    expect(validateColumnValue("salary", 0)).toMatchObject({ valid: false });
    expect(validateColumnValue("salary", 2_000_000)).toMatchObject({ valid: false });
    expect(validateColumnValue("joinDate", "2020-02-31")).toMatchObject({ valid: false });
  });

  it("rejects enum values outside the option list", () => {
    expect(validateColumnValue("role", "Wizard")).toMatchObject({ valid: false });
    expect(validateColumnValue("department", "")).toMatchObject({ valid: false });
    expect(validateColumnValue("status", "Retired")).toMatchObject({ valid: false });
  });

  it("requires at least one known skill and a boolean active flag", () => {
    expect(validateColumnValue("skills", [])).toMatchObject({ valid: false });
    expect(validateColumnValue("skills", ["Unknown"])).toMatchObject({ valid: false });
    expect(validateColumnValue("skills", ["React", "SQL"])).toEqual({ valid: true });
    expect(validateColumnValue("active", "yes")).toMatchObject({ valid: false });
  });
});

describe("applying committed values", () => {
  it("writes typed values and reports success", () => {
    const row = employee();

    expect(applyCellValue(row, "name", "Grace Hopper")).toBe(true);
    expect(row.name).toBe("Grace Hopper");

    expect(applyCellValue(row, "age", 45)).toBe(true);
    expect(row.age).toBe(45);

    expect(applyCellValue(row, "skills", ["React", "SQL"])).toBe(true);
    expect(row.skills).toEqual(["React", "SQL"]);

    expect(applyCellValue(row, "active", false)).toBe(true);
    expect(row.active).toBe(false);
  });

  it("copies skill arrays instead of storing the caller's array", () => {
    const row = employee();
    const skills = ["React"];

    applyCellValue(row, "skills", skills);
    skills.push("SQL");

    expect(row.skills).toEqual(["React"]);
  });

  it("clears cells with null, the value the clipboard batch contract uses", () => {
    const row = employee();

    expect(applyCellValue(row, "age", null)).toBe(true);
    expect(row.age).toBeNull();

    expect(applyCellValue(row, "role", null)).toBe(true);
    expect(row.role).toBe("");

    expect(applyCellValue(row, "skills", null)).toBe(true);
    expect(row.skills).toEqual([]);

    expect(applyCellValue(row, "active", null)).toBe(true);
    expect(row.active).toBe(false);
  });

  it("refuses values that do not fit the column", () => {
    const row = employee();

    expect(applyCellValue(row, "age", "36")).toBe(false);
    expect(applyCellValue(row, "role", "Wizard")).toBe(false);
    expect(applyCellValue(row, "skills", [42])).toBe(false);
    expect(applyCellValue(row, "active", "true")).toBe(false);
    expect(row.age).toBe(36);
    expect(row.role).toBe("Engineer");
  });
});
