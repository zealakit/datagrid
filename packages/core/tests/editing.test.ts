import { describe, expect, it, vi } from "vitest";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type {
  CommitResult,
  EditCommitHandler,
  EditContext,
  EditValidationResult,
  EditValidator,
  EditingSession,
  GridColumn,
  GridStore,
} from "../src/index.js";

type Person = {
  id: number;
  name: string;
  score: number;
};

const rows: readonly Person[] = [
  { id: 1, name: "Ada", score: 10 },
  { id: 2, name: "Grace", score: 20 },
];

const columns: readonly GridColumn<Person, string>[] = [
  {
    id: "name",
    getValue: (row) => row.name,
  },
  {
    id: "score",
    getValue: (row) => row.score,
  },
];

const cellA = createCellAddress(1, "name");
const cellB = createCellAddress(2, "name");
const cellScore = createCellAddress(1, "score");

type TestStoreOptions = {
  validateEdit?: EditValidator<Person, number, string>;
  commitEdit?: EditCommitHandler<Person, number, string>;
};

function createTestStore(options: TestStoreOptions = {}): GridStore<Person, number, string> {
  return createGridStore<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    ...options,
  });
}

function startEditing(
  store: GridStore<Person, number, string>,
  cell = cellA,
): EditingSession<number, string> {
  const result = store.beginEdit(cell);

  if (result.status !== "started") {
    throw new Error(`Expected editing to start, received ${result.status}`);
  }

  return result.session;
}

type Deferred<T> = {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
};

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

function committedResult(
  result: CommitResult<number, string>,
): Extract<CommitResult<number, string>, { status: "committed" }> {
  if (result.status !== "committed") {
    throw new Error(`Expected committed, received ${result.status}`);
  }

  return result;
}

describe("editing sessions", () => {
  it("starts a session from the current cell value", () => {
    const store = createTestStore();

    const session = startEditing(store);
    const state = store.getState();

    expect(session.id).toBe("edit-1");
    expect(session.cell).toEqual(cellA);
    expect(session.initialValue).toBe("Ada");
    expect(session.draftValue).toBe("Ada");
    expect(session.revision).toBe(0);
    expect(session.status).toBe("editing");
    expect(session.error).toBeNull();
    expect(state.editing).toBe(session);
    expect(state.activeCell).toEqual(cellA);
    expect(state.selectedCell).toEqual(cellA);
    expect(store.getSelectionState()).toEqual({
      activeCell: cellA,
      selectedCell: cellA,
      range: null,
    });
    expect(rows[0]?.name).toBe("Ada");
  });

  it("seeds an initial draft atomically for type-to-edit", () => {
    const store = createTestStore();
    const listener = vi.fn();

    store.subscribe(listener);

    const result = store.beginEdit(cellA, {
      initialDraftValue: "Ada Lovelace",
    });

    if (result.status !== "started") {
      throw new Error("Expected editing to start");
    }

    expect(result.session.initialValue).toBe("Ada");
    expect(result.session.draftValue).toBe("Ada Lovelace");
    expect(result.session.revision).toBe(0);
    expect(result.session.status).toBe("editing");
    expect(store.getState().editing).toBe(result.session);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(rows[0]?.name).toBe("Ada");
  });

  it("generates unique session IDs and does not consume IDs for rejected starts", () => {
    const store = createTestStore();
    const first = startEditing(store);

    const duplicate = store.beginEdit(cellB);

    expect(duplicate.status).toBe("session-active");
    if (duplicate.status === "session-active") {
      expect(duplicate.session.id).toBe(first.id);
    }

    store.cancelEdit(first.id);

    const second = startEditing(store, cellB);

    expect(second.id).not.toBe(first.id);
    expect(second.id).toBe("edit-2");
  });

  it("rejects a second concurrent session without changing the first", () => {
    const store = createTestStore();
    const session = startEditing(store, cellA);

    const result = store.beginEdit(cellB);

    expect(result.status).toBe("session-active");
    if (result.status === "session-active") {
      expect(result.session).toBe(session);
    }

    expect(store.getState().editing).toBe(session);
    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().selectedCell).toEqual(cellA);
  });

  it("returns invalid-cell for unknown targets without opening a session", () => {
    const store = createTestStore();
    const state = store.getState();
    const missing = createCellAddress(99, "name");

    const result = store.beginEdit(missing);

    expect(result).toEqual({ status: "invalid-cell", cell: missing });
    expect(store.getState()).toBe(state);
    expect(store.getState().editing).toBeNull();
  });

  it("supports non-string cell values", async () => {
    const store = createTestStore();
    const session = startEditing(store, cellScore);

    expect(session.initialValue).toBe(10);

    store.updateDraft(session.id, 11);

    const result = committedResult(await store.commitEdit(session.id));

    expect(result.change.previousValue).toBe(10);
    expect(result.change.value).toBe(11);
  });

  it("rejects selection changes while editing and allows them after close", () => {
    const store = createTestStore();
    const session = startEditing(store);

    expect(() => store.setActiveCell(cellB)).toThrow(/while editing/);
    expect(() => store.setSelectedCell(cellB)).toThrow(/while editing/);
    expect(() => store.clearSelection()).toThrow(/while editing/);
    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().selectedCell).toEqual(cellA);

    store.cancelEdit(session.id);

    expect(() => store.setActiveCell(cellB)).not.toThrow();
    expect(store.getState().activeCell).toEqual(cellB);
  });
});

