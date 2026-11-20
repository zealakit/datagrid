import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type {
  CellChange,
  CellChangeValidationResult,
  EditValidator,
  GridColumn,
  GridStore,
  HistoryApplyResult,
  HistoryOptions,
} from "../src/index.js";

type Person = {
  id: number;
  name: string;
  role: string;
};

const cellA = createCellAddress(1, "name");
const cellB = createCellAddress(1, "role");
const cellC = createCellAddress(2, "name");

const columns: readonly GridColumn<Person, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

function createRows(): Person[] {
  return [
    { id: 1, name: "Ada", role: "Engineer" },
    { id: 2, name: "Grace", role: "Admiral" },
  ];
}

function applyChanges(changes: readonly CellChange<Person, number, string>[]): void {
  for (const change of changes) {
    (change.row as unknown as Record<string, unknown>)[String(change.column.id)] = change.value;
  }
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

function createHistoryStore(
  options: {
    readonly history?: HistoryOptions;
    readonly commit?: (
      changes: readonly CellChange<Person, number, string>[],
    ) => void | Promise<void>;
    readonly validateEdit?: EditValidator<Person, number, string>;
    readonly validate?: (
      change: CellChange<Person, number, string>,
    ) => CellChangeValidationResult | Promise<CellChangeValidationResult>;
    readonly commitEdit?: (context: {
      row: Person;
      column: { id: string };
      value: unknown;
    }) => void | Promise<void>;
  } = {},
): {
  store: GridStore<Person, number, string>;
  rows: Person[];
  commit: ReturnType<typeof vi.fn>;
} {
  const rows = createRows();
  const commit = vi.fn(options.commit ?? ((changes) => applyChanges(changes)));
  const store = createGridStore<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    commitCellChanges: commit,
    ...(options.commitEdit
      ? { commitEdit: options.commitEdit }
      : {
          commitEdit: (context) => {
            (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
              context.value;
          },
        }),
    ...(options.validate ? { validateCellChange: options.validate } : {}),
    ...(options.validateEdit ? { validateEdit: options.validateEdit } : {}),
    ...(options.history ? { history: options.history } : {}),
  });

  return { store, rows, commit };
}

async function edit(
  store: GridStore<Person, number, string>,
  cell: typeof cellA,
  value: unknown,
): Promise<void> {
  const started = store.beginEdit(cell);

  if (started.status !== "started") {
    throw new Error(`Expected edit start, got ${started.status}`);
  }

  store.updateDraft(started.session.id, value);
  const result = await store.commitEdit(started.session.id);

  if (result.status !== "committed") {
    throw new Error(`Expected committed edit, got ${result.status}`);
  }
}

type AppliedHistoryResult =
  | Extract<HistoryApplyResult<number, string>, { status: "undone" }>
  | Extract<HistoryApplyResult<number, string>, { status: "redone" }>;

function expectApplied(
  result: HistoryApplyResult<number, string>,
  status: "undone" | "redone",
): AppliedHistoryResult {
  if (result.status !== status) {
    throw new Error(`Expected ${status}, got ${result.status}`);
  }

  return result as AppliedHistoryResult;
}

