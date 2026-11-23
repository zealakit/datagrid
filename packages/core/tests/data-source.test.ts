import { describe, expect, it, vi } from "vitest";
import { createDataSourceController, createPendingWrites } from "../src/data-source/index.js";
import type {
  DataSource,
  DataSourceModel,
  DataSourceRequest,
  DataSourceResponse,
} from "../src/data-source/index.js";

type Row = { id: number; label: string };

const emptyModel: DataSourceModel<string> = { sorting: [], filters: { columns: [] } as never };

type Deferred = {
  readonly request: DataSourceRequest<string>;
  resolve(response: DataSourceResponse<Row>): void;
  reject(error: unknown): void;
};

/** A source whose responses the test resolves by hand, in any order. */
function manualSource() {
  const calls: Deferred[] = [];
  const source: DataSource<Row, string> = {
    getRows(request) {
      return new Promise((resolve, reject) => {
        calls.push({ request, resolve, reject });
      });
    },
  };

  return { source, calls };
}

function rowsFor(start: number, count: number, prefix = "r"): Row[] {
  return Array.from({ length: count }, (_, index) => ({
    id: start + index,
    label: `${prefix}${start + index}`,
  }));
}

function make(
  source: DataSource<Row, string>,
  options: {
    blockSize?: number;
    maxBlocksInCache?: number;
    rowCount?: number | "unknown";
    protectedIndex?: () => number | null;
  } = {},
) {
  const onChange = vi.fn();
  const controller = createDataSourceController<Row, number, string>({
    dataSource: source,
    getRowId: (row) => row.id,
    blockSize: options.blockSize ?? 10,
    ...(options.maxBlocksInCache !== undefined
      ? { maxBlocksInCache: options.maxBlocksInCache }
      : {}),
    ...(options.rowCount !== undefined ? { rowCount: options.rowCount } : {}),
    ...(options.protectedIndex ? { getProtectedIndex: options.protectedIndex } : {}),
    onChange,
  });

  controller.setModel(emptyModel);

  return { controller, onChange };
}

