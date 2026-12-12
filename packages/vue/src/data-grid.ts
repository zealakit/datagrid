import { defineComponent, getCurrentScope, h, onScopeDispose, ref, watch } from "vue";
import type { PropType, VNode } from "vue";
import { getInternal } from "@zealakit/datagrid-dom/shared/internal";
import { formatDefaultAnnouncement } from "@zealakit/datagrid-dom/shared/announcements";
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
    virtualize: { type: Boolean, default: false },
    rowHeight: { type: Number, default: 36 },
    overscan: { type: Number, default: 5 },
    maxHeight: { type: [Number, String] as PropType<number | string>, default: 400 },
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
      if (getCurrentScope()) {
        onScopeDispose(() => {
          grid.dispose();
        });
      }
    }

    useDataGridAnnouncements(grid, {
      format: (event) => formatDefaultAnnouncement(event, props.messages),
    });
    const view = useDataGridView(grid);
    const scrollTop = ref(0);
    const scrollContainer = ref<HTMLElement | null>(null);

    watch(
      () => props.virtualize,
      (isVirtualized, _prev, onCleanup) => {
        if (!isVirtualized) {
          return;
        }
        const internal = getInternal(grid);
        const unregister = internal.focus.setScrollToCell(({ cell }) => {
          const container = scrollContainer.value;
          const rowIndex = view.value.rowIds.indexOf(cell.rowId);
          if (rowIndex < 0) {
            return;
          }
          const rh = Math.max(1, props.rowHeight);
          const vh =
            typeof props.maxHeight === "number"
              ? props.maxHeight
              : Number.parseInt(props.maxHeight, 10) || 400;
          const clientHeight =
            container && container.clientHeight > 0 ? container.clientHeight : vh;
          const currentTop = container ? container.scrollTop : scrollTop.value;
          const rowTop = rowIndex * rh;
          const rowBottom = rowTop + rh;
          let nextTop = currentTop;
          if (rowTop < currentTop) {
            nextTop = rowTop;
          } else if (rowBottom > currentTop + clientHeight) {
            nextTop = rowBottom - clientHeight;
          }
          if (nextTop !== currentTop) {
            if (container) {
              container.scrollTop = nextTop;
            }
            scrollTop.value = nextTop;
          }
        });
        onCleanup(unregister);
      },
      { immediate: true },
    );

    return (): VNode => {
      const msg = resolveDataGridMessages(props.messages);
      const current = view.value;
      const cols = current.columns as readonly VueDataGridColumn<unknown, unknown, unknown>[];

      if (cols.length === 0) {
        return h("div", { role: "status" }, msg.noColumns);
      }

      const rowHeight = Math.max(1, props.rowHeight);
      const viewportHeight =
        typeof props.maxHeight === "number"
          ? props.maxHeight
          : Number.parseInt(props.maxHeight, 10) || 400;
      const startIndex = props.virtualize
        ? Math.max(0, Math.floor(scrollTop.value / rowHeight) - props.overscan)
        : 0;
      const endIndex = props.virtualize
        ? Math.min(
            current.rows.length,
            Math.ceil((scrollTop.value + viewportHeight) / rowHeight) + props.overscan,
          )
        : current.rows.length;
      const visibleRows = current.rows.slice(startIndex, endIndex);
      const topSpacerHeight = props.virtualize ? startIndex * rowHeight : 0;
      const bottomSpacerHeight = props.virtualize
        ? Math.max(0, (current.rows.length - endIndex) * rowHeight)
        : 0;

      const gridNode = h(
        Grid,
        {
          instance: grid,
          rowCount: current.rows.length + 1,
          columnCount: cols.length,
          ...(props.virtualize
            ? {
                keyboardOptions: {
                  pageRowCount: Math.max(1, Math.floor(viewportHeight / rowHeight)),
                } as never,
              }
            : {}),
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
              ? h("div", { role: "row", "aria-rowindex": 2 }, [
                  h("div", { role: "gridcell", "aria-colindex": 1, "aria-colspan": cols.length }, [
                    h("div", { role: "status" }, msg.noRows),
                  ]),
                ])
              : [
                  topSpacerHeight > 0
                    ? h("div", {
                        key: "__virtual_top__",
                        "aria-hidden": "true",
                        "data-grid-virtual-spacer": "top",
                        style: { height: `${topSpacerHeight}px`, flexShrink: 0 },
                      })
                    : null,
                  ...visibleRows.map((row, offset) => {
                    const rIndex = startIndex + offset;
                    const rowId = current.rowIds[rIndex];
                    return h(
                      GridRow,
                      {
                        key: String(rowId),
                        rowIndex: rIndex + 2,
                        ...(props.virtualize ? { style: { height: `${rowHeight}px` } } : {}),
                      },
                      () =>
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
                  bottomSpacerHeight > 0
                    ? h("div", {
                        key: "__virtual_bottom__",
                        "aria-hidden": "true",
                        "data-grid-virtual-spacer": "bottom",
                        style: { height: `${bottomSpacerHeight}px`, flexShrink: 0 },
                      })
                    : null,
                ],
          ),
        ],
      );

      if (!props.virtualize) {
        return gridNode;
      }

      const maxHeightCss =
        typeof props.maxHeight === "number" ? `${props.maxHeight}px` : props.maxHeight;
      return h(
        "div",
        {
          ref: (el: unknown) => {
            scrollContainer.value = el instanceof HTMLElement ? el : null;
          },
          style: { maxHeight: maxHeightCss, overflow: "auto" },
          onScroll: (event: Event) => {
            scrollTop.value = (event.currentTarget as HTMLElement).scrollTop;
          },
        },
        [gridNode],
      );
    };
  },
});
