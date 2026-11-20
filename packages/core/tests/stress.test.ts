import { describe, expect, it, vi } from "vitest";
import { handleKeyboardInput } from "../src/keyboard/index.js";
import type { KeyboardInput } from "../src/keyboard/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { CellChange, GridColumn, GridStore } from "../src/types.js";

type Row = { id: number; name: string; role: string };
type RowId = number;
type ColumnId = string;

function createRows(count: number): Row[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Row ${index + 1}`,
    role: index % 2 === 0 ? "Engineer" : "Admiral",
  }));
}

const columns: readonly GridColumn<Row, ColumnId>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

function createStore(rows: Row[]): GridStore<Row, RowId, ColumnId> {
  return createGridStore<Row, RowId, ColumnId>({
    rows,
    columns,
    getRowId: (row) => row.id,
    commitCellChanges: (changes: readonly CellChange<Row, RowId, ColumnId>[]) => {
      for (const change of changes) {
        (change.row as unknown as Record<string, unknown>)[String(change.column.id)] = change.value;
      }
    },
    history: { limit: 10 },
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

describe("large-scale stress behavior", () => {
  it("notifies every observed cell exactly once for a large range update", () => {
    const rows = createRows(5_000);
    const store = createStore(rows);
    const listener = vi.fn();
    const cleanups: Array<() => void> = [];

    for (const row of rows) {
      cleanups.push(store.subscribeCell({ rowId: row.id, columnId: "name" }, listener));
    }

    store.setRange(
      { rowId: rows[0]!.id, columnId: "name" },
      { rowId: rows[rows.length - 1]!.id, columnId: "role" },
    );

    expect(listener).toHaveBeenCalledTimes(rows.length);
    expect(store.getRange()?.rowEnd).toBe(rows[rows.length - 1]!.id);

    store.clearRange();
    expect(listener).toHaveBeenCalledTimes(rows.length * 2);

    for (const cleanup of cleanups) {
      cleanup();
    }
  });

  it("releases removed subscriptions on large subscriber counts", () => {
    const rows = createRows(2_000);
    const store = createStore(rows);
    const listener = vi.fn();
    const cleanups = rows.map((row) =>
      store.subscribeCell({ rowId: row.id, columnId: "name" }, listener),
    );

    for (const cleanup of cleanups) {
      cleanup();
    }

    store.selectCell({ rowId: rows[0]!.id, columnId: "role" });
    expect(listener).not.toHaveBeenCalled();
  });

  it("keeps rapid keyboard navigation bounded", () => {
    const rows = createRows(10_000);
    const store = createStore(rows);
    store.selectCell({ rowId: 1, columnId: "name" });

    for (let index = 0; index < 2_000; index += 1) {
      void handleKeyboardInput(store, keyInput("ArrowDown"));
    }

    expect(store.getState().activeCell).toEqual({
      rowId: 2_001,
      columnId: "name",
    });
  });

  it("applies and undoes a large paste as one history operation", async () => {
    const rows = createRows(120);
    const store = createStore(rows);
    store.selectCell({ rowId: 1, columnId: "name" });
    const data = {
      rows: Array.from({ length: 100 }, (_, rowIndex) =>
        Array.from({ length: 2 }, (_, columnIndex) => ({
          kind: "value" as const,
          value: `p${rowIndex + 1}-${columnIndex}`,
        })),
      ),
    };
    const plan = store.planPaste(data);

    if (plan.status !== "ready") {
      throw new Error("expected paste plan");
    }

    await store.applyPaste(plan.plan);
    expect(store.getHistoryState().undoDepth).toBe(1);
    expect(store.getHistoryState().canUndo).toBe(true);

    await store.undo();
    expect(rows[0]).toEqual({ id: 1, name: "Row 1", role: "Engineer" });
    expect(rows[99]).toEqual({ id: 100, name: "Row 100", role: "Admiral" });

    await store.redo();
    expect(rows[0]).toMatchObject({ name: "p1-0", role: "p1-1" });
    expect(rows[99]).toMatchObject({ name: "p100-0", role: "p100-1" });
  });
});
