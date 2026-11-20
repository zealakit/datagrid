import { describe, expect, it, vi } from "vitest";
import {
  CLIPBOARD_APPLIED_PLAN_LIMIT,
  parseClipboardText,
  serializeClipboardData,
} from "../src/clipboard/index.js";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import type {
  CellChange,
  CellChangeValidationResult,
  ClipboardCell,
  ClipboardData,
  GridColumn,
  GridStore,
} from "../src/index.js";

type Person = {
  id: number;
  name: string;
  score: number;
  role: string;
};

const cellA = createCellAddress(1, "name");
const cellB = createCellAddress(1, "role");
const cellC = createCellAddress(2, "name");
const cellD = createCellAddress(2, "role");

const value = (cellValue: unknown): ClipboardCell => ({
  kind: "value",
  value: cellValue,
});
const empty = (): ClipboardCell => ({ kind: "empty" });

const columns: readonly GridColumn<Person, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "score", getValue: (row) => row.score },
  { id: "role", getValue: (row) => row.role },
];

function createRows(): Person[] {
  return [
    { id: 1, name: "Ada", score: 10, role: "Engineer" },
    { id: 2, name: "Grace", score: 20, role: "Admiral" },
  ];
}

function applyChanges(changes: readonly CellChange<Person, number, string>[]): void {
  for (const change of changes) {
    const next = change.value === null ? "" : String(change.value);

    if (change.cell.columnId === "name") {
      change.row.name = next;
    } else if (change.cell.columnId === "role") {
      change.row.role = next;
    } else {
      change.row.score = Number(next);
    }
  }
}

function createTestStore(
  options: {
    readonly validate?: (
      change: CellChange<Person, number, string>,
    ) => CellChangeValidationResult | Promise<CellChangeValidationResult>;
    readonly commit?: (
      changes: readonly CellChange<Person, number, string>[],
    ) => void | Promise<void>;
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
    ...(options.validate ? { validateCellChange: options.validate } : {}),
  });

  return { store, rows, commit };
}

function createUnconfiguredStore(): GridStore<Person, number, string> {
  return createGridStore<Person, number, string>({
    rows: createRows(),
    columns,
    getRowId: (row) => row.id,
  });
}

