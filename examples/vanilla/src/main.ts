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
import {
  ORDER_REGION_VALUES,
  ORDER_STATUS_VALUES,
  validateOrderField,
} from "./schemas/order-form-schema.js";

type ShowcaseMode = "standard" | "imperative" | "benchmark";

const COLUMN_IDS = [
  "orderCode",
  "customer",
  "region",
  "status",
  "itemsCount",
  "unitPrice",
  "orderDate",
  "express",
  "notes",
] as const;

type ColumnId = (typeof COLUMN_IDS)[number];

const COLUMN_LABELS: Readonly<Record<ColumnId, string>> = {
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

const COLUMN_WIDTHS: Readonly<Record<ColumnId, number>> = {
  orderCode: 96,
  customer: 165,
  region: 112,
  status: 120,
  itemsCount: 100,
  unitPrice: 105,
  orderDate: 120,
  express: 88,
  notes: 190,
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
    case "express":
      return { ...row, express: Boolean(value) };
    case "notes":
      return { ...row, notes: String(value ?? "") };
    default:
      return row;
  }
}

let mode: ShowcaseMode = "standard";
let standardCount: 150 | 1000 = 150;
let benchmarkCount: 1000 | 2500 = 1000;
let rows: readonly OrderRow[] = createOrders(150);
let validationMessage: string | null = null;
let lastTimingMs: number | null = null;
let rejectedCount = 0;
let activeEditorCleanup: (() => void) | null = null;
let activeEditorKey: string | null = null;
let cellCleanups: (() => void)[] = [];

const ROW_HEIGHT = 34;
const OVERSCAN = 6;

const grid = createDataGrid<OrderRow, string, ColumnId>({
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
      rejectedCount += 1;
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
    renderVisibleRows();
  },
  commitCellChanges: (changes) => {
    const start = performance.now();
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
    lastTimingMs = performance.now() - start;
    renderVisibleRows();
  },
});

announceDataGrid(grid);

const tabStandard = document.getElementById("tab-standard");
const tabImperative = document.getElementById("tab-imperative");
const tabBenchmark = document.getElementById("tab-benchmark");
const toolbarActions = document.getElementById("toolbar-actions");
const statusBar = document.getElementById("status-bar");
const errorSlot = document.getElementById("error-slot");
const viewportEl = document.getElementById("viewport");
const root = document.getElementById("grid");

const cellMap = new Map<string, HTMLElement>();
let tbodyEl: HTMLTableSectionElement | null = null;
let lastWindowKey = "";

function makeButton(label: string, onClick: () => void, primary = false): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = primary ? "showcase-btn showcase-btn--primary" : "showcase-btn";
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

function loadDataset(count: number) {
  validationMessage = null;
  rejectedCount = 0;
  lastTimingMs = null;
  lastWindowKey = "";
  rows = createOrders(count);
  grid.updateView({ rows: [...rows] });
  if (viewportEl) viewportEl.scrollTop = 0;
  renderToolbar();
  renderVisibleRows(true);
}

function switchMode(next: ShowcaseMode) {
  mode = next;
  tabStandard?.setAttribute("aria-selected", String(next === "standard"));
  tabImperative?.setAttribute("aria-selected", String(next === "imperative"));
  tabBenchmark?.setAttribute("aria-selected", String(next === "benchmark"));

  if (next === "standard") {
    loadDataset(standardCount);
  } else if (next === "imperative") {
    loadDataset(30);
  } else {
    loadDataset(benchmarkCount);
  }
}

