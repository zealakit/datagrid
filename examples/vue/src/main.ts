import { computed, createApp, defineComponent, h, onBeforeUnmount, ref, watch } from "vue";
import { useField } from "vee-validate";
import {
  DataGrid,
  DataGridEditor,
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridColumnResizeHandle,
  GridHeader,
  GridHeaderRow,
  GridRow,
  createDataGrid,
  dataGridMessagesEn,
  dataGridMessagesVi,
  downloadText,
  exportDataGridCsv,
  useDataGridAnnouncements,
  useDataGridColumnIds,
  useDataGridHistory,
  useDataGridRowIds,
  useDataGridState,
} from "@zealakit/datagrid-vue";
import type { VueDataGridColumn } from "@zealakit/datagrid-vue";
import "./styles.css";
import { createOrders, type OrderRow, type OrderStatus } from "./data/orders.js";
import {
  ORDER_REGION_VALUES,
  ORDER_STATUS_VALUES,
  createRowRule,
  validateOrderFieldVee,
} from "./schemas/order-vee-validate.js";

type ShowcaseMode = "prebuilt" | "headless" | "benchmark";

function applyOrderField(row: OrderRow, columnId: string, value: unknown): OrderRow {
  switch (columnId) {
    case "customer":
      return { ...row, customer: String(value ?? "").trim() };
    case "region":
      return { ...row, region: String(value ?? "APAC-VN") };
    case "status":
      return { ...row, status: (value as OrderStatus) ?? "pending" };
    case "itemsCount":
      return { ...row, itemsCount: Number(value ?? 1) };
    case "unitPrice":
      return { ...row, unitPrice: Number(value ?? 0) };
    case "orderDate":
      return { ...row, orderDate: String(value ?? "2026-01-01") };
    case "express":
      return { ...row, express: Boolean(value) };
    case "notes":
      return { ...row, notes: String(value ?? "") };
    default:
      return row;
  }
}

/**
 * VeeValidate-powered cell editor for Vue 3.
 * Passed via `column.component` so both Prebuilt <DataGrid instance={grid}>
 * and Base <Grid*> + <DataGridEditor> render interactive inputs/selects.
 */
const VueVeeCellEditor = defineComponent({
  name: "VueVeeCellEditor",
  props: ["value", "row", "column", "setValue", "commit", "cancel", "registerFocusTarget", "a11y"],
  setup(props) {
    const columnId = String(props.column.id);
    const rule = computed(() => createRowRule(props.row as OrderRow, columnId));

    const { value: fieldValue, errorMessage } = useField<unknown>(columnId, rule, {
      initialValue: props.value,
      validateOnValueUpdate: true,
    });

    watch(
      () => props.value,
      (next) => {
        if (fieldValue.value !== next) {
          fieldValue.value = next;
        }
      },
    );

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        void props.commit();
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        void props.cancel();
      }
    };

    return () => {
      const options =
        columnId === "region"
          ? ORDER_REGION_VALUES
          : columnId === "status"
            ? ORDER_STATUS_VALUES
            : null;

      const control = options
        ? h(
            "select",
            {
              ...props.a11y.editorProps,
              "aria-invalid": Boolean(errorMessage.value) || props.a11y.editorProps["aria-invalid"],
              value: fieldValue.value == null ? "" : String(fieldValue.value),
              ref: props.registerFocusTarget,
              onChange: (event: Event) => {
                const next = (event.target as HTMLSelectElement).value;
                fieldValue.value = next;
                props.setValue(next);
              },
              onKeydown,
            },
            options.map((opt) => h("option", { key: opt, value: opt }, opt)),
          )
        : h("input", {
            ...props.a11y.editorProps,
            "aria-invalid": Boolean(errorMessage.value) || props.a11y.editorProps["aria-invalid"],
            type:
              columnId === "itemsCount" || columnId === "unitPrice"
                ? "number"
                : columnId === "orderDate"
                  ? "date"
                  : "text",
            step: columnId === "unitPrice" ? "any" : undefined,
            value: fieldValue.value == null ? "" : String(fieldValue.value),
            ref: props.registerFocusTarget,
            onInput: (event: Event) => {
              const raw = (event.target as HTMLInputElement).value;
              const parsed =
                columnId === "itemsCount" || columnId === "unitPrice"
                  ? raw === ""
                    ? Number.NaN
                    : Number(raw)
                  : raw;
              fieldValue.value = parsed;
              props.setValue(parsed);
            },
            onKeydown,
          });

      return h("div", { class: "zod-editor-wrap" }, [
        control,
        errorMessage.value ? h("span", { class: "zod-editor-error" }, errorMessage.value) : null,
      ]);
    };
  },
});

