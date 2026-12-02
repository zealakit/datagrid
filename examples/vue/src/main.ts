import { createApp, defineComponent, h, onBeforeUnmount, ref, watch } from "vue";
import {
  DataGrid,
  createDataGrid,
  downloadText,
  exportDataGridCsv,
  useDataGridAnnouncements,
  useDataGridHistory,
  useDataGridState,
} from "@zealakit/datagrid-vue";
import type { VueDataGridColumn } from "@zealakit/datagrid-vue";
import "./styles.css";
import { createOrders, type OrderRow, type OrderStatus } from "./data/orders.js";
import { validateOrderField } from "./schemas/order-form-schema.js";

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

const columns: readonly VueDataGridColumn<OrderRow, string, string>[] = [
  { id: "orderCode", header: "Order", getValue: (row) => row.orderCode, editable: false },
  { id: "customer", header: "Customer *", getValue: (row) => row.customer, editable: true },
  { id: "region", header: "Region", getValue: (row) => row.region, editable: true },
  { id: "status", header: "Status", getValue: (row) => row.status, editable: true },
  { id: "itemsCount", header: "Qty (1-500)", getValue: (row) => row.itemsCount, editable: true },
  {
    id: "unitPrice",
    header: "Unit Price",
    getValue: (row) => `$${row.unitPrice.toFixed(2)}`,
    editable: true,
  },
  { id: "orderDate", header: "Order Date", getValue: (row) => row.orderDate, editable: true },
  {
    id: "express",
    header: "Express",
    getValue: (row) => (row.express ? "Yes" : "No"),
    editable: false,
  },
  { id: "notes", header: "Notes", getValue: (row) => row.notes, editable: true },
];

const App = defineComponent({
  name: "App",
  setup() {
    const rowCount = ref<150 | 1000>(150);
    const rows = ref<readonly OrderRow[]>(createOrders(150));
    const validationMessage = ref<string | null>(null);
    const lastTimingMs = ref<number | null>(null);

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
      history: { limit: 100, recordCommittedValues: true },
      validateEdit: ({ row, cell, value }) => {
        const result = validateOrderField(row, cell.columnId, value);
        lastTimingMs.value = result.durationMs;
        if (!result.ok) {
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
        const byRow = new Map<string, typeof changes[number][]>();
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
      },
    });

    watch(rows, (nextRows) => {
      grid.updateView({ rows: nextRows });
    });

    onBeforeUnmount(() => {
      grid.dispose();
    });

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
      h("main", { class: "showcase-shell" }, [
        h("header", { class: "showcase-header" }, [
          h("div", [
            h("h1", { class: "showcase-title" }, "Zealakit Data Grid — Vue 3 Showcase"),
            h(
              "p",
              { class: "showcase-subtitle" },
              "Shared createDataGrid instance with Zod validation, virtualized scrolling, clipboard, and undo/redo.",
            ),
          ]),
        ]),

        h("section", { class: "showcase-card", "aria-label": "Vue Orders Grid" }, [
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
                  disabled: !history.state.value.canUndo,
                  onClick: () => {
                    void grid.undo();
                  },
                },
                `Undo (${history.state.value.undoDepth})`,
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "showcase-btn",
                  disabled: !history.state.value.canRedo,
                  onClick: () => {
                    void grid.redo();
                  },
                },
                `Redo (${history.state.value.redoDepth})`,
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "showcase-btn",
                  onClick: () => {
                    downloadText("zealagrid-vue-orders.csv", exportDataGridCsv(grid, { bom: true }));
                  },
                },
                "Export CSV",
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "showcase-btn",
                  onClick: () => switchCount(rowCount.value),
                },
                "Reset",
              ),
            ]),

            h("div", { class: "showcase-status-bar", "aria-live": "polite" }, [
              h("span", [
                "Rows: ",
                h("code", rows.value.length.toLocaleString()),
              ]),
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
                "Last Zod: ",
                h(
                  "code",
                  lastTimingMs.value !== null ? `${lastTimingMs.value.toFixed(2)} ms` : "—",
                ),
              ]),
            ]),

            h("div", { class: "showcase-error-slot", "aria-live": "polite" }, [
              validationMessage.value
                ? h("div", { class: "showcase-error-banner" }, `Zod error: ${validationMessage.value}`)
                : null,
            ]),
          ]),

          h("div", { class: "showcase-grid-scroll" }, [
            h(DataGrid, {
              instance: grid,
              columns: columns as never,
              virtualize: true,
              maxHeight: 480,
              ariaLabel: "Orders spreadsheet",
            }),
          ]),
        ]),
      ]);
  },
});

createApp(App).mount("#app");
