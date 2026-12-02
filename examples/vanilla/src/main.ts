import {
  announceDataGrid,
  attachDataGridCell,
  attachDataGridContainer,
  attachDataGridEditor,
  createDataGrid,
  downloadText,
  exportDataGridCsv,
} from "@zealakit/datagrid-vanilla";
import "./styles.css";
import { createOrders, type OrderRow, type OrderStatus } from "./data/orders.js";
import { validateOrderField } from "./schemas/order-form-schema.js";

const COLUMN_IDS = [
  "orderCode",
  "customer",
  "region",
  "status",
  "itemsCount",
  "unitPrice",
  "orderDate",
  "notes",
] as const;

const COLUMN_LABELS: Readonly<Record<(typeof COLUMN_IDS)[number], string>> = {
  orderCode: "Order",
  customer: "Customer *",
  region: "Region",
  status: "Status",
  itemsCount: "Qty (1-500)",
  unitPrice: "Unit Price",
  orderDate: "Order Date",
  notes: "Notes",
};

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
    case "notes":
      return { ...row, notes: String(value ?? "") };
    default:
      return row;
  }
}

let rows: readonly OrderRow[] = createOrders(100);
let validationMessage: string | null = null;
let lastTimingMs: number | null = null;
let activeEditorCleanup: (() => void) | null = null;
let activeEditorKey: string | null = null;

const grid = createDataGrid<OrderRow, string, (typeof COLUMN_IDS)[number]>({
  rows: [...rows],
  getRowId: (row) => row.id,
  columns: COLUMN_IDS.map((id) => ({
    id,
    getValue: (row) => row[id],
  })),
  capabilities: {
    editable: true,
    selectable: true,
    rangeSelectable: true,
    clipboard: { copy: true, cut: true, paste: true },
  },
  isCellEditable: ({ columnId }) => columnId !== "orderCode",
  history: { limit: 100, recordCommittedValues: true },
  validateEdit: ({ row, cell, value }) => {
    const result = validateOrderField(row, cell.columnId, value);
    lastTimingMs = result.durationMs;
    if (!result.ok) {
      validationMessage = `${cell.rowId} · ${cell.columnId}: ${result.message ?? "Invalid value"}`;
      renderStatus();
      return { valid: false, error: result.message ?? "Invalid value" };
    }
    validationMessage = null;
    renderStatus();
    return { valid: true };
  },
  commitEdit: ({ cell, value }) => {
    validationMessage = null;
    rows = rows.map((row) =>
      row.id === cell.rowId ? applyOrderField(row, cell.columnId, value) : row,
    );
    grid.updateView({ rows: [...rows] });
    renderCells();
  },
  commitCellChanges: (changes) => {
    const byRow = new Map<string, (typeof changes)[number][]>();
    for (const change of changes) {
      const list = byRow.get(change.cell.rowId) ?? [];
      list.push(change);
      byRow.set(change.cell.rowId, list);
    }
    rows = rows.map((row) => {
      const rowChanges = byRow.get(row.id);
      if (!rowChanges) return row;
      let next = row;
      for (const change of rowChanges) {
        next = applyOrderField(next, change.cell.columnId, change.value);
      }
      return next;
    });
    grid.updateView({ rows: [...rows] });
    renderCells();
  },
});

announceDataGrid(grid);

const statusBar = document.getElementById("status-bar");
const errorSlot = document.getElementById("error-slot");
const undoBtn = document.getElementById("btn-undo") as HTMLButtonElement | null;
const redoBtn = document.getElementById("btn-redo") as HTMLButtonElement | null;
const exportBtn = document.getElementById("btn-export");
const resetBtn = document.getElementById("btn-reset");
const cellMap = new Map<string, HTMLElement>();

if (undoBtn) {
  undoBtn.disabled = false;
  undoBtn.textContent = "Undo";
}
if (redoBtn) {
  redoBtn.disabled = false;
  redoBtn.textContent = "Redo";
}