const columns: readonly VueDataGridColumn<OrderRow, string, string>[] = [
  { id: "orderCode", header: "Order", getValue: (row) => row.orderCode, editable: false },
  {
    id: "customer",
    header: "Customer *",
    getValue: (row) => row.customer,
    editable: true,
    component: VueVeeCellEditor,
  },
  {
    id: "region",
    header: "Region",
    getValue: (row) => row.region,
    editable: true,
    component: VueVeeCellEditor,
  },
  {
    id: "status",
    header: "Status",
    getValue: (row) => row.status,
    editable: true,
    component: VueVeeCellEditor,
  },
  {
    id: "itemsCount",
    header: "Qty (1-500)",
    getValue: (row) => row.itemsCount,
    editable: true,
    component: VueVeeCellEditor,
  },
  {
    id: "unitPrice",
    header: "Unit Price",
    getValue: (row) => row.unitPrice,
    editable: true,
    component: VueVeeCellEditor,
  },
  {
    id: "orderDate",
    header: "Order Date",
    getValue: (row) => row.orderDate,
    editable: true,
    component: VueVeeCellEditor,
  },
  {
    id: "express",
    header: "Express",
    getValue: (row) => (row.express ? "Yes" : "No"),
    editable: false,
  },
  {
    id: "notes",
    header: "Notes",
    getValue: (row) => row.notes,
    editable: true,
    component: VueVeeCellEditor,
  },
];

const COLUMN_TITLES: Readonly<Record<string, string>> = {
  orderCode: "Order",
  customer: "Customer *",
  region: "Region",
  status: "Status",
  itemsCount: "Qty (1-500)",
  unitPrice: "Unit Price",
  orderDate: "Order Date",
  express: "Express",
  notes: "Notes",
};

function useOrdersGrid(initialCount: number) {
  const rows = ref<readonly OrderRow[]>(createOrders(initialCount));
  const validationMessage = ref<string | null>(null);
  const lastTimingMs = ref<number | null>(null);
  const rejectedCount = ref(0);

  const grid = createDataGrid<OrderRow, string, string>({
    rows: rows.value,
    columns,
    getRowId: (row) => row.id,
    capabilities: {
      editable: true,
      selectable: true,
      rangeSelectable: true,
      clipboard: { copy: true, cut: true, paste: true },
    },
    isCellEditable: ({ columnId }) => columnId !== "orderCode" && columnId !== "express",
    history: { limit: 100, recordCommittedValues: true },
    validateEdit: async ({ row, cell, value }) => {
      const result = await validateOrderFieldVee(row, cell.columnId, value);
      lastTimingMs.value = result.durationMs;
      if (!result.ok) {
        rejectedCount.value += 1;
        validationMessage.value = `${cell.rowId} · ${cell.columnId}: ${result.message ?? "Invalid value"}`;
        return { valid: false, error: result.message ?? "Invalid value" };
      }
      validationMessage.value = null;
      return { valid: true };
    },
    commitEdit: ({ cell, value }) => {
      validationMessage.value = null;
      rows.value = rows.value.map((row) =>
        row.id === cell.rowId ? applyOrderField(row, cell.columnId, value) : row,
      );
    },
    commitCellChanges: (changes) => {
      const start = performance.now();
      const byRow = new Map<string, (typeof changes)[number][]>();
      for (const change of changes) {
        const list = byRow.get(change.cell.rowId) ?? [];
        list.push(change);
        byRow.set(change.cell.rowId, list);
      }
      rows.value = rows.value.map((row) => {
        const rowChanges = byRow.get(row.id);
        if (!rowChanges) return row;
        let next = row;
        for (const change of rowChanges) {
          next = applyOrderField(next, change.cell.columnId, change.value);
        }
        return next;
      });
      lastTimingMs.value = performance.now() - start;
    },
  });

  watch(rows, (nextRows) => {
    grid.updateView({ rows: nextRows });
  });

  onBeforeUnmount(() => {
    grid.dispose();
  });

  return { rows, grid, validationMessage, lastTimingMs, rejectedCount };
}