describe("operation history", () => {
  it("records one operation for a committed edit and supports undo/redo", async () => {
    const { store, rows } = createHistoryStore();
    store.selectCell(cellA);

    await edit(store, cellA, "Ada Lovelace");

    expect(store.getHistoryState()).toMatchObject({
      enabled: true,
      canUndo: true,
      canRedo: false,
      undoDepth: 1,
      redoDepth: 0,
    });
    expect(rows[0]?.name).toBe("Ada Lovelace");

    const undone = expectApplied(await store.undo(), "undone");

    expect(undone.operation.type).toBe("edit");
    expect(undone.operation.changes).toEqual([
      {
        cell: cellA,
        previousValue: "Ada",
        value: "Ada Lovelace",
      },
    ]);
    expect(rows[0]?.name).toBe("Ada");
    expect(store.getHistoryState()).toMatchObject({
      canUndo: false,
      canRedo: true,
    });

    const redone = expectApplied(await store.redo(), "redone");

    expect(redone.operation).toBe(undone.operation);
    expect(rows[0]?.name).toBe("Ada Lovelace");
    expect(store.getHistoryState()).toMatchObject({
      canUndo: true,
      canRedo: false,
    });
  });

  it("can record the committed value when the application update is deferred", async () => {
    const { store } = createHistoryStore({
      history: { recordCommittedValues: true },
      commitEdit: () => {
        // Simulate an immutable React update that applies after the callback.
      },
    });
    store.selectCell(cellA);

    await edit(store, cellA, "Ada Lovelace");

    expect(store.getHistoryState()).toMatchObject({
      canUndo: true,
      undoDepth: 1,
    });
    expect(store.getHistoryState().canRedo).toBe(false);
  });

  it("does not record committed values by default when the store was not updated", async () => {
    const { store } = createHistoryStore({
      commitEdit: () => {
        // Simulate an immutable React update that applies after the callback.
      },
    });
    store.selectCell(cellA);

    await edit(store, cellA, "Ada Lovelace");

    expect(store.getHistoryState().canUndo).toBe(false);
  });

  it("does not record cancelled, failed, or no-op edits", async () => {
    const { store } = createHistoryStore({
      validateEdit: () => ({ valid: false, error: "invalid" }),
    });

    store.selectCell(cellA);
    const cancelled = store.beginEdit(cellA);

    if (cancelled.status !== "started") {
      throw new Error("expected edit start");
    }

    store.cancelEdit(cancelled.session.id);

    expect(store.getHistoryState().canUndo).toBe(false);

    const failed = store.beginEdit(cellA);

    if (failed.status !== "started") {
      throw new Error("expected edit start");
    }

    store.updateDraft(failed.session.id, "Rejected");
    await expect(store.commitEdit(failed.session.id)).resolves.toMatchObject({
      status: "validation-failed",
    });
    expect(store.getHistoryState().canUndo).toBe(false);

    store.cancelEdit(failed.session.id);

    const noop = store.beginEdit(cellA);

    if (noop.status !== "started") {
      throw new Error("expected edit start");
    }

    await expect(store.commitEdit(noop.session.id)).resolves.toMatchObject({
      status: "unchanged",
    });
    expect(store.getHistoryState().canUndo).toBe(false);
  });

  it("records a cut as one operation and restores all cells on undo", async () => {
    const { store, rows } = createHistoryStore();
    store.setRange(cellA, cellB);
    const plan = store.createCutPlan();

    if (plan.status !== "ready") {
      throw new Error("expected cut plan");
    }

    await expect(store.applyCut(plan.plan)).resolves.toMatchObject({
      status: "cut",
    });

    expect(store.getHistoryState()).toMatchObject({
      undoDepth: 1,
      canUndo: true,
    });
    expect(store.getHistoryState().canRedo).toBe(false);

    const undo = expectApplied(await store.undo(), "undone");

    expect(undo.operation.type).toBe("cut");
    expect(undo.operation.changes).toHaveLength(2);
    expect(rows[0]).toEqual({
      id: 1,
      name: "Ada",
      role: "Engineer",
    });

    await store.redo();
    expect(rows[0]).toMatchObject({ name: null, role: null });
  });

  it("groups a multi-cell paste into one undo/redo operation", async () => {
    const { store, rows } = createHistoryStore();
    store.selectCell(cellA);
    const plan = store.planPaste({
      rows: [
        [
          { kind: "value", value: "New Ada" },
          { kind: "value", value: "New Role" },
        ],
        [
          { kind: "value", value: "New Grace" },
          { kind: "value", value: "New Admiral" },
        ],
      ],
    });

    if (plan.status !== "ready") {
      throw new Error("expected paste plan");
    }

    await store.applyPaste(plan.plan);

    expect(store.getHistoryState()).toMatchObject({
      undoDepth: 1,
      canUndo: true,
    });

    const undo = expectApplied(await store.undo(), "undone");

    expect(undo.operation.type).toBe("paste");
    expect(undo.operation.changes).toHaveLength(4);
    expect(rows[0]).toEqual({ id: 1, name: "Ada", role: "Engineer" });
    expect(rows[1]).toEqual({ id: 2, name: "Grace", role: "Admiral" });

    await store.redo();

    expect(rows[0]).toEqual({ id: 1, name: "New Ada", role: "New Role" });
    expect(rows[1]).toEqual({
      id: 2,
      name: "New Grace",
      role: "New Admiral",
    });
  });

  it("records values after application transformations for safe replay", async () => {
    const { store, rows } = createHistoryStore({
      commit: (changes) => {
        for (const change of changes) {
          (change.row as unknown as Record<string, unknown>)[String(change.column.id)] =
            change.value === null ? "" : change.value;
        }
      },
    });
    store.setRange(cellA, cellB);
    const cut = store.createCutPlan();

    if (cut.status !== "ready") {
      throw new Error("expected cut plan");
    }

    await store.applyCut(cut.plan);
    expect(rows[0]).toMatchObject({ name: "", role: "" });

    await expect(store.undo()).resolves.toMatchObject({ status: "undone" });
    expect(rows[0]).toMatchObject({ name: "Ada", role: "Engineer" });

    await expect(store.redo()).resolves.toMatchObject({ status: "redone" });
    expect(rows[0]).toMatchObject({ name: "", role: "" });
  });

  it("does not record failed cut or paste operations", async () => {
    const { store } = createHistoryStore({
      commit: () => {
        throw new Error("rejected");
      },
    });
    store.selectCell(cellA);

    const cut = store.createCutPlan();

    if (cut.status !== "ready") {
      throw new Error("expected cut plan");
    }

    await expect(store.applyCut(cut.plan)).resolves.toMatchObject({
      status: "commit-failed",
    });
    expect(store.getHistoryState().canUndo).toBe(false);

    const paste = store.planPaste({
      rows: [[{ kind: "value", value: "Nope" }]],
    });

    if (paste.status !== "ready") {
      throw new Error("expected paste plan");
    }

    await expect(store.applyPaste(paste.plan)).resolves.toMatchObject({
      status: "commit-failed",
    });
    expect(store.getHistoryState().canUndo).toBe(false);
  });

  it("preserves history when undo or redo commit fails", async () => {
    let failNext = false;
    const { store, rows } = createHistoryStore({
      commit: (changes) => {
        if (failNext) {
          failNext = false;
          throw new Error("undo failed");
        }

        applyChanges(changes);
      },
    });
    store.selectCell(cellA);
    await edit(store, cellA, "Edited");

    failNext = true;
    await expect(store.undo()).resolves.toMatchObject({
      status: "commit-failed",
    });
    expect(rows[0]?.name).toBe("Edited");
    expect(store.getHistoryState()).toMatchObject({
      canUndo: true,
      canRedo: false,
    });

    await store.undo();
    expect(rows[0]?.name).toBe("Ada");
    failNext = true;
    await expect(store.redo()).resolves.toMatchObject({
      status: "commit-failed",
    });
    expect(rows[0]?.name).toBe("Ada");
    expect(store.getHistoryState()).toMatchObject({
      canUndo: false,
      canRedo: true,
    });
  });

  it("refuses to overwrite externally changed values", async () => {
    const { store, rows } = createHistoryStore();
    store.selectCell(cellA);
    await edit(store, cellA, "Local");

    rows[0]!.name = "Remote";

    const result = await store.undo();

    expect(result).toMatchObject({
      status: "conflict",
      conflicts: [
        {
          cell: cellA,
          expectedValue: "Local",
          actualValue: "Remote",
        },
      ],
    });
    expect(rows[0]?.name).toBe("Remote");
    expect(store.getHistoryState().canUndo).toBe(true);
  });

  it("rejects concurrent undo requests while one batch is in flight", async () => {
    const gate = deferred<void>();
    let commitCount = 0;
    const { store } = createHistoryStore({
      commit: () => {
        commitCount += 1;

        if (commitCount === 1) {
          gate.promise;
          return gate.promise;
        }

        return undefined;
      },
    });
    store.selectCell(cellA);
    await edit(store, cellA, "Async");

    const first = store.undo();
    const second = store.undo();

    await expect(second).resolves.toEqual({ status: "in-progress" });

    gate.resolve();
    await expect(first).resolves.toMatchObject({ status: "undone" });
  });

  it("clears redo history after a new operation", async () => {
    const { store } = createHistoryStore();
    store.selectCell(cellA);
    await edit(store, cellA, "One");
    await store.undo();
    expect(store.getHistoryState().canRedo).toBe(true);

    await edit(store, cellA, "Two");

    expect(store.getHistoryState()).toMatchObject({
      canUndo: true,
      canRedo: false,
      undoDepth: 1,
      redoDepth: 0,
    });
    await expect(store.redo()).resolves.toEqual({ status: "empty" });
  });

  it("enforces the configured history limit and releases discarded entries", async () => {
    const { store } = createHistoryStore({ history: { limit: 2 } });
    store.selectCell(cellA);

    await edit(store, cellA, "One");
    await edit(store, cellA, "Two");
    await edit(store, cellA, "Three");

    expect(store.getHistoryState()).toMatchObject({
      limit: 2,
      undoDepth: 2,
    });

    await store.undo();
    await store.undo();
    expect(store.getHistoryState()).toMatchObject({
      canUndo: false,
      canRedo: true,
      undoDepth: 0,
      redoDepth: 2,
    });
    await expect(store.undo()).resolves.toEqual({ status: "empty" });
  });

  it("supports clearing and disabling history", async () => {
    const { store } = createHistoryStore();
    store.selectCell(cellA);
    await edit(store, cellA, "Clear me");
    store.clearHistory();
    expect(store.getHistoryState()).toMatchObject({
      canUndo: false,
      canRedo: false,
      undoDepth: 0,
      redoDepth: 0,
    });

    const disabled = createHistoryStore({ history: { enabled: false } });
    disabled.store.selectCell(cellA);
    await edit(disabled.store, cellA, "Ignored");

    expect(disabled.store.getHistoryState()).toMatchObject({
      enabled: false,
      canUndo: false,
      canRedo: false,
    });
    await expect(disabled.store.undo()).resolves.toEqual({
      status: "disabled",
    });
  });

  it("notifies history subscribers without notifying unrelated cells", async () => {
    const { store } = createHistoryStore();
    store.selectCell(cellA);
    const historyListener = vi.fn();
    const cellListener = vi.fn();
    const unrelated = vi.fn();
    store.subscribeHistory(historyListener);
    store.subscribeCell(cellA, cellListener);
    store.subscribeCell(cellC, unrelated);

    await edit(store, cellA, "History");
    expect(historyListener).toHaveBeenCalledTimes(1);
    expect(cellListener).toHaveBeenCalled();
    expect(unrelated).not.toHaveBeenCalled();

    cellListener.mockClear();
    await store.undo();
    expect(historyListener).toHaveBeenCalledTimes(2);
    expect(cellListener).toHaveBeenCalledTimes(1);
    expect(unrelated).not.toHaveBeenCalled();
  });

  it("rejects undo while editing", async () => {
    const { store } = createHistoryStore();
    store.selectCell(cellA);
    await edit(store, cellA, "Before");
    store.beginEdit(cellA);

    await expect(store.undo()).resolves.toEqual({
      status: "editing-active",
    });
    expect(store.getState().editing).not.toBeNull();
  });
});

describe("history origin", () => {
  it("records the same edit twice after an external revert", async () => {
    const { store, rows } = createHistoryStore();

    await edit(store, cellA, "Zed");
    expect(store.getHistoryState().undoDepth).toBe(1);

    // Value reverted outside the grid, then the same edit is made again.
    rows[0]!.name = "Ada";
    await edit(store, cellA, "Zed");

    expect(store.getHistoryState().undoDepth).toBe(2);
  });
});
