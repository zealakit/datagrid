import { describe, expect, it } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { handleKeyboardInput, type KeyboardInput } from "../src/keyboard/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn, GridStore } from "../src/types.js";

type Row = { readonly id: number; readonly value: string };

const columns: readonly GridColumn<Row, string>[] = [
  { id: "a", getValue: (row) => row.value },
  { id: "b", getValue: (row) => row.value },
  { id: "c", getValue: (row) => row.value },
  { id: "d", getValue: (row) => row.value },
];

function createRows(count = 6): Row[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    value: String(index + 1),
  }));
}

function createStore(rows = createRows()): GridStore<Row, number, string> {
  return createGridStore<Row, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
  });
}

function keyInput(key: string, overrides: Partial<Omit<KeyboardInput, "key">> = {}): KeyboardInput {
  return {
    key,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    isPrintable: false,
    isComposing: false,
    editorClaimsKey: false,
    ...overrides,
  };
}

describe("advanced keyboard navigation", () => {
  it("moves Home and End within the current row", async () => {
    const store = createStore();
    store.selectCell(createCellAddress(3, "b"));

    await handleKeyboardInput(store, keyInput("Home"));
    expect(store.getState().activeCell).toEqual(createCellAddress(3, "a"));

    await handleKeyboardInput(store, keyInput("End"));
    expect(store.getState().activeCell).toEqual(createCellAddress(3, "d"));

    const result = await handleKeyboardInput(store, keyInput("End"));
    expect(result).toMatchObject({ status: "navigated", navigation: { status: "clamped" } });
  });

  it("moves to the first and last navigable cell with Ctrl or Meta", async () => {
    for (const modifier of [{ ctrlKey: true }, { metaKey: true }]) {
      const store = createStore();
      store.selectCell(createCellAddress(3, "b"));

      await handleKeyboardInput(store, keyInput("Home", modifier));
      expect(store.getState().activeCell).toEqual(createCellAddress(1, "a"));

      await handleKeyboardInput(store, keyInput("End", modifier));
      expect(store.getState().activeCell).toEqual(createCellAddress(6, "d"));
    }
  });

  it("moves by a page and clamps at the edges", async () => {
    const store = createStore(createRows(25));
    store.selectCell(createCellAddress(5, "b"));

    await handleKeyboardInput(store, keyInput("PageDown"), { pageRowCount: 3 });
    expect(store.getState().activeCell).toEqual(createCellAddress(8, "b"));

    await handleKeyboardInput(store, keyInput("PageUp"), { pageRowCount: 3 });
    expect(store.getState().activeCell).toEqual(createCellAddress(5, "b"));

    await handleKeyboardInput(store, keyInput("PageUp"), { pageRowCount: 100 });
    expect(store.getState().activeCell).toEqual(createCellAddress(1, "b"));

    const clamped = await handleKeyboardInput(store, keyInput("PageUp"), { pageRowCount: 100 });
    expect(clamped).toMatchObject({ status: "navigated", navigation: { status: "clamped" } });

    await handleKeyboardInput(store, keyInput("PageDown"), { pageRowCount: 100 });
    expect(store.getState().activeCell).toEqual(createCellAddress(25, "b"));
  });

  it("uses the documented fallback page size for invalid values", async () => {
    const store = createStore(createRows(20));
    store.selectCell(createCellAddress(5, "a"));

    await handleKeyboardInput(store, keyInput("PageDown"), { pageRowCount: 0 });
    expect(store.getState().activeCell).toEqual(createCellAddress(15, "a"));

    await handleKeyboardInput(store, keyInput("PageDown"), { pageRowCount: Number.NaN });
    expect(store.getState().activeCell).toEqual(createCellAddress(20, "a"));
  });

  it("extends a range with Shift+Home/End and Ctrl+Shift boundaries", async () => {
    const store = createStore();
    store.selectCell(createCellAddress(3, "b"));

    await handleKeyboardInput(store, keyInput("Home", { shiftKey: true }));
    expect(store.getState().range).toEqual({
      anchor: createCellAddress(3, "b"),
      focus: createCellAddress(3, "a"),
    });

    store.selectCell(createCellAddress(3, "b"));
    await handleKeyboardInput(store, keyInput("End", { shiftKey: true }));
    expect(store.getState().range).toEqual({
      anchor: createCellAddress(3, "b"),
      focus: createCellAddress(3, "d"),
    });

    store.selectCell(createCellAddress(3, "b"));
    await handleKeyboardInput(store, keyInput("Home", { shiftKey: true, ctrlKey: true }));
    expect(store.getState().range).toEqual({
      anchor: createCellAddress(3, "b"),
      focus: createCellAddress(1, "a"),
    });

    await handleKeyboardInput(store, keyInput("End", { shiftKey: true, metaKey: true }));
    expect(store.getState().range).toEqual({
      anchor: createCellAddress(3, "b"),
      focus: createCellAddress(6, "d"),
    });
  });

  it("extends a range by a page with Shift+PageUp/PageDown", async () => {
    const store = createStore(createRows(12));
    store.selectCell(createCellAddress(4, "b"));

    await handleKeyboardInput(store, keyInput("PageDown", { shiftKey: true }), {
      pageRowCount: 3,
    });

    expect(store.getState().range).toEqual({
      anchor: createCellAddress(4, "b"),
      focus: createCellAddress(7, "b"),
    });
  });

  it("uses the current navigation order after updateView", async () => {
    const store = createStore();
    const rows = createRows();
    store.updateView({ rows: [rows[3]!, rows[1]!, rows[5]!, rows[0]!, rows[2]!, rows[4]!] });
    store.selectCell(createCellAddress(2, "c"));

    await handleKeyboardInput(store, keyInput("Home"));
    expect(store.getState().activeCell).toEqual(createCellAddress(2, "a"));

    await handleKeyboardInput(store, keyInput("End", { ctrlKey: true }));
    expect(store.getState().activeCell).toEqual(createCellAddress(5, "d"));

    await handleKeyboardInput(store, keyInput("Home", { ctrlKey: true }));
    expect(store.getState().activeCell).toEqual(createCellAddress(4, "a"));
  });

  it("handles empty grids and missing active cells safely", async () => {
    const empty = createStore([]);

    await expect(handleKeyboardInput(empty, keyInput("Home"))).resolves.toEqual({
      status: "noop",
      reason: "no-active-cell",
    });
    await expect(handleKeyboardInput(empty, keyInput("End", { ctrlKey: true }))).resolves.toEqual({
      status: "noop",
      reason: "no-active-cell",
    });

    const store = createStore();
    store.selectCell(createCellAddress(2, "b"));

    await expect(handleKeyboardInput(store, keyInput("PageDown"))).resolves.toMatchObject({
      status: "navigated",
    });
  });

  it("does not intercept editor-owned, composing, or editing keys", async () => {
    const store = createStore();
    store.selectCell(createCellAddress(2, "b"));
    store.beginEdit(createCellAddress(2, "b"));

    for (const input of [
      keyInput("Home"),
      keyInput("End", { ctrlKey: true }),
      keyInput("PageDown"),
    ]) {
      await expect(handleKeyboardInput(store, input)).resolves.toEqual({
        status: "noop",
        reason: "editing-active",
      });
    }

    await expect(
      handleKeyboardInput(store, keyInput("Home", { isComposing: true })),
    ).resolves.toEqual({ status: "ignored", reason: "composing" });
    await expect(
      handleKeyboardInput(store, keyInput("End", { editorClaimsKey: true })),
    ).resolves.toEqual({ status: "ignored", reason: "editor-owned" });
  });

  it("ignores unrelated browser modifier combinations", async () => {
    const store = createStore();
    store.selectCell(createCellAddress(2, "b"));

    await expect(
      handleKeyboardInput(store, keyInput("ArrowRight", { ctrlKey: true })),
    ).resolves.toEqual({ status: "ignored", reason: "modifier" });
    await expect(handleKeyboardInput(store, keyInput("Home", { altKey: true }))).resolves.toEqual({
      status: "ignored",
      reason: "modifier",
    });
    await expect(
      handleKeyboardInput(store, keyInput("PageDown", { metaKey: true })),
    ).resolves.toEqual({ status: "ignored", reason: "modifier" });
  });

  it("respects selection and range capabilities", async () => {
    const noSelection = createGridStore<Row, number, string>({
      rows: createRows(),
      columns,
      getRowId: (row) => row.id,
      capabilities: { selectable: false },
    });

    await expect(handleKeyboardInput(noSelection, keyInput("Home"))).resolves.toEqual({
      status: "noop",
      reason: "selection-disabled",
    });

    const noRange = createGridStore<Row, number, string>({
      rows: createRows(),
      columns,
      getRowId: (row) => row.id,
      capabilities: { rangeSelectable: false },
    });
    noRange.selectCell(createCellAddress(2, "b"));

    await expect(
      handleKeyboardInput(noRange, keyInput("End", { shiftKey: true })),
    ).resolves.toEqual({ status: "noop", reason: "range-disabled" });
  });
});
