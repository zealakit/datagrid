import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  CLIPBOARD_MAX_CELLS,
  parseClipboardText,
  serializeClipboardData,
} from "../src/clipboard/index.js";
import type { ClipboardCell, ClipboardData } from "../src/index.js";

const cellArb: fc.Arbitrary<ClipboardCell> = fc.oneof(
  fc.constant<ClipboardCell>({ kind: "empty" }),
  fc
    .string({ unit: fc.constantFrom("a", "b", " ", "\t", "\n", "\r", '"', "é", "\u{1F600}") })
    .map<ClipboardCell>((value) => ({ kind: "value", value })),
);

const dataArb: fc.Arbitrary<ClipboardData> = fc
  .tuple(fc.integer({ min: 1, max: 5 }), fc.integer({ min: 1, max: 5 }))
  .chain(([rowCount, width]) =>
    fc
      .array(fc.array(cellArb, { minLength: width, maxLength: width }), {
        minLength: rowCount,
        maxLength: rowCount,
      })
      .map((rows) => ({ rows })),
  );

function normalize(data: ClipboardData): unknown {
  return data.rows.map((row) =>
    row.map((cell) => (cell.kind === "empty" ? null : (cell as { value: unknown }).value)),
  );
}

describe("clipboard TSV properties", () => {
  it("strict parse inverts serialize", () => {
    fc.assert(
      fc.property(dataArb, (data) => {
        // A single-column grid whose last row is empty serializes to a trailing newline, which the
        // format treats as a row terminator. That ambiguity is documented, so skip it.
        const width = data.rows[0]?.length ?? 0;
        const last = data.rows[data.rows.length - 1];
        fc.pre(!(width === 1 && last?.[0]?.kind === "empty"));

        const parsed = parseClipboardText(serializeClipboardData(data, { formulaGuard: "off" }));

        expect(parsed.status).toBe("ok");

        if (parsed.status === "ok") {
          expect(normalize(parsed.data)).toEqual(normalize(data));
        }
      }),
      { numRuns: 300 },
    );
  });

  it("lenient parsing never throws and never reports invalid", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 300 }), (text) => {
        const result = parseClipboardText(text, { mode: "lenient" });

        expect(["ok", "too-large"]).toContain(result.status);
      }),
      { numRuns: 500 },
    );
  });

  it("returns too-large instead of hanging past the cell limit", () => {
    const text = `${"\t".repeat(CLIPBOARD_MAX_CELLS + 1)}x`;

    expect(parseClipboardText(text).status).toBe("too-large");
    expect(parseClipboardText(text, { mode: "lenient" }).status).toBe("too-large");
  });
});

/** Straightforward character-at-a-time reference of the documented TSV dialect. */
function referenceParse(text: string, lenient: boolean): unknown {
  if (text.length === 0) {
    return { rows: [] };
  }

  const rows: Array<Array<string | null>> = [];
  let row: Array<string | null> = [];
  let field = "";
  let inQuotes = false;
  let quoted = false;
  let endedWithNewline = false;
  const endField = () => {
    row.push(!quoted && field.length === 0 ? null : field);
    field = "";
    quoted = false;
    endedWithNewline = false;
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] as string;

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
          continue;
        }

        inQuotes = false;
        const next = text[i + 1];

        if (!lenient && next !== undefined && next !== "\t" && next !== "\n" && next !== "\r") {
          return "invalid";
        }

        continue;
      }

      field += ch;
      continue;
    }

    if (ch === '"') {
      if (field.length > 0 || quoted) {
        if (!lenient) {
          return "invalid";
        }

        field += ch;
        endedWithNewline = false;
        continue;
      }

      inQuotes = true;
      quoted = true;
      endedWithNewline = false;
      continue;
    }

    if (ch === "\t") {
      endField();
      continue;
    }

    if (ch === "\r" || ch === "\n") {
      endRow();

      if (ch === "\r" && text[i + 1] === "\n") {
        i += 1;
      }

      endedWithNewline = true;
      continue;
    }

    field += ch;
    endedWithNewline = false;
  }

  if (inQuotes && !lenient) {
    return "invalid";
  }

  if (!endedWithNewline) {
    endRow();
  }

  const width = rows.reduce((max, r) => Math.max(max, r.length), 0);

  return { rows: rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null)) };
}

describe("TSV parser differential", () => {
  const alphabet = fc.constantFrom("a", "b", "\t", "\n", "\r", '"', " ");

  it.each(["strict", "lenient"] as const)("matches the reference parser (%s)", (mode) => {
    fc.assert(
      fc.property(
        fc.array(alphabet, { maxLength: 40 }).map((chars) => chars.join("")),
        (text) => {
          const actual = parseClipboardText(text, { mode });
          const expected = referenceParse(text, mode === "lenient");

          if (expected === "invalid") {
            expect(actual.status).toBe("invalid");
          } else {
            expect(actual.status).toBe("ok");
            expect(actual.status === "ok" ? normalize(actual.data) : null).toEqual(
              (expected as { rows: unknown[] }).rows,
            );
          }
        },
      ),
      { numRuns: 1500 },
    );
  });
});