declare const setTimeout: (callback: (value?: unknown) => void, ms: number) => unknown;

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("data source controller", () => {
  it("returns placeholders for the whole known length and replaces them when a block loads", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 25 });

    expect(controller.getRows()).toHaveLength(25);
    expect(controller.getRows().every((row) => controller.isPlaceholderRow(row))).toBe(true);
    expect(controller.getRowId(controller.getRows()[3] as Row, 3)).toEqual({
      kind: "placeholder",
      index: 3,
    });
    // IDs are interned, so they compare with Object.is.
    expect(controller.getRowId(controller.getRows()[3] as Row, 3)).toBe(
      controller.getRowId(controller.getRows()[3] as Row, 3),
    );

    controller.ensureRange(0, 5);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.request).toMatchObject({ start: 0, end: 10 });
    calls[0]?.resolve({ rows: rowsFor(0, 10) });
    await tick();

    const rows = controller.getRows();

    expect(controller.isPlaceholderRow(rows[0])).toBe(false);
    expect(controller.getRowId(rows[0] as Row, 0)).toBe(0);
    expect(controller.isPlaceholderRow(rows[10])).toBe(true);
    expect(controller.getLoadedBlocks()).toEqual([0]);
    expect(controller.indexOfRow(7)).toBe(7);
  });

  it("clamps the last block and does not request beyond the known length", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 25 });

    controller.ensureRange(20, 100);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.request).toMatchObject({ start: 20, end: 25 });
    controller.ensureRange(40, 50);
    expect(calls).toHaveLength(1);
  });

  it("does not request a block that is loading, loaded or failed", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 30 });

    controller.ensureRange(0, 5);
    controller.ensureRange(0, 5);
    expect(calls).toHaveLength(1);

    calls[0]?.resolve({ rows: rowsFor(0, 10) });
    await tick();
    controller.ensureRange(0, 5);
    expect(calls).toHaveLength(1);

    controller.ensureRange(10, 15);
    calls[1]?.reject(new Error("boom"));
    await tick();
    controller.ensureRange(10, 15);
    expect(calls).toHaveLength(2);
  });

  it("aborts in-flight requests when the model changes and never shows a stale response", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 20 });

    controller.ensureRange(0, 10);

    const stale = calls[0] as Deferred;

    controller.setModel({
      sorting: [{ columnId: "label", direction: "desc" }],
      filters: { columns: [] } as never,
    });

    expect(stale.request.signal.aborted).toBe(true);
    // The visible range is requested again for the new model.
    expect(calls).toHaveLength(2);
    expect(calls[1]?.request.sorting).toEqual([{ columnId: "label", direction: "desc" }]);

    // The new response resolves first, then the stale one arrives late.
    calls[1]?.resolve({ rows: rowsFor(100, 10, "new") });
    await tick();
    stale.resolve({ rows: rowsFor(0, 10, "old") });
    await tick();

    const rows = controller.getRows();

    expect((rows[0] as Row).label).toBe("new100");
    expect(rows.some((row) => (row as Row).label === "old0")).toBe(false);
  });

  it("drops out-of-order responses for the same block after a refresh", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 10 });

    controller.ensureRange(0, 10);
    calls[0]?.resolve({ rows: rowsFor(0, 10, "first") });
    await tick();

    controller.refresh();
    controller.refresh();
    expect(calls).toHaveLength(3);
    // The second refresh resolves first; the first (aborted) one resolves later and is ignored.
    calls[2]?.resolve({ rows: rowsFor(0, 10, "second") });
    await tick();
    calls[1]?.resolve({ rows: rowsFor(0, 10, "stale") });
    await tick();

    expect((controller.getRows()[0] as Row).label).toBe("second0");
  });

  it("ignores a model change that does not change the key", () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 10 });

    controller.ensureRange(0, 10);
    controller.setModel({ sorting: [], filters: { columns: [] } as never });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.request.signal.aborted).toBe(false);
  });

  it("evicts least-recently-used blocks but never the protected block", async () => {
    const { source, calls } = manualSource();
    const protectedIndex = { value: 5 };
    const { controller } = make(source, {
      rowCount: 100,
      maxBlocksInCache: 2,
      protectedIndex: () => protectedIndex.value,
    });

    for (const block of [0, 1, 2]) {
      controller.ensureRange(block * 10, block * 10 + 1);
      calls[block]?.resolve({ rows: rowsFor(block * 10, 10) });
      await tick();
    }

    // Block 0 holds the protected row, so block 1 (the next least recently used) goes.
    expect(controller.getLoadedBlocks()).toEqual([0, 2]);

    protectedIndex.value = 25;
    controller.ensureRange(30, 31);
    calls[3]?.resolve({ rows: rowsFor(30, 10) });
    await tick();

    expect(controller.getLoadedBlocks()).toEqual([2, 3]);
    expect(controller.isPlaceholderRow(controller.getRows()[0])).toBe(true);
  });

  it("touching a loaded block keeps it from being evicted first", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 100, maxBlocksInCache: 2 });

    for (const block of [0, 1]) {
      controller.ensureRange(block * 10, block * 10 + 1);
      calls[block]?.resolve({ rows: rowsFor(block * 10, 10) });
      await tick();
    }

    controller.ensureRange(0, 1);
    controller.ensureRange(20, 21);
    calls[2]?.resolve({ rows: rowsFor(20, 10) });
    await tick();

    expect(controller.getLoadedBlocks()).toEqual([0, 2]);
  });

  it("reports loading and error state, retries a failed block and clears the error", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 20 });
    const listener = vi.fn();

    controller.subscribeLoading(listener);
    controller.ensureRange(0, 1);
    expect(controller.getLoadingState().blocks.get(0)).toBe("loading");

    const failure = new Error("boom");

    calls[0]?.reject(failure);
    await tick();
    expect(controller.getLoadingState().blocks.get(0)).toBe("error");
    expect(controller.getLoadingState().error).toBe(failure);
    expect(listener).toHaveBeenCalled();

    controller.retryBlock(0);
    expect(controller.getLoadingState().blocks.get(0)).toBe("loading");
    calls[1]?.resolve({ rows: rowsFor(0, 10) });
    await tick();

    expect(controller.getLoadingState().blocks.size).toBe(0);
    expect(controller.getLoadingState().error).toBeUndefined();
    // The snapshot is stable until something changes.
    expect(controller.getLoadingState()).toBe(controller.getLoadingState());
  });

  it("treats a synchronous throw from the source as a block error", async () => {
    const { controller } = make({
      getRows() {
        throw new Error("sync");
      },
    });

    controller.ensureRange(0, 1);
    expect(controller.getLoadingState().blocks.get(0)).toBe("error");
  });

  it("refresh refetches loaded blocks in place and purge drops them", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 20 });

    controller.ensureRange(0, 1);
    calls[0]?.resolve({ rows: rowsFor(0, 10, "a") });
    await tick();

    controller.refresh();
    // The old rows stay visible while the refetch is in flight.
    expect((controller.getRows()[0] as Row).label).toBe("a0");
    calls[1]?.resolve({ rows: rowsFor(0, 10, "b") });
    await tick();
    expect((controller.getRows()[0] as Row).label).toBe("b0");

    controller.refresh({ purge: true });
    expect(controller.isPlaceholderRow(controller.getRows()[0])).toBe(true);
    // The last requested range is requested again.
    expect(calls).toHaveLength(3);
  });

  it("keeps old rows when a refresh fails", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 10 });

    controller.ensureRange(0, 1);
    calls[0]?.resolve({ rows: rowsFor(0, 10, "a") });
    await tick();
    controller.refresh();
    calls[1]?.reject(new Error("later"));
    await tick();

    expect((controller.getRows()[0] as Row).label).toBe("a0");
    expect(controller.getLoadingState().error).toBeInstanceOf(Error);
  });

  it("supports infinite mode: grows block by block and a short block finalizes the length", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: "unknown" });

    expect(controller.getRowCount()).toBe("unknown");
    expect(controller.getRows()).toHaveLength(10);

    controller.ensureRange(0, 1);
    calls[0]?.resolve({ rows: rowsFor(0, 10) });
    await tick();
    expect(controller.getRows()).toHaveLength(20);

    controller.ensureRange(10, 11);
    calls[1]?.resolve({ rows: rowsFor(10, 4) });
    await tick();

    expect(controller.getRowCount()).toBe(14);
    expect(controller.getRows()).toHaveLength(14);
  });

  it("finalizes the length from a response rowCount and drops blocks beyond it", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: "unknown" });

    controller.ensureRange(0, 1);
    calls[0]?.resolve({ rows: rowsFor(0, 10), rowCount: 10 });
    await tick();

    expect(controller.getRowCount()).toBe(10);
    expect(controller.getRows()).toHaveLength(10);
  });

  it("replaces a loaded row and refetches the blocks of given rows", async () => {
    const { source, calls } = manualSource();
    const { controller } = make(source, { rowCount: 20 });

    controller.ensureRange(0, 1);
    calls[0]?.resolve({ rows: rowsFor(0, 10, "a") });
    await tick();

    expect(controller.replaceRow(3, (row) => ({ ...row, label: "patched" }))).toBe(true);
    expect((controller.getRows()[3] as Row).label).toBe("patched");
    expect(controller.replaceRow(999, (row) => row)).toBe(false);

    const refetch = controller.refetchRows([3, 999]);

    expect(calls).toHaveLength(2);
    calls[1]?.resolve({ rows: rowsFor(0, 10, "server") });
    await refetch;
    expect((controller.getRows()[3] as Row).label).toBe("server3");
  });

  it("ignores everything after dispose and aborts in-flight requests", async () => {
    const { source, calls } = manualSource();
    const { controller, onChange } = make(source, { rowCount: 10 });

    controller.ensureRange(0, 1);
    controller.dispose();
    expect(calls[0]?.request.signal.aborted).toBe(true);
    const before = onChange.mock.calls.length;

    calls[0]?.resolve({ rows: rowsFor(0, 10) });
    await tick();
    controller.ensureRange(0, 1);
    expect(onChange.mock.calls.length).toBe(before);
    expect(calls).toHaveLength(1);
  });
});

