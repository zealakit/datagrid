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

const EMPTY_CELL: ClipboardCell = Object.freeze({ kind: "empty" });

function createValueCell(value: string): ClipboardCell {
  return Object.freeze({ kind: "value", value });
}

function serializeCell(cell: ClipboardCell | undefined): string {
  if (!cell || cell.kind === "empty") {
    return "";
  }

  const value =
    cell.text !== undefined
      ? cell.text
      : typeof cell.value === "string"
        ? cell.value
        : String(cell.value);
  const requiresQuotes = value.length === 0 || /[\t\r\n"]/.test(value);

  return requiresQuotes ? `"${value.replaceAll('"', '""')}"` : value;
}

/**
 * Serializes rectangular clipboard data as TSV. Fields containing tabs,
 * newlines, carriage returns, or quotes are double-quoted with doubled quotes.
 * An empty cell is an unquoted empty field; an empty-string value is `""`.
 */
export function serializeClipboardData(data: ClipboardData): string {
  const width = data.rows.reduce((max, row) => Math.max(max, row.length), 0);

  if (width === 0) {
    return "";
  }

  return data.rows
    .map((row) => Array.from({ length: width }, (_, index) => serializeCell(row[index])).join("\t"))
    .join("\n");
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

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index] as string;

    if (inQuotes) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
          continue;
        }

        inQuotes = false;

        const next = text[index + 1];

        if (!lenient && next !== undefined && next !== "\t" && next !== "\n" && next !== "\r") {
          return {
            status: "invalid",
            reason: "Unexpected character after closing quote.",
          };
        }

        continue;
      }

      field += character;
      continue;
    }

    if (character === '"') {
      if (lenient && (field.length > 0 || quoted)) {
        field += character;
        endedWithNewline = false;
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
      continue;
    }

    if (character === "\t") {
      if (!endField()) {
        return { status: "too-large" };
      }

      continue;
    }

    if (character === "\r" || character === "\n") {
      if (!endRow()) {
        return { status: "too-large" };
      }

      if (character === "\r" && text[index + 1] === "\n") {
        index += 1;
      }

      endedWithNewline = true;
      continue;
    }

    field += character;
    endedWithNewline = false;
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
