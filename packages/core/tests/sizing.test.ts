import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn, GridStore } from "../src/index.js";
import type { ResizeSessionId } from "../src/sizing/index.js";

type Row = { id: number; name: string; role: string };
type RowId = number;
type ColumnId = string;

const columns: readonly GridColumn<Row, ColumnId>[] = [
  { id: "name", getValue: (row) => row.name, minWidth: 80, maxWidth: 240 },
  { id: "role", getValue: (row) => row.role },
];

const rows: readonly Row[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

function createSizingStore(
  options: {
    readonly sizing?: Parameters<typeof createGridStore<Row, RowId, ColumnId>>[0]["sizing"];
    readonly reordered?: boolean;
  } = {},
): GridStore<Row, RowId, ColumnId> {
  return createGridStore<Row, RowId, ColumnId>({
    rows: options.reordered ? [rows[1]!, rows[0]!] : rows,
    columns,
    getRowId: (row) => row.id,
    ...(options.sizing ? { sizing: options.sizing } : {}),
  });
}

function sessionId(value: string): ResizeSessionId {
  return value as ResizeSessionId;
}

describe("grid sizing", () => {
  it("uses defaults for dimensions without explicit sizes", () => {
    const store = createSizingStore();
    const state = store.getSizingState();

    expect(state.defaultColumnWidth).toBe(160);
    expect(state.defaultRowHeight).toBe(36);
    expect(store.getColumnWidth("name")).toBe(160);
    expect(store.getColumnWidth("role")).toBe(160);
    expect(store.getRowHeight(1)).toBe(36);
    expect(state.columnWidths.size).toBe(0);
    expect(state.rowHeights.size).toBe(0);
    expect(state.version).toBe(0);
  });

  it("keeps defaults inside per-column constraints", () => {
    const store = createGridStore<Row, RowId, ColumnId>({
      rows,
      columns: [
        { id: "name", getValue: (row) => row.name, minWidth: 200, maxWidth: 300 },
        { id: "role", getValue: (row) => row.role, maxWidth: 100 },
      ],
      getRowId: (row) => row.id,
    });

    expect(store.getColumnWidth("name")).toBe(200);
    expect(store.getColumnWidth("role")).toBe(100);
  });

  it("accepts explicit widths/heights and reports constraints", () => {
    const store = createSizingStore({
      sizing: {
        columnWidths: new Map([
          ["name", 210],
          ["role", 120],
        ]),
        rowHeights: new Map([[1, 48]]),
      },
    });

    expect(store.getColumnSize("name")).toEqual({ width: 210, minWidth: 80, maxWidth: 240 });
    expect(store.getColumnWidth("role")).toBe(120);
    expect(store.getRowHeight(1)).toBe(48);
    expect(store.getRowHeight(2)).toBe(36);
  });

  it("clamps explicit dimensions to constraints and rejects invalid configuration", () => {
    const store = createSizingStore({
      sizing: { columnWidths: new Map([["name", 999]]) },
    });

    expect(store.getColumnWidth("name")).toBe(240);

    expect(() =>
      createSizingStore({
        sizing: { columnWidths: new Map([["name", Number.NaN]]) },
      }),
    ).toThrow(/finite positive/);
    expect(() =>
      createSizingStore({
        sizing: { rowHeights: new Map([[1, Number.POSITIVE_INFINITY]]) },
      }),
    ).toThrow(/finite positive/);
    expect(() =>
      createSizingStore({
        sizing: { minimumColumnWidth: 300, maximumColumnWidth: 100 },
      }),
    ).toThrow(/minimum cannot exceed maximum/);
  });

  it("starts, updates and commits a column resize without changing GridState", () => {
    const store = createSizingStore();
    const gridState = store.getState();
    const stateListener = vi.fn();
    const cellListener = vi.fn();
    const widthListener = vi.fn();
    const sizingListener = vi.fn();

    store.subscribe(stateListener);
    store.subscribeCell(createCellAddress(1, "name"), cellListener);
    store.subscribeColumnSize("name", widthListener);
    store.subscribeSizing(sizingListener);

    const started = store.startColumnResize("name");

    expect(started.status).toBe("started");

    if (started.status !== "started") {
      throw new Error("expected resize session");
    }

    expect(store.getSizingState().resize).toEqual(started.session);
    expect(store.getColumnWidth("name")).toBe(160);

    expect(store.updateColumnResize(started.session.id, 220).status).toBe("updated");
    expect(store.getColumnWidth("name")).toBe(220);

    const committed = store.commitColumnResize(started.session.id);

    expect(committed.status).toBe("committed");
    expect(store.getColumnWidth("name")).toBe(220);
    expect(store.getSizingState().resize).toBeNull();
    expect(store.getSizingState().columnWidths.get("name")).toBe(220);
    expect(store.getState()).toBe(gridState);
    expect(store.getState().version).toBe(0);
    expect(stateListener).not.toHaveBeenCalled();
    expect(cellListener).not.toHaveBeenCalled();
    expect(widthListener).toHaveBeenCalled();
    expect(sizingListener).toHaveBeenCalled();
  });

  it("clamps updates and rejects invalid sizes/session ids", () => {
    const store = createSizingStore();

    expect(store.startColumnResize("missing").status).toBe("invalid-column");

    const started = store.startColumnResize("name");

    if (started.status !== "started") {
      throw new Error("expected resize session");
    }

    expect(store.updateColumnResize(started.session.id, 10).status).toBe("updated");
    expect(store.getColumnWidth("name")).toBe(80);
    expect(store.updateColumnResize(started.session.id, Number.NaN).status).toBe("invalid-size");
    expect(store.updateColumnResize(sessionId("missing"), 100).status).toBe("invalid-session");
    expect(store.updateColumnResize(started.session.id, 240).status).toBe("updated");
    expect(store.getColumnWidth("name")).toBe(240);
  });

  it("cancels a resize and restores the committed size", () => {
    const store = createSizingStore({ sizing: { columnWidths: new Map([["name", 180]]) } });
    const started = store.startColumnResize("name");

    if (started.status !== "started") {
      throw new Error("expected resize session");
    }

    store.updateColumnResize(started.session.id, 230);
    expect(store.getColumnWidth("name")).toBe(230);
    expect(store.cancelColumnResize(started.session.id).status).toBe("cancelled");
    expect(store.getColumnWidth("name")).toBe(180);
    expect(store.getSizingState().resize).toBeNull();
  });

  it("rejects cross-axis session operations", () => {
    const store = createSizingStore();
    const started = store.startColumnResize("name");

    if (started.status !== "started") {
      throw new Error("expected resize session");
    }

    expect(store.updateRowResize(started.session.id, 50).status).toBe("invalid-session");
    expect(store.commitRowResize(started.session.id).status).toBe("invalid-session");
    expect(store.cancelRowResize(started.session.id).status).toBe("invalid-session");
    expect(store.getColumnWidth("name")).toBe(160);
    expect(store.getSizingState().resize?.axis).toBe("column");
    expect(store.cancelColumnResize(started.session.id).status).toBe("cancelled");
  });

  it("rejects a second resize while one is active", () => {
    const store = createSizingStore();
    const started = store.startColumnResize("name");

    expect(started.status).toBe("started");
    expect(store.startRowResize(1).status).toBe("resize-active");
    expect(store.startColumnResize("role").status).toBe("resize-active");
  });

  it("supports row resize constraints from rowSizing", () => {
    const store = createSizingStore({
      sizing: {
        rowSizing: (row) => (row.id === 1 ? { minHeight: 40, maxHeight: 80 } : {}),
      },
    });

    expect(store.getRowHeight(1)).toBe(40);
    const started = store.startRowResize(1);

    if (started.status !== "started") {
      throw new Error("expected resize session");
    }

    store.updateRowResize(started.session.id, 10);
    expect(store.getRowHeight(1)).toBe(40);
    store.updateRowResize(started.session.id, 100);
    expect(store.getRowHeight(1)).toBe(80);
    store.commitRowResize(started.session.id);
    expect(store.getRowHeight(1)).toBe(80);
  });

  it("sets/resets dimensions and emits controlled callbacks", () => {
    const onColumnWidthsChange = vi.fn();
    const onRowHeightsChange = vi.fn();
    const store = createSizingStore({
      sizing: { onColumnWidthsChange, onRowHeightsChange },
    });

    expect(store.setColumnWidth("name", 200).status).toBe("set");
    expect(onColumnWidthsChange).toHaveBeenLastCalledWith(new Map([["name", 200]]));
    expect(store.setColumnWidth("name", 200).status).toBe("unchanged");
    expect(store.resetColumnWidth("name").status).toBe("reset");
    expect(store.getColumnWidth("name")).toBe(160);
    expect(store.resetColumnWidth("name").status).toBe("unchanged");

    expect(store.setRowHeight(1, 52).status).toBe("set");
    expect(onRowHeightsChange).toHaveBeenLastCalledWith(new Map([[1, 52]]));
    expect(store.resetRowHeight(1).status).toBe("reset");
    expect(store.getRowHeight(1)).toBe(36);

    expect(store.setColumnWidth("missing", 100).status).toBe("invalid-column");
    expect(store.setRowHeight(999, 100).status).toBe("invalid-row");
    expect(store.setColumnWidth("name", -1).status).toBe("invalid-size");
  });

  it("keeps dimensions by stable IDs across row reordering", () => {
    const store = createSizingStore({
      reordered: true,
      sizing: {
        columnWidths: new Map([["name", 210]]),
        rowHeights: new Map([[1, 50]]),
      },
    });

    expect(store.getNavigationOrder().rowIds).toEqual([2, 1]);
    expect(store.getColumnWidth("name")).toBe(210);
    expect(store.getRowHeight(1)).toBe(50);
    expect(store.getRowHeight(2)).toBe(36);
  });

  it("notifies only the affected dimension subscribers", () => {
    const store = createSizingStore();
    const nameListener = vi.fn();
    const roleListener = vi.fn();
    const row1Listener = vi.fn();
    const row2Listener = vi.fn();

    store.subscribeColumnSize("name", nameListener);
    store.subscribeColumnSize("role", roleListener);
    store.subscribeRowSize(1, row1Listener);
    store.subscribeRowSize(2, row2Listener);

    store.setColumnWidth("name", 200);

    expect(nameListener).toHaveBeenCalledTimes(1);
    expect(roleListener).not.toHaveBeenCalled();
    expect(row1Listener).not.toHaveBeenCalled();
    expect(row2Listener).not.toHaveBeenCalled();

    store.setRowHeight(1, 44);

    expect(nameListener).toHaveBeenCalledTimes(1);
    expect(row1Listener).toHaveBeenCalledTimes(1);
    expect(row2Listener).not.toHaveBeenCalled();
  });

  it("does not disturb an active edit or selection during resizing", () => {
    const store = createSizingStore();
    store.selectCell(createCellAddress(1, "name"));
    const editing = store.beginEdit(createCellAddress(1, "name"));

    if (editing.status !== "started") {
      throw new Error("expected editing session");
    }

    const started = store.startColumnResize("role");

    if (started.status !== "started") {
      throw new Error("expected resize session");
    }

    store.updateColumnResize(started.session.id, 250);
    store.commitColumnResize(started.session.id);

    expect(store.getState().editing).toBe(editing.session);
    expect(store.getState().activeCell).toEqual(createCellAddress(1, "name"));
    expect(store.getState().selectedCell).toEqual(createCellAddress(1, "name"));
  });

  it("rejects unknown dimension subscriptions", () => {
    const store = createSizingStore();

    expect(() => store.subscribeColumnSize("missing", () => {})).toThrow(/Unknown column/);
    expect(() => store.subscribeRowSize(999, () => {})).toThrow(/Unknown row/);
  });
});
