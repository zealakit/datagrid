import { describe, expect, it, vi } from "vitest";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn } from "../src/index.js";
import { ROWS_MODULE_NAME, createRowsModule } from "../src/rows/index.js";
import type { RowOp, RowPlacement, RowsApi, RowsOptions } from "../src/rows/index.js";
import { SORTING_MODULE_NAME, createSortingModule } from "../src/row-model/index.js";
import type { SortingApi } from "../src/row-model/index.js";

type Row = { id: number; name: string };

const makeRows = (count = 5): Row[] =>
  Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `n${index + 1}` }));

const columns: GridColumn<Row, string>[] = [{ id: "name", getValue: (row) => row.name }];

function make(options: RowsOptions<Row, number> = {}, withSort = false, rowCount = 5) {
  let data = makeRows(rowCount);
  let created = 100;
  const ops: RowOp<Row, number>[][] = [];
  const store = createGridStore<Row, number, string>({
    rows: data,
    columns,
    getRowId: (row) => row.id,
    modules: [
      createRowsModule<Row, number, string>({
        commitRowChanges: (applied) => {
          ops.push([...applied]);
          data = apply(data, applied);
          store.updateView({ rows: data });
        },
        createRow: () => {
          created += 1;

          return { id: created, name: "new" };
        },
        cloneRow: (row) => ({ ...row, id: row.id + 1000 }),
        ...options,
      }),
      ...(withSort ? [createSortingModule<Row, number, string>()] : []),
    ],
  });

  return {
    store,
    ops,
    api: store.getModule(ROWS_MODULE_NAME)?.api as RowsApi<Row, number>,
    sorting: store.getModule(SORTING_MODULE_NAME)?.api as SortingApi<string> | undefined,
    data: () => data,
  };
}

function place(list: Row[], placement: RowPlacement<number>): number {
  if (placement === "start") return 0;
  if (placement === "end") return list.length;
  const p = placement as { before?: number; after?: number };
  if (p.before !== undefined) return list.findIndex((row) => row.id === p.before);
  return list.findIndex((row) => row.id === p.after) + 1;
}

function apply(rows: Row[], ops: readonly RowOp<Row, number>[]): Row[] {
  let next = [...rows];

  for (const op of ops) {
    if (op.type === "delete") {
      next = next.filter((row) => !op.ids.includes(row.id));
    } else if (op.type === "insert") {
      next.splice(place(next, op.placement), 0, ...op.rows);
    } else {
      const moving = next.filter((row) => op.ids.includes(row.id));
      next = next.filter((row) => !op.ids.includes(row.id));
      next.splice(place(next, op.placement), 0, ...moving);
    }
  }

  return next;
}

const ids = (rows: readonly Row[]) => rows.map((row) => row.id);