describe("editing drafts", () => {
  it("updates the draft without changing the original or application data", () => {
    const store = createTestStore();
    const session = startEditing(store);

    const result = store.updateDraft(session.id, "Ada Lovelace");

    expect(result.status).toBe("updated");

    const state = store.getState();

    expect(state.editing?.draftValue).toBe("Ada Lovelace");
    expect(state.editing?.initialValue).toBe("Ada");
    expect(state.editing?.revision).toBe(1);
    expect(rows[0]?.name).toBe("Ada");
  });

  it("does not notify or replace state for an identical draft", () => {
    const store = createTestStore();
    const session = startEditing(store);
    const state = store.getState();
    const listener = vi.fn();

    store.subscribeCell(cellA, listener);

    const result = store.updateDraft(session.id, "Ada");

    expect(result.status).toBe("unchanged");
    if (result.status === "unchanged") {
      expect(result.session).toBe(session);
    }
    expect(store.getState()).toBe(state);
    expect(listener).not.toHaveBeenCalled();
  });

  it("rejects draft updates for an invalid session", () => {
    const store = createTestStore();
    const session = startEditing(store);

    store.cancelEdit(session.id);

    expect(store.updateDraft(session.id, "Grace")).toEqual({
      status: "invalid-session",
      sessionId: session.id,
    });
  });

  it("uses reference equality for object values and never deep-clones them", async () => {
    type ObjectRow = {
      id: number;
      meta: { label: string };
    };

    const initialMeta = { label: "A" };
    const objectRows: readonly ObjectRow[] = [{ id: 1, meta: initialMeta }];
    const objectColumns: readonly GridColumn<ObjectRow, string>[] = [
      {
        id: "meta",
        getValue: (row) => row.meta,
      },
    ];
    const store = createGridStore<ObjectRow, number, string>({
      rows: objectRows,
      columns: objectColumns,
      getRowId: (row) => row.id,
    });
    const cell = createCellAddress(1, "meta");
    const start = store.beginEdit(cell);

    if (start.status !== "started") {
      throw new Error("Expected editing to start");
    }

    const session = start.session;

    expect(session.initialValue).toBe(initialMeta);
    expect(session.draftValue).toBe(initialMeta);

    const same = store.updateDraft(session.id, initialMeta);

    expect(same.status).toBe("unchanged");

    const nextMeta = { label: "B" };
    const updated = store.updateDraft(session.id, nextMeta);

    expect(updated.status).toBe("updated");
    expect(store.getState().editing?.initialValue).toBe(initialMeta);
    expect(store.getState().editing?.draftValue).toBe(nextMeta);
    expect(objectRows[0]?.meta).toBe(initialMeta);

    const commit = committedResult(await store.commitEdit(session.id));

    expect(commit.change.previousValue).toBe(initialMeta);
    expect(commit.change.value).toBe(nextMeta);
    expect(objectRows[0]?.meta).toBe(initialMeta);
  });

  it("treats a new object with equal contents as a real change", () => {
    type ObjectRow = {
      id: number;
      meta: { label: string };
    };

    const initialMeta = { label: "A" };
    const store = createGridStore<ObjectRow, number, string>({
      rows: [{ id: 1, meta: initialMeta }],
      columns: [{ id: "meta", getValue: (row) => row.meta }],
      getRowId: (row) => row.id,
    });
    const start = store.beginEdit(createCellAddress(1, "meta"));

    if (start.status !== "started") {
      throw new Error("Expected editing to start");
    }

    const equalContents = { label: "A" };
    const result = store.updateDraft(start.session.id, equalContents);

    expect(result.status).toBe("updated");
    expect(store.getState().editing?.draftValue).toBe(equalContents);
  });

  it("uses Object.is semantics for no-op drafts", async () => {
    const nanRows = [{ id: 1, value: Number.NaN }];
    const nanStore = createGridStore<{ id: number; value: number }, number, string>({
      rows: nanRows,
      columns: [{ id: "value", getValue: (row) => row.value }],
      getRowId: (row) => row.id,
    });
    const nanCell = createCellAddress(1, "value");
    const nanStart = nanStore.beginEdit(nanCell);

    if (nanStart.status !== "started") {
      throw new Error("Expected editing to start");
    }

    expect(nanStore.updateDraft(nanStart.session.id, Number.NaN).status).toBe("unchanged");
    expect((await nanStore.commitEdit(nanStart.session.id)).status).toBe("unchanged");
  });
});

