import { describe, expect, it, vi } from "vitest";
import { createGridStore } from "../src/grid/index.js";
import { columnIndexToLabel, normalizeHeaderConfig } from "../src/headers/index.js";
import type { GridColumn, GridStore } from "../src/index.js";

type Row = { id: number; name: string; role: string; team: string };
type RowId = number;
type ColumnId = string;

const rows: readonly Row[] = [
  { id: 1, name: "Ada", role: "Engineer", team: "Core" },
  { id: 2, name: "Grace", role: "Admiral", team: "Platform" },
  { id: 3, name: "Linus", role: "Engineer", team: "Growth" },
];

const columns: readonly GridColumn<Row, ColumnId>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
  { id: "team", getValue: (row) => row.team },
];

function createStore(
  options: {
    readonly rows?: readonly Row[];
    readonly headers?: Parameters<typeof createGridStore<Row, RowId, ColumnId>>[0]["headers"];
  } = {},
): GridStore<Row, RowId, ColumnId> {
  return createGridStore<Row, RowId, ColumnId>({
    rows: options.rows ?? rows,
    columns,
    getRowId: (row) => row.id,
    ...(options.headers ? { headers: options.headers } : {}),
  });
}

describe("spreadsheet column labels", () => {
  it("generates Excel-style labels without a hard limit", () => {
    expect(columnIndexToLabel(1)).toBe("A");
    expect(columnIndexToLabel(26)).toBe("Z");
    expect(columnIndexToLabel(27)).toBe("AA");
    expect(columnIndexToLabel(28)).toBe("AB");
    expect(columnIndexToLabel(52)).toBe("AZ");
    expect(columnIndexToLabel(53)).toBe("BA");
    expect(columnIndexToLabel(702)).toBe("ZZ");
    expect(columnIndexToLabel(703)).toBe("AAA");
    expect(columnIndexToLabel(18_278)).toBe("ZZZ");
  });

  it("rejects invalid indexes", () => {
    expect(() => columnIndexToLabel(0)).toThrow(/positive integer/);
    expect(() => columnIndexToLabel(-1)).toThrow(/positive integer/);
    expect(() => columnIndexToLabel(1.5)).toThrow(/positive integer/);
    expect(() => columnIndexToLabel(Number.NaN)).toThrow(/positive integer/);
  });
});

describe("header configuration", () => {
  it("defaults to visible headers and a corner", () => {
    expect(normalizeHeaderConfig(undefined)).toEqual({
      showRowHeaders: true,
      showColumnHeaders: true,
      showCornerHeader: true,
      rowHeaderWidth: 48,
      columnHeaderHeight: 30,
    });
  });

  it("supports independent toggles and effective corner visibility", () => {
    expect(normalizeHeaderConfig({ showRowHeaders: false })).toMatchObject({
      showRowHeaders: false,
      showColumnHeaders: true,
      showCornerHeader: false,
    });
    expect(
      normalizeHeaderConfig({ showColumnHeaders: false, showCornerHeader: true }),
    ).toMatchObject({
      showRowHeaders: true,
      showColumnHeaders: false,
      showCornerHeader: false,
    });
    expect(
      normalizeHeaderConfig({
        showRowHeaders: true,
        showColumnHeaders: true,
        showCornerHeader: false,
      }).showCornerHeader,
    ).toBe(false);
  });

  it("validates dimensions", () => {
    expect(() => normalizeHeaderConfig({ rowHeaderWidth: 0 })).toThrow(/positive/);
    expect(() => normalizeHeaderConfig({ columnHeaderHeight: Number.NaN })).toThrow(/positive/);
    expect(normalizeHeaderConfig({ rowHeaderWidth: 64, columnHeaderHeight: 36 })).toMatchObject({
      rowHeaderWidth: 64,
      columnHeaderHeight: 36,
    });
  });

  it("reads the configuration and stable-ID labels from the store", () => {
    const store = createStore({ headers: { rowHeaderWidth: 60 } });

    expect(store.getHeaderConfig()).toMatchObject({ rowHeaderWidth: 60 });
    expect(store.getRowHeaderLabel(2)).toBe("2");
    expect(store.getColumnHeaderLabel("role")).toBe("B");
    expect(store.getRowHeaderLabel(999)).toBeNull();
    expect(store.getColumnHeaderLabel("missing")).toBeNull();
  });
});

