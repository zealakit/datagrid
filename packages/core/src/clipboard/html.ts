import { CLIPBOARD_MAX_CELLS, CLIPBOARD_MAX_TEXT_LENGTH } from "./codec.js";
import { guardFormulaText, isFormulaGuarded, isGuardableValue } from "./formula-guard.js";
import type { ClipboardSerializePolicy } from "./formula-guard.js";
import type { ClipboardCell, ClipboardData, ClipboardParseResult } from "./types.js";

/**
 * DOM-free reader/writer for the `<table>` subset of `text/html` clipboard payloads (Excel, Google
 * Sheets, LibreOffice, web tables). It tokenizes rather than builds a DOM, keeps text only (markup
 * is never evaluated or kept), skips script/style content, and enforces the same size limits as TSV.
 */

const EMPTY: ClipboardCell = Object.freeze({ kind: "empty" });
const MAX_SPAN = 1000;
const MAX_SHEETS_VALUE = 2000;
const VOID_SKIP = new Set(["script", "style", "template", "noscript"]);
const NAMED_ENTITIES: Readonly<Record<string, string>> = Object.assign(Object.create(null), {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
});

function decodeEntities(text: string): string {
  if (!text.includes("&")) {
    return text;
  }

  // One pass, no recursive expansion: `&amp;lt;` decodes to the literal text `&lt;`.
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === "#") {
      const code =
        body[1]?.toLowerCase() === "x" ? Number.parseInt(body.slice(2), 16) : Number(body.slice(1));

      return Number.isInteger(code) &&
        code > 0 &&
        code <= 0x10ffff &&
        !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code)
        : match;
    }

    const entity = body.toLowerCase();
    return Object.hasOwn(NAMED_ENTITIES, entity) ? (NAMED_ENTITIES[entity] as string) : match;
  });
}

type Tag = {
  readonly name: string;
  readonly closing: boolean;
  readonly attrs: Map<string, string>;
};

function parseAttributes(source: string): Map<string, string> {
  const attrs = new Map<string, string>();
  const pattern = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let match = pattern.exec(source);

  while (match !== null) {
    attrs.set(
      (match[1] as string).toLowerCase(),
      decodeEntities(match[2] ?? match[3] ?? match[4] ?? ""),
    );
    match = pattern.exec(source);
  }

  return attrs;
}

function readSpan(value: string | undefined): number {
  const span = Number.parseInt(value ?? "1", 10);

  return Number.isFinite(span) && span > 0 ? Math.min(span, MAX_SPAN) : 1;
}

import {
  parseCellHorizontalAlign,
  parseCellVerticalAlign,
  type CellHorizontalAlign,
  type CellVerticalAlign,
} from "../cell-alignment/index.js";

function parseStyleDeclarations(styleAttr: string | undefined): {
  readonly align?: CellHorizontalAlign;
  readonly verticalAlign?: CellVerticalAlign;
} {
  if (!styleAttr) {
    return {};
  }
  let align: CellHorizontalAlign | undefined;
  let verticalAlign: CellVerticalAlign | undefined;
  for (const decl of styleAttr.split(";")) {
    const colonIdx = decl.indexOf(":");
    if (colonIdx <= 0) {
      continue;
    }
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    let val = decl.slice(colonIdx + 1).trim();
    if (val.toLowerCase().endsWith("!important")) {
      val = val.slice(0, -10).trimEnd();
    }
    if (prop === "text-align") {
      const parsed = parseCellHorizontalAlign(val);
      if (parsed !== undefined) {
        align = parsed;
      }
    } else if (prop === "vertical-align") {
      const parsed = parseCellVerticalAlign(val);
      if (parsed !== undefined) {
        verticalAlign = parsed;
      }
    }
  }
  return {
    ...(align === undefined ? {} : { align }),
    ...(verticalAlign === undefined ? {} : { verticalAlign }),
  };
}