function renderCellDisplay(columnId: string, value: unknown) {
  if (columnId === "status") {
    return h("span", { class: `status-badge status-badge--${String(value)}` }, String(value));
  }
  if (columnId === "unitPrice") {
    return `$${Number(value ?? 0).toFixed(2)}`;
  }
  return String(value ?? "");
}

const PrebuiltTab = defineComponent({
  name: "VuePrebuiltTab",
  setup() {
    const rowCount = ref<150 | 1000>(150);
    const locale = ref<"en" | "vi">("en");
    const { rows, grid, validationMessage, lastTimingMs } = useOrdersGrid(150);
    const state = useDataGridState(grid);
    const history = useDataGridHistory(grid);
    const { announce } = useDataGridAnnouncements(grid);

    const switchCount = (next: 150 | 1000) => {
      rowCount.value = next;
      validationMessage.value = null;
      rows.value = createOrders(next);
      announce(`Loaded ${next} rows`);
    };

    return () =>
      h("section", { class: "showcase-card", "aria-label": "Prebuilt DataGrid Showcase" }, [
        h("div", { class: "showcase-toolbar" }, [
          h("div", { class: "showcase-actions" }, [
            h(
              "button",
              {
                type: "button",
                class: `showcase-btn ${rowCount.value === 150 ? "showcase-btn--primary" : ""}`,
                onClick: () => switchCount(150),
              },
              "150 Rows",
            ),
            h(
              "button",
              {
                type: "button",
                class: `showcase-btn ${rowCount.value === 1000 ? "showcase-btn--primary" : ""}`,
                onClick: () => switchCount(1000),
              },
              "1,000 Rows (Virtualized)",
            ),
            h(
              "button",
              {
                type: "button",
                class: "showcase-btn",
                onClick: () => {
                  locale.value = locale.value === "en" ? "vi" : "en";
                },
              },
              `Locale: ${locale.value.toUpperCase()}`,
            ),
            h(
              "button",
              {
                type: "button",
                class: "showcase-btn",
                disabled: !history.state.value.canUndo,
                onClick: () => void grid.undo(),
              },
              `Undo (${history.state.value.undoDepth})`,
            ),
            h(
              "button",
              {
                type: "button",
                class: "showcase-btn",
                disabled: !history.state.value.canRedo,
                onClick: () => void grid.redo(),
              },
              `Redo (${history.state.value.redoDepth})`,
            ),
            h(
              "button",
              {
                type: "button",
                class: "showcase-btn",
                onClick: () =>
                  downloadText("zealagrid-vue-orders.csv", exportDataGridCsv(grid, { bom: true })),
              },
              "Export CSV",
            ),
            h(
              "button",
              { type: "button", class: "showcase-btn", onClick: () => switchCount(rowCount.value) },
              "Reset",
            ),
          ]),

          h("div", { class: "showcase-status-bar", "aria-live": "polite" }, [
            h("span", ["Rows: ", h("code", rows.value.length.toLocaleString())]),
            h("span", [
              "Active: ",
              h(
                "code",
                state.value.activeCell
                  ? `${state.value.activeCell.rowId} · ${state.value.activeCell.columnId}`
                  : "none",
              ),
            ]),
            h("span", [
              "Editing: ",
              h(
                "code",
                state.value.editing
                  ? `${state.value.editing.cell.columnId} (${state.value.editing.status})`
                  : "idle",
              ),
            ]),
            h("span", [
              "Last VeeValidate: ",
              h("code", lastTimingMs.value !== null ? `${lastTimingMs.value.toFixed(2)} ms` : "—"),
            ]),
          ]),

          h("div", { class: "showcase-error-slot", "aria-live": "polite" }, [
            validationMessage.value
              ? h(
                  "div",
                  { class: "showcase-error-banner" },
                  `VeeValidate error: ${validationMessage.value}`,
                )
              : null,
          ]),
        ]),

        h("div", { class: "showcase-grid-scroll" }, [
          h(
            DataGrid,
            {
              instance: grid,
              columns: columns as never,
              virtualize: true,
              maxHeight: 480,
              messages: locale.value === "vi" ? dataGridMessagesVi : dataGridMessagesEn,
              ariaLabel: "Orders spreadsheet",
            },
            {
              cell: ({ column, value }: { column: { id: string }; value: unknown }) =>
                renderCellDisplay(column.id, value),
            },
          ),
        ]),
      ]);
  },
});

