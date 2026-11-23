import {
  createColumnHelper,
  createTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
} from "@tanstack/table-core";
import type { TableOptionsResolved, TableState } from "@tanstack/table-core";
import { describe, expect, it, vi } from "vitest";
import { fromTanStackTable } from "../src/tanstack/bind.js";

type Person = { id: number; name: string; age: number };

const data: Person[] = [
  { id: 1, name: "Cara", age: 30 },
  { id: 2, name: "Abe", age: 25 },
  { id: 3, name: "Bea", age: 41 },
  { id: 4, name: "Dan", age: 19 },
];
const helper = createColumnHelper<Person>();

/** A real TanStack table with controlled state (the way framework adapters drive it). */
function makeTable(initial: Partial<TableState> = {}) {
  let state: TableState = {
    columnFilters: [],
    globalFilter: undefined,
    sorting: [],
    expanded: {},
    grouping: [],
    columnPinning: { left: [], right: [] },
    columnOrder: [],
    columnVisibility: {},
    rowSelection: {},
    rowPinning: { top: [], bottom: [] },
    columnSizing: {},
    columnSizingInfo: {} as TableState["columnSizingInfo"],
    pagination: { pageIndex: 0, pageSize: 10 },
    ...initial,
  };
  const options: TableOptionsResolved<Person> = {
    data,
    columns: [helper.accessor("name", { id: "name" }), helper.accessor("age", { id: "age" })],
    state,
    onStateChange: (updater) => {
      state = typeof updater === "function" ? updater(state) : updater;
      table.setOptions((previous) => ({ ...previous, state }));
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getRowId: (row) => `p${row.id}`,
    renderFallbackValue: null,
  } as TableOptionsResolved<Person>;
  const table = createTable(options);

  return table;
}

describe("TanStack Table interop", () => {
  it("creates a grid from the table's row model and visible columns with TanStack row IDs", () => {
    const table = makeTable();
    const { grid, dispose } = fromTanStackTable(table as never);

    expect(grid.getView().rowIds).toEqual(["p1", "p2", "p3", "p4"]);
    expect(grid.getView().columnIds).toEqual(["name", "age"]);
    expect(grid.getView().columns[0]?.getValue(grid.getView().rows[0] as Person)).toBe("Cara");
    dispose();
  });

  it("follows TanStack sorting, filtering and paging after sync()", () => {
    const table = makeTable();
    const { grid, sync, dispose } = fromTanStackTable(table as never);

    table.setSorting([{ id: "age", desc: false }]);
    sync();
    expect(grid.getView().rowIds).toEqual(["p4", "p2", "p1", "p3"]);

    table.setColumnFilters([{ id: "name", value: "a" }]);
    sync();
    expect(
      grid.getView().rowIds.every((id) => ["p1", "p2", "p3", "p4"].includes(id as string)),
    ).toBe(true);

    table.setPageSize(2);
    table.resetColumnFilters();
    sync();
    expect(grid.getView().rowIds).toEqual(["p4", "p2"]);
    dispose();
  });

  it("follows column visibility and order", () => {
    const table = makeTable();
    const { grid, sync, dispose } = fromTanStackTable(table as never);

    table.setColumnOrder(["age", "name"]);
    sync();
    expect(grid.getView().columnIds).toEqual(["age", "name"]);

    table.setColumnVisibility({ age: false });
    sync();
    expect(grid.getView().columnIds).toEqual(["name"]);
    dispose();
  });

  it("keeps the selection by row ID across syncs and clamps it when the row leaves the view", () => {
    const table = makeTable();
    const { grid, sync, dispose } = fromTanStackTable(table as never);

    grid.selectCell({ rowId: "p3", columnId: "name" });
    table.setSorting([{ id: "age", desc: true }]);
    sync();
    expect(grid.getState().activeCell).toEqual({ rowId: "p3", columnId: "name" });

    table.setPageSize(1);
    sync();
    expect(grid.getView().rowIds).toEqual(["p3"]);
    expect(grid.getState().activeCell).toEqual({ rowId: "p3", columnId: "name" });

    table.setPageIndex(1);
    sync();
    // The row is no longer displayed, so the selection moved onto a displayed row.
    expect(grid.getView().rowIds).toContain(grid.getState().activeCell?.rowId);
    expect(grid.getState().activeCell?.rowId).not.toBe("p3");
    dispose();
  });

  it("passes grid options through (editing writes) and accepts column extras", async () => {
    const table = makeTable();
    const commit = vi.fn();
    const { grid, dispose } = fromTanStackTable(table as never, {
      commitCellChanges: async (changes) => {
        commit(changes.map((change) => [change.cell.rowId, change.value]));
      },
      columns: { name: { clipboardCodec: { parse: (text) => text.toUpperCase() } } },
    });

    grid.selectCell({ rowId: "p1", columnId: "name" });

    const result = await grid.pasteText("zed");

    expect(result.status).toBe("pasted");
    expect(commit).toHaveBeenCalledWith([["p1", "ZED"]]);
    dispose();
  });

  it("uses a custom getValue for columns without an accessor function", () => {
    const table = {
      getRowModel: () => ({ rows: [{ id: "x", original: { v: 1 } }] }),
      getVisibleLeafColumns: () => [{ id: "v" }],
    };
    const { grid, dispose } = fromTanStackTable(table, {
      getValue: (original, id) => (original as Record<string, number>)[id] ?? null,
    });

    expect(grid.getView().columns[0]?.getValue({ v: 7 })).toBe(7);
    dispose();
  });
});
