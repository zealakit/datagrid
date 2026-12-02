import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type {
  CellChange,
  DataViewUpdateResult,
  EditValidator,
  GridColumn,
  GridOptions,
  GridStore,
} from "../src/index.js";

type Person = {
  id: number;
  name: string;
  role: string;
};

const columns: readonly GridColumn<Person, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

const cellA = createCellAddress(1, "name");
const cellB = createCellAddress(1, "role");
const cellC = createCellAddress(2, "name");
const cellD = createCellAddress(2, "role");

function createRows(): Person[] {
  return [
    { id: 1, name: "Ada", role: "Engineer" },
    { id: 2, name: "Grace", role: "Admiral" },
    { id: 3, name: "Linus", role: "Maintainer" },
  ];
}

function applyChanges(changes: readonly CellChange<Person, number, string>[]): void {
  for (const change of changes) {
    (change.row as unknown as Record<string, unknown>)[String(change.column.id)] = change.value;
  }
}

type StoreOptions = {
  readonly rows?: readonly Person[];
  readonly columns?: readonly GridColumn<Person, string>[];
  readonly history?: GridOptions<Person, number, string>["history"];
  readonly sizing?: GridOptions<Person, number, string>["sizing"];
  readonly validateEdit?: EditValidator<Person, number, string>;
  readonly commitEdit?: (
    context: Parameters<NonNullable<GridOptions<Person, number, string>["commitEdit"]>>[0],
  ) => void | Promise<void>;
};