describe("commit lifecycle", () => {
  it("commits a changed draft and returns a frozen change event", async () => {
    const store = createTestStore();
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const result = committedResult(await store.commitEdit(session.id));
    const change = result.change;

    expect(change.type).toBe("edit-committed");
    expect(change.sessionId).toBe(session.id);
    expect(change.cell).toEqual(cellA);
    expect(change.previousValue).toBe("Ada");
    expect(change.value).toBe("Ada Lovelace");
    expect(Object.isFrozen(change)).toBe(true);
    expect(store.getState().editing).toBeNull();
    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().selectedCell).toEqual(cellA);
    expect(rows[0]?.name).toBe("Ada");
  });

  it("closes the session without validation or commit for a no-op commit", async () => {
    const validateEdit = vi.fn<EditValidator<Person, number, string>>(() => ({ valid: true }));
    const commitEdit = vi.fn<EditCommitHandler<Person, number, string>>(() => {});
    const store = createTestStore({ validateEdit, commitEdit });
    const session = startEditing(store);

    const result = await store.commitEdit(session.id);

    expect(result).toEqual({
      status: "unchanged",
      sessionId: session.id,
      cell: cellA,
    });
    expect(store.getState().editing).toBeNull();
    expect(validateEdit).not.toHaveBeenCalled();
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it("keeps the session active when validation fails", async () => {
    const validationError = { code: "required" };
    const commitEdit = vi.fn<EditCommitHandler<Person, number, string>>(() => {});
    const store = createTestStore({
      validateEdit: () => ({ valid: false, error: validationError }),
      commitEdit,
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "");

    const result = await store.commitEdit(session.id);

    expect(result).toEqual({
      status: "validation-failed",
      sessionId: session.id,
      cell: cellA,
      error: validationError,
    });
    expect(store.getState().editing?.status).toBe("editing");
    expect(store.getState().editing?.draftValue).toBe("");
    expect(store.getState().editing?.error).toEqual({
      phase: "validation",
      cause: validationError,
    });
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it("supports asynchronous validation success", async () => {
    const validation = createDeferred<EditValidationResult>();
    const commitEdit = vi.fn<EditCommitHandler<Person, number, string>>(() => {});
    const store = createTestStore({
      validateEdit: () => validation.promise,
      commitEdit,
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const commitPromise = store.commitEdit(session.id);

    expect(store.getState().editing?.status).toBe("validating");

    validation.resolve({ valid: true });

    const result = committedResult(await commitPromise);

    expect(result.change.value).toBe("Ada Lovelace");
    expect(store.getState().editing).toBeNull();
    expect(commitEdit).toHaveBeenCalledTimes(1);
  });

  it("reports an asynchronous validation failure", async () => {
    const validation = createDeferred<EditValidationResult>();
    const validationError = new Error("invalid");
    const commitEdit = vi.fn<EditCommitHandler<Person, number, string>>(() => {});
    const store = createTestStore({
      validateEdit: () => validation.promise,
      commitEdit,
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const commitPromise = store.commitEdit(session.id);

    validation.resolve({ valid: false, error: validationError });

    const result = await commitPromise;

    expect(result.status).toBe("validation-failed");
    expect(store.getState().editing?.status).toBe("editing");
    expect(store.getState().editing?.error).toEqual({
      phase: "validation",
      cause: validationError,
    });
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it("does not let stale async validation affect a changed draft", async () => {
    const validation = createDeferred<EditValidationResult>();
    const commitEdit = vi.fn<EditCommitHandler<Person, number, string>>(() => {});
    const store = createTestStore({
      validateEdit: () => validation.promise,
      commitEdit,
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const commitPromise = store.commitEdit(session.id);

    expect(store.getState().editing?.status).toBe("validating");

    const draftResult = store.updateDraft(session.id, "Ada Byron");

    expect(draftResult.status).toBe("updated");
    expect(store.getState().editing?.status).toBe("editing");
    expect(store.getState().editing?.draftValue).toBe("Ada Byron");

    validation.resolve({ valid: true });

    const result = await commitPromise;

    expect(result).toEqual({
      status: "superseded",
      sessionId: session.id,
      cell: cellA,
    });
    expect(store.getState().editing?.draftValue).toBe("Ada Byron");
    expect(store.getState().editing?.status).toBe("editing");
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it("rejects stale async validation after cancellation", async () => {
    const validation = createDeferred<EditValidationResult>();
    const commitEdit = vi.fn<EditCommitHandler<Person, number, string>>(() => {});
    const store = createTestStore({
      validateEdit: () => validation.promise,
      commitEdit,
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const commitPromise = store.commitEdit(session.id);

    expect(store.cancelEdit(session.id).status).toBe("cancelled");

    validation.resolve({ valid: true });

    const result = await commitPromise;

    expect(result).toEqual({
      status: "invalid-session",
      sessionId: session.id,
    });
    expect(store.getState().editing).toBeNull();
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it("does not let stale validation affect a newer session", async () => {
    const validation = createDeferred<EditValidationResult>();
    const store = createTestStore({
      validateEdit: () => validation.promise,
    });
    const first = startEditing(store, cellA);

    store.updateDraft(first.id, "Ada Lovelace");

    const firstCommit = store.commitEdit(first.id);

    expect(store.cancelEdit(first.id).status).toBe("cancelled");

    const second = startEditing(store, cellB);

    store.updateDraft(second.id, "Grace Hopper");
    validation.resolve({ valid: true });

    expect(await firstCommit).toEqual({
      status: "invalid-session",
      sessionId: first.id,
    });
    expect(store.getState().editing?.id).toBe(second.id);
    expect(store.getState().editing?.draftValue).toBe("Grace Hopper");
  });

  it("reports a commit in progress while validation is pending", async () => {
    const validation = createDeferred<EditValidationResult>();
    const store = createTestStore({
      validateEdit: () => validation.promise,
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const first = store.commitEdit(session.id);
    const second = await store.commitEdit(session.id);

    expect(second).toEqual({
      status: "commit-in-progress",
      sessionId: session.id,
      cell: cellA,
      sessionStatus: "validating",
    });

    validation.resolve({ valid: true });

    expect((await first).status).toBe("committed");
  });

  it("reports a commit in progress while commit orchestration is pending", async () => {
    const commit = createDeferred<void>();
    const store = createTestStore({
      commitEdit: () => commit.promise,
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const first = store.commitEdit(session.id);

    expect(store.getState().editing?.status).toBe("committing");
    expect(store.updateDraft(session.id, "Other").status).toBe("commit-in-progress");
    expect(store.cancelEdit(session.id).status).toBe("commit-in-progress");
    expect(await store.commitEdit(session.id)).toEqual({
      status: "commit-in-progress",
      sessionId: session.id,
      cell: cellA,
      sessionStatus: "committing",
    });

    commit.resolve(undefined);

    expect(committedResult(await first).change.value).toBe("Ada Lovelace");
    expect(store.getState().editing).toBeNull();
  });

  it("preserves the draft after commit orchestration fails and allows retry", async () => {
    const commitError = new Error("persist failed");
    let attempts = 0;
    const commitEdit = vi.fn<EditCommitHandler<Person, number, string>>(() => {
      attempts += 1;
      if (attempts === 1) {
        throw commitError;
      }
    });
    const store = createTestStore({ commitEdit });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const failed = await store.commitEdit(session.id);

    expect(failed).toEqual({
      status: "commit-failed",
      sessionId: session.id,
      cell: cellA,
      error: commitError,
    });
    expect(store.getState().editing?.status).toBe("editing");
    expect(store.getState().editing?.draftValue).toBe("Ada Lovelace");
    expect(store.getState().editing?.error).toEqual({
      phase: "commit",
      cause: commitError,
    });

    const retried = committedResult(await store.commitEdit(session.id));

    expect(retried.change.value).toBe("Ada Lovelace");
    expect(commitEdit).toHaveBeenCalledTimes(2);
  });

  it("treats a thrown validator as a validation failure", async () => {
    const validationError = new Error("validator exploded");
    const store = createTestStore({
      validateEdit: () => {
        throw validationError;
      },
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const result = await store.commitEdit(session.id);

    expect(result.status).toBe("validation-failed");
    if (result.status === "validation-failed") {
      expect(result.error).toBe(validationError);
    }
    expect(store.getState().editing?.error).toEqual({
      phase: "validation",
      cause: validationError,
    });
  });

  it("treats a rejected asynchronous validator as a validation failure", async () => {
    const validationError = new Error("validation unavailable");
    const store = createTestStore({
      validateEdit: () => Promise.reject(validationError),
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const result = await store.commitEdit(session.id);

    expect(result.status).toBe("validation-failed");
    if (result.status === "validation-failed") {
      expect(result.error).toBe(validationError);
    }
    expect(store.getState().editing?.status).toBe("editing");
  });

  it("passes a frozen context to validation and commit orchestration in order", async () => {
    const order: string[] = [];
    const contexts: EditContext<Person, number, string>[] = [];
    const commitContexts: EditContext<Person, number, string>[] = [];
    const store = createTestStore({
      validateEdit: (context) => {
        order.push("validate");
        contexts.push(context);
        return { valid: true };
      },
      commitEdit: (context) => {
        order.push("commit");
        commitContexts.push(context);
      },
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");
    await store.commitEdit(session.id);

    expect(order).toEqual(["validate", "commit"]);
    expect(contexts).toHaveLength(1);
    expect(commitContexts).toHaveLength(1);
    expect(contexts[0]).toBe(commitContexts[0]);
    expect(contexts[0]).toMatchObject({
      sessionId: session.id,
      cell: cellA,
      row: rows[0],
      column: columns[0],
      previousValue: "Ada",
      value: "Ada Lovelace",
    });
    expect(contexts[0]?.signal.aborted).toBe(false);
    expect(Object.isFrozen(contexts[0])).toBe(true);
  });

  it("reports an expired session after success or cancellation", async () => {
    const store = createTestStore();
    const first = startEditing(store);

    store.updateDraft(first.id, "Ada Lovelace");
    await store.commitEdit(first.id);

    expect(await store.commitEdit(first.id)).toEqual({
      status: "invalid-session",
      sessionId: first.id,
    });

    const second = startEditing(store);

    store.cancelEdit(second.id);

    expect(await store.commitEdit(second.id)).toEqual({
      status: "invalid-session",
      sessionId: second.id,
    });
  });

  it("returns a new session ID after a successful commit", async () => {
    const store = createTestStore();
    const first = startEditing(store);

    store.updateDraft(first.id, "Ada Lovelace");
    await store.commitEdit(first.id);

    const second = startEditing(store, cellB);

    expect(second.id).not.toBe(first.id);
    expect(second.id).toBe("edit-2");
  });
});

describe("cancel lifecycle", () => {
  it("discards the draft and leaves application data unchanged", () => {
    const store = createTestStore();
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const result = store.cancelEdit(session.id);

    expect(result).toEqual({
      status: "cancelled",
      sessionId: session.id,
      cell: cellA,
    });
    expect(store.getState().editing).toBeNull();
    expect(store.getState().activeCell).toEqual(cellA);
    expect(store.getState().selectedCell).toEqual(cellA);
    expect(rows[0]?.name).toBe("Ada");
    expect(store.updateDraft(session.id, "Later").status).toBe("invalid-session");
  });

  it("makes repeated cancellation predictable", () => {
    const store = createTestStore();
    const session = startEditing(store);

    expect(store.cancelEdit(session.id).status).toBe("cancelled");
    expect(store.cancelEdit(session.id)).toEqual({
      status: "invalid-session",
      sessionId: session.id,
    });
  });

  it("rejects cancellation while commit orchestration is pending", async () => {
    const commit = createDeferred<void>();
    const store = createTestStore({
      commitEdit: () => commit.promise,
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const commitPromise = store.commitEdit(session.id);

    expect(store.cancelEdit(session.id)).toEqual({
      status: "commit-in-progress",
      sessionId: session.id,
      cell: cellA,
    });

    commit.resolve(undefined);
    await commitPromise;
  });
});

describe("editing subscriptions", () => {
  it("notifies the editing cell but not unrelated cells", async () => {
    const store = createTestStore();
    const editingCellListener = vi.fn();
    const unrelatedCellListener = vi.fn();

    store.subscribeCell(cellA, editingCellListener);
    store.subscribeCell(cellB, unrelatedCellListener);

    const session = startEditing(store);

    expect(editingCellListener).toHaveBeenCalledTimes(1);
    expect(unrelatedCellListener).not.toHaveBeenCalled();

    editingCellListener.mockClear();
    store.updateDraft(session.id, "Ada Lovelace");

    expect(editingCellListener).toHaveBeenCalledTimes(1);
    expect(unrelatedCellListener).not.toHaveBeenCalled();

    editingCellListener.mockClear();
    store.updateDraft(session.id, "Ada Lovelace");

    expect(editingCellListener).not.toHaveBeenCalled();

    await store.commitEdit(session.id);

    expect(editingCellListener).toHaveBeenCalled();
    expect(unrelatedCellListener).not.toHaveBeenCalled();
  });

  it("notifies state subscribers across editing status changes", async () => {
    const store = createTestStore();
    const statuses: string[] = [];

    store.subscribe((state) => {
      statuses.push(state.editing?.status ?? "none");
    });

    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");
    await store.commitEdit(session.id);

    expect(statuses).toEqual(["editing", "editing", "committing", "none"]);
  });

  it("keeps selection snapshots stable during editing-only updates", async () => {
    const store = createTestStore();
    const session = startEditing(store);
    const selection = store.getSelectionState();

    store.updateDraft(session.id, "Ada Lovelace");

    expect(store.getSelectionState()).toBe(selection);

    await store.commitEdit(session.id);

    expect(store.getSelectionState()).toBe(selection);
  });

  it("stops editing notifications after unsubscribe", () => {
    const store = createTestStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribeCell(cellA, listener);

    unsubscribe();

    startEditing(store);

    expect(listener).not.toHaveBeenCalled();
  });

  it("rejects editing commands dispatched during a notification", () => {
    const store = createTestStore();
    const errors: Error[] = [];

    store.subscribe(() => {
      try {
        store.beginEdit(cellA);
      } catch (error) {
        errors.push(error instanceof Error ? error : new Error(String(error)));
      }
    });

    store.setActiveCell(cellA);

    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toMatch(/during store notification/);
    expect(store.getState().editing).toBeNull();
  });

  it("disposes an active session and ignores its pending validation result", async () => {
    const validation = createDeferred<EditValidationResult>();
    const commitEdit = vi.fn<EditCommitHandler<Person, number, string>>(() => {});
    const store = createTestStore({
      validateEdit: () => validation.promise,
      commitEdit,
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const commitPromise = store.commitEdit(session.id);

    store.dispose();

    expect(store.getState().editing).toBeNull();

    validation.resolve({ valid: true });

    expect(await commitPromise).toEqual({
      status: "invalid-session",
      sessionId: session.id,
    });
    expect(commitEdit).not.toHaveBeenCalled();
  });

  it("ignores a pending commit orchestration result after disposal", async () => {
    const commit = createDeferred<void>();
    const store = createTestStore({
      commitEdit: () => commit.promise,
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "Ada Lovelace");

    const commitPromise = store.commitEdit(session.id);

    store.dispose();
    commit.resolve(undefined);

    expect(await commitPromise).toEqual({
      status: "invalid-session",
      sessionId: session.id,
    });
    expect(store.getState().editing).toBeNull();
  });
});

describe("begin edit draft seeding", () => {
  const seedColumns: readonly GridColumn<{ id: number; v: unknown }, string>[] = [
    { id: "v", getValue: (row) => row.v },
  ];

  it.each([null, undefined, "", 0])("seeds %j when passed explicitly", (seed) => {
    const store = createGridStore({
      rows: [{ id: 1, v: "initial" }],
      columns: seedColumns,
      getRowId: (row) => row.id,
    });
    const started = store.beginEdit(createCellAddress(1, "v"), { initialDraftValue: seed });

    if (started.status !== "started") {
      throw new Error("expected started");
    }

    expect(started.session.draftValue).toBe(seed);
    expect(started.session.initialValue).toBe("initial");
  });

  it("falls back to the cell value without the option", () => {
    const store = createGridStore({
      rows: [{ id: 1, v: "initial" }],
      columns: seedColumns,
      getRowId: (row) => row.id,
    });
    const started = store.beginEdit(createCellAddress(1, "v"));

    expect(started.status === "started" && started.session.draftValue).toBe("initial");
  });
});

describe("falsy rows", () => {
  it("copies, cuts and pastes when the row value is 0", async () => {
    const rows = [0, 1];
    const store = createGridStore<number, number, "n">({
      rows,
      columns: [{ id: "n", getValue: (row) => row }],
      getRowId: (row) => row,
      commitCellChanges: () => {},
    });

    store.selectCell(createCellAddress(0, "n"));

    expect(store.copySelection().status).toBe("copied");
    expect(store.createCutPlan().status).toBe("ready");
    expect(store.planPaste({ rows: [[{ kind: "value", value: 5 }]] }).status).toBe("ready");
  });
});

describe("abort signals", () => {
  function gate() {
    let release!: () => void;
    const promise = new Promise<void>((resolve) => {
      release = resolve;
    });

    return { promise, release };
  }

  it("aborts validation when the draft is superseded", async () => {
    const wait = gate();
    const signals: EditContext<Person, number, string>["signal"][] = [];
    const store = createTestStore({
      validateEdit: async (context) => {
        signals.push(context.signal);
        await wait.promise;

        return { valid: true };
      },
    });
    const session = startEditing(store);

    store.updateDraft(session.id, "First");
    const committing = store.commitEdit(session.id);

    expect(signals[0]?.aborted).toBe(false);
    store.updateDraft(session.id, "Second");
    expect(signals[0]?.aborted).toBe(true);

    wait.release();
    await expect(committing).resolves.toMatchObject({ status: "superseded" });
  });

  it("aborts validation on cancel and on dispose, and leaves a finished commit alone", async () => {
    const wait = gate();
    const signals: EditContext<Person, number, string>["signal"][] = [];
    const store = createTestStore({
      validateEdit: async (context) => {
        signals.push(context.signal);
        await wait.promise;

        return { valid: true };
      },
    });
    const first = startEditing(store);

    store.updateDraft(first.id, "A");
    const pending = store.commitEdit(first.id);

    store.cancelEdit(first.id);
    expect(signals[0]?.aborted).toBe(true);
    wait.release();
    await pending;

    const second = createTestStore({
      validateEdit: async (context) => {
        signals.push(context.signal);
        await new Promise<void>(() => {});

        return { valid: true };
      },
    });
    const session = startEditing(second);

    second.updateDraft(session.id, "B");
    void second.commitEdit(session.id);
    second.dispose();
    expect(signals[1]?.aborted).toBe(true);

    const done = createTestStore();
    const finished = startEditing(done);

    done.updateDraft(finished.id, "C");
    await done.commitEdit(finished.id);
  });
});
