import type { ReactNode } from "react";
import type {
  DataGridCellChange,
  DataGridClipboardCodec,
  DataGridColumn,
  DataGridEditContext,
  DataGridEditValidationResult,
} from "../../types";
import { registerSimpleEditorMetadata } from "./simple-editor-metadata";
import { SimpleEditorSlot } from "./simple-editors";
import { selectOptionIndex, selectOptionLabel, selectOptionValue } from "./simple-options";
import type {
  DataGridCellRenderContext,
  DataGridColumnEditorComponent,
  DataGridColumnHeaderContext,
  DataGridColumns,
  DataGridColumnType,
  DataGridColumnValidationResult,
  DataGridColumnValidator,
  DataGridResolvedColumn,
  DataGridSelectOption,
} from "./simple-types";

export type SimpleColumnModel<TRow, TRowId> = {
  readonly coreColumns: readonly DataGridColumn<TRow, TRowId, string>[];
  readonly columns: readonly DataGridResolvedColumn<TRow, unknown, string>[];
  readonly byId: ReadonlyMap<string, DataGridResolvedColumn<TRow, unknown, string>>;
  readonly columnWidths: ReadonlyMap<string, number>;
  readonly hasEditableColumns: boolean;
};

function selectLabel(
  options: readonly DataGridSelectOption<unknown>[] | undefined,
  value: unknown,
): ReactNode {
  if (!options) {
    return value == null ? "" : String(value);
  }

  const match = options.find((option) => Object.is(selectOptionValue(option), value));

  return match === undefined ? (value == null ? "" : String(value)) : selectOptionLabel(match);
}

function defaultFormat(
  type: DataGridColumnType,
  value: unknown,
  options: readonly DataGridSelectOption<unknown>[] | undefined,
): ReactNode {
  if (type === "boolean") {
    return value === true ? "Yes" : value === false ? "No" : "";
  }

  if (type === "select") {
    return selectLabel(options, value);
  }

  return value == null ? "" : String(value);
}

function columnValueGetter<TRow>(column: DataGridColumns<TRow>[number]): (row: TRow) => unknown {
  if ("accessorKey" in column && typeof column.accessorKey === "string") {
    const key = column.accessorKey as keyof TRow;

    return (row) => row[key];
  }

  if ("getValue" in column && typeof column.getValue === "function") {
    return column.getValue;
  }

  throw new Error(`Simple column '${String(column.id)}' must define accessorKey or getValue.`);
}

function columnDefaultType<TRow>(column: DataGridColumns<TRow>[number]): DataGridColumnType {
  return column.type ?? (column.options ? "select" : "text");
}

export function hasBuiltInEditor(type: DataGridColumnType): boolean {
  return (
    type === "text" ||
    type === "number" ||
    type === "select" ||
    type === "date" ||
    type === "boolean"
  );
}

function columnLabel<TRow>(column: DataGridColumns<TRow>[number]): string {
  if (typeof column.header === "string" && column.header.trim().length > 0) {
    return column.header;
  }

  return humanizeColumnId(column.id);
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
): DataGridEditValidationResult {
  if (value == null) {
    return { valid: true };
  }

  switch (type) {
    case "text":
      return typeof value === "string" ? { valid: true } : { valid: false, error: "Enter text." };
    case "number":
      return typeof value === "number" && Number.isFinite(value)
        ? { valid: true }
        : { valid: false, error: "Enter a valid number." };
    case "date":
      return typeof value === "string" && isIsoDateString(value)
        ? { valid: true }
        : { valid: false, error: "Enter a valid date." };
    case "select":
      if (!options || options.length === 0) {
        return { valid: true };
      }

      return selectOptionIndex(options, value) >= 0
        ? { valid: true }
        : { valid: false, error: "Select a valid option." };
    case "boolean":
      return typeof value === "boolean"
        ? { valid: true }
        : { valid: false, error: "Select true or false." };
    default:
      return { valid: true };
  }
}

