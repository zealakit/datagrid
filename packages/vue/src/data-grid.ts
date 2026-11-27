import { defineComponent, h, watch } from "vue";
import type { PropType, VNode } from "vue";
import { resolveDataGridMessages } from "@zealakit/datagrid-dom/shared/messages";
import type { DataGridMessages } from "@zealakit/datagrid-dom/shared/messages";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumn,
} from "@zealakit/datagrid-dom/types/index";
import { createDataGrid } from "./create-data-grid.js";
import { useDataGridAnnouncements } from "./composables-extra.js";
import { useDataGridView } from "./composables.js";
import { DataGridEditor, Grid, GridCell, GridRow } from "./components.js";
import { GridBody, GridColumnHeader, GridHeader, GridHeaderRow } from "./components-extra.js";

// oxlint-disable-next-line typescript/no-explicit-any -- prebuilt component supports arbitrary row/id types
type AnyGrid = DataGridInstance<any, any, any>;

export type VueDataGridColumn<
  TRow = unknown,
  TRowId = unknown,
  TColumnId = string,
> = DataGridColumn<TRow, TRowId, TColumnId> & {
  readonly header?: string;
  readonly editable?: boolean;
};

const DefaultTextEditor = defineComponent({
  name: "DefaultVueGridTextEditor",
  props: ["value", "setValue", "commit", "cancel", "registerFocusTarget", "a11y"],
  setup(props) {
    return () =>
      h("input", {
        ...props.a11y.editorProps,
        value: props.value == null ? "" : String(props.value),
        ref: props.registerFocusTarget,
        onInput: (event: Event) => props.setValue((event.target as HTMLInputElement).value),
        onKeydown: (event: KeyboardEvent) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            void props.commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            void props.cancel();
          }
        },
      });
  },
});

/**
 * Prebuilt DataGrid component for Vue 3. Accepts either an external `instance`
 * or managed `rows` + `columns` + `getRowId`.
 */
export const DataGrid = defineComponent({
  name: "DataGrid",
  props: {
    instance: { type: Object as PropType<AnyGrid>, default: undefined },
    rows: { type: Array as PropType<readonly unknown[]>, default: () => [] },
    columns: {
      type: Array as PropType<readonly VueDataGridColumn<unknown, unknown, unknown>[]>,
      default: () => [],
    },
    getRowId: {
      type: Function as PropType<(row: unknown) => unknown>,
      default: (row: { readonly id?: unknown }) => row.id,
    },
    onCellChange: {
      type: Function as PropType<(change: DataGridCellChange<unknown, unknown, unknown>) => void>,
      default: undefined,
    },
    ariaLabel: { type: String, default: undefined },
    messages: {
      type: Object as PropType<Partial<DataGridMessages>>,
      default: undefined,
    },
  },
  setup(props, { slots }) {
    const resolvedColumns = () =>
      props.columns.map((col) =>
        col.editable && !col.component ? { ...col, component: DefaultTextEditor } : col,
      );

    const grid: AnyGrid =
      props.instance ??
      createDataGrid({
        rows: props.rows,
        columns: resolvedColumns(),
        getRowId: props.getRowId,
        ...(props.onCellChange
          ? {
              commitEdit: (ctx) => {
                props.onCellChange?.({
                  cell: ctx.cell,
                  row: ctx.row,
                  column: ctx.column,
                  previousValue: ctx.previousValue,
                  value: ctx.value,
                });
              },
            }
          : {}),
      });

    if (!props.instance) {
      watch(
        () => [props.rows, props.columns] as const,
        () => {
          grid.updateView({ rows: props.rows, columns: resolvedColumns() });
        },
      );
    }

    useDataGridAnnouncements(grid);
    const view = useDataGridView(grid);

    return (): VNode => {
      const msg = resolveDataGridMessages(props.messages);
      const current = view.value;
      const cols = current.columns as readonly VueDataGridColumn<unknown, unknown, unknown>[];

      if (cols.length === 0) {
        return h("div", { role: "status" }, msg.noColumns);
      }

      return h(
        Grid,
        {
          instance: grid,
          rowCount: current.rows.length + 1,
          columnCount: cols.length,
          ...(props.ariaLabel ? { "aria-label": props.ariaLabel } : {}),
        },
        () => [
          h(GridHeader, null, () =>
            h(GridHeaderRow, { rowIndex: 1 }, () =>
              cols.map((col, idx) =>
                h(GridColumnHeader, { key: String(col.id), colIndex: idx + 1 }, () =>
                  slots.header ? slots.header({ column: col }) : (col.header ?? String(col.id)),
                ),
              ),
            ),
          ),
          h(GridBody, null, () =>
            current.rows.length === 0
              ? h("div", { role: "status" }, msg.noRows)
              : current.rows.map((row, rIndex) => {
                  const rowId = current.rowIds[rIndex];
                  return h(GridRow, { key: String(rowId), rowIndex: rIndex + 2 }, () =>
                    cols.map((col) =>
                      h(
                        GridCell,
                        {
                          key: `${String(rowId)}:${String(col.id)}`,
                          rowId,
                          columnId: col.id,
                        },
                        {
                          default: ({
                            state,
                            cell,
                          }: {
                            state: { editing: boolean };
                            cell: unknown;
                          }) =>
                            state.editing
                              ? h(DataGridEditor, { cell: cell as never })
                              : slots.cell
                                ? slots.cell({ row, column: col, value: col.getValue(row) })
                                : String(col.getValue(row) ?? ""),
                        },
                      ),
                    ),
                  );
                }),
          ),
        ],
      );
    };
  },
});
