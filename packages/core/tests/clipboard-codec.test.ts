import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type {
  CellChange,
  CellChangeValidationResult,
  ClipboardCell,
  ClipboardData,
  ClipboardPastePlan,
  GridColumn,
  GridStore,
} from "../src/index.js";

type Person = {
  id: number;
  name: string;
  salary: number;
  active: boolean;
};

const cellName = createCellAddress(1, "name");
const cellSalary = createCellAddress(1, "salary");
const cellActive = createCellAddress(1, "active");

function createRows(): Person[] {
  return [
    { id: 1, name: "Ada", salary: 10, active: true },
    { id: 2, name: "Grace", salary: 20, active: false },
  ];
}

function applyChanges(changes: readonly CellChange<Person, number, string>[]): void {
  for (const change of changes) {
    (change.row as unknown as Record<string, unknown>)[String(change.column.id)] = change.value;
  }
}

function data(rows: readonly (readonly ClipboardCell[])[]): ClipboardData {
  return { rows };
}

function value(cellValue: unknown, text?: string): ClipboardCell {
  return text === undefined
    ? { kind: "value", value: cellValue }
    : { kind: "value", value: cellValue, text };
}

type StoreOptions = {
  readonly columns?: readonly GridColumn<Person, string>[];
  readonly validate?: (change: CellChange<Person, number, string>) => CellChangeValidationResult;
  readonly capabilities?: { readonly editable?: boolean };
};

function createCodecStore(options: StoreOptions = {}): {
  readonly store: GridStore<Person, number, string>;
  readonly rows: Person[];
  readonly commit: ReturnType<typeof vi.fn>;
  readonly columns: readonly GridColumn<Person, string>[];
} {
  const rows = createRows();
  const commit = vi.fn((changes: readonly CellChange<Person, number, string>[]) => {
    applyChanges(changes);
  });
  const columns = options.columns ?? [
    { id: "name", getValue: (row) => row.name },
    { id: "salary", getValue: (row) => row.salary },
    { id: "active", getValue: (row) => row.active },
  ];
  const store = createGridStore<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    commitCellChanges: commit,
    ...(options.validate ? { validateCellChange: options.validate } : {}),
    ...(options.capabilities ? { capabilities: options.capabilities } : {}),
  });

  return { store, rows, commit, columns };
}

function salaryPlan(
  store: GridStore<Person, number, string>,
  text: string,
): ClipboardPastePlan<Person, number, string> {
  const planned = store.planPaste(data([[value(text)]]));

  if (planned.status !== "ready") {
    throw new Error(`expected plan, got ${planned.status}`);
  }

  return planned.plan;
}

