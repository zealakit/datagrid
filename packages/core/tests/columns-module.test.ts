import { describe, expect, it, vi } from "vitest";
import { COLUMNS_MODULE_NAME, createColumnsModule } from "../src/columns/index.js";
import type { ColumnsApi } from "../src/columns/index.js";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { CellChange, GridColumn } from "../src/index.js";
import { SORTING_MODULE_NAME, createSortingModule } from "../src/row-model/index.js";
import type { SortingApi } from "../src/row-model/index.js";

type Row = { id: number; a: string; b: string; c: string; d: string };

const rows: Row[] = [
  { id: 1, a: "a1", b: "b1", c: "c1", d: "d1" },
  { id: 2, a: "a2", b: "b2", c: "c2", d: "d2" },
];

const columns: GridColumn<Row, string>[] = ["a", "b", "c", "d"].map((id) => ({
  id,
  getValue: (r: Row) => (r as never)[id],
}));

function make(options = {}, cols: readonly GridColumn<Row, string>[] = columns, withSort = false) {
  const writes: CellChange<Row, number, string>[] = [];
  const store = createGridStore<Row, number, string>({
    rows,
    columns: cols,
    getRowId: (r) => r.id,
    commitCellChanges: (changes) => {
      writes.push(...changes);
    },
    modules: [
      createColumnsModule<Row, number, string>(options),
      ...(withSort ? [createSortingModule<Row, number, string>()] : []),
    ],
  });

  return {
    store,
    writes,
    api: store.getModule(COLUMNS_MODULE_NAME)?.api as ColumnsApi<string>,
    sorting: store.getModule(SORTING_MODULE_NAME)?.api as SortingApi<string> | undefined,
  };
}

const ids = (store: ReturnType<typeof make>["store"]) => [...store.getNavigationOrder().columnIds];

describe("column visibility", () => {
  it("hides and shows columns, keeping at least one visible and never mutating definitions", () => {
    const { store, api } = make();
    const before = [...columns];

    expect(api.setColumnHidden("b", true)).toBe("updated");
    expect(ids(store)).toEqual(["a", "c", "d"]);
    expect(api.setColumnHidden("b", true)).toBe("unchanged");
    expect(api.toggleColumn("b")).toBe("updated");
    expect(ids(store)).toEqual(["a", "b", "c", "d"]);
    expect(columns).toEqual(before);

    api.setColumnHidden("a", true);
    api.setColumnHidden("b", true);
    api.setColumnHidden("c", true);
    expect(api.setColumnHidden("d", true)).toBe("last-visible");
    expect(ids(store)).toEqual(["d"]);
    expect(api.showAllColumns()).toBe("updated");
    expect(ids(store)).toEqual(["a", "b", "c", "d"]);
  });

  it("respects hideable: false and unknown columns", () => {
    const { api } = make({}, [
      { id: "a", getValue: (r) => r.a, hideable: false },
      { id: "b", getValue: (r) => r.b },
    ]);

    expect(api.setColumnHidden("a", true)).toBe("not-hideable");
    expect(api.setColumnHidden("zzz", true)).toBe("unknown-column");
  });

  it("clamps the active cell when its column is hidden", () => {
    const { store, api } = make();

    store.selectCell(createCellAddress(1, "b"));
    api.setColumnHidden("b", true);
    expect(store.getState().activeCell).not.toBeNull();
    expect(store.getState().activeCell?.columnId).not.toBe("b");
  });

  it("hidden columns still sort and are excluded from navigation and copy", () => {
    const { store, api, sorting } = make({}, columns, true);

    api.setColumnHidden("b", true);
    sorting?.setSorting([{ columnId: "b", direction: "desc" }]);
    expect([...store.getNavigationOrder().rowIds]).toEqual([2, 1]);

    store.setRange(createCellAddress(2, "a"), createCellAddress(1, "d"));
    const copied = store.copySelection();

    expect(copied.status === "copied" && copied.text).toBe("a2\tc2\td2\na1\tc1\td1");
  });
});

