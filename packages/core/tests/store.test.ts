import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type { GridColumn, GridStore } from "../src/index.js";

type Person = {
  id: number;
  name: string;
};

const rows: readonly Person[] = [
  { id: 1, name: "Ada" },
  { id: 2, name: "Grace" },
];

const columns: readonly GridColumn<Person, string>[] = [
  {
    id: "name",
    getValue: (row) => row.name,
  },
];

const cellA = createCellAddress(1, "name");
const cellB = createCellAddress(2, "name");

function createTestStore() {
  return createGridStore({
    rows,
    columns,
    getRowId: (row) => row.id,
  });
}

describe("grid store", () => {
  it("starts with an empty selection and version zero", () => {
    const store = createTestStore();
    const state = store.getState();

    expect(state.version).toBe(0);
    expect(state.activeCell).toBeNull();
    expect(state.selectedCell).toBeNull();
    expect(state.rows).toEqual(rows);
    expect(state.columns).toEqual(columns);
    expect(store.getSelectionState()).toEqual({
      activeCell: null,
      selectedCell: null,
      range: null,
    });
  });

  it("infers row, row-id, and column-id types", () => {
    const store = createTestStore();

    expectTypeOf(store).toEqualTypeOf<GridStore<Person, number, string>>();
  });

  it("exposes a stable navigation order in model order", () => {
    const store = createTestStore();
    const order = store.getNavigationOrder();

    expect(order.rowIds).toEqual([1, 2]);
    expect(order.columnIds).toEqual(["name"]);
    expect(Object.isFrozen(order)).toBe(true);
    expect(Object.isFrozen(order.rowIds)).toBe(true);
    expect(Object.isFrozen(order.columnIds)).toBe(true);
    expect(store.getNavigationOrder()).toBe(order);
  });

  it("selects active and selected atomically", () => {
    const store = createTestStore();
    const listener = vi.fn();

    store.subscribe(listener);
    store.selectCell(cellA);

    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().selectedCell).toEqual(cellA);
    expect(store.getSelectionState()).toEqual({
      activeCell: cellA,
      selectedCell: cellA,
      range: null,
    });
    expect(store.getState().version).toBe(1);
    expect(listener).toHaveBeenCalledTimes(1);

    const state = store.getState();

    store.selectCell(cellA);

    expect(store.getState()).toBe(state);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("clears both cells with selectCell(null)", () => {
    const store = createTestStore();

    store.selectCell(cellA);
    store.selectCell(null);

    expect(store.getState().activeCell).toBeNull();
    expect(store.getState().selectedCell).toBeNull();
  });

  it("rejects selectCell while editing", () => {
    const store = createTestStore();
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("Expected editing to start");
    }

    expect(() => store.selectCell(cellB)).toThrow(/while editing/);
    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().selectedCell).toEqual(cellA);
  });

  it("returns stable snapshots between reads", () => {
    const store = createTestStore();
    const state = store.getState();
    const selection = store.getSelectionState();

    expect(store.getState()).toBe(state);
    expect(store.getSelectionState()).toBe(selection);

    store.setActiveCell(cellA);

    expect(store.getState()).not.toBe(state);
    expect(store.getSelectionState()).not.toBe(selection);
  });

  it("keeps unchanged rows and columns references stable across updates", () => {
    const store = createTestStore();
    const state = store.getState();
    const rowsReference = state.rows;
    const columnsReference = state.columns;

    store.setActiveCell(cellA);

    expect(store.getState().rows).toBe(rowsReference);
    expect(store.getState().columns).toBe(columnsReference);
  });

  it("sets the active cell without changing the selected cell", () => {
    const store = createTestStore();

    store.setActiveCell(cellA);

    const state = store.getState();

    expect(state.activeCell).toEqual(cellA);
    expect(state.selectedCell).toBeNull();
    expect(state.version).toBe(1);
  });

  it("sets the selected cell without changing the active cell", () => {
    const store = createTestStore();

    store.setSelectedCell(cellA);

    const state = store.getState();

    expect(state.activeCell).toBeNull();
    expect(state.selectedCell).toEqual(cellA);
    expect(state.version).toBe(1);
  });

  it("supports clearing individual active and selected cells", () => {
    const store = createTestStore();

    store.setActiveCell(cellA);
    store.setSelectedCell(cellB);
    store.setActiveCell(null);

    expect(store.getState().activeCell).toBeNull();
    expect(store.getState().selectedCell).toEqual(cellB);
  });

  it("clears both active and selected cells with clearSelection", () => {
    const store = createTestStore();

    store.setActiveCell(cellA);
    store.setSelectedCell(cellB);
    store.clearSelection();

    const state = store.getState();

    expect(state.activeCell).toBeNull();
    expect(state.selectedCell).toBeNull();
    expect(state.version).toBe(3);
  });

  it("does not create a new state for a repeated selection", () => {
    const store = createTestStore();

    store.setActiveCell(cellA);

    const state = store.getState();
    const selection = store.getSelectionState();

    store.setActiveCell(cellA);

    expect(store.getState()).toBe(state);
    expect(store.getSelectionState()).toBe(selection);
    expect(store.getState().version).toBe(1);
  });

  it("does not create a new state for clearing an already empty selection", () => {
    const store = createTestStore();
    const state = store.getState();

    store.clearSelection();

    expect(store.getState()).toBe(state);
    expect(store.getState().version).toBe(0);
  });

  it("keeps independent instances isolated", () => {
    const first = createTestStore();
    const second = createTestStore();

    first.setActiveCell(cellA);
    first.setSelectedCell(cellA);

    expect(second.getState().activeCell).toBeNull();
    expect(second.getState().selectedCell).toBeNull();
    expect(first.getState()).not.toBe(second.getState());
  });

  it("uses IDs rather than row positions", () => {
    const store = createGridStore({
      rows: [rows[1]!, rows[0]!],
      columns,
      getRowId: (row) => row.id,
    });

    store.setActiveCell(cellA);

    expect(store.getState().activeCell?.rowId).toBe(1);
  });

  it("supports object IDs by reference", () => {
    type ObjectRow = {
      id: { value: number };
      name: string;
    };

    const rowId = { value: 1 };
    const store = createGridStore<ObjectRow, ObjectRow["id"], string>({
      rows: [{ id: rowId, name: "Ada" }],
      columns: [
        {
          id: "name",
          getValue: (row) => row.name,
        },
      ],
      getRowId: (row) => row.id,
    });

    store.setActiveCell(createCellAddress(rowId, "name"));

    expect(store.getState().activeCell?.rowId).toBe(rowId);
    expect(() => store.setActiveCell(createCellAddress({ value: 1 }, "name"))).toThrow(
      /does not exist/,
    );
  });

  it("rejects addresses outside the current model", () => {
    const store = createTestStore();

    expect(() => store.setActiveCell(createCellAddress(99, "name"))).toThrow(/does not exist/);
    expect(() => store.setSelectedCell(createCellAddress(1, "missing"))).toThrow(/does not exist/);
    expect(() => store.subscribeCell(createCellAddress(99, "name"), () => {})).toThrow(
      /does not exist/,
    );
  });

  it("rejects duplicate row IDs", () => {
    expect(() =>
      createGridStore({
        rows: [
          { id: 1, name: "Ada" },
          { id: 1, name: "Grace" },
        ],
        columns,
        getRowId: (row) => row.id,
      }),
    ).toThrow(/Duplicate row ID/);
  });

  it("rejects duplicate column IDs", () => {
    expect(() =>
      createGridStore({
        rows,
        columns: [
          { id: "name", getValue: (row: Person) => row.name },
          { id: "name", getValue: (row: Person) => row.name },
        ],
        getRowId: (row) => row.id,
      }),
    ).toThrow(/Duplicate column ID/);
  });
});

