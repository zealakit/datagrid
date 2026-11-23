import { guardFormulaText, isGuardableValue } from "./formula-guard.js";
import type { ClipboardSerializePolicy, FormulaGuardMode } from "./formula-guard.js";
import type {
  ClipboardCell,
  ClipboardData,
  ClipboardParseOptions,
  ClipboardParseResult,
} from "./types.js";

export const CLIPBOARD_MAX_TEXT_LENGTH = 5_000_000;
export const CLIPBOARD_MAX_CELLS = 100_000;
/**
 * Number of recently applied clipboard plan IDs retained for duplicate
 * protection. Plans older than this window are rejected as stale by the store
 * version check before they can be applied again.
 */
export const CLIPBOARD_APPLIED_PLAN_LIMIT = 256;

const LF = 10;
const CR = 13;
const QUOTE = 34;

const EMPTY_CELL: ClipboardCell = Object.freeze({ kind: "empty" });

function createValueCell(value: string): ClipboardCell {
  return Object.freeze({ kind: "value", value });
}

function serializeCell(
  cell: ClipboardCell | undefined,
  mode: FormulaGuardMode,
  delimiter: string,
): string {
  if (!cell || cell.kind === "empty") {
    return "";
  }

  let value =
    cell.text !== undefined
      ? cell.text
      : typeof cell.value === "string"
        ? cell.value
        : String(cell.value);

  // Text already produced by the collector (`cell.text`) is guarded there; only raw values are
  // guarded here, so a policy passed to the serializer never double-guards.
  if (mode !== "off" && cell.text === undefined && isGuardableValue(cell.value)) {
    value = guardFormulaText(value, mode);
  }
  const requiresQuotes =
    value.length === 0 ||
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r") ||
    // Tabs always need quotes: they are the TSV delimiter and spreadsheets trim them in CSV.
    value.includes("\t");

  return requiresQuotes ? `"${value.replaceAll('"', '""')}"` : value;
}

/**
 * Serializes rectangular clipboard data as TSV. Fields containing tabs,
 * newlines, carriage returns, or quotes are double-quoted with doubled quotes.
 * An empty cell is an unquoted empty field; an empty-string value is `""`.
 */
export function serializeClipboardData(
  data: ClipboardData,
  policy?: ClipboardSerializePolicy,
): string {
  const mode = policy?.formulaGuard ?? "off";
  const delimiter = policy?.delimiter ?? "\t";
  const newline = policy?.newline ?? "\n";
  const width = data.rows.reduce((max, row) => Math.max(max, row.length), 0);

  if (width === 0) {
    return "";
  }

  const lines = new Array<string>(data.rows.length);

  for (let rowIndex = 0; rowIndex < data.rows.length; rowIndex += 1) {
    const row = data.rows[rowIndex] as readonly ClipboardCell[];
    let line = "";

    for (let column = 0; column < width; column += 1) {
      line +=
        column === 0
          ? serializeCell(row[column], mode, delimiter)
          : `${delimiter}${serializeCell(row[column], mode, delimiter)}`;
    }

    lines[rowIndex] = line;
  }

  return lines.join(newline);
}

function finishField(row: ClipboardCell[], field: string, quoted: boolean): ClipboardCell {
  const cell = !quoted && field.length === 0 ? EMPTY_CELL : createValueCell(field);

  row.push(cell);
  return cell;
}

/**
 * Parses the TSV dialect produced by `serializeClipboardData`.
 *
 * - Unquoted empty fields are empty cells.
 * - Quoted empty fields (`""`) are empty-string values.
 * - Rows are normalized to the widest row with trailing empty cells.
 * - A single trailing newline does not create an extra row.
 * - Unclosed quotes, quotes in unquoted fields, and characters after a closing
 *   quote are rejected.
 * - Text and cell limits return `too-large`.
 */
export function parseClipboardText(
  text: string,
  options?: ClipboardParseOptions,
): ClipboardParseResult {
  const lenient = options?.mode === "lenient";
  const delimiter = options?.delimiter ?? "\t";
  const delimiterCode = delimiter.charCodeAt(0);

  if (text.length > CLIPBOARD_MAX_TEXT_LENGTH) {
    return { status: "too-large" };
  }

  if (text.length === 0) {
    return { status: "ok", data: { rows: [] } };
  }

  const rows: ClipboardCell[][] = [];
  let row: ClipboardCell[] = [];
  let field = "";
  let inQuotes = false;
  let quoted = false;
  let endedWithNewline = false;
  let cellCount = 0;

  const endField = (): boolean => {
    finishField(row, field, quoted);
    cellCount += 1;
    field = "";
    quoted = false;
    endedWithNewline = false;

    return cellCount <= CLIPBOARD_MAX_CELLS;
  };

  const endRow = (): boolean => {
    if (!endField()) {
      return false;
    }

    rows.push(row);
    row = [];

    return true;
  };

  // Fields are copied with `slice` per run of ordinary characters, never one character at a time.
  const length = text.length;
  let index = 0;

  while (index < length) {
    if (inQuotes) {
      const quote = text.indexOf('"', index);

      if (quote === -1) {
        field += text.slice(index);
        index = length;
        break;
      }

      field += text.slice(index, quote);

      if (text.charCodeAt(quote + 1) === QUOTE) {
        field += '"';
        index = quote + 2;
        continue;
      }

      inQuotes = false;
      index = quote + 1;

      const next = text[index];

      if (!lenient && next !== undefined && next !== delimiter && next !== "\n" && next !== "\r") {
        return {
          status: "invalid",
          reason: "Unexpected character after closing quote.",
        };
      }

      continue;
    }

    let end = index;

    while (end < length) {
      const code = text.charCodeAt(end);

      if (code === delimiterCode || code === LF || code === CR || code === QUOTE) {
        break;
      }

      end += 1;
    }

    if (end > index) {
      field += text.slice(index, end);
      endedWithNewline = false;
      index = end;

      if (index >= length) {
        break;
      }
    }

    const code = text.charCodeAt(index);

    if (code === QUOTE) {
      if (lenient && (field.length > 0 || quoted)) {
        field += '"';
        endedWithNewline = false;
        index += 1;
        continue;
      }

      if (field.length > 0 || quoted) {
        return {
          status: "invalid",
          reason: "Quote inside an unquoted field.",
        };
      }

      inQuotes = true;
      quoted = true;
      endedWithNewline = false;
      index += 1;
      continue;
    }

    if (code === delimiterCode) {
      if (!endField()) {
        return { status: "too-large" };
      }

      index += 1;
      continue;
    }

    // CR or LF
    if (!endRow()) {
      return { status: "too-large" };
    }

    if (code === CR && text.charCodeAt(index + 1) === LF) {
      index += 1;
    }

    endedWithNewline = true;
    index += 1;
  }

  if (inQuotes && !lenient) {
    return {
      status: "invalid",
      reason: "Unclosed quoted field.",
    };
  }

  if (!endedWithNewline) {
    if (!endRow()) {
      return { status: "too-large" };
    }
  }

  const width = rows.reduce((max, currentRow) => Math.max(max, currentRow.length), 0);

  if (rows.length * width > CLIPBOARD_MAX_CELLS) {
    return { status: "too-large" };
  }

  const normalizedRows = rows.map((currentRow) =>
    Object.freeze(Array.from({ length: width }, (_, index) => currentRow[index] ?? EMPTY_CELL)),
  );

  return {
    status: "ok",
    data: Object.freeze({ rows: Object.freeze(normalizedRows) }),
  };
}