describe("pending writes", () => {
  it("overlays values per cell and settles them", () => {
    const writes = createPendingWrites<number, string>();
    const listener = vi.fn();

    writes.subscribe(listener);

    const first = writes.begin([{ cell: { rowId: 1, columnId: "a" }, value: "x" }], {
      overlay: true,
    });
    const second = writes.begin([{ cell: { rowId: 1, columnId: "a" }, value: "y" }], {
      overlay: true,
    });
    const plain = writes.begin([{ cell: { rowId: 2, columnId: "a" }, value: "z" }]);

    expect(writes.getOverlay({ rowId: 1, columnId: "a" })).toEqual({ value: "y" });
    expect(writes.getOverlay({ rowId: 2, columnId: "a" })).toBeUndefined();
    expect(writes.list().map((write) => write.id)).toEqual([first, second, plain]);
    expect(writes.hasOverlay()).toBe(true);

    expect(writes.settle(second)).toEqual([{ rowId: 1, columnId: "a" }]);
    expect(writes.getOverlay({ rowId: 1, columnId: "a" })).toEqual({ value: "x" });
    expect(writes.settle(plain)).toEqual([]);
    expect(writes.settle(plain)).toEqual([]);
    writes.settle(first);
    expect(writes.hasOverlay()).toBe(false);
    expect(writes.list()).toEqual([]);
    expect(listener).toHaveBeenCalled();
  });
});