describe("grid subscriptions", () => {
  it("notifies state subscribers once per changed transaction", () => {
    const store = createTestStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.setActiveCell(cellA);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith(store.getState());

    store.setActiveCell(cellA);

    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    store.setActiveCell(cellB);

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("notifies state subscribers for each distinct update", () => {
    const store = createTestStore();
    const listener = vi.fn();

    store.subscribe(listener);

    store.setActiveCell(cellA);
    store.setSelectedCell(cellB);
    store.setActiveCell(cellB);

    expect(listener).toHaveBeenCalledTimes(3);
    expect(store.getState().version).toBe(3);
    expect(store.getSelectionState()).toEqual({
      activeCell: cellB,
      selectedCell: cellB,
      range: null,
    });
  });

  it("does not notify a cell subscriber when that cell is unchanged", () => {
    const store = createTestStore();
    const listener = vi.fn();

    store.setActiveCell(cellA);
    store.subscribeCell(cellA, listener);

    store.setActiveCell(cellA);

    expect(listener).not.toHaveBeenCalled();

    store.setSelectedCell(cellA);

    expect(listener).toHaveBeenCalledTimes(1);

    store.setSelectedCell(cellA);

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("notifies only cell subscribers affected by the change", () => {
    const store = createTestStore();
    const cellAListener = vi.fn();
    const cellBListener = vi.fn();

    store.subscribeCell(cellA, cellAListener);
    store.subscribeCell(cellB, cellBListener);

    store.setActiveCell(cellA);

    expect(cellAListener).toHaveBeenCalledTimes(1);
    expect(cellBListener).not.toHaveBeenCalled();

    store.setSelectedCell(cellB);

    expect(cellAListener).toHaveBeenCalledTimes(1);
    expect(cellBListener).toHaveBeenCalledTimes(1);

    store.setActiveCell(cellB);

    expect(cellAListener).toHaveBeenCalledTimes(2);
    expect(cellBListener).toHaveBeenCalledTimes(2);
  });

  it("notifies multiple subscribers to the same cell", () => {
    const store = createTestStore();
    const first = vi.fn();
    const second = vi.fn();

    store.subscribeCell(cellA, first);
    store.subscribeCell(cellA, second);

    store.setActiveCell(cellA);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("deduplicates cell notifications within one transaction", () => {
    const store = createTestStore();
    const listener = vi.fn();

    store.subscribeCell(cellA, listener);
    store.setActiveCell(cellA);
    store.setSelectedCell(cellA);

    listener.mockClear();
    store.clearSelection();

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("supports idempotent unsubscription", () => {
    const store = createTestStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribeCell(cellA, listener);

    store.setActiveCell(cellA);

    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    unsubscribe();

    store.setActiveCell(null);

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("does not notify a subscriber added during the current transaction", () => {
    const store = createTestStore();
    const lateListener = vi.fn();
    let added = false;

    store.subscribe(() => {
      if (!added) {
        added = true;
        store.subscribeCell(cellA, lateListener);
      }
    });

    store.setActiveCell(cellA);

    expect(lateListener).not.toHaveBeenCalled();

    store.setActiveCell(null);

    expect(lateListener).toHaveBeenCalledTimes(1);
  });

  it("defers updates dispatched during notification", () => {
    const store = createTestStore();
    let reentered = false;

    store.subscribe(() => {
      if (!reentered) {
        reentered = true;
        store.setActiveCell(cellB);
      }
    });

    store.setActiveCell(cellA);

    expect(store.getState().activeCell).toEqual(cellB);
    expect(store.getState().version).toBe(2);
  });

  it("applies queued active and selected commands against the latest state", () => {
    const store = createTestStore();
    let queued = false;

    store.subscribe(() => {
      if (!queued) {
        queued = true;
        store.setActiveCell(cellA);
        store.setSelectedCell(cellB);
      }
    });

    store.setActiveCell(cellB);

    expect(store.getSelectionState()).toEqual({
      activeCell: cellA,
      selectedCell: cellB,
      range: null,
    });
    expect(store.getState().version).toBe(3);
  });

  it("clears listeners on dispose and rejects further use", () => {
    const store = createTestStore();
    const stateListener = vi.fn();
    const cellListener = vi.fn();

    const unsubscribeState = store.subscribe(stateListener);
    const unsubscribeCell = store.subscribeCell(cellA, cellListener);

    store.dispose();

    expect(() => store.setActiveCell(cellA)).toThrow(/disposed/);
    expect(() => store.subscribe(stateListener)).toThrow(/disposed/);
    expect(() => store.subscribeCell(cellA, cellListener)).toThrow(/disposed/);

    expect(() => {
      unsubscribeState();
      unsubscribeCell();
    }).not.toThrow();

    expect(stateListener).not.toHaveBeenCalled();
    expect(cellListener).not.toHaveBeenCalled();
  });

  it("stops notifying when disposed during a transaction", () => {
    const store = createTestStore();
    const laterStateListener = vi.fn();
    const cellListener = vi.fn();

    store.subscribe(() => store.dispose());
    store.subscribe(laterStateListener);
    store.subscribeCell(cellA, cellListener);

    store.setActiveCell(cellA);

    expect(laterStateListener).not.toHaveBeenCalled();
    expect(cellListener).not.toHaveBeenCalled();
  });
});