function data(rows: readonly (readonly ClipboardCell[])[]): ClipboardData {
  return { rows };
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

describe("clipboard TSV serialization", () => {
  it("round-trips single cells, rectangles, empty cells, and empty strings", () => {
    const source = data([
      [value("Ada"), empty()],
      [empty(), value("")],
    ]);
    const text = serializeClipboardData(source);
    const parsed = parseClipboardText(text);

    expect(text).toBe('Ada\t\n\t""');
    expect(parsed).toEqual({ status: "ok", data: source });
  });

  it("preserves trailing empty cells and normalizes ragged rows", () => {
    const parsed = parseClipboardText("a\tb\t\nc");

    expect(parsed.status).toBe("ok");

    if (parsed.status !== "ok") {
      return;
    }

    expect(parsed.data.rows).toEqual([
      [value("a"), value("b"), empty()],
      [value("c"), empty(), empty()],
    ]);
  });

  it("quotes tabs, newlines, quotes, and special characters", () => {
    const source = data([
      [value("Ada\tLovelace"), value("line 1\nline 2")],
      [value('quote " and ""'), value("Nguyễn Thị Ánh")],
    ]);

    const parsed = parseClipboardText(serializeClipboardData(source));

    expect(parsed).toEqual({ status: "ok", data: source });
  });

  it("handles a trailing newline and CRLF without creating extra rows", () => {
    expect(parseClipboardText("a\tb\n")).toEqual({
      status: "ok",
      data: data([[value("a"), value("b")]]),
    });
    expect(parseClipboardText("a\r\nb\r\n")).toEqual({
      status: "ok",
      data: data([[value("a")], [value("b")]]),
    });
    expect(parseClipboardText("")).toEqual({
      status: "ok",
      data: data([]),
    });
  });

  it("keeps quoted empty fields and trailing tabs in the correct rows", () => {
    expect(parseClipboardText('a\n""')).toEqual({
      status: "ok",
      data: data([[value("a")], [value("")]]),
    });
    expect(parseClipboardText("a\t")).toEqual({
      status: "ok",
      data: data([[value("a"), empty()]]),
    });
    expect(parseClipboardText("a\n\n")).toEqual({
      status: "ok",
      data: data([[value("a")], [empty()]]),
    });
  });

  it("rejects malformed quoted payloads predictably", () => {
    expect(parseClipboardText('"unclosed')).toMatchObject({
      status: "invalid",
    });
    expect(parseClipboardText('a"b')).toMatchObject({
      status: "invalid",
    });
    expect(parseClipboardText('"a"b')).toMatchObject({
      status: "invalid",
    });
  });
});

describe("clipboard copy", () => {
  it("copies a single selected cell and serializes it", () => {
    const { store } = createTestStore();
    store.selectCell(cellA);

    const result = store.copySelection();

    expect(result.status).toBe("copied");

    if (result.status !== "copied") {
      return;
    }

    expect(result.data).toEqual(data([[value("Ada")]]));
    expect(result.text).toBe("Ada");
  });

  it("copies a rectangular range in navigation order with empty cells", () => {
    const { store, rows } = createTestStore();
    rows[0]!.name = undefined as unknown as string;
    store.setRange(cellA, cellD);

    const result = store.copySelection();

    expect(result.status).toBe("copied");

    if (result.status !== "copied") {
      return;
    }

    expect(result.data.rows).toEqual([
      [empty(), value(10), value("Engineer")],
      [value("Grace"), value(20), value("Admiral")],
    ]);
    expect(result.text).toBe("\t10\tEngineer\nGrace\t20\tAdmiral");
  });

  it("returns no-selection when there is no active/selected cell", () => {
    const { store } = createTestStore();

    expect(store.copySelection()).toEqual({ status: "no-selection" });
  });

  it("does not require a batch commit contract for copying", () => {
    const store = createUnconfiguredStore();
    store.selectCell(cellA);

    expect(store.copySelection().status).toBe("copied");
  });
});

describe("clipboard cut", () => {
  it("captures data before clearing and applies one batch", async () => {
    const { store, rows, commit } = createTestStore();
    store.setRange(cellA, cellB);

    const planned = store.createCutPlan();

    expect(planned.status).toBe("ready");

    if (planned.status !== "ready") {
      return;
    }

    expect(planned.plan.text).toBe("Ada\t10\tEngineer");
    expect(rows[0]).toMatchObject({ name: "Ada", role: "Engineer", score: 10 });

    const result = await store.applyCut(planned.plan);

    expect(result.status).toBe("cut");
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0]?.[0]).toHaveLength(3);
    expect(rows[0]).toMatchObject({ name: "", role: "", score: 0 });
  });

  it("does not clear data when the application rejects the cut", async () => {
    const { store, rows, commit } = createTestStore({
      commit: () => {
        throw new Error("reject");
      },
    });
    store.setRange(cellA, cellB);
    const planned = store.createCutPlan();

    if (planned.status !== "ready") {
      throw new Error("expected cut plan");
    }

    const before = rows.map((row) => ({ ...row }));
    const result = await store.applyCut(planned.plan);

    expect(result).toMatchObject({ status: "commit-failed" });
    expect(rows).toEqual(before);
    expect(planned.plan.text).toBe("Ada\t10\tEngineer");
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("allows retrying a plan after a failed commit and rejects replay after success", async () => {
    let attempts = 0;
    const { store, rows } = createTestStore({
      commit: (changes) => {
        attempts += 1;

        if (attempts === 1) {
          throw new Error("offline");
        }

        applyChanges(changes);
      },
    });
    store.setRange(cellA, cellB);
    const planned = store.createCutPlan();

    if (planned.status !== "ready") {
      throw new Error("expected cut plan");
    }

    await expect(store.applyCut(planned.plan)).resolves.toMatchObject({ status: "commit-failed" });
    expect(rows[0]).toMatchObject({ name: "Ada", role: "Engineer" });
    await expect(store.applyCut(planned.plan)).resolves.toMatchObject({ status: "cut" });
    expect(rows[0]).toMatchObject({ name: "", role: "" });
    await expect(store.applyCut(planned.plan)).resolves.toEqual({ status: "duplicate" });
  });

  it("allows retrying a paste plan after a failed commit", async () => {
    let attempts = 0;
    const { store, rows } = createTestStore({
      commit: (changes) => {
        attempts += 1;

        if (attempts === 1) {
          throw new Error("offline");
        }

        applyChanges(changes);
      },
    });
    store.selectCell(cellA);
    const planned = store.planPaste(data([[value("Retry")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    await expect(store.applyPaste(planned.plan)).resolves.toMatchObject({
      status: "commit-failed",
    });
    await expect(store.applyPaste(planned.plan)).resolves.toMatchObject({ status: "pasted" });
    expect(rows[0]?.name).toBe("Retry");
    await expect(store.applyPaste(planned.plan)).resolves.toEqual({ status: "duplicate" });
  });

  it("prevents duplicate and concurrent cut execution", async () => {
    const gate = deferred<void>();
    const { store } = createTestStore({
      commit: () => gate.promise,
    });
    store.selectCell(cellA);
    const planned = store.createCutPlan();

    if (planned.status !== "ready") {
      throw new Error("expected cut plan");
    }

    const first = store.applyCut(planned.plan);
    const second = store.applyCut(planned.plan);

    await expect(second).resolves.toEqual({ status: "in-progress" });

    gate.resolve();
    await expect(first).resolves.toMatchObject({ status: "cut" });
    await expect(store.applyCut(planned.plan)).resolves.toEqual({
      status: "duplicate",
    });
  });

  it("rejects cut while editing or without a batch commit contract", () => {
    const configured = createTestStore();
    configured.store.selectCell(cellA);
    configured.store.beginEdit(cellA);

    expect(configured.store.createCutPlan()).toEqual({
      status: "editing-active",
    });

    const unconfigured = createUnconfiguredStore();
    unconfigured.selectCell(cellA);

    expect(unconfigured.createCutPlan()).toEqual({
      status: "not-configured",
    });
  });
});

describe("paste validation strategies", () => {
  function storeWith(options: Record<string, unknown>) {
    const rows = createRows();

    return {
      rows,
      store: createGridStore<Person, number, string>({
        rows,
        columns,
        getRowId: (row) => row.id,
        commitCellChanges: (changes) => applyChanges(changes),
        ...options,
      }),
    };
  }

  const grid = {
    rows: [
      [value("a"), value("b")],
      [value("c"), value("d")],
    ],
  };

  it("lets a batch validator win over the per-cell validator", async () => {
    const perCell = vi.fn(() => ({ valid: true as const }));
    const batch = vi.fn((changes: readonly CellChange<Person, number, string>[]) => [
      { cell: changes[1]?.cell as never, error: "bad" },
    ]);
    const { store, rows } = storeWith({ validateCellChange: perCell, validateCellChanges: batch });

    store.selectCell(cellA);
    const planned = store.planPaste(data(grid.rows));

    if (planned.status !== "ready") {
      throw new Error("plan");
    }

    const result = await store.applyPaste(planned.plan);

    expect(result.status).toBe("validation-failed");
    expect(batch).toHaveBeenCalledTimes(1);
    expect(perCell).not.toHaveBeenCalled();
    expect(rows[0]?.name).toBe("Ada");
  });

  it("reports a throwing batch validator against the first change", async () => {
    const { store } = storeWith({
      validateCellChanges: () => {
        throw new Error("boom");
      },
    });

    store.selectCell(cellA);
    const planned = store.planPaste(data(grid.rows));

    if (planned.status !== "ready") {
      throw new Error("plan");
    }

    const result = await store.applyPaste(planned.plan);

    expect(result.status === "validation-failed" && result.errors).toHaveLength(1);
  });

  it("falls back to the default concurrency for invalid values", async () => {
    const { store } = storeWith({
      pasteValidationConcurrency: 0,
      validateCellChange: () => ({ valid: true as const }),
    });

    store.selectCell(cellA);
    const planned = store.planPaste(data(grid.rows));

    if (planned.status !== "ready") {
      throw new Error("plan");
    }

    await expect(store.applyPaste(planned.plan)).resolves.toMatchObject({ status: "pasted" });
  });

  it("runs per-cell validators concurrently up to the limit and keeps input order", async () => {
    let running = 0;
    let peak = 0;
    const { store } = storeWith({
      pasteValidationConcurrency: 2,
      validateCellChange: async (change: CellChange<Person, number, string>) => {
        running += 1;
        peak = Math.max(peak, running);
        await Promise.resolve();
        await Promise.resolve();
        running -= 1;

        return {
          valid: false as const,
          error: `${String(change.cell.rowId)}-${String(change.cell.columnId)}`,
        };
      },
    });

    store.selectCell(cellA);
    const planned = store.planPaste(data(grid.rows));

    if (planned.status !== "ready") {
      throw new Error("plan");
    }

    const result = await store.applyPaste(planned.plan);

    expect(peak).toBe(2);
    expect(result.status === "validation-failed" && result.errors.map((e) => e.error)).toEqual([
      "1-name",
      "1-score",
      "2-name",
      "2-score",
    ]);
  });

  it("stops starting validations and reports stale when data changes mid-validation", async () => {
    const gate = deferred<void>();
    const started: number[] = [];
    const ref: { store?: GridStore<Person, number, string> } = {};
    const { store, rows } = storeWith({
      pasteValidationConcurrency: 1,
      validateCellChange: async (change: CellChange<Person, number, string>) => {
        started.push(change.cell.rowId as number);
        await gate.promise;

        return { valid: true as const };
      },
    });

    ref.store = store;
    store.selectCell(cellA);
    const planned = store.planPaste(data(grid.rows));

    if (planned.status !== "ready") {
      throw new Error("plan");
    }

    const applying = store.applyPaste(planned.plan);

    store.updateView({ rows: [{ ...(rows[0] as Person), name: "Changed" }, rows[1] as Person] });
    gate.resolve();

    await expect(applying).resolves.toEqual({ status: "stale" });
    expect(started.length).toBe(1);
  });
});

describe("bounded clipboard work", () => {
  it("rejects an oversized paste before iterating", () => {
    const { store } = createTestStore();

    store.selectCell(cellA);

    const tall = { rows: Array.from({ length: 6 }, () => [value("a"), value("b")]) };

    expect(store.planPaste(tall, undefined, { maxCells: 11 })).toEqual({
      status: "too-large",
      cells: 12,
    });
    expect(store.planPaste(tall, undefined, { maxCells: 12 }).status).not.toBe("too-large");
  });

  it("limits cut planning like copy", () => {
    const { store } = createTestStore();

    store.setRange(cellA, cellD);

    expect(store.createCutPlan({ maxCells: 5 })).toEqual({ status: "too-large", cells: 6 });
    expect(store.createCutPlan({ maxCells: 6 }).status).toBe("ready");
  });

  it("refuses a 1M-cell copy, cut and paste quickly", () => {
    const columnCount = 10;
    const bigRows = Array.from({ length: 100_000 }, (_, id) => ({ id: id + 1 }));
    const store = createGridStore<{ id: number }, number, string>({
      rows: bigRows,
      columns: Array.from({ length: columnCount }, (_, i) => ({
        id: `c${i}`,
        getValue: () => "x",
      })),
      getRowId: (r) => r.id,
      commitCellChanges: () => {},
    });

    store.selectCell(createCellAddress(1, "c0"));
    store.selectAll();

    const payload = {
      rows: Array.from({ length: 100_000 }, () =>
        Array.from({ length: columnCount }, () => value("p")),
      ),
    };
    const start = Date.now();

    expect(store.copySelection().status).toBe("too-large");
    expect(store.createCutPlan().status).toBe("too-large");
    expect(store.planPaste(payload).status).toBe("too-large");
    expect(Date.now() - start).toBeLessThan(50);
  });

  it("aborts paste validation when data changes or the grid is disposed", async () => {
    const gate = deferred<void>();
    const signals: { aborted: boolean }[] = [];
    const { store, rows } = createTestStore({
      validate: async (change) => {
        void change;

        await gate.promise;

        return { valid: true };
      },
    });

    // Capture the signal through a store configured with a signal-aware validator.
    const withSignal = createGridStore<Person, number, string>({
      rows: createRows(),
      columns,
      getRowId: (row) => row.id,
      commitCellChanges: (changes) => applyChanges(changes),
      validateCellChange: async (_change, context) => {
        signals.push(context.signal);
        await gate.promise;

        return { valid: true };
      },
    });

    withSignal.selectCell(cellA);
    const planned = withSignal.planPaste(data([[value("x")]]));

    if (planned.status !== "ready") {
      throw new Error("plan");
    }

    const applying = withSignal.applyPaste(planned.plan);

    expect(signals[0]?.aborted).toBe(false);
    withSignal.updateView({
      rows: [{ ...(rows[0] as Person), name: "Changed" }, rows[1] as Person],
    });
    expect(signals[0]?.aborted).toBe(true);
    gate.resolve();
    await expect(applying).resolves.toEqual({ status: "stale" });
    void store;

    const second = createGridStore<Person, number, string>({
      rows: createRows(),
      columns,
      getRowId: (row) => row.id,
      commitCellChanges: (changes) => applyChanges(changes),
      validateCellChange: async (_change, context) => {
        signals.push(context.signal);
        await new Promise<void>(() => {});

        return { valid: true };
      },
    });

    second.selectCell(cellA);
    const plan2 = second.planPaste(data([[value("y")]]));

    if (plan2.status !== "ready") {
      throw new Error("plan");
    }

    void second.applyPaste(plan2.plan);
    second.dispose();
    expect(signals[1]?.aborted).toBe(true);
  });

  it("gives commit handlers a signal that aborts only on dispose", async () => {
    const seen: { aborted: boolean }[] = [];
    const store = createGridStore<Person, number, string>({
      rows: createRows(),
      columns,
      getRowId: (row) => row.id,
      commitCellChanges: (changes, context) => {
        seen.push(context.signal);
        applyChanges(changes);
      },
    });

    store.selectCell(cellA);
    const planned = store.planPaste(data([[value("x")]]));

    if (planned.status !== "ready") {
      throw new Error("plan");
    }

    await store.applyPaste(planned.plan);
    expect(seen[0]?.aborted).toBe(false);
  });
});

describe("clipboard copy limits", () => {
  it("refuses selections above maxCells and reports their size", () => {
    const { store } = createTestStore();

    store.setRange(cellA, cellD);

    const cells = store.getRange() ? 6 : 0;

    expect(store.copySelection({ maxCells: cells - 1 })).toEqual({ status: "too-large", cells });
    expect(store.copySelection({ maxCells: cells }).status).toBe("copied");
    expect(store.copySelection().status).toBe("copied");
  });
});

describe("clipboard paste", () => {
  it("pastes a single value into the active cell", async () => {
    const { store, rows } = createTestStore();
    store.selectCell(cellA);
    const planned = store.planPaste(data([[value("Ada Lovelace")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    const result = await store.applyPaste(planned.plan);

    expect(result).toMatchObject({ status: "pasted" });
    expect(rows[0]?.name).toBe("Ada Lovelace");
  });

  it("rejects overflow by default and clips it on request", async () => {
    const { store, rows } = createTestStore();
    store.selectCell(cellC);
    const tall = data([[value("a")], [value("b")], [value("c")]]);

    expect(store.planPaste(tall)).toEqual({ status: "invalid-target" });

    const planned = store.planPaste(tall, undefined, { overflow: "clip" });

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    expect(planned.plan.clipped).toEqual({ rows: 2, columns: 0 });
    await store.applyPaste(planned.plan);
    expect(rows[1]?.name).toBe("a");
  });

  it("reports no clipping when the data fits", () => {
    const { store } = createTestStore();
    store.selectCell(cellA);
    const planned = store.planPaste(data([[value("x")]]));

    expect(planned.status === "ready" && planned.plan.clipped).toBeNull();
  });

  it("pastes a rectangle and preserves empty cells as null proposals", async () => {
    const { store, rows } = createTestStore();
    store.selectCell(cellC);

    const planned = store.planPaste(data([[value("Grace Hopper"), empty()]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    const result = await store.applyPaste(planned.plan);

    expect(result).toMatchObject({ status: "pasted" });
    expect(rows[1]).toMatchObject({
      name: "Grace Hopper",
      role: "Admiral",
      score: 0,
    });
    expect(planned.plan.changes.map((change) => change.cell)).toEqual([
      cellC,
      createCellAddress(2, "score"),
    ]);
    expect(planned.plan.changes[1]?.value).toBeNull();
  });

  it("parses TSV text for external paste", async () => {
    const { store, rows } = createTestStore();
    store.selectCell(cellA);
    const parsed = parseClipboardText("Ada Lovelace\t99\nGrace Hopper\t100");

    if (parsed.status !== "ok") {
      throw new Error("expected parsed data");
    }

    const planned = store.planPaste(parsed.data);

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    await store.applyPaste(planned.plan);

    expect(rows[0]).toMatchObject({
      name: "Ada Lovelace",
      score: 99,
    });
    expect(rows[1]).toMatchObject({
      name: "Grace Hopper",
      score: 100,
    });
  });

  it("rejects targets outside the available grid without partial changes", () => {
    const { store } = createTestStore();
    store.selectCell(cellD);

    const result = store.planPaste(data([[value("x")], [value("y")]]));

    expect(result).toEqual({ status: "invalid-target" });
  });

  it("returns no-target and no-data predictably", () => {
    const { store } = createTestStore();

    expect(store.planPaste(data([[value("x")]]))).toEqual({
      status: "no-target",
    });

    store.selectCell(cellA);

    expect(store.planPaste(data([]))).toEqual({ status: "no-data" });
  });

  it("validates every proposed cell before committing", async () => {
    const validate = vi.fn(
      (change: CellChange<Person, number, string>): CellChangeValidationResult =>
        String(change.value).trim().length > 0
          ? { valid: true }
          : { valid: false, error: "required" },
    );
    const { store, rows, commit } = createTestStore({ validate });
    store.selectCell(cellA);

    const planned = store.planPaste(
      data([
        [value("Valid"), value("")],
        [value(""), value("Role")],
      ]),
    );

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    const result = await store.applyPaste(planned.plan);

    expect(result.status).toBe("validation-failed");
    expect(rows[0]).toMatchObject({ name: "Ada", role: "Engineer", score: 10 });
    expect(commit).not.toHaveBeenCalled();
    expect(validate).toHaveBeenCalledTimes(4);
  });

  it("supports asynchronous validation", async () => {
    const gate = deferred<CellChangeValidationResult>();
    const { store, rows } = createTestStore({
      validate: () => gate.promise,
    });
    store.selectCell(cellA);
    const planned = store.planPaste(data([[value("Async")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    const applying = store.applyPaste(planned.plan);

    await expect(store.applyPaste(planned.plan)).resolves.toEqual({
      status: "in-progress",
    });

    gate.resolve({ valid: true });
    await expect(applying).resolves.toMatchObject({ status: "pasted" });
    expect(rows[0]?.name).toBe("Async");
  });

  it("keeps a plan valid across selection-only changes", async () => {
    const { store, rows } = createTestStore();
    store.selectCell(cellA);
    const planned = store.planPaste(data([[value("Still valid")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    const dataVersion = store.getState().dataVersion;

    store.selectCell(cellC);

    expect(store.getState().dataVersion).toBe(dataVersion);
    await expect(store.applyPaste(planned.plan)).resolves.toMatchObject({ status: "pasted" });
    expect(rows[0]?.name).toBe("Still valid");
  });

  it("rejects plans made stale by a data change", async () => {
    const { store, rows } = createTestStore();
    store.selectCell(cellA);
    const planned = store.planPaste(data([[value("Stale")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    store.updateView({ rows: [{ ...rows[0]!, name: "Changed" }, rows[1]!] });

    await expect(store.applyPaste(planned.plan)).resolves.toEqual({
      status: "stale",
    });
    expect(store.getState().dataVersion).toBeGreaterThan(0);
  });

  it("does not commit or notify unchanged values", async () => {
    const { store, rows, commit } = createTestStore();
    store.selectCell(cellA);
    const listener = vi.fn();
    store.subscribe(listener);
    const planned = store.planPaste(data([[value("Ada")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    expect(planned.plan.changes).toEqual([]);
    await expect(store.applyPaste(planned.plan)).resolves.toEqual({
      status: "unchanged",
    });
    expect(commit).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
    expect(rows[0]?.name).toBe("Ada");
  });

  it("notifies state and only changed cells after a successful paste", async () => {
    const { store } = createTestStore();
    store.selectCell(cellA);
    const stateListener = vi.fn();
    const changedListener = vi.fn();
    const unrelatedListener = vi.fn();
    store.subscribe(stateListener);
    store.subscribeCell(cellA, changedListener);
    store.subscribeCell(cellC, unrelatedListener);
    const version = store.getState().version;
    const planned = store.planPaste(data([[value("New")]]));

    if (planned.status !== "ready") {
      throw new Error("expected paste plan");
    }

    await store.applyPaste(planned.plan);

    expect(store.getState().version).toBe(version + 1);
    expect(stateListener).toHaveBeenCalledTimes(1);
    expect(changedListener).toHaveBeenCalledTimes(1);
    expect(unrelatedListener).not.toHaveBeenCalled();
  });

  it("rejects paste while editing and without configuration", () => {
    const configured = createTestStore();
    configured.store.selectCell(cellA);
    configured.store.beginEdit(cellA);

    expect(configured.store.planPaste(data([[value("x")]]))).toEqual({
      status: "editing-active",
    });

    const unconfigured = createUnconfiguredStore();
    unconfigured.selectCell(cellA);

    expect(unconfigured.planPaste(data([[value("x")]]))).toEqual({
      status: "not-configured",
    });
  });
});

describe("clearSelectedCells", () => {
  it("clears the selected range through one batch and records one history operation", async () => {
    const { store, rows, commit } = createTestStore();
    store.setRange(cellA, cellB);
    const changedListener = vi.fn();
    const unrelatedListener = vi.fn();
    store.subscribeCell(cellA, changedListener);
    store.subscribeCell(cellC, unrelatedListener);

    const result = await store.clearSelectedCells();

    expect(result.status).toBe("cleared");
    if (result.status !== "cleared") {
      throw new Error("expected cleared");
    }

    expect(result.changes).toHaveLength(3);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(rows[0]).toMatchObject({ name: "", role: "", score: 0 });
    expect(changedListener).toHaveBeenCalledTimes(1);
    expect(unrelatedListener).not.toHaveBeenCalled();
    expect(store.getHistoryState().undoDepth).toBe(1);

    const undone = await store.undo();

    expect(undone.status).toBe("undone");
    if (undone.status === "undone") {
      expect(undone.operation.type).toBe("clear");
    }

    expect(rows[0]).toMatchObject({ name: "Ada", role: "Engineer", score: 10 });
  });

  it("is unchanged for already-empty cells and does not call the batch", async () => {
    const { store, rows, commit } = createTestStore();
    (rows[0] as unknown as { name: null }).name = null;
    store.selectCell(cellA);

    await expect(store.clearSelectedCells()).resolves.toEqual({
      status: "unchanged",
    });
    expect(commit).not.toHaveBeenCalled();
    expect(store.getHistoryState().undoDepth).toBe(0);
  });

  it("rejects clearing without a target, while editing, or without a batch callback", async () => {
    const configured = createTestStore();

    await expect(configured.store.clearSelectedCells()).resolves.toEqual({
      status: "no-selection",
    });

    configured.store.selectCell(cellA);
    configured.store.beginEdit(cellA);

    await expect(configured.store.clearSelectedCells()).resolves.toEqual({
      status: "editing-active",
    });

    const unconfigured = createUnconfiguredStore();
    unconfigured.selectCell(cellA);

    await expect(unconfigured.clearSelectedCells()).resolves.toEqual({
      status: "not-configured",
    });
  });

  it("preserves data when the application rejects the clear", async () => {
    const { store, rows } = createTestStore({
      commit: () => {
        throw new Error("reject");
      },
    });
    store.selectCell(cellA);

    const result = await store.clearSelectedCells();

    expect(result).toMatchObject({ status: "commit-failed" });
    expect(rows[0]?.name).toBe("Ada");
    expect(store.getHistoryState().undoDepth).toBe(0);
  });
});

describe("clipboard plan retention", () => {
  it("keeps recent duplicate protection while bounding the applied-plan cache", async () => {
    const { store } = createTestStore();
    store.selectCell(cellA);

    const first = store.planPaste(data([[value("first")]]));

    if (first.status !== "ready") {
      throw new Error("expected first paste plan");
    }

    await expect(store.applyPaste(first.plan)).resolves.toMatchObject({ status: "pasted" });
    await expect(store.applyPaste(first.plan)).resolves.toEqual({ status: "duplicate" });

    for (let index = 0; index <= CLIPBOARD_APPLIED_PLAN_LIMIT; index += 1) {
      const planned = store.planPaste(data([[value(`value-${index}`)]]));

      if (planned.status !== "ready") {
        throw new Error("expected paste plan");
      }

      await store.applyPaste(planned.plan);
    }

    await expect(store.applyPaste(first.plan)).resolves.toEqual({ status: "stale" });
  });
});

describe("lenient parsing", () => {
  const rowsOf = (text: string) => {
    const result = parseClipboardText(text, { mode: "lenient" });

    if (result.status !== "ok") {
      throw new Error(result.status);
    }

    return result.data.rows.map((row) =>
      row.map((cell) => (cell.kind === "empty" ? null : cell.value)),
    );
  };

  it("keeps stray quotes in unquoted fields as literals", () => {
    expect(rowsOf('5" pipe\tsay "hi"')).toEqual([['5" pipe', 'say "hi"']]);
  });

  it("keeps text after a closing quote", () => {
    expect(rowsOf('"ab"cd\tx')).toEqual([["abcd", "x"]]);
  });

  it("accepts an unclosed quote as field text", () => {
    expect(rowsOf('"open\tstill')).toEqual([["open\tstill"]]);
  });

  it("stays strict by default", () => {
    expect(parseClipboardText('5" pipe').status).toBe("invalid");
    expect(parseClipboardText('"ab"cd').status).toBe("invalid");
  });
});
