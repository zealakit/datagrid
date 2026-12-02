import { describe, expect, it } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { handleKeyboardInput, type KeyboardInput } from "../src/keyboard/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn, GridStore } from "../src/index.js";

type Row = { readonly id: number; readonly value: string };

const columns: readonly GridColumn<Row, string>[] = ["a", "b", "c"].map((id) => ({
  id,
  getValue: (row: Row) => row.value,
}));

function createStore(): GridStore<Row, number, string> {
  return createGridStore<Row, number, string>({
    rows: Array.from({ length: 5 }, (_, index) => ({ id: index + 1, value: String(index) })),
    columns,
    getRowId: (row) => row.id,
  });
}

function key(k: string, overrides: Partial<Omit<KeyboardInput, "key">> = {}): KeyboardInput {
  return {
    key: k,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    isPrintable: Array.from(k).length === 1,
    isComposing: false,
    editorClaimsKey: false,
    ...overrides,
  };
}

describe("keyboard staples", () => {
  it("Ctrl/Cmd+Arrow moves to the grid edge and Shift extends to it", async () => {
    const store = createStore();

    store.selectCell(createCellAddress(3, "b"));
    await handleKeyboardInput(store, key("ArrowRight", { ctrlKey: true }));
    expect(store.getState().activeCell).toEqual(createCellAddress(3, "c"));
    await handleKeyboardInput(store, key("ArrowUp", { metaKey: true }));
    expect(store.getState().activeCell).toEqual(createCellAddress(1, "c"));
    await handleKeyboardInput(store, key("ArrowDown", { ctrlKey: true, shiftKey: true }));
    expect(store.getState().range?.anchor).toEqual(createCellAddress(1, "c"));
    expect(store.getState().range?.focus).toEqual(createCellAddress(5, "c"));
  });

  it("Delete and Backspace request a clear, but not while editing or read-only", async () => {
    const store = createStore();

    expect(await handleKeyboardInput(store, key("Delete"))).toEqual({
      status: "noop",
      reason: "no-active-cell",
    });
    store.selectCell(createCellAddress(1, "a"));
    expect(await handleKeyboardInput(store, key("Delete"))).toEqual({ status: "clear-requested" });
    expect(await handleKeyboardInput(store, key("Backspace"))).toEqual({
      status: "clear-requested",
    });

    store.setCapabilities({ editable: false });
    expect(await handleKeyboardInput(store, key("Delete"))).toEqual({
      status: "noop",
      reason: "read-only",
    });
  });

  it("Shift+Space selects the row, Ctrl+Space the column, Ctrl+A everything", async () => {
    const store = createStore();

    store.selectCell(createCellAddress(2, "b"));

    await expect(handleKeyboardInput(store, key(" ", { shiftKey: true }))).resolves.toMatchObject({
      status: "selection-changed",
      scope: "row",
    });
    expect(store.getState().range?.anchor.columnId).toBe("a");
    expect(store.getState().range?.focus.columnId).toBe("c");

    await expect(handleKeyboardInput(store, key(" ", { ctrlKey: true }))).resolves.toMatchObject({
      status: "selection-changed",
      scope: "column",
    });
    await expect(handleKeyboardInput(store, key("a", { metaKey: true }))).resolves.toMatchObject({
      status: "selection-changed",
      scope: "all",
    });
  });

  it("plain Space still type-to-edits", async () => {
    const store = createStore();

    store.selectCell(createCellAddress(1, "a"));

    await expect(handleKeyboardInput(store, key(" "))).resolves.toMatchObject({
      status: "edit-started",
    });
  });

  it("does not run staples while editing", async () => {
    const store = createStore();

    store.selectCell(createCellAddress(1, "a"));
    store.beginEdit(createCellAddress(1, "a"));

    expect(await handleKeyboardInput(store, key("a", { ctrlKey: true }))).toEqual({
      status: "noop",
      reason: "editing-active",
    });
    expect(await handleKeyboardInput(store, key("Delete"))).toEqual({
      status: "noop",
      reason: "editing-active",
    });
  });

  it("rebinds and disables intents with bindings", async () => {
    const store = createStore();

    store.selectCell(createCellAddress(3, "b"));

    // vim-style: j moves down, and the default ArrowDown stops working.
    const bindings = { "move-down": [{ key: "j" }], "move-up": null } as const;

    await handleKeyboardInput(store, key("j"), { bindings });
    expect(store.getState().activeCell).toEqual(createCellAddress(4, "b"));

    await expect(handleKeyboardInput(store, key("ArrowDown"), { bindings })).resolves.toEqual({
      status: "ignored",
      reason: "unsupported",
    });
    await expect(handleKeyboardInput(store, key("ArrowUp"), { bindings })).resolves.toEqual({
      status: "ignored",
      reason: "unsupported",
    });
    // Other defaults keep working.
    await handleKeyboardInput(store, key("ArrowLeft"), { bindings });
    expect(store.getState().activeCell).toEqual(createCellAddress(4, "a"));
  });
});
