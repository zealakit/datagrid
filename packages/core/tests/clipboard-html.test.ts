import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  CLIPBOARD_MAX_TEXT_LENGTH,
  parseClipboardHtml,
  serializeClipboardHtml,
} from "../src/clipboard/index.js";
import type { ClipboardData } from "../src/clipboard/index.js";
import { excelTable } from "./fixtures/clipboard/excel-table.js";
import { sheetsTable } from "./fixtures/clipboard/sheets-table.js";

function values(data: ClipboardData): unknown[][] {
  return data.rows.map((row) => row.map((cell) => (cell.kind === "empty" ? null : cell.value)));
}

function parsed(html: string, maxCells?: number): ClipboardData {
  const result = parseClipboardHtml(html, maxCells ? { maxCells } : undefined);

  if (result.status !== "ok") {
    throw new Error(`expected ok, got ${result.status}`);
  }

  return result.data;
}

describe("parseClipboardHtml", () => {
  it("reads an Excel fragment with typed hints, entities, spans and breaks", () => {
    expect(values(parsed(excelTable))).toEqual([
      [42, 3.5, true, "Tom & Jerry"],
      ["merged", null, "a\nb", "© <tag>"],
    ]);
  });

  it("reads Google Sheets values and expands rowspans", () => {
    expect(values(parsed(sheetsTable))).toEqual([
      [12.5, "hello"],
      ["tall", true],
      [null, "last"],
    ]);
  });

  it("ignores script and style content, comments and everything outside the first table", () => {
    const html =
      "<p>x</p><script>alert('<table><tr><td>evil</td></tr></table>')</script><table><tr><td>ok</td></tr></table><table><tr><td>second</td></tr></table>";

    expect(values(parsed(html))).toEqual([["ok"]]);
    expect(values(parsed("<table><!-- <td>no</td> --><tr><td>yes</td></tr></table>"))).toEqual([
      ["yes"],
    ]);
    expect(
      values(parsed("<table><tr><td>a<table><tr><td>inner</td></tr></table>b</td></tr></table>")),
    ).toEqual([["ab"]]);
  });

  it("decodes entities once, never recursively", () => {
    expect(
      values(parsed("<table><tr><td>&amp;lt; &#x41; &#66; &bogus; &#0;</td></tr></table>")),
    ).toEqual([["&lt; A B &bogus; &#0;"]]);
  });

  it("collapses whitespace, handles missing end tags and header cells", () => {
    expect(values(parsed("<table><tr><th> a \n b </th><td>c<tr><td>d"))).toEqual([
      ["a b", "c"],
      ["d"],
    ]);
  });

  it("reports missing and empty tables, size limits and bad hints", () => {
    expect(parseClipboardHtml("<p>nothing</p>")).toEqual({ status: "invalid", reason: "no-table" });
    expect(parseClipboardHtml("<table></table>")).toEqual({
      status: "invalid",
      reason: "empty-table",
    });
    expect(parseClipboardHtml("x".repeat(CLIPBOARD_MAX_TEXT_LENGTH + 1))).toEqual({
      status: "too-large",
    });
    expect(
      parseClipboardHtml("<table><tr><td>1</td><td>2</td><td>3</td></tr></table>", { maxCells: 2 }),
    ).toEqual({ status: "too-large" });
    expect(
      parseClipboardHtml(
        '<table><tr><td colspan="999">x</td></tr><tr><td colspan="999">y</td></tr></table>',
        {
          maxCells: 1500,
        },
      ),
    ).toEqual({ status: "too-large" });
    expect(
      values(parsed('<table><tr><td data-sheets-value="{bad" x:num="abc">t</td></tr></table>')),
    ).toEqual([["t"]]);
  });

  it("never throws on arbitrary input", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 300 }), (text) => {
        const result = parseClipboardHtml(`<table>${text}`);

        return ["ok", "invalid", "too-large"].includes(result.status);
      }),
    );
    fc.assert(
      fc.property(
        fc.array(
          fc.constantFrom(
            "<tr>",
            "<td>",
            "</td>",
            "</tr>",
            "<br>",
            "a",
            "<",
            ">",
            "&",
            "<td colspan=2>",
          ),
          {
            maxLength: 40,
          },
        ),
        (parts) =>
          ["ok", "invalid", "too-large"].includes(
            parseClipboardHtml(`<table>${parts.join("")}</table>`).status,
          ),
      ),
    );
  });
});

describe("serializeClipboardHtml", () => {
  it("escapes markup and keeps no tags from the data", () => {
    const html = serializeClipboardHtml({
      rows: [
        [
          { kind: "value", value: "<script>alert(1)</script>", text: "<script>alert(1)</script>" },
          { kind: "value", value: 5 },
          { kind: "empty" },
          { kind: "value", value: "a\nb", text: "a\nb" },
        ],
      ],
    });

    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('x:num="5"');
    expect(html).toContain("a<br>b");
  });

  it("round-trips random text tables", () => {
    const cell = fc
      .string({ maxLength: 12 })
      .map((text) => text.split("\u0000").join("").split("\r").join(""));

    fc.assert(
      fc.property(
        fc.array(fc.array(cell, { minLength: 1, maxLength: 4 }), { minLength: 1, maxLength: 4 }),
        (grid) => {
          const width = Math.max(...grid.map((row) => row.length));
          const data: ClipboardData = {
            rows: grid.map((row) =>
              Array.from({ length: width }, (_, i) => {
                const text = row[i] ?? "";
                const normalized = text.replace(/\s+/g, " ").trim();

                return normalized === ""
                  ? ({ kind: "empty" } as const)
                  : ({ kind: "value", value: normalized, text: normalized } as const);
              }),
            ),
          };
          const result = parseClipboardHtml(serializeClipboardHtml(data, { formulaGuard: "off" }));

          return (
            result.status === "ok" &&
            JSON.stringify(values(result.data)) === JSON.stringify(values(data))
          );
        },
      ),
    );
  });
});
