import { parseClipboardText, serializeClipboardData } from "../clipboard/index.js";
import type { ClipboardData, ClipboardParseResult, FormulaGuardMode } from "../clipboard/index.js";

export type CsvDelimiter = "," | ";" | "\t" | "|";

export type CsvSerializeOptions = {
  /** Defaults to `","`. */
  readonly delimiter?: CsvDelimiter;
  /** Prefix a UTF-8 byte order mark so Excel reads the file as UTF-8. Defaults to `false`. */
  readonly bom?: boolean;
  /** Spreadsheet formula-injection guard. Defaults to `"off"` here; the React export defaults to `"prefix-quote"`. */
  readonly formulaGuard?: FormulaGuardMode;
  /** Row separator. Defaults to `"\r\n"` (RFC 4180). */
  readonly newline?: string;
};

export type CsvParseOptions = {
  /** `"auto"` (default) picks the most frequent of `, ; tab |` on the first line (outside quotes). */
  readonly delimiter?: CsvDelimiter | "auto";
  /** `"lenient"` (default) reads stray quotes the way spreadsheets do; `"strict"` rejects them. */
  readonly mode?: "strict" | "lenient";
};

export type CsvParseResult =
  | (Extract<ClipboardParseResult, { status: "ok" }> & { readonly delimiter: CsvDelimiter })
  | Exclude<ClipboardParseResult, { status: "ok" }>;

const BOM = "﻿";
const CANDIDATES: readonly CsvDelimiter[] = [",", ";", "\t", "|"];

/** RFC 4180 quoting; an empty cell is an unquoted empty field and an empty string is `""`. */
export function serializeCsv(data: ClipboardData, options?: CsvSerializeOptions): string {
  const text = serializeClipboardData(data, {
    delimiter: options?.delimiter ?? ",",
    newline: options?.newline ?? "\r\n",
    formulaGuard: options?.formulaGuard ?? "off",
  });

  return options?.bom ? BOM + text : text;
}

/** Picks the delimiter from the first record, ignoring delimiters inside quotes. Defaults to `","`. */
export function detectCsvDelimiter(text: string): CsvDelimiter {
  const counts = new Map<string, number>();
  let inQuotes = false;
  const limit = Math.min(text.length, 4096);

  for (let index = 0; index < limit; index += 1) {
    const char = text[index] as string;

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (char === "\n" || char === "\r") {
        break;
      }

      if ((CANDIDATES as readonly string[]).includes(char)) {
        counts.set(char, (counts.get(char) ?? 0) + 1);
      }
    }
  }

  let best: CsvDelimiter = ",";
  let bestCount = 0;

  for (const candidate of CANDIDATES) {
    const count = counts.get(candidate) ?? 0;

    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  }

  return best;
}

/** Parses CSV (or `;`/tab/`|` separated text) into clipboard data, so it can be planned like a paste. */
export function parseCsv(text: string, options?: CsvParseOptions): CsvParseResult {
  const source = text.startsWith(BOM) ? text.slice(1) : text;
  const requested = options?.delimiter ?? "auto";
  const delimiter = requested === "auto" ? detectCsvDelimiter(source) : requested;
  const result = parseClipboardText(source, {
    mode: options?.mode ?? "lenient",
    delimiter,
  });

  return result.status === "ok" ? { ...result, delimiter } : result;
}