function createViewStore(options: StoreOptions = {}): {
  readonly store: GridStore<Person, number, string>;
  readonly rows: Person[];
  readonly commit: ReturnType<typeof vi.fn>;
} {
  const rows = [...(options.rows ?? createRows())];
  const commit = vi.fn((changes: readonly CellChange<Person, number, string>[]) => {
    applyChanges(changes);
  });
  const store = createGridStore<Person, number, string>({
    rows,
    columns: options.columns ?? columns,
    getRowId: (row) => row.id,
    commitCellChanges: commit,
    commitEdit:
      options.commitEdit ??
      ((context) => {
        (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
          context.value;
      }),
    ...(options.validateEdit ? { validateEdit: options.validateEdit } : {}),
    ...(options.history ? { history: options.history } : {}),
    ...(options.sizing ? { sizing: options.sizing } : {}),
  });

  return { store, rows, commit };
}

function deferred<T>(): {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
} {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

function expectUpdated(result: DataViewUpdateResult): void {
  expect(result.status).toBe("updated");
}

function statusOf(result: DataViewUpdateResult): string {
  return result.selection;
}

describe("core dynamic data view", () => {
  it("updates rows only and preserves a valid selection", () => {
    const { store } = createViewStore();
    store.selectCell(cellA);

    const nextRows = createRows();
    nextRows[0]!.name = "Ada Lovelace";

    const previousColumns = store.getState().columns;
    const result = store.updateView({ rows: nextRows });

    expectUpdated(result);
    expect(result.selection).toBe("preserved");
    expect(result.editing).toBe("preserved");
    expect(store.getState().columns).toBe(previousColumns);
    expect(store.getState().rows).toHaveLength(3);
    expect(store.getState().activeCell).toEqual(cellA);
    expect((store.getState().rows[0] as Person).name).toBe("Ada Lovelace");
  });

  it("updates columns only and preserves rows", () => {
    const { store } = createViewStore();
    const nextColumns: readonly GridColumn<Person, string>[] = [
      { id: "name", getValue: (row: Person) => row.name.toUpperCase() },
      { id: "role", getValue: (row: Person) => row.role },
    ];

    const result = store.updateView({ columns: nextColumns });

    expectUpdated(result);
    expect(store.getState().rows).toHaveLength(3);
    expect(store.getNavigationOrder().columnIds).toEqual(["name", "role"]);
  });

  it("updates rows and columns together", () => {
    const { store } = createViewStore();
    const nextRows = createRows().slice(0, 2);
    const nextColumns: readonly GridColumn<Person, string>[] = [
      { id: "name", getValue: (row) => row.name },
    ];

    const result = store.updateView({ rows: nextRows, columns: nextColumns });

    expectUpdated(result);
    expect(store.getState().rows).toHaveLength(2);
    expect(store.getNavigationOrder().columnIds).toEqual(["name"]);
    expect(store.getColumnSize("role")).toBeNull();
  });

  it("returns unchanged for an empty update or identical array references", () => {
    const { store } = createViewStore();
    const rows = store.getState().rows;

    expect(store.updateView({})).toEqual({
      status: "unchanged",
      selection: "preserved",
      editing: "preserved",
      version: 0,
    });
    expect(store.updateView({ rows })).toMatchObject({ status: "unchanged", version: 0 });
  });

  it("rejects duplicate IDs and constraint errors without partial mutation", () => {
    const { store } = createViewStore();
    const previousState = store.getState();
    const previousOrder = store.getNavigationOrder();
    const rows = createRows();

    expect(() => store.updateView({ rows: [rows[0]!, rows[0]!] })).toThrow(/Duplicate row ID/);
    expect(store.getState()).toBe(previousState);
    expect(store.getNavigationOrder()).toBe(previousOrder);

    expect(() =>
      store.updateView({
        columns: [{ id: "name", getValue: (row) => row.name, minWidth: 300, maxWidth: 100 }],
      }),
    ).toThrow();
    expect(store.getState()).toBe(previousState);

    expect(() =>
      store.updateView({
        rows: [rows[0]!, { id: 1, name: "Duplicate", role: "Duplicate" }],
      }),
    ).toThrow(/Duplicate row ID/);
    expect(store.getState()).toBe(previousState);
  });

  it("supports empty rows and empty columns", () => {
    const { store } = createViewStore();
    store.selectCell(cellA);
    store.setRange(cellA, cellD);

    const empty = store.updateView({ rows: [] });

    expectUpdated(empty);
    expect(empty.selection).toBe("cleared");
    expect(store.getState().activeCell).toBeNull();
    expect(store.getState().selectedCell).toBeNull();
    expect(store.getState().range).toBeNull();
    expect(store.getRange()).toBeNull();

    store.updateView({ rows: createRows() });
    store.selectCell(cellA);

    const noColumns = store.updateView({ columns: [] });

    expect(noColumns.selection).toBe("cleared");
    expect(store.getNavigationOrder().columnIds).toEqual([]);
    expect(store.getState().activeCell).toBeNull();
  });

  it("preserves selection by identity across reorder", () => {
    const { store } = createViewStore();
    store.selectCell(cellD);

    const reordered = [createRows()[1]!, createRows()[0]!, createRows()[2]!];
    const result = store.updateView({ rows: reordered });

    expect(result.selection).toBe("preserved");
    expect(store.getState().activeCell).toEqual(cellD);
    expect(store.getRowHeaderLabel(2)).toBe("1");
    expect(store.getRowHeaderLabel(1)).toBe("2");
    expect(store.getNavigationOrder().getRowIndex(2)).toBe(0);
    expect(store.getNavigationOrder().getRowIndex(1)).toBe(1);
  });

  it("clamps a removed active row to the nearest surviving position", () => {
    const { store } = createViewStore();
    store.selectCell(cellC);

    const rows = createRows().filter((row) => row.id !== 2);
    const result = store.updateView({ rows });

    expect(result.selection).toBe("clamped");
    expect(store.getState().activeCell).toEqual(createCellAddress(3, "name"));
    expect(store.getState().selectedCell).toEqual(createCellAddress(3, "name"));
  });

  it("clamps a removed active column to the nearest surviving column", () => {
    const { store } = createViewStore();
    store.selectCell(cellB);

    const result = store.updateView({
      columns: [{ id: "name", getValue: (row) => row.name }],
    });

    expect(result.selection).toBe("clamped");
    expect(store.getState().activeCell).toEqual(cellA);
  });

  it("collapses a range when an endpoint disappears", () => {
    const { store } = createViewStore();
    store.setRange(cellA, cellD);

    const result = store.updateView({ rows: createRows().filter((row) => row.id !== 2) });

    expect(result.selection).toBe("clamped");
    expect(store.getState().range).toBeNull();
    expect(store.getState().activeCell).toEqual(createCellAddress(3, "role"));
  });

  it("preserves a range whose endpoints survive a reorder and recomputes bounds", () => {
    const { store } = createViewStore();
    store.setRange(cellA, createCellAddress(3, "name"));
    const before = store.getRange();

    const rows = [createRows()[2]!, createRows()[0]!, createRows()[1]!];
    const result = store.updateView({ rows });
    const after = store.getRange();

    expect(result.selection).toBe("preserved");
    expect(before?.rowStart).toBe(1);
    expect(after?.rowStart).toBe(3);
    expect(after?.rowEnd).toBe(1);
    expect(store.getState().activeCell?.rowId).toBe(3);
  });

  it("notifies changed cells only and versions them", () => {
    const { store } = createViewStore();
    const changedListener = vi.fn();
    const unchangedListener = vi.fn();
    store.subscribeCell(cellA, changedListener);
    store.subscribeCell(cellB, unchangedListener);
    const stateListener = vi.fn();
    store.subscribe(stateListener);

    const nextRows = createRows();
    nextRows[0]!.name = "Ada Lovelace";
    const result = store.updateView({ rows: nextRows });

    expect(result.status).toBe("updated");
    expect(changedListener).toHaveBeenCalledTimes(1);
    expect(unchangedListener).not.toHaveBeenCalled();
    expect(stateListener).toHaveBeenCalledTimes(1);
    expect(store.getCellVersion(cellA)).toBe(result.version);
    expect(store.getCellVersion(cellB)).toBe(0);
  });

  it("does not notify unchanged values when row objects are replaced", () => {
    const { store } = createViewStore();
    const listener = vi.fn();
    store.subscribeCell(cellA, listener);
    const stateListener = vi.fn();
    store.subscribe(stateListener);

    const nextRows = createRows().map((row) => ({ ...row }));
    const result = store.updateView({ rows: nextRows });

    expect(result.status).toBe("updated");
    expect(listener).not.toHaveBeenCalled();
    expect(stateListener).toHaveBeenCalledTimes(1);
  });

  it("notifies cells when a column accessor changes", () => {
    const { store } = createViewStore();
    const nameListener = vi.fn();
    const roleListener = vi.fn();
    store.subscribeCell(cellA, nameListener);
    store.subscribeCell(cellC, nameListener);
    store.subscribeCell(createCellAddress(3, "name"), nameListener);
    store.subscribeCell(cellB, roleListener);
    store.subscribeCell(cellD, roleListener);

    const result = store.updateView({
      columns: [
        { id: "name", getValue: (row) => row.name.toUpperCase() },
        { id: "role", getValue: (row) => row.role },
      ],
    });

    expect(result.status).toBe("updated");
    expect(nameListener).toHaveBeenCalledTimes(3);
    expect(roleListener).not.toHaveBeenCalled();
  });

  it("notifies range membership and headers after a reorder", () => {
    const { store } = createViewStore();
    store.setRange(cellA, createCellAddress(3, "name"));
    const membershipListener = vi.fn();
    const headerListener = vi.fn();
    store.subscribeCell(cellC, membershipListener);
    store.subscribeRowSelection(2, headerListener);

    const rows = [createRows()[1]!, createRows()[0]!, createRows()[2]!];
    store.updateView({ rows });

    expect(membershipListener).toHaveBeenCalledTimes(1);
    expect(store.isCellInRange(cellC)).toBe(false);
    expect(headerListener).toHaveBeenCalledTimes(1);
    expect(store.getRowHeaderLabel(2)).toBe("1");
  });

  it("invalidates removed subscriptions but allows unsubscribing", () => {
    const { store } = createViewStore();
    const unsubscribe = store.subscribeCell(cellC, vi.fn());

    store.updateView({ rows: createRows().filter((row) => row.id !== 2) });

    expect(() => store.subscribeCell(cellC, vi.fn())).toThrow();
    expect(() => unsubscribe()).not.toThrow();
  });

  it("preserves an idle editing draft across row replacement and reorder", () => {
    const { store } = createViewStore();
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Draft");

    const rows = [createRows()[2]!, { ...createRows()[0]!, name: "Server Ada" }, createRows()[1]!];
    const result = store.updateView({ rows });

    expect(result.editing).toBe("preserved");
    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(store.getState().editing?.draftValue).toBe("Draft");
    expect(store.getState().editing?.initialValue).toBe("Ada");
  });

  it("cancels editing when the editing row or column is removed", () => {
    const { store } = createViewStore();
    store.beginEdit(cellA);

    const rowResult = store.updateView({ rows: createRows().filter((row) => row.id !== 1) });

    expect(rowResult.editing).toBe("cancelled");
    expect(store.getState().editing).toBeNull();

    const editingCell = createCellAddress(3, "name");
    store.beginEdit(editingCell);
    const columnResult = store.updateView({
      columns: [{ id: "role", getValue: (row) => row.role }],
    });

    expect(columnResult.editing).toBe("cancelled");
    expect(store.getState().editing).toBeNull();
  });

  it("invalidates pending validation when the editing row is removed", async () => {
    const validation = deferred<{ valid: true }>();
    const { store } = createViewStore({
      validateEdit: () => validation.promise,
    });
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Changed");
    const pending = store.commitEdit(started.session.id);

    expect(store.getState().editing?.status).toBe("validating");
    store.updateView({ rows: createRows().filter((row) => row.id !== 1) });
    expect(store.getState().editing).toBeNull();

    validation.resolve({ valid: true });

    await expect(pending).resolves.toEqual({
      status: "invalid-session",
      sessionId: started.session.id,
    });
    expect(store.getState().editing).toBeNull();
    expect(store.getHistoryState().undoDepth).toBe(0);
  });

  it("does not let an in-flight validation mutate a replaced model", async () => {
    const validation = deferred<{ valid: true }>();
    const { store } = createViewStore({
      validateEdit: () => validation.promise,
    });
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Changed");
    const pending = store.commitEdit(started.session.id);
    const replacement = createRows();
    replacement[0]!.name = "Server Ada";

    const result = store.updateView({ rows: replacement });

    expect(result.editing).toBe("cancelled");
    validation.resolve({ valid: true });

    await expect(pending).resolves.toEqual({
      status: "invalid-session",
      sessionId: started.session.id,
    });
    expect((store.getState().rows[0] as Person).name).toBe("Server Ada");
  });

  it("keeps a pending commit from closing a view that removed its row", async () => {
    const commit = deferred<void>();
    const { store, rows } = createViewStore({
      commitEdit: () => commit.promise,
    });
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Changed");
    const pending = store.commitEdit(started.session.id);

    expect(store.getState().editing?.status).toBe("committing");
    store.updateView({ rows: rows.filter((row) => row.id !== 1) });
    expect(store.getState().editing).toBeNull();

    commit.resolve(undefined);

    await expect(pending).resolves.toEqual({
      status: "invalid-session",
      sessionId: started.session.id,
    });
    expect(store.getState().editing).toBeNull();
    expect(store.getHistoryState().undoDepth).toBe(0);
  });

  it("keeps history for surviving cells and reports removed targets", async () => {
    const { store } = createViewStore();
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Updated");
    await store.commitEdit(started.session.id);

    store.updateView({ rows: createRows().filter((row) => row.id !== 1) });

    const undone = await store.undo();

    expect(undone.status).toBe("invalid-cell");
    expect(store.getHistoryState().canUndo).toBe(true);
  });

  it("applies history when a removed ID is reintroduced safely", async () => {
    const { store } = createViewStore();
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Updated");
    await store.commitEdit(started.session.id);

    store.updateView({ rows: createRows().filter((row) => row.id !== 1) });
    const reintroduced = createRows();
    reintroduced[0]!.name = "Updated";
    store.updateView({ rows: reintroduced });

    const undone = await store.undo();

    expect(undone.status).toBe("undone");
    expect((store.getState().rows[0] as Person).name).toBe("Ada");
  });

  it("preserves sizing by ID across reorder and removes deleted entries", () => {
    const onColumnWidthsChange = vi.fn();
    const onRowHeightsChange = vi.fn();
    const { store } = createViewStore({
      sizing: {
        defaultColumnWidth: 100,
        defaultRowHeight: 30,
        onColumnWidthsChange,
        onRowHeightsChange,
      },
    });

    store.setColumnWidth("name", 200);
    store.setRowHeight(1, 50);

    store.updateView({
      rows: [createRows()[2]!, createRows()[1]!, createRows()[0]!],
      columns: [
        { id: "role", getValue: (row) => row.role },
        { id: "name", getValue: (row) => row.name },
      ],
    });

    expect(store.getColumnWidth("name")).toBe(200);
    expect(store.getRowHeight(1)).toBe(50);

    const removed = store.updateView({ columns: [{ id: "name", getValue: (row) => row.name }] });

    expect(removed.status).toBe("updated");
    expect(store.getColumnSize("role")).toBeNull();
    expect(onColumnWidthsChange).toHaveBeenCalled();
    expect(onColumnWidthsChange.mock.calls.at(-1)?.[0].has("role")).toBe(false);

    store.updateView({ rows: createRows().filter((row) => row.id !== 1) });
    expect(store.getRowSize(1)).toBeNull();
    expect(onRowHeightsChange).toHaveBeenCalled();

    store.updateView({
      columns: [
        { id: "name", getValue: (row) => row.name },
        { id: "role", getValue: (row) => row.role },
      ],
    });
    expect(store.getColumnSize("role")).toEqual({
      width: 100,
      minWidth: 48,
      maxWidth: 1200,
    });
  });

  it("preserves a complete replacement selection by nearest position and clears ranges", () => {
    const { store } = createViewStore();
    store.setRange(cellA, cellB);

    const replacement: Person[] = [
      { id: 10, name: "New A", role: "New" },
      { id: 11, name: "New B", role: "New" },
      { id: 12, name: "New C", role: "New" },
    ];
    const result = store.updateView({ rows: replacement });

    expect(result.selection).toBe("clamped");
    expect(store.getState().range).toBeNull();
    expect(store.getState().activeCell).toEqual(createCellAddress(10, "role"));
    expect(statusOf(result)).toBe("clamped");
  });

  it("makes newly added cells immediately subscribable", () => {
    const { store } = createViewStore();

    store.updateView({
      rows: [...createRows(), { id: 4, name: "Margaret", role: "Engineer" }],
    });

    const listener = vi.fn();
    const cell = createCellAddress(4, "name");
    store.subscribeCell(cell, listener);

    const nextRows = [...createRows(), { id: 4, name: "Margaret Hamilton", role: "Engineer" }];
    store.updateView({ rows: nextRows });

    expect(listener).toHaveBeenCalledTimes(1);
    expect((store.getState().rows[3] as Person).name).toBe("Margaret Hamilton");
    expect(store.getCellVersion(cell)).toBe(store.getState().version);
  });

  it("preserves an editing session across a combined rows and columns update", () => {
    const { store } = createViewStore();
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Draft");

    const result = store.updateView({
      rows: createRows().filter((row) => row.id !== 3),
      columns: [{ id: "name", getValue: (row) => row.name }],
    });

    expect(result.editing).toBe("preserved");
    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(store.getState().editing?.draftValue).toBe("Draft");
    expect(store.getState().activeCell).toEqual(cellA);
  });

  it("conflict-checks history against the current view values", async () => {
    const { store } = createViewStore();
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Updated");
    await store.commitEdit(started.session.id);

    const rows = createRows();
    rows[0]!.name = "External";
    store.updateView({ rows });

    const undone = await store.undo();

    expect(undone.status).toBe("conflict");
    expect((store.getState().rows[0] as Person).name).toBe("External");
  });

  it("updates navigation lookups for inserted and removed IDs", () => {
    const { store } = createViewStore();

    store.updateView({
      rows: [{ id: 0, name: "New", role: "New" }, ...createRows()],
    });

    expect(store.getNavigationOrder().getRowIndex(0)).toBe(0);
    expect(store.getNavigationOrder().getRowIndex(1)).toBe(1);

    store.updateView({ rows: createRows().filter((row) => row.id !== 2) });

    expect(store.getNavigationOrder().getRowIndex(2)).toBe(-1);
    expect(store.getNavigationOrder().getRowIndex(3)).toBe(1);
  });
});

describe("patchRows", () => {
  type PRow = { id: number; name: string };
  const base: PRow[] = [
    { id: 1, name: "Ada" },
    { id: 2, name: "Grace" },
    { id: 3, name: "Linus" },
  ];

  function make() {
    return createGridStore<PRow, number, string>({
      rows: base,
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
    });
  }

  it("replaces, appends and removes rows", () => {
    const store = make();
    const touched = vi.fn();
    const other = vi.fn();

    store.subscribeCell({ rowId: 2, columnId: "name" }, touched);
    store.subscribeCell({ rowId: 1, columnId: "name" }, other);

    store.patchRows({
      upsert: [
        { id: 2, name: "Hopper" },
        { id: 4, name: "Dijkstra" },
      ],
      remove: [3],
    });

    expect(store.getState().rows.map((r) => r.name)).toEqual(["Ada", "Hopper", "Dijkstra"]);
    expect(touched).toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
  });

  it("reorders and rejects an incomplete order", () => {
    const store = make();

    store.patchRows({ order: [3, 1, 2] });
    expect(store.getNavigationOrder().rowIds).toEqual([3, 1, 2]);
    expect(() => store.patchRows({ order: [1] })).toThrow(/Row order/);
  });

  it("takes the replacement fast path and keeps selection and the row order index", () => {
    const store = make();

    store.selectCell({ rowId: 2, columnId: "name" });
    const orderBefore = store.getNavigationOrder();
    const result = store.patchRows({ upsert: [{ id: 2, name: "Hopper" }] });

    expect(result.status).toBe("updated");
    expect(result.selection).toBe("preserved");
    expect(store.getNavigationOrder()).toBe(orderBefore);
    expect(store.getCellVersion({ rowId: 2, columnId: "name" })).toBeGreaterThan(0);
    expect(store.getCellVersion({ rowId: 1, columnId: "name" })).toBe(0);
  });
});

describe("replacement fast path with rowSizing", () => {
  type SRow = { id: number; tall: boolean };

  function make(onHeights?: () => void) {
    return createGridStore<SRow, number, string>({
      rows: [
        { id: 1, tall: false },
        { id: 2, tall: false },
      ],
      columns: [{ id: "v", getValue: (r) => r.tall }],
      getRowId: (r) => r.id,
      sizing: {
        defaultRowHeight: 40,
        minimumRowHeight: 20,
        maximumRowHeight: 200,
        rowSizing: (row) => (row.tall ? { minHeight: 100 } : {}),
        ...(onHeights ? { onRowHeightsChange: onHeights } : {}),
      },
    });
  }

  it("re-clamps only the replaced row's explicit height and notifies its size listeners", () => {
    const onHeights = vi.fn();
    const store = make(onHeights);
    const sizeListener = vi.fn();
    const otherListener = vi.fn();

    store.setRowHeight(1, 50);
    onHeights.mockClear();
    store.subscribeRowSize(1, sizeListener);
    store.subscribeRowSize(2, otherListener);

    store.patchRows({ upsert: [{ id: 1, tall: true }] });

    expect(store.getRowHeight(1)).toBe(100);
    expect(sizeListener).toHaveBeenCalled();
    expect(otherListener).not.toHaveBeenCalled();
    expect(onHeights).toHaveBeenCalledTimes(1);
  });

  it("rejects an invalid constraint before changing anything", () => {
    const store = createGridStore<SRow, number, string>({
      rows: [{ id: 1, tall: false }],
      columns: [{ id: "v", getValue: (r) => r.tall }],
      getRowId: (r) => r.id,
      sizing: { rowSizing: (row) => (row.tall ? { minHeight: 500, maxHeight: 10 } : {}) },
    });
    const before = store.getState().rows;

    expect(() => store.patchRows({ upsert: [{ id: 1, tall: true }] })).toThrow();
    expect(store.getState().rows).toBe(before);
  });
});