export function normalizeSimpleValidationResult(
  result: DataGridColumnValidationResult,
): DataGridEditValidationResult {
  if (result === true) {
    return { valid: true };
  }

  if (result === false) {
    return { valid: false, error: "Invalid value." };
  }

  if (typeof result === "string") {
    return { valid: false, error: result };
  }

  return result;
}

export function validateSimpleEdit<TRow, TRowId>(
  model: SimpleColumnModel<TRow, TRowId>,
  context: DataGridEditContext<TRow, TRowId, string>,
): DataGridEditValidationResult | Promise<DataGridEditValidationResult> {
  const column = model.byId.get(context.column.id);

  if (!column) {
    return { valid: false, error: `Unknown column '${String(context.column.id)}'.` };
  }

  const builtIn = validateSimpleValue(column.type ?? "text", context.value, column.options);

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
    ? result.then(normalizeSimpleValidationResult)
    : normalizeSimpleValidationResult(result);
}

export function validateSimpleCellChange<TRow, TRowId>(
  model: SimpleColumnModel<TRow, TRowId>,
  change: DataGridCellChange<TRow, TRowId, string>,
): DataGridEditValidationResult | Promise<DataGridEditValidationResult> {
  const column = model.byId.get(change.cell.columnId);

  if (!column) {
    return { valid: false, error: `Unknown column '${String(change.cell.columnId)}'.` };
  }

  const builtIn = validateSimpleValue(column.type ?? "text", change.value, column.options);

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
    ? result.then(normalizeSimpleValidationResult)
    : normalizeSimpleValidationResult(result);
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

function defaultClipboardCodec(
  type: DataGridColumnType,
  options: readonly DataGridSelectOption<unknown>[] | undefined,
): DataGridClipboardCodec | undefined {
  switch (type) {
    case "number":
      return {
        serialize: (value) => (value == null ? "" : String(value)),
        parse: (text) => {
          const trimmed = text.trim();

          if (trimmed === "") {
            return null;
          }

          const parsed = Number(trimmed);

          return Number.isFinite(parsed) ? parsed : text;
        },
      };
    case "boolean":
      return {
        serialize: (value) => (value === true ? "true" : "false"),
        parse: (text) => {
          const normalized = text.trim().toLowerCase();

          if (normalized === "true" || normalized === "1" || normalized === "yes") {
            return true;
          }

          if (normalized === "false" || normalized === "0" || normalized === "no") {
            return false;
          }

          return text;
        },
      };
    case "date":
      return {
        serialize: (value) => (value == null ? "" : String(value)),
        parse: (text) => (text === "" ? null : text),
      };
    case "select":
      return {
        serialize: (value) => (value == null ? "" : String(value)),
        parse: (text) => {
          if (!options) {
            return text;
          }

          const match = options.find((option) => {
            const value = selectOptionValue(option);
            const label = selectOptionLabel(option);

            return String(value) === text || String(label) === text;
          });

          return match === undefined ? text : selectOptionValue(match);
        },
      };
    default:
      return undefined;
  }
}

/**
 * Normalizes convenience column definitions into the existing Advanced column
 * shape, including the existing editor component slot and a renderer-facing
 * resolved column. This is configuration mapping; it contains no grid
 * behavior.
 */
export function resolveSimpleColumns<TRow, TRowId>(
  columns: DataGridColumns<TRow>,
): SimpleColumnModel<TRow, TRowId> {
  const coreColumns: DataGridColumn<TRow, TRowId, string>[] = [];
  const resolvedColumns: DataGridResolvedColumn<TRow, unknown, string>[] = [];
  const byId = new Map<string, DataGridResolvedColumn<TRow, unknown, string>>();
  const columnWidths = new Map<string, number>();
  let hasEditableColumns = false;

  for (const column of columns) {
    const getValue = columnValueGetter(column);
    const type = columnDefaultType(column);
    const headerInput = column.header;
    const cellInput = column.cell;
    const cellPropsInput = column.cellProps;
    const headerPropsInput = column.headerProps;
    const formatInput = column.formatValue;
    const options = column.options as readonly DataGridSelectOption<unknown>[] | undefined;
    const editable = column.editable;
    const customEditor = column.editor as DataGridColumnEditorComponent<TRow, unknown> | undefined;
    const hasEditor = customEditor !== undefined || hasBuiltInEditor(type);

    if (editable && !hasEditor) {
      throw new Error(
        `Simple column '${String(column.id)}' is editable but has no editor for type '${type}'.`,
      );
    }

    if (editable && hasEditor) {
      hasEditableColumns = true;
    }

    // The normalized column erases the per-column TValue. These casts are a
    // type-boundary adapter only: the accessor/getValue contract guarantees the
    // runtime value, and the editor/renderer contract is unchanged.
    const header =
      typeof headerInput === "function"
        ? (context: DataGridColumnHeaderContext<TRow, unknown>) => headerInput(context as never)
        : headerInput;

    const cell = cellInput
      ? (context: DataGridCellRenderContext<TRow, unknown>) => cellInput(context as never)
      : undefined;
    const cellProps = cellPropsInput
      ? (context: DataGridCellRenderContext<TRow, unknown>) =>
          typeof cellPropsInput === "function" ? cellPropsInput(context as never) : cellPropsInput
      : undefined;
    const headerProps = headerPropsInput
      ? (context: DataGridColumnHeaderContext<TRow, unknown>) =>
          typeof headerPropsInput === "function"
            ? headerPropsInput(context as never)
            : headerPropsInput
      : undefined;

    const formatValue = formatInput
      ? (value: unknown, row: TRow) => formatInput(value as never, row)
      : (value: unknown) => defaultFormat(type, value, options);

    const clipboardCodec = column.clipboardCodec ?? defaultClipboardCodec(type, options);
    const coreColumn: DataGridColumn<TRow, TRowId, string> = Object.freeze({
      id: column.id,
      getValue,
      ...(editable && hasEditor ? { component: SimpleEditorSlot } : {}),
      ...(clipboardCodec ? { clipboardCodec } : {}),
      ...(column.minWidth !== undefined ? { minWidth: column.minWidth } : {}),
      ...(column.maxWidth !== undefined ? { maxWidth: column.maxWidth } : {}),
    });

    if (editable && hasEditor) {
      registerSimpleEditorMetadata(coreColumn, {
        type,
        label: columnLabel(column),
        ...(options ? { options } : {}),
        ...(customEditor ? { editor: customEditor } : {}),
      });
    }

    const resolvedColumn: DataGridResolvedColumn<TRow, unknown, string> = Object.freeze({
      id: column.id,
      type,
      getValue,
      formatValue,
      ...(header !== undefined ? { header } : {}),
      ...(column.width !== undefined ? { width: column.width } : {}),
      ...(column.minWidth !== undefined ? { minWidth: column.minWidth } : {}),
      ...(column.maxWidth !== undefined ? { maxWidth: column.maxWidth } : {}),
      ...(cell ? { cell } : {}),
      ...(cellProps ? { cellProps } : {}),
      ...(headerProps ? { headerProps } : {}),
      ...(editable !== undefined ? { editable } : {}),
      ...(column.validate
        ? { validate: column.validate as DataGridColumnValidator<TRow, unknown> }
        : {}),
      ...(options ? { options } : {}),
      ...(column.meta !== undefined ? { meta: column.meta } : {}),
    });

    coreColumns.push(coreColumn);
    resolvedColumns.push(resolvedColumn);
    byId.set(column.id, resolvedColumn);

    if (column.width !== undefined) {
      columnWidths.set(column.id, column.width);
    }
  }

  return {
    coreColumns: Object.freeze(coreColumns),
    columns: Object.freeze(resolvedColumns),
    byId,
    columnWidths,
    hasEditableColumns,
  };
}

/**
 * Turns a stable column id into a readable default header. The id remains the
 * identity; this is presentation only.
 */
export function humanizeColumnId(columnId: string): string {
  return columnId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}
