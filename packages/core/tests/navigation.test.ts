import { describe, expect, it } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { handleKeyboardInput, type KeyboardInput } from "../src/keyboard/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn, GridStore } from "../src/index.js";

type Row = { readonly id: number; readonly value: string };

const columns: readonly GridColumn<Row, string>[] = [
  { id: "name", getValue: (row) => row.value },
  { id: "other", getValue: (row) => row.value },
];

function createStore(rows: readonly Row[]): GridStore<Row, number, string> {
  return createGridStore<Row, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
  });
}

function keyInput(key: string): KeyboardInput {
  return {
    key,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    isPrintable: false,
    isComposing: false,
    editorClaimsKey: false,
  };
}

describe("navigation order lookups", () => {
  it("returns stable positions and -1 for unknown IDs", () => {
    const store = createStore([
      { id: 10, value: "a" },
      { id: 20, value: "b" },
      { id: 30, value: "c" },
    ]);
    const order = store.getNavigationOrder();

    expect(order.getRowIndex(10)).toBe(0);
    expect(order.getRowIndex(30)).toBe(2);
    expect(order.getRowIndex(99)).toBe(-1);
    expect(order.getColumnIndex("name")).toBe(0);
    expect(order.getColumnIndex("other")).toBe(1);
    expect(order.getColumnIndex("missing")).toBe(-1);
  });

  it("returns -1 for every lookup in an empty navigation order", () => {
    const store = createGridStore<Row, number, string>({
      rows: [],
      columns: [],
      getRowId: (row) => row.id,
    });
    const order = store.getNavigationOrder();

    expect(order.rowIds).toEqual([]);
    expect(order.columnIds).toEqual([]);
    expect(order.getRowIndex(1)).toBe(-1);
    expect(order.getColumnIndex("name")).toBe(-1);
  });

  it("preserves the model order for reordered rows and columns", async () => {
    const rows = [
      { id: 30, value: "c" },
      { id: 10, value: "a" },
      { id: 20, value: "b" },
    ];
    const store = createGridStore<Row, number, string>({
      rows,
      columns: [
        { id: "other", getValue: (row) => row.value },
        { id: "name", getValue: (row) => row.value },
      ],
      getRowId: (row) => row.id,
    });

    store.selectCell(createCellAddress(30, "other"));

    await handleKeyboardInput(store, keyInput("ArrowDown"));
    expect(store.getState().activeCell).toEqual(createCellAddress(10, "other"));

    await handleKeyboardInput(store, keyInput("ArrowRight"));
    expect(store.getState().activeCell).toEqual(createCellAddress(10, "name"));

    await handleKeyboardInput(store, keyInput("ArrowUp"));
    expect(store.getState().activeCell).toEqual(createCellAddress(30, "name"));
  });

  it("navigates to the first and last row and column and clamps there", async () => {
    const rows = Array.from({ length: 5 }, (_, index) => ({
      id: index + 1,
      value: String(index + 1),
    }));
    const store = createStore(rows);

    store.selectCell(createCellAddress(1, "name"));

    await handleKeyboardInput(store, keyInput("ArrowUp"));
    await handleKeyboardInput(store, keyInput("ArrowLeft"));
    expect(store.getState().activeCell).toEqual(createCellAddress(1, "name"));

    store.selectCell(createCellAddress(5, "other"));

    await handleKeyboardInput(store, keyInput("ArrowDown"));
    await handleKeyboardInput(store, keyInput("ArrowRight"));
    expect(store.getState().activeCell).toEqual(createCellAddress(5, "other"));

    await handleKeyboardInput(store, keyInput("ArrowLeft"));
    expect(store.getState().activeCell).toEqual(createCellAddress(5, "name"));
  });

  it("keeps navigation correct on a large navigation order", async () => {
    const rowCount = 20_000;
    const rows = Array.from({ length: rowCount }, (_, index) => ({
      id: index + 1,
      value: String(index + 1),
    }));
    const store = createStore(rows);

    store.selectCell(createCellAddress(rowCount, "other"));

    await handleKeyboardInput(store, keyInput("ArrowDown"));
    await handleKeyboardInput(store, keyInput("ArrowRight"));
    expect(store.getState().activeCell).toEqual(createCellAddress(rowCount, "other"));

    await handleKeyboardInput(store, keyInput("ArrowUp"));
    expect(store.getState().activeCell).toEqual(createCellAddress(rowCount - 1, "other"));
  });
});
