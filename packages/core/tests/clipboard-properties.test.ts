import fc from "fast-check";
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

        const parsed = parseClipboardText(serializeClipboardData(data));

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