function typedValue(attrs: Map<string, string>, text: string): ClipboardCell {
  const styleAlign = parseStyleDeclarations(attrs.get("style"));
  const align =
    parseCellHorizontalAlign(attrs.get("data-align")) ??
    styleAlign.align ??
    parseCellHorizontalAlign(attrs.get("align"));
  const verticalAlign =
    parseCellVerticalAlign(attrs.get("data-vertical-align")) ??
    styleAlign.verticalAlign ??
    parseCellVerticalAlign(attrs.get("valign"));
  const alignFields = {
    ...(align === undefined ? {} : { align }),
    ...(verticalAlign === undefined ? {} : { verticalAlign }),
  };

  const sheets = attrs.get("data-sheets-value");

  if (sheets !== undefined && sheets.length <= MAX_SHEETS_VALUE) {
    try {
      const parsed = JSON.parse(sheets) as Record<string, unknown>;

      if (parsed["1"] === 3 && typeof parsed["3"] === "number") {
        return Object.freeze({ kind: "value", value: parsed["3"], ...alignFields });
      }

      if (parsed["1"] === 4 && typeof parsed["4"] === "boolean") {
        return Object.freeze({ kind: "value", value: parsed["4"], ...alignFields });
      }
    } catch {
      // Malformed hints are ignored; the visible text is used.
    }
  }

  const num = attrs.get("x:num");

  if (num !== undefined && num.trim() !== "" && Number.isFinite(Number(num))) {
    return Object.freeze({ kind: "value", value: Number(num), ...alignFields });
  }

  const bool = attrs.get("x:bool");

  if (bool !== undefined) {
    return Object.freeze({
      kind: "value",
      value: bool === "TRUE" || bool === "1",
      ...alignFields,
    });
  }

  return text === "" ? EMPTY : Object.freeze({ kind: "value", value: text, ...alignFields });
}

/** Reads the first `<table>` of an HTML fragment as clipboard data (text and typed hints only). */
export function parseClipboardHtml(
  html: string,
  options?: { readonly maxCells?: number },
): ClipboardParseResult {
  if (html.length > CLIPBOARD_MAX_TEXT_LENGTH) {
    return { status: "too-large" };
  }

  const maxCells = options?.maxCells ?? CLIPBOARD_MAX_CELLS;
  const rows: ClipboardCell[][] = [];
  const occupied = new Map<number, number>();
  let tableDepth = 0;
  let sawTable = false;
  let finished = false;
  let rowOpen = false;
  let rowIndex = -1;
  let column = 0;
  let cell: { attrs: Map<string, string>; text: string; colspan: number; rowspan: number } | null =
    null;
  let cells = 0;

  function place(r: number, c: number, value: ClipboardCell): boolean {
    cells += 1;

    if (cells > maxCells) {
      return false;
    }

    const row = rows[r] ?? [];

    rows[r] = row;

    while (row.length < c) {
      row.push(EMPTY);
    }

    row[c] = value;

    return true;
  }

  const taken = new Set<number>();

  function endCell(): boolean {
    if (!cell) {
      return true;
    }

    const open = cell;

    cell = null;

    const text = open.text
      .split("\u0000")
      .join("")
      .replace(/[ \t\r\n]+/g, " ")
      .replace(/ ?\uE000 ?/g, "\n")
      .trim();
    const value = typedValue(open.attrs, text);

    if (!place(rowIndex, column, value)) {
      return false;
    }

    // Spans expand into the top-left value plus empty cells (also in the rows below).
    for (let c = 0; c < open.colspan; c += 1) {
      taken.add(column + c);

      if (c > 0 && !place(rowIndex, column + c, EMPTY)) {
        return false;
      }

      if (open.rowspan > 1) {
        occupied.set(column + c, open.rowspan - 1);
      }
    }

    column += open.colspan;

    return true;
  }

  function endRow(): boolean {
    if (!endCell()) {
      return false;
    }

    rowOpen = false;

    return true;
  }

  function startRow(): boolean {
    if (rowOpen && !endRow()) {
      return false;
    }

    rowIndex += 1;
    rowOpen = true;
    column = 0;
    taken.clear();
    rows[rowIndex] = rows[rowIndex] ?? [];

    for (const [c, remaining] of [...occupied]) {
      // A cell continuing from a rowspan above: an empty placeholder.
      if (!place(rowIndex, c, EMPTY)) {
        return false;
      }

      taken.add(c);

      if (remaining <= 1) {
        occupied.delete(c);
      } else {
        occupied.set(c, remaining - 1);
      }
    }

    return true;
  }

  function nextFreeColumn(): void {
    while (taken.has(column)) {
      column += 1;
    }
  }

  let position = 0;

  const findTagClose = (from: number): number => {
    let quote: string | null = null;
    for (let i = from; i < html.length; i += 1) {
      const ch = html[i];
      if (quote !== null) {
        if (ch === quote) {
          quote = null;
        }
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        return i;
      }
    }
    return -1;
  };

  while (position < html.length && !finished) {
    const open = html.indexOf("<", position);
    const textEnd = open === -1 ? html.length : open;

    if (cell && tableDepth === 1 && textEnd > position) {
      cell.text += decodeEntities(html.slice(position, textEnd));
    }

    if (open === -1) {
      break;
    }

    if (html.startsWith("<!--", open)) {
      const end = html.indexOf("-->", open + 4);

      position = end === -1 ? html.length : end + 3;
      continue;
    }

    const close = findTagClose(open + 1);

    if (close === -1) {
      break;
    }

    const body = html.slice(open + 1, close);
    const closing = body.startsWith("/");
    const match = /^\/?\s*([a-zA-Z][a-zA-Z0-9:-]*)/.exec(body);

    position = close + 1;

    if (!match) {
      continue;
    }

    const tag: Tag = {
      name: (match[1] as string).toLowerCase(),
      closing,
      attrs: closing ? new Map() : parseAttributes(body.slice(match[0].length)),
    };

    if (!closing && VOID_SKIP.has(tag.name) && !body.endsWith("/")) {
      const closer = new RegExp(`</${tag.name}(?=[\\s/>])`, "ig");
      closer.lastIndex = position;
      const closeMatch = closer.exec(html);

      if (!closeMatch) {
        break;
      }

      const endTagClose = html.indexOf(">", closeMatch.index + closeMatch[0].length);
      position = endTagClose < 0 ? html.length : endTagClose + 1;
      continue;
    }

    if (tag.name === "table") {
      if (!closing) {
        if (finished) {
          break;
        }

        tableDepth += 1;
        sawTable = true;
      } else if (tableDepth > 0) {
        tableDepth -= 1;

        if (tableDepth === 0) {
          if (!endRow()) {
            return { status: "too-large" };
          }

          finished = true;
        }
      }

      continue;
    }

    if (!sawTable || tableDepth !== 1) {
      continue;
    }

    if (tag.name === "tr") {
      if (closing ? !endRow() : !startRow()) {
        return { status: "too-large" };
      }
    } else if (tag.name === "td" || tag.name === "th") {
      if (closing) {
        if (!endCell()) {
          return { status: "too-large" };
        }
      } else {
        if (!rowOpen && !startRow()) {
          return { status: "too-large" };
        }

        if (!endCell()) {
          return { status: "too-large" };
        }

        nextFreeColumn();
        cell = {
          attrs: tag.attrs,
          text: "",
          colspan: readSpan(tag.attrs.get("colspan")),
          rowspan: readSpan(tag.attrs.get("rowspan")),
        };
      }
    } else if (tag.name === "br" && cell) {
      cell.text += "\uE000";
    }
  }

  if (!sawTable) {
    return { status: "invalid", reason: "no-table" };
  }

  if (!endRow()) {
    return { status: "too-large" };
  }

  const populated = rows.filter((row) => row.length > 0);

  if (populated.length === 0) {
    return { status: "invalid", reason: "empty-table" };
  }

  return { status: "ok", data: { rows: populated.map((row) => Object.freeze(row)) } };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * A minimal `<table>` of escaped text. Cell text is the column's serialized text (already
 * formula-guarded when the data came from a copy); numbers carry an `x:num` hint for Excel.
 */