function renderToolbar() {
  if (!toolbarActions) return;
  toolbarActions.replaceChildren();

  if (mode === "standard") {
    toolbarActions.append(
      makeButton(
        "150 Rows",
        () => {
          standardCount = 150;
          loadDataset(150);
        },
        standardCount === 150,
      ),
      makeButton(
        "1,000 Rows (Windowed)",
        () => {
          standardCount = 1000;
          loadDataset(1000);
        },
        standardCount === 1000,
      ),
    );
  } else if (mode === "benchmark") {
    toolbarActions.append(
      makeButton(
        "1,000 Rows",
        () => {
          benchmarkCount = 1000;
          loadDataset(1000);
        },
        benchmarkCount === 1000,
      ),
      makeButton(
        "2,500 Rows",
        () => {
          benchmarkCount = 2500;
          loadDataset(2500);
        },
        benchmarkCount === 2500,
      ),
      makeButton("Batch Update 50 Rows", () => {
        const start = performance.now();
        const targetRows = rows.slice(0, 50);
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
            lastTimingMs = performance.now() - start;
            renderStatus();
          });
      }),
    );
  }

  toolbarActions.append(
    makeButton("Undo", () => {
      void grid.undo();
    }),
    makeButton("Redo", () => {
      void grid.redo();
    }),
    makeButton("Export CSV", () => {
      downloadText("zealagrid-vanilla-orders.csv", exportDataGridCsv(grid, { bom: true }));
    }),
    makeButton("Reset", () => {
      loadDataset(mode === "standard" ? standardCount : mode === "benchmark" ? benchmarkCount : 30);
    }),
  );
}

