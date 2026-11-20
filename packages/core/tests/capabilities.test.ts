import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { handleKeyboardInput, type KeyboardInput } from "../src/keyboard/index.js";
import { createGridStore } from "../src/grid/index.js";
import type {
  CellChange,
  GridCapabilities,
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
const cellB = createCellAddress(2, "name");
const cellC = createCellAddress(3, "name");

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

type CapabilityStoreOptions = {
  readonly capabilities?: GridCapabilities;
  readonly isCellEditable?: GridOptions<Person, number, string>["isCellEditable"];
  readonly rows?: readonly Person[];
  readonly columns?: readonly GridColumn<Person, string>[];
};

function createCapabilityStore(options: CapabilityStoreOptions = {}): {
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
    commitEdit: (context) => {
      (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
        context.value;
    },
    ...(options.capabilities ? { capabilities: options.capabilities } : {}),
    ...(options.isCellEditable ? { isCellEditable: options.isCellEditable } : {}),
  });

  return { store, rows, commit };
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

function printable(value: string): KeyboardInput {
  return keyInput(value, { isPrintable: true });
}

function deferred<T>(): { readonly promise: Promise<T>; readonly resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

describe("grid capabilities", () => {
  it("defaults every capability to enabled", () => {
    const { store } = createCapabilityStore();

    expect(store.getCapabilities()).toEqual({
      editable: true,
      selectable: true,
      rangeSelectable: true,
      clipboard: { copy: true, cut: true, paste: true },
    });
    expect(store.isCellEditable(cellA)).toBe(true);
    expect(store.isCellEditable(createCellAddress(99, "name"))).toBe(false);
  });

  it("normalizes partial capability objects", () => {
    const { store } = createCapabilityStore({
      capabilities: { editable: false, clipboard: { paste: false } },
    });

    expect(store.getCapabilities()).toEqual({
      editable: false,
      selectable: true,
      rangeSelectable: true,
      clipboard: { copy: true, cut: true, paste: false },
    });
  });

  it("blocks every editing entry point on a read-only grid", async () => {
    const { store } = createCapabilityStore({ capabilities: { editable: false } });
    store.selectCell(cellA);

    const started = store.beginEdit(cellA);

    expect(started).toEqual({ status: "not-editable", cell: cellA });
    expect(store.getState().editing).toBeNull();
    await expect(handleKeyboardInput(store, keyInput("F2"))).resolves.toEqual({
      status: "noop",
      reason: "read-only",
    });
    await expect(handleKeyboardInput(store, keyInput("Enter"))).resolves.toEqual({
      status: "noop",
      reason: "read-only",
    });
    await expect(handleKeyboardInput(store, printable("x"))).resolves.toEqual({
      status: "noop",
      reason: "read-only",
    });
    expect(store.getState().editing).toBeNull();
  });

  it("allows selection, navigation, and copy on a read-only grid", async () => {
    const { store } = createCapabilityStore({ capabilities: { editable: false } });
    store.selectCell(cellA);

    await handleKeyboardInput(store, keyInput("ArrowDown"));

    expect(store.getState().activeCell).toEqual(cellB);
    expect(store.copySelection()).toMatchObject({ status: "copied", text: "Grace" });
  });

  it("blocks cut, paste, and clear on a read-only grid without mutating data", async () => {
    const { store, rows, commit } = createCapabilityStore({
      capabilities: { editable: false },
    });
    store.setRange(cellA, cellB);

    const cut = store.createCutPlan();
    const paste = store.planPaste({
      rows: [[{ kind: "value", value: "X" }]],
    });
    const clear = await store.clearSelectedCells();

    expect(cut.status).toBe("not-editable");
    expect(paste.status).toBe("not-editable");
    expect(clear.status).toBe("not-editable");
    expect(commit).not.toHaveBeenCalled();
    expect(rows[0]?.name).toBe("Ada");
  });

  it("blocks selection commands when selectable is false", async () => {
    const { store } = createCapabilityStore({ capabilities: { selectable: false } });

    store.selectCell(cellA);
    store.setActiveCell(cellA);
    store.setSelectedCell(cellA);

    expect(store.getState().activeCell).toBeNull();
    expect(store.getState().selectedCell).toBeNull();

    await expect(handleKeyboardInput(store, keyInput("ArrowDown"))).resolves.toEqual({
      status: "noop",
      reason: "selection-disabled",
    });
    expect(store.setRange(cellA, cellB)).toEqual({ status: "disabled" });
    expect(store.selectAll()).toEqual({ status: "disabled" });
  });

  it("allows single selection but blocks range selection when rangeSelectable is false", async () => {
    const { store } = createCapabilityStore({ capabilities: { rangeSelectable: false } });
    store.selectCell(cellA);

    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.setRange(cellA, cellB)).toEqual({ status: "disabled" });
    expect(store.extendRange(cellB)).toEqual({ status: "disabled" });
    expect(store.selectRows(1, 2)).toEqual({ status: "disabled" });
    expect(store.clearRange()).toEqual({ status: "disabled" });

    await expect(
      handleKeyboardInput(store, keyInput("ArrowDown", { shiftKey: true })),
    ).resolves.toEqual({ status: "noop", reason: "range-disabled" });
    await expect(handleKeyboardInput(store, keyInput("ArrowDown"))).resolves.toMatchObject({
      status: "navigated",
    });
  });

  it("blocks each clipboard operation independently", async () => {
    const copyOnly = createCapabilityStore({
      capabilities: { clipboard: { copy: true, cut: false, paste: false } },
    });
    copyOnly.store.selectCell(cellA);

    expect(copyOnly.store.copySelection().status).toBe("copied");
    expect(copyOnly.store.createCutPlan()).toEqual({ status: "disabled" });
    expect(copyOnly.store.planPaste({ rows: [[{ kind: "value", value: "X" }]] })).toEqual({
      status: "disabled",
    });

    const noCopy = createCapabilityStore({
      capabilities: { clipboard: { copy: false, cut: true, paste: true } },
    });
    noCopy.store.selectCell(cellA);

    expect(noCopy.store.copySelection()).toEqual({ status: "disabled" });
    expect(noCopy.store.createCutPlan().status).toBe("ready");
  });

  it("uses per-cell editability for direct and keyboard editing", async () => {
    const { store } = createCapabilityStore({
      isCellEditable: ({ rowId }) => rowId !== 2,
    });
    store.selectCell(cellB);

    expect(store.isCellEditable(cellA)).toBe(true);
    expect(store.isCellEditable(cellB)).toBe(false);
    expect(store.beginEdit(cellB)).toEqual({ status: "not-editable", cell: cellB });
    await expect(handleKeyboardInput(store, keyInput("F2"))).resolves.toEqual({
      status: "noop",
      reason: "read-only",
    });
    await expect(handleKeyboardInput(store, printable("x"))).resolves.toEqual({
      status: "noop",
      reason: "read-only",
    });

    expect(store.beginEdit(cellA).status).toBe("started");
  });

  it("treats a thrown editability resolver as non-editable", () => {
    const { store } = createCapabilityStore({
      isCellEditable: () => {
        throw new Error("permission backend failed");
      },
    });

    expect(store.isCellEditable(cellA)).toBe(false);
    expect(store.beginEdit(cellA)).toEqual({ status: "not-editable", cell: cellA });
  });

  it("blocks draft and commit paths when editability is revoked", async () => {
    let allowed = true;
    const { store, rows } = createCapabilityStore({
      isCellEditable: () => allowed,
    });
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    allowed = false;

    expect(store.updateDraft(started.session.id, "Changed")).toMatchObject({
      status: "not-editable",
    });
    await expect(store.commitEdit(started.session.id)).resolves.toEqual({
      status: "not-editable",
      sessionId: started.session.id,
      cell: cellA,
    });
    expect(store.getState().editing?.id).toBe(started.session.id);
    expect(rows[0]?.name).toBe("Ada");

    expect(store.cancelEdit(started.session.id).status).toBe("cancelled");
  });

  it("blocks cut, paste, and clear when any affected cell is not editable", async () => {
    const { store, rows, commit } = createCapabilityStore({
      isCellEditable: ({ rowId }) => rowId !== 2,
    });
    store.setRange(cellA, cellB);

    const cut = store.createCutPlan();
    const paste = store.planPaste({
      rows: [[{ kind: "value", value: "X" }], [{ kind: "value", value: "Y" }]],
    });
    const clear = await store.clearSelectedCells();

    expect(cut).toMatchObject({ status: "not-editable", cells: [cellB] });
    expect(paste).toMatchObject({ status: "not-editable", cells: [cellB] });
    expect(clear).toMatchObject({ status: "not-editable", cells: [cellB] });
    expect(commit).not.toHaveBeenCalled();
    expect(rows[0]?.name).toBe("Ada");
    expect(rows[1]?.name).toBe("Grace");
    expect(store.getHistoryState().undoDepth).toBe(0);
  });

  it("rechecks paste permissions after planning and before applying", async () => {
    let allowed = true;
    const { store, rows, commit } = createCapabilityStore({
      isCellEditable: () => allowed,
    });
    store.selectCell(cellA);
    const planned = store.planPaste({
      rows: [[{ kind: "value", value: "X" }], [{ kind: "value", value: "Y" }]],
    });

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    allowed = false;

    await expect(store.applyPaste(planned.plan)).resolves.toMatchObject({
      status: "not-editable",
    });
    expect(commit).not.toHaveBeenCalled();
    expect(rows[0]?.name).toBe("Ada");
    expect(store.getHistoryState().undoDepth).toBe(0);
  });

  it("rechecks cut permissions after planning and before applying", async () => {
    let allowed = true;
    const { store, rows } = createCapabilityStore({
      isCellEditable: () => allowed,
    });
    store.selectCell(cellA);
    const planned = store.createCutPlan();

    if (planned.status !== "ready") {
      throw new Error("expected cut plan");
    }

    allowed = false;

    await expect(store.applyCut(planned.plan)).resolves.toMatchObject({
      status: "not-editable",
    });
    expect(rows[0]?.name).toBe("Ada");
  });

  it("blocks undo and redo when any target cell is not editable", async () => {
    let blockedRow: number | null = null;
    const { store, rows } = createCapabilityStore({
      isCellEditable: ({ rowId }) => rowId !== blockedRow,
    });
    store.selectCell(cellA);
    const planned = store.planPaste({
      rows: [[{ kind: "value", value: "X" }], [{ kind: "value", value: "Y" }]],
    });

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    await store.applyPaste(planned.plan);
    blockedRow = 2;

    const undone = await store.undo();

    expect(undone).toMatchObject({ status: "not-editable", cells: [cellB] });
    expect(rows[0]?.name).toBe("X");
    expect(store.getHistoryState().canUndo).toBe(true);
  });

  it("cancels a session when editability is revoked during async validation", async () => {
    const validation = deferred<{ valid: true }>();
    let allowed = true;
    const rows = createRows();
    const store = createGridStore<Person, number, string>({
      rows,
      columns,
      getRowId: (row) => row.id,
      commitCellChanges: (changes) => applyChanges(changes),
      commitEdit: (context) => {
        (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
          context.value;
      },
      validateEdit: () => validation.promise,
      isCellEditable: () => allowed,
    });
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Changed");
    const pending = store.commitEdit(started.session.id);

    expect(store.getState().editing?.status).toBe("validating");
    allowed = false;
    validation.resolve({ valid: true });

    await expect(pending).resolves.toEqual({
      status: "not-editable",
      sessionId: started.session.id,
      cell: cellA,
    });
    expect(store.getState().editing).toBeNull();
    expect(rows[0]?.name).toBe("Ada");
  });

  it("blocks undo for a read-only grid while preserving history", async () => {
    let editable = true;
    const { store, rows } = createCapabilityStore({
      isCellEditable: () => editable,
    });
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Updated");
    await store.commitEdit(started.session.id);

    editable = false;

    await expect(store.undo()).resolves.toMatchObject({ status: "not-editable" });
    expect(rows[0]?.name).toBe("Updated");
    expect(store.getHistoryState().canUndo).toBe(true);
  });

  it("cancels an editing session when updateView revokes editability", () => {
    const { store } = createCapabilityStore({
      isCellEditable: ({ row }) => row.role !== "Admin",
    });
    const started = store.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected editing to start");
    }

    store.updateDraft(started.session.id, "Draft");

    const result = store.updateView({
      rows: [{ id: 1, name: "Ada", role: "Admin" }, ...createRows().slice(1)],
    });

    expect(result.editing).toBe("cancelled");
    expect(store.getState().editing).toBeNull();
  });

  it("re-evaluates permissions against the current view after updateView", () => {
    const { store } = createCapabilityStore({
      isCellEditable: ({ row }) => row.role !== "Admin",
    });
    store.selectCell(cellA);
    const listener = vi.fn();
    store.subscribeCell(cellA, listener);

    const rows = createRows();
    rows[0]!.role = "Admin";
    store.updateView({ rows });

    expect(store.isCellEditable(cellA)).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);

    store.updateView({
      rows: [rows[1]!, rows[0]!, rows[2]!],
    });

    expect(store.isCellEditable(cellB)).toBe(true);
    expect(store.isCellEditable(cellA)).toBe(false);
    expect(store.isCellEditable(cellC)).toBe(true);
  });

  it("treats removed cells as non-editable", () => {
    const { store } = createCapabilityStore();

    store.updateView({ rows: createRows().filter((row) => row.id !== 2) });

    expect(store.isCellEditable(cellB)).toBe(false);
    expect(store.isCellEditable(cellA)).toBe(true);
  });

  it("re-evaluates column-based editability after column changes", () => {
    const { store } = createCapabilityStore({
      isCellEditable: ({ columnId }) => columnId !== "role",
    });

    expect(store.isCellEditable(cellA)).toBe(true);
    expect(store.isCellEditable(createCellAddress(1, "role"))).toBe(false);

    store.updateView({ columns: [columns[1]!, columns[0]!] });

    expect(store.isCellEditable(cellA)).toBe(true);
    expect(store.isCellEditable(createCellAddress(1, "role"))).toBe(false);
  });
});