describe("row selection", () => {
  it("toggles, ranges and clears in include mode and honours single mode", () => {
    const { api } = make();

    expect(api.toggleRow(2)).toBe("updated");
    expect(api.isRowChecked(2)).toBe(true);
    expect(api.selectRowRange(3, 5)).toBe("updated");
    expect(api.getRowSelectionSummary()).toEqual({ checked: 4, total: 5 });
    expect(api.selectRowRange(1, 99)).toBe("unknown-row");
    expect(api.clearRowSelection()).toBe("updated");
    expect(api.clearRowSelection()).toBe("unchanged");

    const single = make({ selection: { mode: "single" } }).api;

    single.toggleRow(1);
    single.toggleRow(2);
    expect(single.getCheckedRowIds()).toEqual([2]);
    expect(single.selectAllRows()).toBe("unchanged");
    single.toggleRow(2);
    expect(single.getCheckedRowIds()).toEqual([]);
  });

  it("select-all is O(1) exclude mode; unchecking one row excludes it", () => {
    const { api } = make({}, false, 1000);

    expect(api.selectAllRows()).toBe("updated");
    expect(api.getRowSelection().mode).toBe("exclude");
    expect(api.getRowSelectionSummary()).toEqual({ checked: 1000, total: 1000 });
    api.toggleRow(7);
    expect(api.isRowChecked(7)).toBe(false);
    expect(api.getRowSelectionSummary().checked).toBe(999);
    api.selectRows([7]);
    expect(api.getRowSelectionSummary().checked).toBe(1000);
  });

  it("respects isRowSelectable and filtered scope, and keeps hidden rows checked", () => {
    const { api, store } = make({ selection: { isRowSelectable: (row) => row.id !== 3 } });

    expect(api.toggleRow(3)).toBe("not-selectable");
    api.selectAllRows();
    expect(api.getRowSelection().mode).toBe("include");
    expect(api.getCheckedRowIds()).toEqual([1, 2, 4, 5]);
    api.clearRowSelection();
    api.selectAllRows({ scope: "filtered" });
    expect(api.getRowSelectionSummary().checked).toBe(4);
    expect(store.getNavigationOrder().rowIds.length).toBe(5);
  });

  it("notifies only the row whose checked state changed", () => {
    const { api } = make();
    const one = vi.fn();
    const two = vi.fn();
    const all = vi.fn();

    api.subscribeRowChecked(1, one);
    api.subscribeRowChecked(2, two);
    api.toggleRow(1);
    expect(one).toHaveBeenCalledTimes(1);
    expect(two).not.toHaveBeenCalled();

    const handle = vi.fn();

    api.subscribeRowChecked(3, all)();
    api.setRowSelection({ mode: "exclude", ids: new Set() });
    expect(two).toHaveBeenCalledTimes(1);
    expect(all).not.toHaveBeenCalled();
    handle();
  });

  it("is independent of the cell range", () => {
    const { api, store } = make();

    store.selectCell({ rowId: 1, columnId: "name" });
    api.toggleRow(2);
    expect(store.getState().selectedCell).toEqual({ rowId: 1, columnId: "name" });
    api.clearRowSelection();
    expect(store.getState().selectedCell).toEqual({ rowId: 1, columnId: "name" });
  });
});

