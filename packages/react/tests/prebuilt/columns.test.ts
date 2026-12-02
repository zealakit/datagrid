import { describe, expect, it } from "vitest";
import {
  hasBuiltInEditor,
  isSimpleColumnEditable,
  normalizeSimpleValidationResult,
  resolveSimpleColumns,
  validateSimpleEdit,
  validateSimpleValue,
} from "../../src/components/prebuilt/columns/columns.js";
import { getSimpleEditorMetadata } from "../../src/components/prebuilt/editors/editor-metadata.js";
import type {
  DataGridColumnEditorProps,
  DataGridColumns,
} from "../../src/components/prebuilt/types.js";
import type {
  DataGridColumn,
  DataGridEditContext,
  DataGridEditingSessionId,
} from "../../src/types/index.js";

type User = {
  id: number;
  name: string;
  age: number;
  role: "Engineer" | "Admiral";
  birthday: string;
  active: boolean;
};

const users: readonly User[] = [
  {
    id: 1,
    name: "Ada",
    age: 36,
    role: "Engineer",
    birthday: "1989-12-10",
    active: true,
  },
];

function CustomEditor(_props: DataGridColumnEditorProps<User, string>): null {
  return null;
}

function editContext(
  column: DataGridColumn<User, number, string>,
  value: unknown,
): DataGridEditContext<User, number, string> {
  return {
    sessionId: "session-1" as DataGridEditingSessionId,
    cell: { rowId: 1, columnId: column.id },
    row: users[0]!,
    column,
    previousValue: column.getValue(users[0]!),
    value,
    signal: new AbortController().signal,
  };
}

describe("Simple column resolution", () => {
  it("maps editable built-in columns to one stable default editor slot", () => {
    const columns = [
      { id: "name", accessorKey: "name", type: "text", editable: true },
      { id: "age", accessorKey: "age", type: "number", editable: true },
      {
        id: "role",
        accessorKey: "role",
        type: "select",
        options: ["Engineer", "Admiral"] as const,
        editable: true,
      },
      { id: "birthday", accessorKey: "birthday", type: "date", editable: true },
      { id: "active", accessorKey: "active", type: "boolean", editable: true },
      { id: "readonly", accessorKey: "name", type: "text" },
    ] satisfies DataGridColumns<User>;
    const model = resolveSimpleColumns<User, number>(columns);

    expect(model.columns).toHaveLength(6);
    expect(model.coreColumns[0]?.component).toBe(model.coreColumns[1]?.component);
    expect(model.coreColumns[0]?.component).toBe(model.coreColumns[2]?.component);
    expect(model.coreColumns[5]?.component).toBeUndefined();
    expect(model.hasEditableColumns).toBe(true);

    for (const column of model.coreColumns.slice(0, 5)) {
      expect(column.component).toBeDefined();
      expect(getSimpleEditorMetadata(column)).toBeDefined();
    }

    expect(getSimpleEditorMetadata(model.coreColumns[5]!)).toBeUndefined();
  });

  it("gives a custom editor precedence while keeping the existing slot registration", () => {
    const columns = [
      {
        id: "name",
        accessorKey: "name",
        type: "text",
        editable: true,
        editor: CustomEditor,
      },
    ] satisfies DataGridColumns<User>;
    const model = resolveSimpleColumns<User, number>(columns);

    expect(model.coreColumns[0]?.component).toBeDefined();
    expect(getSimpleEditorMetadata(model.coreColumns[0]!)?.editor).toBe(CustomEditor);
  });

  it("does not mutate the original column definitions", () => {
    const original = {
      id: "name",
      accessorKey: "name",
      type: "text",
      editable: true,
    } as const;
    const columns = Object.freeze([Object.freeze(original)]) satisfies DataGridColumns<User>;
    const before = { ...original };

    resolveSimpleColumns<User, number>(columns);

    expect(original).toEqual(before);
    expect("component" in original).toBe(false);
    expect("editor" in original).toBe(false);
  });

  it("resolves editable predicates per row and treats thrown predicates as non-editable", () => {
    const columns = [
      {
        id: "name",
        accessorKey: "name",
        type: "text",
        editable: ({ row }) => row.id !== 1,
      },
      {
        id: "age",
        accessorKey: "age",
        type: "number",
        editable: () => {
          throw new Error("no");
        },
      },
    ] satisfies DataGridColumns<User>;
    const model = resolveSimpleColumns<User, number>(columns);

    expect(isSimpleColumnEditable(model, "name", users[0]!)).toBe(false);
    expect(isSimpleColumnEditable(model, "name", { ...users[0]!, id: 2 })).toBe(true);
    expect(isSimpleColumnEditable(model, "age", users[0]!)).toBe(false);
    expect(isSimpleColumnEditable(model, "missing", users[0]!)).toBe(false);
  });

  it("throws a clear error for editable columns without an editor", () => {
    const columns = [
      {
        id: "name",
        accessorKey: "name",
        type: "custom",
        editable: true,
      },
    ] satisfies DataGridColumns<User>;

    expect(() => resolveSimpleColumns<User, number>(columns)).toThrow(
      /no editor for type 'custom'/,
    );
  });

  it("provides default clipboard codecs for built-in value types", () => {
    const columns = [
      { id: "age", accessorKey: "age", type: "number" },
      { id: "active", accessorKey: "active", type: "boolean" },
      {
        id: "role",
        accessorKey: "role",
        type: "select",
        options: [
          { value: "Engineer", label: "Engineering" },
          { value: "Admiral", label: "Leadership" },
        ] as const,
      },
      { id: "birthday", accessorKey: "birthday", type: "date" },
    ] satisfies DataGridColumns<User>;
    const model = resolveSimpleColumns<User, number>(columns);
    const codec = (columnId: string) =>
      model.coreColumns.find((column) => column.id === columnId)?.clipboardCodec;

    expect(codec("age")?.parse?.("42")).toBe(42);
    expect(codec("age")?.parse?.("not-a-number")).toBe("not-a-number");
    expect(codec("age")?.serialize?.(42)).toBe("42");
    expect(codec("active")?.parse?.("yes")).toBe(true);
    expect(codec("active")?.parse?.("0")).toBe(false);
    expect(codec("active")?.serialize?.(false)).toBe("false");
    expect(codec("role")?.parse?.("Engineering")).toBe("Engineer");
    expect(codec("role")?.parse?.("Admiral")).toBe("Admiral");
    expect(codec("birthday")?.parse?.("")).toBeNull();
    expect(codec("birthday")?.parse?.("2024-01-02")).toBe("2024-01-02");
  });

  it("reports which types have built-in editors", () => {
    expect(
      ["text", "number", "select", "date", "boolean"].every((type) =>
        hasBuiltInEditor(type as never),
      ),
    ).toBe(true);
    expect(hasBuiltInEditor("custom")).toBe(false);
  });
});

