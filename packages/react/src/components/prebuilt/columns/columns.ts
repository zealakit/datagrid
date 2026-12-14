import { booleanLabelNode } from "../messages/boolean-label.js";
import type { ReactNode } from "react";
import type { DataGridClipboardCodec, DataGridColumn } from "../../../types/index.js";
import { registerSimpleEditorMetadata } from "../editors/editor-metadata.js";
import { SimpleEditorSlot } from "../editors/editors.js";
import type { SimpleColumnModel } from "./column-model.js";
import { hasBuiltInEditor } from "./column-validation.js";
import { selectOptionLabel, selectOptionValue } from "../options.js";
import type {
  DataGridCellRenderContext,
  DataGridColumnEditorComponent,
  DataGridColumnHeaderContext,
  DataGridColumns,
  DataGridColumnType,
  DataGridColumnValidator,
  DataGridResolvedColumn,
  DataGridSelectOption,
} from "../types.js";

export type { SimpleColumnModel } from "./column-model.js";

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
    return booleanLabelNode(value);
  }

  if (type === "select") {
    return selectLabel(options, value);
  }

  return value == null ? "" : String(value);
}

const UNSAFE_PROPERTY_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function columnValueGetter<TRow>(column: DataGridColumns<TRow>[number]): (row: TRow) => unknown {
  if ("accessorKey" in column && typeof column.accessorKey === "string") {
    const key = column.accessorKey;

    if (UNSAFE_PROPERTY_KEYS.has(key)) {
      return () => undefined;
    }

    return (row) =>
      row !== null && row !== undefined && Object.hasOwn(row as object, key)
        ? (row as Record<string, unknown>)[key]
        : undefined;
  }

  if ("getValue" in column && typeof column.getValue === "function") {
    return column.getValue;
  }

  throw new Error(`Simple column '${String(column.id)}' must define accessorKey or getValue.`);
}

function hasSortOptions<TRow>(column: DataGridColumns<TRow>[number]): boolean {
  return (
    column.sortable !== undefined ||
    column.sortComparator !== undefined ||
    column.sortValue !== undefined ||
    column.sortUndefined !== undefined ||
    column.sortDescFirst !== undefined
  );
}

function columnDefaultType<TRow>(column: DataGridColumns<TRow>[number]): DataGridColumnType {
  return column.type ?? (column.options ? "select" : "text");
}

function columnLabel<TRow>(column: DataGridColumns<TRow>[number]): string {
  if (typeof column.header === "string" && column.header.trim().length > 0) {
    return column.header;
  }

  return humanizeColumnId(column.id);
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
      ...(hasSortOptions(column)
        ? {
            sort: {
              ...(column.sortable !== undefined ? { sortable: column.sortable } : {}),
              ...(column.sortComparator
                ? {
                    comparator: column.sortComparator as (
                      a: unknown,
                      b: unknown,
                      rowA: TRow,
                      rowB: TRow,
                    ) => number,
                  }
                : {}),
              ...(column.sortValue ? { value: column.sortValue } : {}),
              ...(column.sortUndefined ? { undefined: column.sortUndefined } : {}),
              ...(column.sortDescFirst ? { descFirst: true } : {}),
            },
          }
        : {}),
      ...(column.flex !== undefined ? { flex: column.flex } : {}),
      ...(column.hideable !== undefined ? { hideable: column.hideable } : {}),
      ...(column.reorderable !== undefined ? { reorderable: column.reorderable } : {}),
      ...(column.aggregate !== undefined ? { aggregate: column.aggregate as never } : {}),
      ...(column.groupValue ? { group: { value: column.groupValue } } : {}),
      ...(column.filterFn !== undefined ||
      column.filterValue !== undefined ||
      column.globalFilter !== undefined
        ? {
            filter: {
              ...(column.filterFn !== undefined ? { fn: column.filterFn } : {}),
              ...(column.filterValue ? { value: column.filterValue } : {}),
              ...(column.globalFilter !== undefined ? { global: column.globalFilter } : {}),
            },
          }
        : {}),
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
      ...(column.sortable !== undefined ? { sortable: column.sortable } : {}),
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

export {
  hasBuiltInEditor,
  isSimpleColumnEditable,
  normalizeSimpleValidationResult,
  validateSimpleCellChange,
  validateSimpleEdit,
  validateSimpleValue,
} from "./column-validation.js";