describe("detail rows and pinned rows", () => {
  it("tracks expansion with stable panel IDs and expandability", () => {
    const onChange = vi.fn();
    const { api } = make({ detail: { canExpand: (row) => row.id !== 2, onChange } });

    expect(api.toggleDetail(2)).toBe("not-expandable");
    expect(api.toggleDetail(1)).toBe("updated");
    expect(api.isDetailExpanded(1)).toBe(true);
    expect(api.setDetailExpanded(1, true)).toBe("unchanged");
    expect(api.getDetailPanelId(1)).toBe(api.getDetailPanelId(1));
    expect(api.getDetailPanelId(1)).not.toBe(api.getDetailPanelId(3));
    api.setRowDetailHeight(1, 80);
    expect(api.getRowDetailHeight(1)).toBe(80);
    api.setRowDetailHeight(1, null);
    expect(api.getRowDetailHeight(1)).toBeNull();
    api.toggleDetail(1);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("places pinned rows at the ends of the navigation order", () => {
    const { api, store } = make({ pinnedRows: { top: [4], bottom: [2] } });

    expect(store.getNavigationOrder().rowIds).toEqual([4, 1, 3, 5, 2]);
    expect(api.pinRow(5, "top")).toBe("updated");
    expect(api.pinRow(5, "top")).toBe("unchanged");
    expect(store.getNavigationOrder().rowIds).toEqual([4, 5, 1, 3, 2]);
    expect(api.pinRow(99, "top")).toBe("unknown-row");
    expect(api.pinRow(4, null)).toBe("updated");
    expect(api.pinRow(4, null)).toBe("unchanged");
    expect(store.getNavigationOrder().rowIds).toEqual([5, 1, 3, 4, 2]);
  });
});

describe("row operations and history", () => {
  it("deletes selected rows, undoes and redoes with conflict checks", async () => {
    const { api, data, ops } = make();

    api.selectRows([2, 3]);
    expect(await api.deleteRows("selected")).toEqual({ status: "committed" });
    expect(ids(data())).toEqual([1, 4, 5]);
    expect(api.getCheckedRowIds()).toEqual([]);
    expect((await api.undoRows()).status).toBe("undone");
    expect(ids(data())).toEqual([1, 2, 3, 4, 5]);
    expect((await api.redoRows()).status).toBe("redone");
    expect(ids(data())).toEqual([1, 4, 5]);
    expect(ops.length).toBe(3);
  });

  it("reports conflicts without changing data or stacks", async () => {
    const { api, store, data } = make();

    await api.deleteRows([2]);
    store.updateView({ rows: [...data(), { id: 2, name: "again" }] });
    expect((await api.undoRows()).status).toBe("conflict");
    expect(api.getRowSelection().ids.size).toBe(0);
    expect(store.getModule(ROWS_MODULE_NAME)?.getState()).toMatchObject({
      rowHistory: { canUndo: true, canRedo: false },
    });
  });

  it("inserts, duplicates and undoes", async () => {
    const { api, data } = make();

    expect(await api.insertRows({ count: 2, placement: { after: 1 } })).toEqual({
      status: "committed",
    });
    expect(data().length).toBe(7);
    await api.undoRows();
    expect(data().length).toBe(5);
    expect(await api.duplicateRows([2, 3])).toEqual({ status: "committed" });
    expect(ids(data())).toEqual([1, 2, 3, 1002, 1003, 4, 5]);
    expect(data().length).toBe(7);
    expect(await api.insertRows({ rows: [] })).toEqual({ status: "empty" });
    expect(
      await api.insertRows({ rows: [{ id: 9, name: "x" }], placement: { before: 99 } }),
    ).toEqual({
      status: "invalid-target",
    });
  });

  it("moves rows, restores them on undo and blocks reordering while sorted", async () => {
    const { api, data, sorting } = make({}, true);

    expect(await api.moveRows([4, 5], { before: 1 })).toEqual({ status: "committed" });
    expect(ids(data())).toEqual([4, 5, 1, 2, 3]);
    await api.undoRows();
    expect(ids(data())).toEqual([1, 2, 3, 4, 5]);
    expect(await api.moveRows([1], { before: 1 })).toEqual({ status: "invalid-target" });
    expect(await api.moveRows([1], "end")).toEqual({ status: "committed" });
    expect(await api.moveRows([99], "end")).toEqual({ status: "unknown-row" });
    sorting?.toggleSort("name");
    expect(await api.moveRows([2], "end")).toEqual({ status: "reorder-blocked-by-sort" });
  });

  it("allows reordering while sorted when configured", async () => {
    const { api, sorting } = make({ allowReorderWhileSorted: true }, true);

    sorting?.toggleSort("name");
    expect(await api.moveRows([2], "end")).toEqual({ status: "committed" });
  });

  it("reports not-configured, in-progress and failures", async () => {
    const bare = createGridStore<Row, number, string>({
      rows: makeRows(),
      columns,
      getRowId: (row) => row.id,
      modules: [createRowsModule<Row, number, string>()],
    });
    const bareApi = bare.getModule(ROWS_MODULE_NAME)?.api as RowsApi<Row, number>;

    expect(await bareApi.deleteRows([1])).toEqual({ status: "not-configured" });
    expect(await bareApi.insertRows()).toEqual({ status: "not-configured" });
    expect(await bareApi.duplicateRows([1])).toEqual({ status: "not-configured" });
    expect((await bareApi.undoRows()).status).toBe("not-configured");

    const failure = new Error("nope");
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const failing = make({
      commitRowChanges: () => {
        calls += 1;

        if (calls === 1) {
          throw failure;
        }

        return gate;
      },
    });

    expect(await failing.api.deleteRows([1])).toEqual({ status: "commit-failed", error: failure });
    expect(failing.api.getRowSelection().ids.size).toBe(0);

    const pending = failing.api.deleteRows([1]);

    expect(await failing.api.deleteRows([2])).toEqual({ status: "in-progress" });
    expect((await failing.api.undoRows()).status).toBe("in-progress");
    release();
    await pending;
    expect(await failing.api.deleteRows([])).toEqual({ status: "empty" });
    expect(await failing.api.deleteRows([99])).toEqual({ status: "unknown-row" });
    expect(await failing.api.duplicateRows([99])).toEqual({ status: "unknown-row" });
    expect((await make().api.redoRows()).status).toBe("empty");
  });

  it("clears history and honours a zero history limit", async () => {
    const { api } = make();

    await api.deleteRows([1]);
    api.clearRowHistory();
    expect((await api.undoRows()).status).toBe("empty");

    const none = make({ historyLimit: 0 }).api;

    await none.deleteRows([1]);
    expect((await none.undoRows()).status).toBe("empty");
  });
});