describe("typed clipboard codec", () => {
  it("uses the column serializer for copy text and keeps the raw value", () => {
    const { store } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: { serialize: (cellValue) => `$${String(cellValue)}` },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(cellSalary);

    const result = store.copySelection();

    expect(result).toMatchObject({ status: "copied", text: "$10" });
    if (result.status !== "copied") {
      throw new Error("expected copy");
    }

    expect(result.data.rows[0]?.[0]).toEqual({ kind: "value", value: 10, text: "$10" });
  });

  it("falls back to default string conversion without a codec", () => {
    const { store } = createCodecStore();
    store.selectCell(cellName);

    expect(store.copySelection()).toMatchObject({ status: "copied", text: "Ada" });
  });

  it("uses different serializers per column", () => {
    const { store } = createCodecStore({
      columns: [
        {
          id: "name",
          getValue: (row) => row.name,
          clipboardCodec: { serialize: (cellValue) => String(cellValue).toUpperCase() },
        },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: { serialize: (cellValue) => `$${String(cellValue)}` },
        },
        {
          id: "active",
          getValue: (row) => row.active,
          clipboardCodec: { serialize: (cellValue) => (cellValue ? "yes" : "no") },
        },
      ],
    });
    store.selectCell(cellName);
    store.setRange(cellName, cellActive);

    expect(store.copySelection()).toMatchObject({
      status: "copied",
      text: "ADA\t$10\tyes",
    });
  });

  it("parses pasted text into typed values before committing", async () => {
    const parse = vi.fn((text: string) => Number(text.replace("$", "")));
    const { store, rows, commit } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: { serialize: (cellValue) => `$${String(cellValue)}`, parse },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(cellSalary);

    const planned = store.planPaste(data([[value("$35")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    expect(planned.plan.changes[0]?.value).toBe(35);
    await expect(store.applyPaste(planned.plan)).resolves.toMatchObject({ status: "pasted" });
    expect(parse).toHaveBeenCalledWith("$35");
    expect(commit).toHaveBeenCalledTimes(1);
    expect(rows[0]?.salary).toBe(35);
  });

  it("parses different columns with their own codecs", async () => {
    const { store, rows } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: { parse: (text) => Number(text) },
        },
        {
          id: "active",
          getValue: (row) => row.active,
          clipboardCodec: { parse: (text) => text === "yes" },
        },
      ],
    });
    store.selectCell(createCellAddress(1, "salary"));

    const planned = store.planPaste(data([[value("30"), value("no")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    await store.applyPaste(planned.plan);

    expect(rows[0]?.salary).toBe(30);
    expect(rows[0]?.active).toBe(false);
  });

  it("treats empty cells as clear operations without calling parse", () => {
    const parse = vi.fn((text: string) => Number(text));
    const { store } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: { parse },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(cellSalary);

    const planned = store.planPaste(data([[{ kind: "empty" }]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    expect(planned.plan.changes[0]?.value).toBeNull();
    expect(parse).not.toHaveBeenCalled();
  });

  it("does not reparse internally serialized values", () => {
    const parse = vi.fn((text: string) => Number(text));
    const { store } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: { serialize: (cellValue) => String(cellValue), parse },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(cellSalary);

    const planned = store.planPaste(data([[value(20, "20")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    expect(planned.plan.changes[0]?.value).toBe(20);
    expect(parse).not.toHaveBeenCalled();
  });

  it("fails the whole paste plan when a codec throws", async () => {
    const { store, rows, commit } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: {
            parse: (text) => {
              if (text === "bad") {
                throw new Error("cannot parse salary");
              }

              return Number(text);
            },
          },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(createCellAddress(1, "salary"));

    const planned = store.planPaste(data([[value("30")], [value("bad")]]));

    expect(planned).toMatchObject({
      status: "codec-failed",
      cell: createCellAddress(2, "salary"),
    });
    expect(commit).not.toHaveBeenCalled();
    expect(rows[0]?.salary).toBe(10);
    expect(store.getHistoryState().undoDepth).toBe(0);
  });

  it("still routes parsed values through validation atomically", async () => {
    const { store, rows, commit } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: { parse: (text) => Number(text) },
        },
        { id: "active", getValue: (row) => row.active },
      ],
      validate: (change) =>
        typeof change.value === "number" && Number.isNaN(change.value)
          ? { valid: false as const, error: "invalid number" }
          : { valid: true as const },
    });
    store.selectCell(createCellAddress(1, "salary"));

    const planned = store.planPaste(data([[value("not-a-number")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    expect(planned.plan.changes[0]?.value).toBeNaN();
    await expect(store.applyPaste(planned.plan)).resolves.toMatchObject({
      status: "validation-failed",
    });
    expect(rows[0]?.salary).toBe(10);
    expect(commit).not.toHaveBeenCalled();
  });

  it("reports copy serializer failures without writing or returning text", () => {
    const { store } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: {
            serialize: () => {
              throw new Error("cannot format");
            },
          },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(cellSalary);

    const result = store.copySelection();

    expect(result).toMatchObject({
      status: "codec-failed",
      cell: cellSalary,
    });
  });

  it("uses the serializer for cut text and clears atomically", async () => {
    const { store, rows } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: { serialize: (cellValue) => `$${String(cellValue)}` },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(cellSalary);
    const planned = store.createCutPlan();

    if (planned.status !== "ready") {
      throw new Error("expected cut plan");
    }

    expect(planned.plan.text).toBe("$10");
    expect(planned.plan.data.rows[0]?.[0]).toEqual({
      kind: "value",
      value: 10,
      text: "$10",
    });

    await expect(store.applyCut(planned.plan)).resolves.toMatchObject({ status: "cut" });
    expect(rows[0]?.salary).toBeNull();
  });

  it("reports cut serializer failures before creating a plan", () => {
    const { store, rows } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: {
            serialize: () => {
              throw new Error("cannot format");
            },
          },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(cellSalary);

    expect(store.createCutPlan()).toMatchObject({
      status: "codec-failed",
      cell: cellSalary,
    });
    expect(rows[0]?.salary).toBe(10);
  });

  it("rejects non-string serializer results", () => {
    const { store } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: {
            serialize: () => 123 as unknown as string,
          },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(cellSalary);

    expect(store.copySelection()).toMatchObject({
      status: "codec-failed",
      cell: cellSalary,
    });
  });

  it("keeps read-only grids copyable and blocks paste before parsing", () => {
    const parse = vi.fn((text: string) => Number(text));
    const { store, rows, commit } = createCodecStore({
      capabilities: { editable: false },
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: { serialize: (cellValue) => String(cellValue), parse },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(cellSalary);

    expect(store.copySelection()).toMatchObject({ status: "copied", text: "10" });
    expect(store.planPaste(data([[value("20")]]))).toMatchObject({
      status: "not-editable",
    });
    expect(parse).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
    expect(rows[0]?.salary).toBe(10);
  });

  it("preserves stale-plan protection with codecs", async () => {
    const { store, rows } = createCodecStore({
      columns: [
        { id: "name", getValue: (row) => row.name },
        {
          id: "salary",
          getValue: (row) => row.salary,
          clipboardCodec: { parse: (text) => Number(text) },
        },
        { id: "active", getValue: (row) => row.active },
      ],
    });
    store.selectCell(cellSalary);
    const plan = salaryPlan(store, "30");

    store.updateView({ rows: [createRows()[1]!, createRows()[0]!] });

    await expect(store.applyPaste(plan)).resolves.toEqual({ status: "stale" });
    expect(rows[0]?.salary).toBe(10);
  });
});
