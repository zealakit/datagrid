import { dataGridMessagesEn } from "../messages/en.js";
import type { DataGridMessages } from "../messages/types.js";
import type {
  DataGridCellChange,
  DataGridEditContext,
  DataGridEditValidationResult,
} from "../../../types/index.js";
import type { SimpleColumnModel } from "./column-model.js";
import { selectOptionIndex } from "../options.js";
import type {
  DataGridColumnType,
  DataGridColumnValidationResult,
  DataGridSelectOption,
} from "../types.js";

export function hasBuiltInEditor(type: DataGridColumnType): boolean {
  return (
    type === "text" ||
    type === "number" ||
    type === "select" ||
    type === "date" ||
    type === "boolean"
  );
}

function isIsoDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/**
 * Built-in value validation. Null/undefined are treated as empty and are valid
 * for every type; a required-value rule belongs in the column's validate.
 */
export function validateSimpleValue(
  type: DataGridColumnType,
  value: unknown,
  options: readonly DataGridSelectOption<unknown>[] | undefined,
  messages: DataGridMessages = dataGridMessagesEn,
): DataGridEditValidationResult {
  if (value == null) {
    return { valid: true };
  }

  switch (type) {
    case "text":
      return typeof value === "string"
        ? { valid: true }
        : { valid: false, error: messages.enterText };
    case "number":
      return typeof value === "number" && Number.isFinite(value)
        ? { valid: true }
        : { valid: false, error: messages.enterNumber };
    case "date":
      return typeof value === "string" && isIsoDateString(value)
        ? { valid: true }
        : { valid: false, error: messages.enterDate };
    case "select":
      if (!options || options.length === 0) {
        return { valid: true };
      }

      return selectOptionIndex(options, value) >= 0
        ? { valid: true }
        : { valid: false, error: messages.selectOption };
    case "boolean":
      return typeof value === "boolean"
        ? { valid: true }
        : { valid: false, error: messages.selectBoolean };
    default:
      return { valid: true };
  }
}

export function normalizeSimpleValidationResult(
  result: DataGridColumnValidationResult,
  messages: DataGridMessages = dataGridMessagesEn,
): DataGridEditValidationResult {
  if (result === true) {
    return { valid: true };
  }

  if (result === false) {
    return { valid: false, error: messages.invalidValue };
  }

  if (typeof result === "string") {
    return { valid: false, error: result };
  }

  return result;
}

export function validateSimpleEdit<TRow, TRowId>(
  model: SimpleColumnModel<TRow, TRowId>,
  context: DataGridEditContext<TRow, TRowId, string>,
  messages: DataGridMessages = dataGridMessagesEn,
): DataGridEditValidationResult | Promise<DataGridEditValidationResult> {
  const column = model.byId.get(context.column.id);

  if (!column) {
    return { valid: false, error: messages.unknownColumn(String(context.column.id)) };
  }

  const builtIn = validateSimpleValue(
    column.type ?? "text",
    context.value,
    column.options,
    messages,
  );

  if (!builtIn.valid) {
    return builtIn;
  }

  const validator = column.validate;

  if (!validator) {
    return builtIn;
  }

  const result = validator({
    row: context.row,
    columnId: context.column.id,
    value: (context.value === undefined ? null : context.value) as never,
    previousValue: context.previousValue,
  });

  return result instanceof Promise
    ? result.then((value) => normalizeSimpleValidationResult(value, messages))
    : normalizeSimpleValidationResult(result, messages);
}

export function validateSimpleCellChange<TRow, TRowId>(
  model: SimpleColumnModel<TRow, TRowId>,
  change: DataGridCellChange<TRow, TRowId, string>,
  messages: DataGridMessages = dataGridMessagesEn,
): DataGridEditValidationResult | Promise<DataGridEditValidationResult> {
  const column = model.byId.get(change.cell.columnId);

  if (!column) {
    return { valid: false, error: messages.unknownColumn(String(change.cell.columnId)) };
  }

  const builtIn = validateSimpleValue(
    column.type ?? "text",
    change.value,
    column.options,
    messages,
  );

  if (!builtIn.valid) {
    return builtIn;
  }

  const validator = column.validate;

  if (!validator) {
    return builtIn;
  }

  const result = validator({
    row: change.row,
    columnId: change.cell.columnId,
    value: (change.value === undefined ? null : change.value) as never,
    previousValue: change.previousValue,
  });

  return result instanceof Promise
    ? result.then((value) => normalizeSimpleValidationResult(value, messages))
    : normalizeSimpleValidationResult(result, messages);
}

export function isSimpleColumnEditable<TRow, TRowId>(
  model: SimpleColumnModel<TRow, TRowId>,
  columnId: string,
  row: TRow,
): boolean {
  const column = model.byId.get(columnId);

  if (!column?.editable) {
    return false;
  }

  if (typeof column.editable === "function") {
    try {
      return column.editable({ row, columnId });
    } catch {
      return false;
    }
  }

  return true;
}
