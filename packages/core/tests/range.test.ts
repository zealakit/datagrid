import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { handleKeyboardInput, type KeyboardInput } from "../src/keyboard/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn, GridStore } from "../src/index.js";

type Person = {
  id: number;
  name: string;
  score: number;
  role: string;
};

const rows: readonly Person[] = [
  { id: 10, name: "Ada", score: 10, role: "Engineer" },
  { id: 20, name: "Grace", score: 20, role: "Admiral" },
  { id: 30, name: "Linus", score: 30, role: "Maintainer" },
];

const columns: readonly GridColumn<Person, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "score", getValue: (row) => row.score },
  { id: "role", getValue: (row) => row.role },
];

const row1Name = createCellAddress(10, "name");
const row1Score = createCellAddress(10, "score");
const row1Role = createCellAddress(10, "role");
const row2Name = createCellAddress(20, "name");
const row2Score = createCellAddress(20, "score");
const row2Role = createCellAddress(20, "role");
const row3Name = createCellAddress(30, "name");

function createRangeStore(): GridStore<Person, number, string> {
  return createGridStore<Person, number, string>({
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

describe("range selection model", () => {
  it("sets a single-cell range while preserving active/selected compatibility", () => {
    const store = createRangeStore();
    const result = store.setRange(row1Name, row1Name);

    expect(result).toEqual({
      status: "set",
      range: {
        anchor: row1Name,
        focus: row1Name,
        rowStart: 10,
        rowEnd: 10,
        columnStart: "name",
        columnEnd: "name",
        rowDirection: "none",
        columnDirection: "none",
      },
    });
    expect(store.getState().activeCell).toEqual(row1Name);
    expect(store.getState().selectedCell).toEqual(row1Name);
    expect(store.getState().range).toEqual({
      anchor: row1Name,
      focus: row1Name,
    });
    expect(store.getSelectionState().range).toEqual({
      anchor: row1Name,
      focus: row1Name,
    });
    expect(store.isCellInRange(row1Name)).toBe(true);
    expect(store.isCellInRange(row2Name)).toBe(false);
  });

  it("resolves forward, reverse, horizontal, and vertical boundaries", () => {
    const store = createRangeStore();

    const horizontal = store.setRange(row1Name, row1Role);

    expect(horizontal.status).toBe("set");
    expect(store.getRange()).toMatchObject({
      rowStart: 10,
      rowEnd: 10,
      columnStart: "name",
      columnEnd: "role",
      rowDirection: "none",
      columnDirection: "forward",
    });
    expect(store.isCellInRange(row1Score)).toBe(true);
    expect(store.isCellInRange(row2Name)).toBe(false);

    const reverse = store.setRange(row1Role, row1Name);

    expect(reverse.status).toBe("set");
    expect(store.getRange()).toMatchObject({
      columnStart: "name",
      columnEnd: "role",
      columnDirection: "backward",
      focus: row1Name,
    });
    expect(store.getState().activeCell).toEqual(row1Name);

    const vertical = store.setRange(row1Name, row3Name);

    expect(vertical.status).toBe("set");
    expect(store.getRange()).toMatchObject({
      rowStart: 10,
      rowEnd: 30,
      columnStart: "name",
      columnEnd: "name",
      rowDirection: "forward",
      columnDirection: "none",
    });
    expect(store.isCellInRange(row2Name)).toBe(true);
    expect(store.isCellInRange(row2Score)).toBe(false);
  });

  it("extends from a preserved anchor and moves active/focus to the new end", () => {
    const store = createRangeStore();

    store.setRange(row1Name, row1Score);

    const extended = store.extendRange(row2Role);

    expect(extended.status).toBe("set");
    expect(store.getState().range).toEqual({
      anchor: row1Name,
      focus: row2Role,
    });
    expect(store.getState().activeCell).toEqual(row2Role);
    expect(store.getState().selectedCell).toEqual(row2Role);
    expect(store.getRange()).toMatchObject({
      rowStart: 10,
      rowEnd: 20,
      columnStart: "name",
      columnEnd: "role",
      rowDirection: "forward",
      columnDirection: "forward",
    });
    expect(store.isCellInRange(row1Name)).toBe(true);
    expect(store.isCellInRange(row2Score)).toBe(true);
    expect(store.isCellInRange(row3Name)).toBe(false);
  });

  it("replaces a range without stale endpoints", () => {
    const store = createRangeStore();

    store.setRange(row1Name, row1Role);
    const result = store.replaceRange({
      anchor: row2Score,
      focus: row3Name,
    });

    expect(result.status).toBe("set");
    expect(store.getState().range).toEqual({
      anchor: row2Score,
      focus: row3Name,
    });
    expect(store.isCellInRange(row1Name)).toBe(false);
    expect(store.isCellInRange(row1Role)).toBe(false);
    expect(store.isCellInRange(row2Name)).toBe(true);
    expect(store.isCellInRange(row2Score)).toBe(true);
    expect(store.isCellInRange(row3Name)).toBe(true);
    expect(store.isCellInRange(row3Name)).toBe(true);
  });

  it("collapses and clears range with distinct selected-state semantics", () => {
    const store = createRangeStore();

    store.setRange(row1Name, row2Role);
    const collapsed = store.collapseRange();

    expect(collapsed).toEqual({
      status: "collapsed",
      cell: row2Role,
    });
    expect(store.getState().range).toBeNull();
    expect(store.getState().activeCell).toEqual(row2Role);
    expect(store.getState().selectedCell).toEqual(row2Role);
    expect(store.getRange()).toBeNull();

    store.setRange(row1Name, row2Role);
    const cleared = store.clearRange();

    expect(cleared).toEqual({ status: "cleared" });
    expect(store.getState().range).toBeNull();
    expect(store.getState().activeCell).toEqual(row2Role);
    expect(store.getState().selectedCell).toBeNull();
    expect(store.getRange()).toBeNull();
    expect(store.isCellInRange(row2Role)).toBe(false);
  });

  it("returns predictable results for no-range and invalid operations", () => {
    const store = createRangeStore();

    expect(store.collapseRange()).toEqual({ status: "no-range" });
    expect(store.clearRange()).toEqual({ status: "no-range" });
    expect(store.extendRange(row1Name)).toEqual({ status: "no-anchor" });
    expect(store.getRange()).toBeNull();

    store.setRange(row1Name, row1Score);

    expect(store.setRange(row1Name, row2Name)).toMatchObject({
      status: "set",
    });

    const badRow = createCellAddress(999, "name");
    const badColumn = createCellAddress(10, "missing");

    expect(store.setRange(badRow, row1Name)).toEqual({
      status: "invalid-cell",
      cell: badRow,
    });
    expect(store.setRange(row1Name, badColumn)).toEqual({
      status: "invalid-cell",
      cell: badColumn,
    });
    expect(store.extendRange(badRow)).toEqual({
      status: "invalid-cell",
      cell: badRow,
    });
    expect(store.getState().range).toEqual({
      anchor: row1Name,
      focus: row2Name,
    });
    expect(store.isCellInRange(badRow)).toBe(false);
    expect(store.isCellInRange(badColumn)).toBe(false);
  });

  it("does not update state for identical range operations", () => {
    const store = createRangeStore();
    const stateListener = vi.fn();
    const rangeListener = vi.fn();

    store.setRange(row1Name, row1Score);
    store.subscribe(stateListener);
    store.subscribeRange(rangeListener);

    const version = store.getState().version;

    expect(store.setRange(row1Name, row1Score)).toMatchObject({
      status: "unchanged",
    });
    expect(store.extendRange(row1Score)).toMatchObject({
      status: "unchanged",
    });

    expect(store.getState().version).toBe(version);
    expect(stateListener).not.toHaveBeenCalled();
    expect(rangeListener).not.toHaveBeenCalled();
  });

  it("notifies only cells whose range membership or edges changed", () => {
    const store = createRangeStore();
    const rangeListener = vi.fn();
    const stateListener = vi.fn();
    const cellAListener = vi.fn();
    const cellBListener = vi.fn();
    const cellCListener = vi.fn();
    const unrelatedListener = vi.fn();

    store.subscribe(stateListener);
    store.subscribeRange(rangeListener);
    store.subscribeCell(row1Name, cellAListener);
    store.subscribeCell(row1Score, cellBListener);
    store.subscribeCell(row1Role, cellCListener);
    store.subscribeCell(row2Name, unrelatedListener);

    store.setRange(row1Name, row1Role);

    expect(stateListener).toHaveBeenCalledTimes(1);
    expect(rangeListener).toHaveBeenCalledTimes(1);
    expect(cellAListener).toHaveBeenCalledTimes(1);
    expect(cellBListener).toHaveBeenCalledTimes(1);
    expect(cellCListener).toHaveBeenCalledTimes(1);
    expect(unrelatedListener).not.toHaveBeenCalled();

    cellAListener.mockClear();
    cellBListener.mockClear();
    cellCListener.mockClear();
    rangeListener.mockClear();

    store.extendRange(row2Name);

    expect(rangeListener).toHaveBeenCalledTimes(1);
    // The anchor stays a member but its bottom/right edges flipped, so it is notified too.
    expect(cellAListener).toHaveBeenCalledTimes(1);
    expect(cellBListener).toHaveBeenCalled();
    expect(cellCListener).toHaveBeenCalled();
    expect(store.isCellInRange(row2Name)).toBe(true);
  });

  it("does not notify range subscribers for active-only changes outside a range", () => {
    const store = createRangeStore();
    const rangeListener = vi.fn();
    const cellListener = vi.fn();

    store.subscribeRange(rangeListener);
    store.subscribeCell(row1Name, cellListener);

    store.setActiveCell(row1Name);

    expect(rangeListener).not.toHaveBeenCalled();
    expect(cellListener).toHaveBeenCalledTimes(1);
    expect(store.getRange()).toBeNull();

    const unsubscribe = store.subscribeRange(rangeListener);
    unsubscribe();
    unsubscribe();

    store.clearSelection();
    expect(rangeListener).not.toHaveBeenCalled();
  });

  it("clears range on single-cell selection, editing, and selection clearing", () => {
    const store = createRangeStore();

    store.setRange(row1Name, row2Role);
    store.selectCell(row2Name);
    expect(store.getState().range).toBeNull();
    expect(store.getRange()).toBeNull();

    store.setRange(row1Name, row2Role);
    store.setActiveCell(row1Score);
    expect(store.getState().range).toBeNull();

    store.setRange(row1Name, row2Role);
    store.setSelectedCell(row2Role);
    expect(store.getState().range).toBeNull();

    store.setRange(row1Name, row2Role);
    store.clearSelection();
    expect(store.getState().range).toBeNull();

    store.setRange(row1Name, row2Role);
    const edit = store.beginEdit(row2Name);
    expect(edit.status).toBe("started");
    expect(store.getState().range).toBeNull();
    expect(store.getRange()).toBeNull();
    if (edit.status === "started") {
      store.cancelEdit(edit.session.id);
    }
  });

  it("rejects range commands while editing", () => {
    const store = createRangeStore();
    const edit = store.beginEdit(row1Name);

    expect(edit.status).toBe("started");

    expect(() => store.setRange(row1Name, row1Score)).toThrow(
      /Cannot change selection while editing/,
    );
    expect(() => store.extendRange(row1Score)).toThrow(/Cannot change selection while editing/);
    expect(() => store.collapseRange()).toThrow(/Cannot change selection while editing/);
    expect(() => store.clearRange()).toThrow(/Cannot change selection while editing/);
  });

  it("keeps the active cell independent from a preserved anchor", () => {
    const store = createRangeStore();

    store.setRange(row1Name, row1Score);
    store.extendRange(row2Role);

    expect(store.getState().range?.anchor).toEqual(row1Name);
    expect(store.getState().range?.focus).toEqual(row2Role);
    expect(store.getState().activeCell).toEqual(row2Role);
    expect(store.getState().activeCell).not.toEqual(store.getState().range?.anchor);
  });

  it("handles Shift+Arrow extension and normal navigation collapse", async () => {
    const store = createRangeStore();

    store.selectCell(row1Name);

    const extended = await handleKeyboardInput(store, keyInput("ArrowDown", { shiftKey: true }));

    expect(extended.status).toBe("range-extended");
    expect(store.getState().range).toEqual({
      anchor: row1Name,
      focus: row2Name,
    });
    expect(store.getState().activeCell).toEqual(row2Name);

    const collapsed = await handleKeyboardInput(store, keyInput("ArrowRight"));

    expect(collapsed.status).toBe("navigated");
    expect(store.getState().range).toBeNull();
    expect(store.getState().activeCell).toEqual(row2Score);
  });

  it("collapses a range on Tab while preserving established navigation", async () => {
    const store = createRangeStore();

    store.setRange(row1Name, row2Score);

    const result = await handleKeyboardInput(store, keyInput("Tab"));

    expect(result.status).toBe("navigated");
    expect(store.getState().range).toBeNull();
    expect(store.getState().activeCell).toEqual(row2Role);
    expect(store.getState().selectedCell).toEqual(row2Role);
  });

  it("keeps Shift+Tab on the established navigation path", async () => {
    const store = createRangeStore();

    store.setRange(row1Score, row2Role);

    const result = await handleKeyboardInput(store, keyInput("Tab", { shiftKey: true }));

    expect(result.status).toBe("navigated");
    expect(store.getState().range).toBeNull();
    expect(store.getState().activeCell).toEqual(row2Score);
  });
});

describe("range edges", () => {
  it("reports anchor and perimeter edges", () => {
    const store = createRangeStore();

    store.setRange(row1Name, row2Score);

    expect(store.getCellRangeInfo(row1Name)).toEqual({
      inRange: true,
      isAnchor: true,
      edges: { top: true, right: false, bottom: false, left: true },
    });
    expect(store.getCellRangeInfo(row2Score)).toEqual({
      inRange: true,
      isAnchor: false,
      edges: { top: false, right: true, bottom: true, left: false },
    });
    expect(store.getCellRangeInfo(row3Name)).toEqual({
      inRange: false,
      isAnchor: false,
      edges: null,
    });
  });

  it("notifies only members and the old perimeter when a 3x3 range grows by one row", () => {
    const rows9 = Array.from({ length: 5 }, (_, index) => ({
      id: index,
      name: "n",
      score: index,
      role: "r",
    }));
    const store = createGridStore<Person, number, string>({
      rows: rows9,
      columns,
      getRowId: (row) => row.id,
    });
    const listeners = new Map<string, ReturnType<typeof vi.fn>>();

    for (let rowId = 0; rowId < 5; rowId += 1) {
      for (const columnId of ["name", "score", "role"]) {
        const listener = vi.fn();

        listeners.set(`${rowId}:${columnId}`, listener);
        store.subscribeCell(createCellAddress(rowId, columnId), listener);
      }
    }

    store.setRange(createCellAddress(0, "name"), createCellAddress(2, "role"));
    for (const listener of listeners.values()) {
      listener.mockClear();
    }

    store.extendRange(createCellAddress(3, "role"));

    const notified = [...listeners.entries()]
      .filter(([, l]) => l.mock.calls.length > 0)
      .map(([k]) => k);

    // New row 3 (3 cells) plus the former bottom row 2 (3 cells); the interior is untouched.
    expect(notified.sort()).toEqual(
      ["2:name", "2:score", "2:role", "3:name", "3:score", "3:role"].sort(),
    );
  });
});