describe("Simple built-in validation", () => {
  it("accepts empty values and valid type-specific values", () => {
    expect(validateSimpleValue("text", null, undefined)).toEqual({ valid: true });
    expect(validateSimpleValue("text", "Ada", undefined)).toEqual({ valid: true });
    expect(validateSimpleValue("text", "", undefined)).toEqual({ valid: true });
    expect(validateSimpleValue("number", 36, undefined)).toEqual({ valid: true });
    expect(validateSimpleValue("number", 36.5, undefined)).toEqual({ valid: true });
    expect(validateSimpleValue("date", "2024-02-29", undefined)).toEqual({ valid: true });
    expect(validateSimpleValue("date", "2023-02-29", undefined)).toEqual({
      valid: false,
      error: "Enter a valid date.",
    });
    expect(validateSimpleValue("select", "Engineer", ["Engineer", "Admiral"])).toEqual({
      valid: true,
    });
    expect(validateSimpleValue("select", "Missing", ["Engineer", "Admiral"])).toEqual({
      valid: false,
      error: "Select a valid option.",
    });
    expect(validateSimpleValue("boolean", true, undefined)).toEqual({ valid: true });
  });

  it("rejects invalid numeric and text drafts without converting them to zero", () => {
    expect(validateSimpleValue("number", "12", undefined)).toEqual({
      valid: false,
      error: "Enter a valid number.",
    });
    expect(validateSimpleValue("number", Number.NaN, undefined)).toEqual({
      valid: false,
      error: "Enter a valid number.",
    });
    expect(validateSimpleValue("text", 12, undefined)).toEqual({
      valid: false,
      error: "Enter text.",
    });
    expect(validateSimpleValue("boolean", "true", undefined)).toEqual({
      valid: false,
      error: "Select true or false.",
    });
  });

  it("runs the built-in rule before the column validator and normalizes results", async () => {
    const columns = [
      {
        id: "name",
        accessorKey: "name",
        type: "text",
        editable: true,
        validate: ({ value }) => (value === "Ada" ? true : "Name must be Ada."),
      },
      {
        id: "age",
        accessorKey: "age",
        type: "number",
        editable: true,
        validate: async ({ value }) => (value !== null && value >= 18 ? true : "Too young."),
      },
    ] satisfies DataGridColumns<User>;
    const model = resolveSimpleColumns<User, number>(columns);

    await expect(
      Promise.resolve(validateSimpleEdit(model, editContext(model.coreColumns[0]!, "Ada"))),
    ).resolves.toEqual({ valid: true });
    await expect(
      Promise.resolve(validateSimpleEdit(model, editContext(model.coreColumns[0]!, "Grace"))),
    ).resolves.toEqual({ valid: false, error: "Name must be Ada." });
    await expect(
      Promise.resolve(validateSimpleEdit(model, editContext(model.coreColumns[1]!, 12))),
    ).resolves.toEqual({ valid: false, error: "Too young." });
    await expect(
      Promise.resolve(validateSimpleEdit(model, editContext(model.coreColumns[1]!, "12"))),
    ).resolves.toEqual({ valid: false, error: "Enter a valid number." });
  });

  it("normalizes boolean and string validation results", () => {
    expect(normalizeSimpleValidationResult(true)).toEqual({ valid: true });
    expect(normalizeSimpleValidationResult(false)).toEqual({
      valid: false,
      error: "Invalid value.",
    });
    expect(normalizeSimpleValidationResult("Nope")).toEqual({
      valid: false,
      error: "Nope",
    });
  });
});