describe("whole-row and whole-column selection", () => {
  it("selects a full row with a range across every column", () => {
    const store = createStore();
    const result = store.selectRow(2);

    expect(result.status).toBe("set");
    expect(store.isRowSelected(2)).toBe(true);
    expect(store.isRowSelected(1)).toBe(false);
    expect(store.isColumnSelected("name")).toBe(false);
    expect(store.isAllSelected()).toBe(false);
    expect(store.getState().activeCell).toEqual({ rowId: 2, columnId: "name" });

    const range = store.getRange();

    expect(range).toMatchObject({
      rowStart: 2,
      rowEnd: 2,
      columnStart: "name",
      columnEnd: "team",
    });
  });

  it("selects a full column with a range across every row", () => {
    const store = createStore();

    expect(store.selectColumn("role").status).toBe("set");
    expect(store.isColumnSelected("role")).toBe(true);
    expect(store.isColumnSelected("name")).toBe(false);
    expect(store.isRowSelected(1)).toBe(false);
  });

  it("selects multiple rows and columns with stable IDs", () => {
    const store = createStore();

    store.selectRows(2, 1);
    expect(store.isRowSelected(1)).toBe(true);
    expect(store.isRowSelected(2)).toBe(true);
    expect(store.isRowSelected(3)).toBe(false);

    store.selectColumns("team", "role");
    expect(store.isColumnSelected("role")).toBe(true);
    expect(store.isColumnSelected("team")).toBe(true);
    expect(store.isColumnSelected("name")).toBe(false);
  });

  it("selects the entire grid from the corner behavior", () => {
    const store = createStore();

    expect(store.selectAll().status).toBe("set");
    expect(store.isAllSelected()).toBe(true);
    expect(store.isRowSelected(1)).toBe(true);
    expect(store.isRowSelected(3)).toBe(true);
    expect(store.isColumnSelected("name")).toBe(true);
    expect(store.isColumnSelected("team")).toBe(true);
    expect(store.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
  });

  it("does not mark a normal cell range as a full row or column", () => {
    const store = createStore();

    store.setRange({ rowId: 1, columnId: "name" }, { rowId: 2, columnId: "role" });
    expect(store.isRowSelected(1)).toBe(false);
    expect(store.isColumnSelected("name")).toBe(false);
    expect(store.isAllSelected()).toBe(false);
  });

  it("rejects invalid row/column IDs without changing selection", () => {
    const store = createStore();
    store.selectRow(1);
    const range = store.getRange();

    expect(store.selectRow(99).status).toBe("invalid-cell");
    expect(store.selectColumn("missing").status).toBe("invalid-cell");
    expect(store.getRange()).toBe(range);
  });

  it("preserves stable IDs when rows are reordered", () => {
    const store = createStore({ rows: [rows[2]!, rows[0]!, rows[1]!] });

    expect(store.getRowHeaderLabel(3)).toBe("1");
    expect(store.getRowHeaderLabel(1)).toBe("2");
    expect(store.getRowHeaderLabel(2)).toBe("3");

    store.selectRow(1);
    expect(store.isRowSelected(1)).toBe(true);
    expect(store.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
  });

  it("maps labels by visual order rather than column ID", () => {
    const store = createGridStore<Row, RowId, ColumnId>({
      rows,
      columns: [
        { id: "team", getValue: (row) => row.team },
        { id: "name", getValue: (row) => row.name },
        { id: "role", getValue: (row) => row.role },
      ],
      getRowId: (row) => row.id,
    });

    expect(store.getColumnHeaderLabel("team")).toBe("A");
    expect(store.getColumnHeaderLabel("name")).toBe("B");
    expect(store.getColumnHeaderLabel("role")).toBe("C");
  });

  it("supports non-numeric row IDs", () => {
    type StringRow = { id: string; value: string };
    const store = createGridStore<StringRow, string, string>({
      rows: [
        { id: "alpha", value: "A" },
        { id: "beta", value: "B" },
      ],
      columns: [{ id: "value", getValue: (row) => row.value }],
      getRowId: (row) => row.id,
    });

    store.selectRow("beta");
    expect(store.isRowSelected("beta")).toBe(true);
    expect(store.getRowHeaderLabel("alpha")).toBe("1");
    expect(store.getColumnHeaderLabel("value")).toBe("A");
  });

  it("rejects selection changes while editing", () => {
    const store = createStore();
    const editing = store.beginEdit({ rowId: 1, columnId: "name" });

    expect(editing.status).toBe("started");
    expect(() => store.selectRow(2)).toThrow(/while editing/);
    expect(() => store.selectAll()).toThrow(/while editing/);
  });

  it("notifies only headers whose full-selection state changed", () => {
    const store = createStore();
    const row1 = vi.fn();
    const row2 = vi.fn();
    const row3 = vi.fn();
    const columnA = vi.fn();

    store.subscribeRowSelection(1, row1);
    store.subscribeRowSelection(2, row2);
    store.subscribeRowSelection(3, row3);
    store.subscribeColumnSelection("name", columnA);

    store.selectRow(2);
    expect(row1).not.toHaveBeenCalled();
    expect(row2).toHaveBeenCalledTimes(1);
    expect(row3).not.toHaveBeenCalled();
    expect(columnA).not.toHaveBeenCalled();

    store.selectRows(1, 2);
    expect(row1).toHaveBeenCalledTimes(1);
    expect(row2).toHaveBeenCalledTimes(1);
    expect(row3).not.toHaveBeenCalled();

    store.selectColumn("name");
    expect(row1).toHaveBeenCalledTimes(2);
    expect(row2).toHaveBeenCalledTimes(2);
    expect(row3).not.toHaveBeenCalled();
    expect(columnA).toHaveBeenCalledTimes(1);

    store.selectAll();
    expect(row3).toHaveBeenCalledTimes(1);
  });

  it("removes header subscriptions idempotently", () => {
    const store = createStore();
    const listener = vi.fn();
    const cleanup = store.subscribeRowSelection(1, listener);

    cleanup();
    cleanup();
    store.selectRow(1);
    expect(listener).not.toHaveBeenCalled();
    expect(() => store.subscribeRowSelection(99, listener)).toThrow(/Unknown row header/);
    expect(() => store.subscribeColumnSelection("missing", listener)).toThrow(
      /Unknown column header/,
    );
  });
});