export function serializeClipboardHtml(
  data: ClipboardData,
  policy?: Pick<ClipboardSerializePolicy, "formulaGuard">,
): string {
  const mode = policy?.formulaGuard ?? "prefix-quote";
  const body = data.rows
    .map((row) => {
      const cells = row.map((cell) => {
        if (cell.kind === "empty") {
          return "<td></td>";
        }

        let text = cell.text ?? (typeof cell.value === "string" ? cell.value : String(cell.value));
        if (mode !== "off" && !isFormulaGuarded(cell) && isGuardableValue(cell.value)) {
          text = guardFormulaText(text, mode);
        }
        const hint =
          cell.text === undefined && typeof cell.value === "number" && Number.isFinite(cell.value)
            ? ` x:num="${cell.value}"`
            : "";
        const safeAlign = parseCellHorizontalAlign(cell.align);
        const safeVertical = parseCellVerticalAlign(cell.verticalAlign);
        const styleParts: string[] = [];
        let dataAttrs = "";
        if (safeAlign !== undefined) {
          styleParts.push(`text-align:${safeAlign}`);
          dataAttrs += ` data-align="${safeAlign}"`;
        }
        if (safeVertical !== undefined) {
          styleParts.push(`vertical-align:${safeVertical}`);
          dataAttrs += ` data-vertical-align="${safeVertical}"`;
        }
        const styleAttr = styleParts.length > 0 ? ` style="${styleParts.join(";")}"` : "";

        return `<td${hint}${dataAttrs}${styleAttr}>${escapeHtml(text).replace(/\r?\n/g, "<br>")}</td>`;
      });

      return `<tr>${cells.join("")}</tr>`;
    })
    .join("");

  return `<table><tbody>${body}</tbody></table>`;
}
