import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  detectCsvDelimiter,
  parseCsv,
  sanitizeLayoutState,
  serializeCsv,
} from "../src/serialization/index.js";
import type { ClipboardCell, ClipboardData } from "../src/clipboard/index.js";

const value = (text: string): ClipboardCell => ({ kind: "value", value: text });
const empty: ClipboardCell = { kind: "empty" };

function dataOf(rows: readonly (readonly (string | null)[])[]): ClipboardData {
  return { rows: rows.map((row) => row.map((cell) => (cell === null ? empty : value(cell)))) };
}

function textsOf(result: ReturnType<typeof parseCsv>): (string | null)[][] {
  if (result.status !== "ok") {
    throw new Error(`parse ${result.status}`);
  }

  return result.data.rows.map((row) =>
    row.map((cell) => (cell.kind === "empty" ? null : String(cell.value))),
  );
}

describe("csv", () => {
  it("quotes delimiters, quotes, newlines and keeps empty vs empty-string", () => {
    const text = serializeCsv(dataOf([["a,b", 'say "hi"', "line1\nline2", "", null, "plain"]]));

    expect(text).toBe('"a,b","say ""hi""","line1\nline2","",,plain');
  });

  it("uses CRLF row separators and an optional BOM", () => {
    const text = serializeCsv(dataOf([["a"], ["b"]]), { bom: true });

    expect(text).toBe("﻿a\r\nb");
    expect(textsOf(parseCsv(text))).toEqual([["a"], ["b"]]);
  });

  it("guards formulas when asked", () => {
    const text = serializeCsv(dataOf([["=1+1", "+x", "ok"]]), { formulaGuard: "prefix-quote" });

    expect(text).toBe("'=1+1,'+x,ok");
    expect(serializeCsv(dataOf([["=1+1"]]), { formulaGuard: "strip" })).toBe("1+1");
  });

  it("detects the delimiter from the first record outside quotes", () => {
    expect(detectCsvDelimiter("a;b;c\n1,2,3")).toBe(";");
    expect(detectCsvDelimiter("a\tb\tc")).toBe("\t");
    expect(detectCsvDelimiter('"a,b,c";d')).toBe(";");
    expect(detectCsvDelimiter("a|b")).toBe("|");
    expect(detectCsvDelimiter("plain")).toBe(",");
  });

  it("parses with auto detection, BOM, CRLF and reports the delimiter", () => {
    const result = parseCsv("﻿a;b\r\n1;2\r\n");

    expect(result.status === "ok" && result.delimiter).toBe(";");
    expect(textsOf(result)).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("strict mode rejects malformed quoting; lenient reads it", () => {
    expect(parseCsv('a,"b"x', { mode: "strict" }).status).toBe("invalid");
    expect(parseCsv('a,"b"x').status).toBe("ok");
  });

  it("round-trips quotes, newlines, unicode and formulas", () => {
    const rows = [
      ["Name", "Note", "Formula"],
      ["Zoë", 'He said "yes"', "=SUM(A1:A2)"],
      ["日本語", "multi\nline\r\ntext", "-5+2"],
      ["", "a,b;c\td", "@cmd"],
    ];

    for (const delimiter of [",", ";", "\t", "|"] as const) {
      const text = serializeCsv(dataOf(rows), { delimiter, formulaGuard: "off" });

      expect(textsOf(parseCsv(text, { delimiter }))).toEqual(rows);
    }
  });

  it("round-trips arbitrary text", () => {
    fc.assert(
      fc.property(
        fc.array(fc.array(fc.string({ unit: "binary" }), { minLength: 1, maxLength: 5 }), {
          minLength: 1,
          maxLength: 6,
        }),
        fc.constantFrom(",", ";", "\t", "|"),
        (raw, delimiter) => {
          const width = Math.max(...raw.map((row) => row.length));
          const rows = raw.map((row) =>
            Array.from({ length: width }, (_, index) => row[index] ?? ""),
          );
          const text = serializeCsv(dataOf(rows), { delimiter, formulaGuard: "off" });

          expect(textsOf(parseCsv(text, { delimiter }))).toEqual(rows);
        },
      ),
    );
  });
});

describe("layout sanitizer", () => {
  it("accepts a valid state and normalizes sections", () => {
    const result = sanitizeLayoutState({
      version: 1,
      columnView: { order: ["a", "b"], hidden: ["b"], pinned: { left: ["a"], right: [] } },
      columnWidths: { a: 120, b: -1, c: "wide" },
      sorting: [
        { columnId: "a", direction: "desc" },
        { columnId: "b", direction: "up" },
      ],
      filters: { columns: [{ columnId: "a", value: { min: 1 } }], global: "x" },
      grouping: ["a"],
      expanded: "all",
      pagination: { pageSize: 25 },
    });

    expect(result.status).toBe("ok");

    if (result.status === "ok") {
      expect(result.state.columnWidths).toEqual({ a: 120 });
      expect(result.state.sorting).toEqual([{ columnId: "a", direction: "desc" }]);
      expect(result.issues.length).toBeGreaterThan(0);
      expect(result.state.expanded).toBe("all");
    }
  });

  it("rejects non-objects and unknown versions", () => {
    for (const input of [null, undefined, 1, "x", [], { version: 2 }, { version: "1" }, {}]) {
      expect(sanitizeLayoutState(input).status).toBe("invalid");
    }
  });

  it("drops prototype-polluting keys and caps sizes", () => {
    const hostile = JSON.parse(
      '{"version":1,"columnWidths":{"__proto__":10,"constructor":5,"ok":10},"expanded":["__proto__","fine"]}',
    );
    const result = sanitizeLayoutState(hostile);

    expect(result.status).toBe("ok");

    if (result.status === "ok") {
      expect(Object.keys(result.state.columnWidths ?? {})).toEqual(["ok"]);
      expect(result.state.expanded).toEqual(["fine"]);
    }

    expect(
      sanitizeLayoutState({ version: 1, grouping: new Array(20_000).fill("a") }, {}).status,
    ).toBe("ok");
    const big = sanitizeLayoutState({ version: 1, grouping: new Array(20_000).fill("a") });

    expect(big.status === "ok" && big.state.grouping).toBeUndefined();
  });

  it("never throws on hostile objects", () => {
    const cyclic: Record<string, unknown> = { version: 1 };

    cyclic.filters = { columns: [{ columnId: "a", value: cyclic }] };

    const throwing = {
      get version(): number {
        throw new Error("boom");
      },
    };
    const proxy = new Proxy(
      {},
      {
        get() {
          throw new Error("trap");
        },
        ownKeys() {
          throw new Error("trap");
        },
      },
    );

    for (const input of [cyclic, throwing, proxy]) {
      expect(() => sanitizeLayoutState(input)).not.toThrow();
    }
  });

  it("fuzz: arbitrary input never throws and valid results stay within limits", () => {
    fc.assert(
      fc.property(
        fc.anything({ withNullPrototype: true, withBigInt: true, withDate: true }),
        (input) => {
          const result = sanitizeLayoutState(input);

          if (result.status === "ok") {
            expect(result.state.version).toBe(1);

            for (const width of Object.values(result.state.columnWidths ?? {})) {
              expect(width).toBeGreaterThan(0);
              expect(width).toBeLessThanOrEqual(100_000);
            }
          }
        },
      ),
      { numRuns: 500 },
    );
  });

  it("fuzz: structured near-valid input never throws", () => {
    const id = fc.oneof(fc.string(), fc.integer(), fc.constant(null), fc.constant("__proto__"));

    fc.assert(
      fc.property(
        fc.record({
          version: fc.constantFrom(1, 2, "1", null),
          columnView: fc.anything(),
          columnWidths: fc.dictionary(fc.string(), fc.oneof(fc.double(), fc.string())),
          sorting: fc.array(fc.record({ columnId: id, direction: fc.string() })),
          filters: fc.anything(),
          grouping: fc.array(id),
          expanded: fc.oneof(fc.constant("all"), fc.array(id), fc.anything()),
          pagination: fc.anything(),
        }),
        (input) => {
          expect(() => sanitizeLayoutState(input)).not.toThrow();
        },
      ),
      { numRuns: 300 },
    );
  });

  it("uses null-prototype objects for sanitized size records and json values", () => {
    const payload = JSON.parse(
      '{"version":1,"columnWidths":{"a":120,"__proto__":999},"filters":{"columns":[],"global":{"__proto__":{"polluted":true},"q":"ok"}}}',
    ) as unknown;
    const result = sanitizeLayoutState(payload);
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(Object.getPrototypeOf(result.state.columnWidths)).toBeNull();
      expect(result.state.columnWidths?.a).toBe(120);
      expect(Object.hasOwn(result.state.columnWidths ?? {}, "__proto__")).toBe(false);
      expect(Object.getPrototypeOf(result.state.filters?.global)).toBeNull();
      expect((result.state.filters?.global as Record<string, unknown>)?.q).toBe("ok");
    }
  });
});