describe("column order and pinning", () => {
  it("moves columns by index and relative to another column", () => {
    const { store, api } = make();

    expect(api.moveColumn("a", 2)).toBe("updated");
    expect(ids(store)).toEqual(["b", "c", "a", "d"]);
    api.moveColumn("d", { before: "b" });
    expect(ids(store)).toEqual(["d", "b", "c", "a"]);
    api.moveColumn("d", { after: "c" });
    expect(ids(store)).toEqual(["b", "c", "d", "a"]);
    expect(api.moveColumn("zzz", 0)).toBe("unknown-column");
    expect(api.moveColumn("a", 99)).toBe("unchanged");
  });

  it("keeps hidden columns in place and honors reorderable: false", () => {
    const { store, api } = make({}, [
      ...columns.slice(0, 3),
      { id: "d", getValue: (r) => r.d, reorderable: false },
    ]);

    api.setColumnHidden("b", true);
    api.moveColumn("a", 1);
    expect(ids(store)).toEqual(["c", "a", "d"]);
    api.showAllColumns();
    expect(ids(store)).toEqual(["c", "b", "a", "d"]);
    expect(api.moveColumn("d", 0)).toBe("not-reorderable");
  });

  it("pins left and right and reorders only inside the pin group", () => {
    const { store, api } = make();

    api.pinColumn("c", "left");
    api.pinColumn("a", "right");
    expect(ids(store)).toEqual(["c", "b", "d", "a"]);
    expect(api.moveColumn("b", 0)).toBe("unchanged");
    expect(ids(store)).toEqual(["c", "b", "d", "a"]);
    api.pinColumn("d", "left");
    api.moveColumn("d", 0);
    expect(ids(store)).toEqual(["d", "c", "b", "a"]);
    api.pinColumn("c", null);
    expect(ids(store)).toEqual(["d", "b", "c", "a"]);
  });

  it("range copy after reorder follows the visible order and undo targets IDs", async () => {
    const { store, api, writes } = make();

    api.moveColumn("a", 3);
    store.setRange(createCellAddress(1, "b"), createCellAddress(1, "a"));
    const copied = store.copySelection();

    expect(copied.status === "copied" && copied.text).toBe("b1\tc1\td1\ta1");

    store.selectCell(createCellAddress(1, "a"));
    const planned = store.planPaste({ rows: [[{ kind: "value", value: "X" }]] });

    if (planned.status !== "ready") {
      throw new Error("plan");
    }

    await store.applyPaste(planned.plan);
    expect(writes[0]?.cell).toEqual(createCellAddress(1, "a"));
  });

  it("ignores unknown IDs from a persisted layout and appends new columns", () => {
    const { store, api } = make({
      initial: {
        order: ["d", "ghost", "a"],
        hidden: new Set(["ghost2"]),
        pinned: { left: ["nope"], right: [] },
      },
    });

    expect(ids(store)).toEqual(["d", "a", "b", "c"]);
    expect(api.getColumnView().order).toEqual(["d", "a", "b", "c"]);

    store.updateView({ columns: [...columns, { id: "e", getValue: () => "e" }] });
    expect(ids(store)).toEqual(["d", "a", "b", "c", "e"]);
    store.updateView({ columns: columns.filter((c) => c.id !== "a") });
    expect(ids(store)).toEqual(["d", "b", "c"]);
  });

  it("notifies subscribers and onChange, and supports controlled setColumnView", () => {
    const onChange = vi.fn();
    const { store, api } = make({ onChange });
    const listener = vi.fn();

    store.getModule(COLUMNS_MODULE_NAME)?.subscribe(listener);
    api.setColumnHidden("a", true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledTimes(1);

    api.setColumnView({ order: ["c", "b", "a", "d"], hidden: new Set() });
    expect(ids(store)).toEqual(["c", "b", "a", "d"]);
    api.setColumnView({ order: ["c", "b", "a", "d"], hidden: new Set() });
    expect(listener).toHaveBeenCalledTimes(2);
    expect(api.getDisplayedColumnIds()).toEqual(["c", "b", "a", "d"]);
  });
});

describe("column groups", () => {
  const groups = [
    { id: "ab", children: ["a", "b"] },
    { id: "cd", children: ["c", { id: "inner", children: ["d"] }] },
  ];

  it("computes header rows with spans, depth and an empty cell above ungrouped columns", () => {
    const { api } = make({ groups });
    const rowsOut = api.getHeaderRows();

    expect(rowsOut).toHaveLength(3);
    expect(rowsOut[0]?.cells.map((c) => [c.id, c.kind, c.colStart, c.colSpan])).toEqual([
      ["ab", "group", 1, 2],
      ["cd", "group", 3, 2],
    ]);
    // Columns with no deeper group get one merged empty cell above them.
    expect(rowsOut[1]?.cells.map((c) => [c.id, c.kind, c.colSpan])).toEqual([
      [null, "empty", 3],
      ["inner", "group", 1],
    ]);
    expect(rowsOut[2]?.cells.map((c) => c.id)).toEqual(["a", "b", "c", "d"]);
    expect(rowsOut[0]?.cells[0]?.columnIds).toEqual(["a", "b"]);
  });

  it("splits a group when hiding or reordering breaks contiguity", () => {
    const { api } = make({ groups });

    api.moveColumn("c", 1);
    const top = api.getHeaderRows()[0]?.cells.map((c) => [c.id, c.colSpan]);

    expect(top).toEqual([
      ["ab", 1],
      ["cd", 1],
      ["ab", 1],
      ["cd", 1],
    ]);
    api.setColumnHidden("b", true);
    expect(api.getHeaderRows()[2]?.cells.map((c) => c.id)).toEqual(["a", "c", "d"]);
  });

  it("without groups there is one row of column cells", () => {
    const { api } = make();

    expect(api.getHeaderRows()).toHaveLength(1);
    expect(api.getHeaderRows()[0]?.cells[0]).toMatchObject({
      kind: "column",
      colSpan: 1,
      colStart: 1,
    });
  });
});

describe("flex widths", () => {
  function flexStore(cols: readonly GridColumn<Row, string>[]) {
    return createGridStore<Row, number, string>({
      rows,
      columns: cols,
      getRowId: (r) => r.id,
      sizing: { defaultColumnWidth: 100, minimumColumnWidth: 20, maximumColumnWidth: 800 },
    });
  }

  const cols: GridColumn<Row, string>[] = [
    { id: "a", getValue: (r) => r.a },
    { id: "b", getValue: (r) => r.b, flex: 1 },
    { id: "c", getValue: (r) => r.c, flex: 2 },
  ];

  it("shares the remaining width by flex weight and is inert without a container width", () => {
    const store = flexStore(cols);

    expect(store.getColumnWidth("b")).toBe(100);
    expect(store.setContainerWidth(400)).toEqual({ status: "updated" });
    expect(store.getColumnWidth("a")).toBe(100);
    expect(store.getColumnWidth("b")).toBeCloseTo(100);
    expect(store.getColumnWidth("c")).toBeCloseTo(200);
    expect(store.setContainerWidth(400)).toEqual({ status: "unchanged" });
    store.setContainerWidth(null);
    expect(store.getColumnWidth("c")).toBe(100);
  });

  it("clamps to min/max and redistributes, and a user width makes a column fixed", () => {
    const store = flexStore([
      { id: "a", getValue: (r) => r.a, flex: 1, maxWidth: 80 },
      { id: "b", getValue: (r) => r.b, flex: 1 },
    ]);

    store.setContainerWidth(500);
    expect(store.getColumnWidth("a")).toBe(80);
    expect(store.getColumnWidth("b")).toBe(420);

    store.setColumnWidth("a", 60);
    store.setColumnWidth("b", 200);
    expect(store.getColumnWidth("a")).toBe(60);
    expect(store.getColumnWidth("b")).toBe(200);
    store.resetColumnWidth("b");
    expect(store.getColumnWidth("b")).toBe(440);
  });

  it("notifies only columns whose resolved width changed", () => {
    const store = flexStore(cols);
    const a = vi.fn();
    const b = vi.fn();

    store.subscribeColumnSize("a", a);
    store.subscribeColumnSize("b", b);
    store.setContainerWidth(400);
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalled();
  });
});

describe("column move notification scope", () => {
  it("re-derives the view once and notifies no cell subscriber for a move in a wide grid", () => {
    const wide: GridColumn<Row, string>[] = Array.from({ length: 200 }, (_, index) => ({
      id: `c${index}`,
      getValue: () => index,
    }));
    const { store, api } = make({}, wide);
    const cellListener = vi.fn();
    const viewListener = vi.fn();

    for (const column of wide) {
      store.subscribeCell(createCellAddress(1, column.id), cellListener);
    }

    store.subscribeView(viewListener);

    expect(api.moveColumn("c10", 12)).toBe("updated");
    expect(cellListener).not.toHaveBeenCalled();
    expect(viewListener).toHaveBeenCalledTimes(1);
    expect(ids(store).slice(10, 13)).toEqual(["c11", "c12", "c10"]);
  });
});