const HeadlessTab = defineComponent({
  name: "VueHeadlessTab",
  setup() {
    const { rows, grid, validationMessage } = useOrdersGrid(30);
    const rowIds = useDataGridRowIds(grid);
    const columnIds = useDataGridColumnIds(grid);
    const state = useDataGridState(grid);
    const history = useDataGridHistory(grid);
    useDataGridAnnouncements(grid);

    return () =>
      h("section", { class: "showcase-card", "aria-label": "Base Grid and Composables Showcase" }, [
        h("div", { class: "showcase-toolbar" }, [
          h("div", { class: "showcase-actions" }, [
            h(
              "button",
              {
                type: "button",
                class: "showcase-btn",
                disabled: !history.state.value.canUndo,
                onClick: () => void grid.undo(),
              },
              `Undo (${history.state.value.undoDepth})`,
            ),
            h(
              "button",
              {
                type: "button",
                class: "showcase-btn",
                disabled: !history.state.value.canRedo,
                onClick: () => void grid.redo(),
              },
              `Redo (${history.state.value.redoDepth})`,
            ),
          ]),
          h("div", { class: "showcase-status-bar", "aria-live": "polite" }, [
            h("span", ["Rows: ", h("code", rows.value.length.toLocaleString())]),
            h("span", [
              "Active: ",
              h(
                "code",
                state.value.activeCell
                  ? `${state.value.activeCell.rowId} · ${state.value.activeCell.columnId}`
                  : "none",
              ),
            ]),
          ]),
          h("div", { class: "showcase-error-slot", "aria-live": "polite" }, [
            validationMessage.value
              ? h(
                  "div",
                  { class: "showcase-error-banner" },
                  `VeeValidate error: ${validationMessage.value}`,
                )
              : null,
          ]),
        ]),

        h("div", { class: "base-grid-viewport", style: { maxHeight: "420px" } }, [
          h(
            Grid,
            {
              instance: grid,
              rowCount: rowIds.value.length + 1,
              columnCount: columnIds.value.length,
              "aria-label": "Headless Vue Orders",
            },
            {
              default: () => [
                h(GridHeader, null, {
                  default: () =>
                    h(
                      GridHeaderRow,
                      { rowIndex: 1 },
                      {
                        default: () =>
                          columnIds.value.map((colId, idx) =>
                            h(
                              GridColumnHeader,
                              {
                                key: String(colId),
                                colIndex: idx + 1,
                                class: "base-grid-column-header",
                              },
                              {
                                default: () => [
                                  h("span", COLUMN_TITLES[String(colId)] ?? String(colId)),
                                  h(GridColumnResizeHandle, { columnId: colId }),
                                ],
                              },
                            ),
                          ),
                      },
                    ),
                }),
                h(GridBody, null, {
                  default: () =>
                    rowIds.value.map((rowId, rIdx) => {
                      const row = rows.value[rIdx];
                      return h(
                        GridRow,
                        { key: String(rowId), rowIndex: rIdx + 2 },
                        {
                          default: () =>
                            columnIds.value.map((colId) =>
                              h(
                                GridCell,
                                {
                                  key: `${String(rowId)}:${String(colId)}`,
                                  rowId,
                                  columnId: colId,
                                },
                                {
                                  default: ({
                                    editing,
                                    cell,
                                  }: {
                                    editing: boolean;
                                    cell: { rowId: string; columnId: string };
                                  }) => {
                                    if (editing) {
                                      return h(DataGridEditor, { cell });
                                    }
                                    const col = columns.find((c) => c.id === colId);
                                    const val = row && col ? col.getValue(row) : "";
                                    return renderCellDisplay(String(colId), val);
                                  },
                                },
                              ),
                            ),
                        },
                      );
                    }),
                }),
              ],
            },
          ),
        ]),
      ]);
  },
});