describe("runtime capabilities", () => {
  it("keeps the instance and reports unchanged for equal capabilities", () => {
    const { store } = createCapabilityStore();

    expect(store.setCapabilities({})).toEqual({ status: "unchanged" });
    expect(store.setCapabilities({ editable: false })).toEqual({ status: "updated" });
    expect(store.getCapabilities().editable).toBe(false);
    expect(store.setCapabilities({ editable: false })).toEqual({ status: "unchanged" });
  });

  it("notifies only observed cells whose editability flipped", () => {
    const { store } = createCapabilityStore();
    const a = vi.fn();
    const b = vi.fn();

    store.subscribeCell(cellA, a);
    store.subscribeCell(cellB, b);
    store.setCellEditabilityResolver(({ rowId }) => rowId !== 1);

    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
    expect(store.isCellEditable(cellA)).toBe(false);
    expect(store.isCellEditable(cellB)).toBe(true);
    expect(store.setCellEditabilityResolver(null)).toEqual({ status: "updated" });
    expect(store.isCellEditable(cellA)).toBe(true);
  });

  it("cancels an active edit when editing is disabled", () => {
    const { store } = createCapabilityStore();
    const started = store.beginEdit(cellA);

    expect(started.status).toBe("started");

    store.setCapabilities({ editable: false });

    expect(store.getState().editing).toBeNull();
    expect(store.beginEdit(cellA).status).toBe("not-editable");
  });

  it("collapses the range when range selection is disabled", () => {
    const { store } = createCapabilityStore();

    store.setRange(cellA, cellB);
    expect(store.getState().range).not.toBeNull();

    store.setCapabilities({ rangeSelectable: false });

    expect(store.getState().range).toBeNull();
    expect(store.getState().activeCell).toEqual(cellB);
  });

  it("rejects changes during notification", () => {
    const { store } = createCapabilityStore();
    let error: unknown;

    store.subscribe(() => {
      try {
        store.setCapabilities({ editable: false });
      } catch (caught) {
        error = caught;
      }
    });
    store.selectCell(cellA);

    expect(error).toBeInstanceOf(Error);
  });
});
