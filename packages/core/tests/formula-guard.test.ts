import { describe, expect, it } from "vitest";
import { guardFormulaText, serializeClipboardData } from "../src/clipboard/index.js";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { CellChange, ClipboardCell, FormulaGuardMode, GridColumn } from "../src/index.js";

type Row = { id: number; text: string; amount: number };

const rows = (): Row[] => [
  { id: 1, text: "=SUM(A1)", amount: -5 },
  { id: 2, text: "@cmd", amount: 7 },
  { id: 3, text: "plain", amount: 0 },
];

function make(
  formulaGuard?: FormulaGuardMode,
  columnOverride?: FormulaGuardMode,
  data: Row[] = rows(),
) {
  const columns: GridColumn<Row, string>[] = [
    {
      id: "text",
      getValue: (r) => r.text,
      ...(columnOverride ? { clipboardCodec: { formulaGuard: columnOverride } } : {}),
    },
    { id: "amount", getValue: (r) => r.amount },
  ];

  return {
    data,
    store: createGridStore<Row, number, string>({
      rows: data,
      columns,
      getRowId: (r) => r.id,
      commitCellChanges: (changes: readonly CellChange<Row, number, string>[]) => {
        for (const change of changes) {
          (change.row as Record<string, unknown>)[change.column.id] = change.value;
        }
      },
      ...(formulaGuard ? { formulaGuard } : {}),
    }),
  };
}

function copyAll(store: ReturnType<typeof make>["store"]): string {
  store.setRange(createCellAddress(1, "text"), createCellAddress(3, "amount"));
  const result = store.copySelection();

  if (result.status !== "copied") {
    throw new Error(result.status);
  }

  return result.text;
}

describe("guardFormulaText", () => {
  it.each([
    ["=1+1", "prefix-quote", "'=1+1"],
    ["+x", "prefix-quote", "'+x"],
    ["-x", "prefix-quote", "'-x"],
    ["@x", "prefix-quote", "'@x"],
    ["\tx", "prefix-quote", "'\tx"],
    ["\rx", "prefix-quote", "'\rx"],
    ["=+-@x", "strip", "x"],
    [" =1+1", "prefix-quote", "' =1+1"],
    [" =1+1", "strip", "1+1"],
    ["  +x", "prefix-quote", "'  +x"],
    ["  safe", "prefix-quote", "  safe"],
    ["safe", "prefix-quote", "safe"],
    ["=1+1", "off", "=1+1"],
  ] as const)("%j with %s -> %j", (text, mode, expected) => {
    expect(guardFormulaText(text, mode)).toBe(expected);
  });
});

describe("clipboard formula guard", () => {
  it("defaults to prefix-quote and allows opt-in off", () => {
    expect(copyAll(make().store)).toBe("'=SUM(A1)\t-5\n'@cmd\t7\nplain\t0");
    expect(copyAll(make("off").store)).toBe("=SUM(A1)\t-5\n@cmd\t7\nplain\t0");
  });

  it("prefix-quotes text but never numbers", () => {
    expect(copyAll(make("prefix-quote").store)).toBe("'=SUM(A1)\t-5\n'@cmd\t7\nplain\t0");
  });

  it("strips with the strip policy", () => {
    expect(copyAll(make("strip").store)).toBe("SUM(A1)\t-5\ncmd\t7\nplain\t0");
  });

  it("lets a column override the grid policy", () => {
    expect(copyAll(make("prefix-quote", "off").store)).toContain("=SUM(A1)");
    expect(copyAll(make("off", "prefix-quote").store)).toContain("'=SUM(A1)");
  });

  it("keeps typed values in the payload so internal copy-paste round-trips", async () => {
    const { store, data } = make("prefix-quote");

    store.setRange(createCellAddress(1, "text"), createCellAddress(1, "text"));
    const copied = store.copySelection();

    if (copied.status !== "copied") {
      throw new Error("copy");
    }

    const first = copied.data.rows[0]?.[0];

    expect(first && "value" in first ? first.value : undefined).toBe("=SUM(A1)");

    store.selectCell(createCellAddress(3, "text"));
    const planned = store.planPaste(copied.data);

    if (planned.status !== "ready") {
      throw new Error("plan");
    }

    await store.applyPaste(planned.plan);
    expect(data[2]?.text).toBe("=SUM(A1)");
  });

  it("copy can override the store policy per call", () => {
    const { store } = make("prefix-quote");

    store.setRange(createCellAddress(1, "text"), createCellAddress(1, "text"));
    const result = store.copySelection({ formulaGuard: "off" });

    expect(result.status === "copied" && result.text).toBe("=SUM(A1)");
  });

  it("serializeClipboardData accepts a policy for raw values", () => {
    const cells: ClipboardCell[][] = [
      [
        { kind: "value", value: "=x" },
        { kind: "value", value: -3 },
      ],
    ];

    expect(serializeClipboardData({ rows: cells }, { formulaGuard: "off" })).toBe("=x\t-3");
    expect(serializeClipboardData({ rows: cells })).toBe("'=x\t-3");
  });
});
