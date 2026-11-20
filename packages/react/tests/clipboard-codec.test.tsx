// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import type { DataGrid, DataGridColumn } from "../src/types/index.js";

type Person = {
  id: number;
  name: string;
  salary: number;
};

const rows: Person[] = [
  { id: 1, name: "Ada", salary: 10 },
  { id: 2, name: "Grace", salary: 20 },
];

function createGrid(overrides?: {
  readonly serialize?: (value: unknown) => string;
  readonly parse?: (text: string) => unknown;
}): DataGrid<Person, number, string> {
  const columns: readonly DataGridColumn<Person, number, string>[] = [
    { id: "name", getValue: (row) => row.name },
    {
      id: "salary",
      getValue: (row) => row.salary,
      ...(overrides
        ? {
            clipboardCodec: {
              ...(overrides.serialize ? { serialize: overrides.serialize } : {}),
              ...(overrides.parse ? { parse: overrides.parse } : {}),
            },
          }
        : {}),
    },
  ];

  return createDataGrid<Person, number, string>({
    rows: rows.map((row) => ({ ...row })),
    columns,
    getRowId: (row) => row.id,
    commitEdit: (context) => {
      (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
        context.value;
    },
    commitCellChanges: (changes) => {
      for (const change of changes) {
        (change.row as unknown as Record<string, unknown>)[String(change.column.id)] = change.value;
      }
    },
  });
}

describe("React typed clipboard codec", () => {
  it("uses serializers for copy/cut text and parsers for pasted values", async () => {
    const grid = createGrid({
      serialize: (value) => `$${String(value)}`,
      parse: (text) => Number(text.replace("$", "")),
    });
    grid.selectCell({ rowId: 1, columnId: "salary" });

    expect(grid.copySelection()).toMatchObject({
      status: "copied",
      text: "$10",
    });

    const pasted = await grid.pasteText("$25");

    expect(pasted).toEqual({ status: "pasted", rows: 1, columns: 1, changes: 1 });
    expect(grid.rows[0]?.salary).toBe(25);
  });

  it("falls back to string conversion without a codec", async () => {
    const grid = createGrid();
    grid.selectCell({ rowId: 1, columnId: "salary" });

    expect(grid.copySelection()).toMatchObject({ status: "copied", text: "10" });

    const pasted = await grid.pasteText("30");

    expect(pasted).toMatchObject({ status: "pasted" });
    expect(grid.rows[0]?.salary).toBe("30");
  });

  it("reports copy serializer failures", () => {
    const grid = createGrid({
      serialize: () => {
        throw new Error("cannot format");
      },
    });
    grid.selectCell({ rowId: 1, columnId: "salary" });

    expect(grid.copySelection()).toEqual({
      status: "failed",
      reason: "codec-failed",
      cells: [{ rowId: 1, columnId: "salary" }],
      error: expect.any(Error),
    });
  });

  it("fails pasteText when a parser throws", async () => {
    const grid = createGrid({
      parse: () => {
        throw new Error("cannot parse");
      },
    });
    grid.selectCell({ rowId: 1, columnId: "salary" });

    expect(await grid.pasteText("10")).toEqual({
      status: "failed",
      reason: "codec-failed",
      cells: [{ rowId: 1, columnId: "salary" }],
      error: expect.any(Error),
    });
    expect(grid.rows[0]?.salary).toBe(10);
  });

  it("exposes codecs through the current column definitions", () => {
    const serialize = (value: unknown) => String(value);
    const grid = createGrid({ serialize });

    expect(grid.columns.find((column) => column.id === "salary")?.clipboardCodec).toEqual({
      serialize,
    });
  });
});