function renderStatus() {
  const state = grid.getState();

  if (statusBar) {
    statusBar.replaceChildren();
    const items: [string, string][] = [
      ["Rows", rows.length.toLocaleString()],
      [
        "Active",
        state.activeCell ? `${state.activeCell.rowId} · ${state.activeCell.columnId}` : "none",
      ],
      [
        "Editing",
        state.editing ? `${state.editing.cell.columnId} (${state.editing.status})` : "idle",
      ],
      ["Last Zod", lastTimingMs !== null ? `${lastTimingMs.toFixed(2)} ms` : "—"],
    ];
    if (mode === "benchmark") {
      items.push(["Rejected", String(rejectedCount)]);
    }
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

function renderCellContent(el: HTMLElement, row: OrderRow, colId: ColumnId) {
  if (colId === "status") {
    const badge = document.createElement("span");
    badge.className = `status-badge status-badge--${row.status}`;
    badge.textContent = row.status;
    el.replaceChildren(badge);
    return;
  }

  if (colId === "express") {
    const label = document.createElement("label");
    label.className = "zod-inline-toggle";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = row.express;
    checkbox.setAttribute("aria-label", `Express shipping for ${row.orderCode}`);
    checkbox.addEventListener("change", () => {
      void grid.transaction(
        (tx) => {
          tx.set({ rowId: row.id, columnId: "express" }, !row.express);
        },
        { label: "Toggle Express" },
      );
    });
    const text = document.createElement("span");
    text.textContent = row.express ? "Yes" : "No";
    label.append(checkbox, text);
    el.replaceChildren(label);
    return;
  }

  el.textContent = colId === "unitPrice" ? `$${row.unitPrice.toFixed(2)}` : String(row[colId]);
}

function syncEditor() {
  const editing = grid.getState().editing;
  const nextKey = editing ? `${editing.cell.rowId}:${editing.cell.columnId}` : null;

  if (nextKey === activeEditorKey) return;

  activeEditorCleanup?.();
  activeEditorCleanup = null;
  activeEditorKey = nextKey;
  renderVisibleRows(true);

  if (!editing || !nextKey) return;

  const cellEl = cellMap.get(nextKey);
  const row = rows.find((r) => r.id === editing.cell.rowId);
  if (!cellEl || !row) return;

  const colId = editing.cell.columnId;
  const wrap = document.createElement("div");
  wrap.className = "zod-editor-wrap";

  const errSpan = document.createElement("span");
  errSpan.className = "zod-editor-error";

  const updateLiveValidation = (val: unknown, control: HTMLElement) => {
    const check = validateOrderField(row, colId, val);
    control.setAttribute("aria-invalid", String(!check.ok));
    errSpan.textContent = check.ok ? "" : (check.message ?? "");
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      void grid.commitEdit(editing.id);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      grid.cancelEdit(editing.id);
    }
  };

  let focusControl: HTMLElement;
  const selectOptions =
    colId === "region" ? ORDER_REGION_VALUES : colId === "status" ? ORDER_STATUS_VALUES : null;

  if (selectOptions) {
    const select = document.createElement("select");
    for (const opt of selectOptions) {
      const optionEl = document.createElement("option");
      optionEl.value = opt;
      optionEl.textContent = opt;
      select.appendChild(optionEl);
    }
    select.value = editing.draftValue == null ? "" : String(editing.draftValue);
    select.addEventListener("change", () => {
      grid.updateDraft(editing.id, select.value);
      updateLiveValidation(select.value, select);
    });
    select.addEventListener("keydown", onKeyDown);
    focusControl = select;
  } else {
    const input = document.createElement("input");
    input.type =
      colId === "itemsCount" || colId === "unitPrice"
        ? "number"
        : colId === "orderDate"
          ? "date"
          : "text";
    if (colId === "unitPrice") input.step = "any";
    input.value = editing.draftValue == null ? "" : String(editing.draftValue);
    input.addEventListener("input", () => {
      const nextVal =
        colId === "itemsCount" || colId === "unitPrice"
          ? input.value === ""
            ? Number.NaN
            : Number(input.value)
          : input.value;
      grid.updateDraft(editing.id, nextVal);
      updateLiveValidation(nextVal, input);
    });
    input.addEventListener("keydown", onKeyDown);
    focusControl = input;
  }

  wrap.append(focusControl, errSpan);
  cellEl.replaceChildren(wrap);
  activeEditorCleanup = attachDataGridEditor(grid, editing.cell, focusControl);
}

function renderVisibleRows(force = false) {
  if (!tbodyEl) return;

  const scrollTop = viewportEl?.scrollTop ?? 0;
  const viewHeight = viewportEl?.clientHeight || 480;
  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const end = Math.min(rows.length, Math.ceil((scrollTop + viewHeight) / ROW_HEIGHT) + OVERSCAN);
  const windowKey = `${start}:${end}:${rows.length}`;

  if (!force && windowKey === lastWindowKey) return;
  lastWindowKey = windowKey;

  for (const cleanup of cellCleanups) cleanup();
  cellCleanups = [];
  cellMap.clear();
  tbodyEl.replaceChildren();

  if (start > 0) {
    const topSpacer = document.createElement("tr");
    topSpacer.style.height = `${start * ROW_HEIGHT}px`;
    tbodyEl.appendChild(topSpacer);
  }

  for (let i = start; i < end; i += 1) {
    const row = rows[i];
    if (!row) continue;

    const rowEl = document.createElement("tr");
    rowEl.setAttribute("role", "row");
    rowEl.style.height = `${ROW_HEIGHT}px`;

    for (const colId of COLUMN_IDS) {
      const key = `${row.id}:${colId}`;
      const cellEl = document.createElement("td");
      cellMap.set(key, cellEl);
      if (key !== activeEditorKey) {
        renderCellContent(cellEl, row, colId);
      }
      rowEl.appendChild(cellEl);
      cellCleanups.push(
        attachDataGridCell(cellEl, {
          grid,
          cell: { rowId: row.id, columnId: colId },
        }),
      );
    }

    tbodyEl.appendChild(rowEl);
  }

  const remaining = rows.length - end;
  if (remaining > 0) {
    const bottomSpacer = document.createElement("tr");
    bottomSpacer.style.height = `${remaining * ROW_HEIGHT}px`;
    tbodyEl.appendChild(bottomSpacer);
  }

  renderStatus();
}

if (root) {
  const table = document.createElement("table");
  table.className = "base-grid-table";
  table.setAttribute("aria-label", "Vanilla Orders Grid");

  const colgroup = document.createElement("colgroup");
  for (const colId of COLUMN_IDS) {
    const col = document.createElement("col");
    col.style.width = `${COLUMN_WIDTHS[colId]}px`;
    colgroup.appendChild(col);
  }
  table.appendChild(colgroup);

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

  tbodyEl = document.createElement("tbody");
  tbodyEl.setAttribute("role", "rowgroup");
  table.appendChild(tbodyEl);
  root.appendChild(table);

  attachDataGridContainer(table, { grid });
  grid.subscribe(() => {
    syncEditor();
    renderStatus();
  });
  viewportEl?.addEventListener("scroll", () => renderVisibleRows());

  renderToolbar();
  renderVisibleRows(true);
}

tabStandard?.addEventListener("click", () => switchMode("standard"));
tabImperative?.addEventListener("click", () => switchMode("imperative"));
tabBenchmark?.addEventListener("click", () => switchMode("benchmark"));