const BenchmarkTab = defineComponent({
  name: "VueBenchmarkTab",
  setup() {
    const targetCount = ref<1000 | 2500>(1000);
    const { rows, grid, validationMessage, lastTimingMs, rejectedCount } = useOrdersGrid(1000);
    const state = useDataGridState(grid);
    const history = useDataGridHistory(grid);
    useDataGridAnnouncements(grid);

    const switchCount = (next: 1000 | 2500) => {
      targetCount.value = next;
      validationMessage.value = null;
      rejectedCount.value = 0;
      lastTimingMs.value = null;
      rows.value = createOrders(next);
    };

    const runBatchEdit = () => {
      const start = performance.now();
      const targetRows = rows.value.slice(0, 50);
      void grid
        .transaction(
          (tx) => {
            for (const row of targetRows) {
              tx.set({ rowId: row.id, columnId: "itemsCount" }, (row.itemsCount % 200) + 1);
            }
          },
          { label: "Batch Update 50 Rows" },
        )
        .then(() => {
          lastTimingMs.value = performance.now() - start;
        });
    };

    return () =>
      h(
        "section",
        { class: "showcase-card", "aria-label": "1k-Row Benchmark and VeeValidate Form" },
        [
          h("div", { class: "showcase-toolbar" }, [
            h("div", { class: "showcase-actions" }, [
              h(
                "button",
                {
                  type: "button",
                  class: `showcase-btn ${targetCount.value === 1000 ? "showcase-btn--primary" : ""}`,
                  onClick: () => switchCount(1000),
                },
                "1,000 Rows",
              ),
              h(
                "button",
                {
                  type: "button",
                  class: `showcase-btn ${targetCount.value === 2500 ? "showcase-btn--primary" : ""}`,
                  onClick: () => switchCount(2500),
                },
                "2,500 Rows",
              ),
              h(
                "button",
                { type: "button", class: "showcase-btn", onClick: runBatchEdit },
                "Batch Update 50 Rows",
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "showcase-btn",
                  disabled: !history.state.value.canUndo,
                  onClick: () => void grid.undo(),
                },
                `Undo (${history.state.value.undoDepth})`,
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "showcase-btn",
                  disabled: !history.state.value.canRedo,
                  onClick: () => void grid.redo(),
                },
                `Redo (${history.state.value.redoDepth})`,
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "showcase-btn",
                  onClick: () =>
                    downloadText("zealagrid-vue-1k.csv", exportDataGridCsv(grid, { bom: true })),
                },
                "Export CSV",
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "showcase-btn",
                  onClick: () => switchCount(targetCount.value),
                },
                "Reset / Seed",
              ),
            ]),

            h("div", { class: "showcase-status-bar", "aria-live": "polite" }, [
              h("span", [
                "Rows: ",
                h("code", rows.value.length.toLocaleString()),
                " (Virtualized)",
              ]),
              h("span", [
                "Last VeeValidate + Commit: ",
                h(
                  "code",
                  lastTimingMs.value !== null ? `${lastTimingMs.value.toFixed(2)} ms` : "—",
                ),
              ]),
              h("span", ["Rejected Edits: ", h("code", String(rejectedCount.value))]),
              h("span", [
                "Active: ",
                h(
                  "code",
                  state.value.activeCell
                    ? `${state.value.activeCell.rowId} · ${state.value.activeCell.columnId}`
                    : "none",
                ),
              ]),
            ]),

            h("div", { class: "showcase-error-slot", "aria-live": "polite" }, [
              validationMessage.value
                ? h(
                    "div",
                    { class: "showcase-error-banner" },
                    `VeeValidate error: ${validationMessage.value}`,
                  )
                : null,
            ]),
          ]),

          h("div", { class: "showcase-grid-scroll" }, [
            h(
              DataGrid,
              {
                instance: grid,
                columns: columns as never,
                virtualize: true,
                maxHeight: 480,
                ariaLabel: "1,000-row VeeValidate orders benchmark",
              },
              {
                cell: ({ column, value }: { column: { id: string }; value: unknown }) =>
                  renderCellDisplay(column.id, value),
              },
            ),
          ]),
        ],
      );
  },
});