function syncEditor() {
  const editing = grid.getState().editing;
  const nextKey = editing ? `${editing.cell.rowId}:${editing.cell.columnId}` : null;

  if (nextKey === activeEditorKey) return;

  activeEditorCleanup?.();
  activeEditorCleanup = null;
  activeEditorKey = nextKey;
  renderCells();

  if (!editing || !nextKey) return;

  const cellEl = cellMap.get(nextKey);
  if (!cellEl) return;

  const input = document.createElement("input");
  input.type = "text";
  input.value = editing.draftValue == null ? "" : String(editing.draftValue);
  input.addEventListener("input", () => {
    grid.updateDraft(editing.id, input.value);
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      void grid.commitEdit(editing.id);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      grid.cancelEdit(editing.id);
    }
  });

  cellEl.replaceChildren(input);
  activeEditorCleanup = attachDataGridEditor(grid, editing.cell, input);
}

function renderStatus() {
  const state = grid.getState();

  if (statusBar) {
    statusBar.replaceChildren();
    const items: readonly [string, string][] = [
      ["Rows", rows.length.toLocaleString()],
      [
        "Active",
        state.activeCell ? `${state.activeCell.rowId} · ${state.activeCell.columnId}` : "none",
      ],
      ["Last Zod", lastTimingMs !== null ? `${lastTimingMs.toFixed(2)} ms` : "—"],
    ];
    for (const [label, value] of items) {
      const span = document.createElement("span");
      span.textContent = `${label}: `;
      const code = document.createElement("code");
      code.textContent = value;
      span.appendChild(code);
      statusBar.appendChild(span);
    }
  }
  if (errorSlot) {
    errorSlot.replaceChildren();
    if (validationMessage) {
      const banner = document.createElement("div");
      banner.className = "showcase-error-banner";
      banner.textContent = `Zod error: ${validationMessage}`;
      errorSlot.appendChild(banner);
    }
  }
}

function renderCells() {
  for (const row of rows) {
    for (const colId of COLUMN_IDS) {
      const key = `${row.id}:${colId}`;
      if (key === activeEditorKey) continue;
      const el = cellMap.get(key);
      if (!el) continue;
      el.textContent =
        colId === "unitPrice" ? `$${row.unitPrice.toFixed(2)}` : String(row[colId]);
    }
  }
  renderStatus();
}

const root = document.getElementById("grid");
if (root) {
  const table = document.createElement("table");
  table.className = "base-grid-table";
  table.setAttribute("aria-label", "Vanilla Orders Grid");
  root.appendChild(table);

  attachDataGridContainer(table, { grid });

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  headerRow.setAttribute("role", "row");
  for (const colId of COLUMN_IDS) {
    const th = document.createElement("th");
    th.setAttribute("role", "columnheader");
    th.textContent = COLUMN_LABELS[colId];
    headerRow.appendChild(th);
  }
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  tbody.setAttribute("role", "rowgroup");
  table.appendChild(tbody);

  for (const row of rows) {
    const rowEl = document.createElement("tr");
    rowEl.setAttribute("role", "row");
    tbody.appendChild(rowEl);

    for (const colId of COLUMN_IDS) {
      const cellEl = document.createElement("td");
      cellEl.textContent =
        colId === "unitPrice" ? `$${row.unitPrice.toFixed(2)}` : String(row[colId]);
      rowEl.appendChild(cellEl);
      cellMap.set(`${row.id}:${colId}`, cellEl);

      attachDataGridCell(cellEl, {
        grid,
        cell: { rowId: row.id, columnId: colId },
      });
    }
  }

  grid.subscribe(() => {
    syncEditor();
    renderStatus();
  });
  renderStatus();
}

undoBtn?.addEventListener("click", () => {
  void grid.undo();
});
redoBtn?.addEventListener("click", () => {
  void grid.redo();
});
exportBtn?.addEventListener("click", () => {
  downloadText("zealagrid-vanilla-orders.csv", exportDataGridCsv(grid, { bom: true }));
});
resetBtn?.addEventListener("click", () => {
  validationMessage = null;
  rows = createOrders(100);
  grid.updateView({ rows: [...rows] });
  renderCells();
});