const App = defineComponent({
  name: "App",
  setup() {
    const mode = ref<ShowcaseMode>("prebuilt");

    return () =>
      h("main", { class: "showcase-shell" }, [
        h("header", { class: "showcase-header" }, [
          h("div", [
            h("h1", { class: "showcase-title" }, "Zealakit Data Grid — Vue 3 Showcase"),
            h(
              "p",
              { class: "showcase-subtitle" },
              "Headless spreadsheet grid with stable cell identity, explicit editing, clipboard, undo/redo, and VeeValidate.",
            ),
          ]),
          h(
            "div",
            { class: "showcase-tabs", role: "tablist", "aria-label": "API Layer Showcase" },
            [
              h(
                "button",
                {
                  type: "button",
                  role: "tab",
                  class: "showcase-tab",
                  "aria-selected": String(mode.value === "prebuilt"),
                  onClick: () => {
                    mode.value = "prebuilt";
                  },
                },
                "Prebuilt <DataGrid>",
              ),
              h(
                "button",
                {
                  type: "button",
                  role: "tab",
                  class: "showcase-tab",
                  "aria-selected": String(mode.value === "headless"),
                  onClick: () => {
                    mode.value = "headless";
                  },
                },
                "Base <Grid*> + Composables",
              ),
              h(
                "button",
                {
                  type: "button",
                  role: "tab",
                  class: "showcase-tab",
                  "aria-selected": String(mode.value === "benchmark"),
                  onClick: () => {
                    mode.value = "benchmark";
                  },
                },
                "Benchmark & VeeValidate (1k+)",
              ),
            ],
          ),
        ]),

        mode.value === "prebuilt"
          ? h(PrebuiltTab)
          : mode.value === "headless"
            ? h(HeadlessTab)
            : h(BenchmarkTab),

        h("footer", { class: "showcase-card" }, [
          h("ul", { class: "showcase-hints" }, [
            h("li", [
              h("strong", "Navigate: "),
              "Arrow keys, ",
              h("code", "Home"),
              "/",
              h("code", "End"),
              ", ",
              h("code", "PageUp"),
              "/",
              h("code", "PageDown"),
              ", ",
              h("code", "Shift+Arrow"),
              " for ranges.",
            ]),
            h("li", [
              h("strong", "Edit & IME: "),
              "Press ",
              h("code", "Enter"),
              ", ",
              h("code", "F2"),
              ", or type directly (IME/Vietnamese Telex safe); ",
              h("code", "Escape"),
              " cancels.",
            ]),
            h("li", [
              h("strong", "Clipboard & History: "),
              h("code", "Ctrl/Cmd+C"),
              ", ",
              h("code", "Ctrl/Cmd+X"),
              ", ",
              h("code", "Ctrl/Cmd+V"),
              ", ",
              h("code", "Ctrl/Cmd+Z"),
              " / ",
              h("code", "Ctrl/Cmd+Y"),
              ".",
            ]),
          ]),
        ]),
      ]);
  },
});

createApp(App).mount("#app");
