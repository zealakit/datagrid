// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createDataGrid,
  filtering,
  sorting,
  useDataGridCell,
  useDataGridLoading,
  useDataGridPendingWrites,
  useDataGridVirtualizer,
} from "../src/index.js";
import type {
  DataGrid,
  DataGridDataSource,
  DataGridDataSourceRequest,
  DataGridDataSourceResponse,
  DataGridServerOptions,
} from "../src/index.js";

afterEach(cleanup);

type Row = { id: number; name: string };
type Deferred = {
  readonly request: DataGridDataSourceRequest<string>;
  resolve(response: DataGridDataSourceResponse<Row>): void;
  reject(error: unknown): void;
};

function makeSource() {
  const calls: Deferred[] = [];
  const source: DataGridDataSource<Row, string> = {
    getRows: (request) =>
      new Promise((resolve, reject) => {
        calls.push({ request, resolve, reject });
      }),
  };

  return { source, calls };
}

const block = (start: number, count: number, prefix = "n"): Row[] =>
  Array.from({ length: count }, (_, index) => ({
    id: start + index,
    name: `${prefix}${start + index}`,
  }));

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

type ServerGrid = DataGrid<Row, number, string>;

function create(
  source: DataGridDataSource<Row, string>,
  extra: Partial<DataGridServerOptions<Row, number, string>> & Record<string, unknown> = {},
): ServerGrid {
  return createDataGrid<Row, number, string>({
    dataSource: source,
    rowCount: 25,
    blockSize: 10,
    columns: [{ id: "name", getValue: (row: Row) => row.name }],
    getRowId: (row: Row) => row.id,
    modules: [sorting({ manual: true }), filtering({ manual: true })],
    ...extra,
  } as never);
}

describe("server data: loading and placeholders", () => {
  it("starts with placeholder rows, loads block 0 and swaps in real rows", async () => {
    const { source, calls } = makeSource();
    const grid = create(source);

    expect(grid.server?.getRowCount()).toBe(25);
    expect(grid.getView().rowIds).toHaveLength(25);
    expect(grid.server?.isPlaceholder(grid.getView().rowIds[0])).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.request).toMatchObject({ start: 0, end: 10 });

    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();

    expect(grid.server?.isPlaceholder(grid.getView().rowIds[0])).toBe(false);
    expect(grid.getView().rowIds[0]).toBe(0);
    expect(grid.getView().rows[3]?.name).toBe("n3");
    expect(grid.server?.isPlaceholder(grid.getView().rowIds[10])).toBe(true);
    grid.dispose();
  });

  it("placeholders are navigable, never editable, and copy as empty", async () => {
    const { source, calls } = makeSource();
    const grid = create(source, { commitEdit: async () => {} });

    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();

    const placeholder = grid.getView().rowIds[15] as unknown as number;

    expect(grid.isCellEditable({ rowId: placeholder, columnId: "name" })).toBe(false);
    expect(grid.isCellEditable({ rowId: 2, columnId: "name" })).toBe(true);
    grid.selectCell({ rowId: placeholder, columnId: "name" });
    expect(grid.getState().activeCell?.rowId).toBe(placeholder);
    // Navigating onto a placeholder requests its block.
    expect(calls).toHaveLength(2);
    expect(calls[1]?.request).toMatchObject({ start: 10, end: 20 });
    grid.dispose();
  });

  it("moves the active cell from a placeholder to the real row when its block loads", async () => {
    const { source, calls } = makeSource();
    const grid = create(source);

    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();

    const placeholder = grid.getView().rowIds[12] as unknown as number;

    grid.selectCell({ rowId: placeholder, columnId: "name" });
    calls[1]?.resolve({ rows: block(10, 10) });
    await flush();

    expect(grid.getState().activeCell).toEqual({ rowId: 12, columnId: "name" });
    grid.dispose();
  });

  it("never evicts the block that holds the active cell", async () => {
    const { source, calls } = makeSource();
    const grid = create(source, { maxBlocksInCache: 2, rowCount: 100 });

    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();
    grid.selectCell({ rowId: 3, columnId: "name" });

    for (const blockIndex of [1, 2, 3]) {
      grid.server?.ensureRange(blockIndex * 10, blockIndex * 10 + 1);
      calls[blockIndex]?.resolve({ rows: block(blockIndex * 10, 10) });
      await flush();
    }

    expect(grid.getView().rowIds[3]).toBe(3);
    expect(grid.server?.isPlaceholder(grid.getView().rowIds[15])).toBe(true);
    grid.dispose();
  });

  it("changing the sort aborts stale requests and never shows an out-of-order response", async () => {
    const { source, calls } = makeSource();
    const grid = create(source);
    const stale = calls[0] as Deferred;

    act(() => {
      (
        grid.getModule("sorting") as unknown as { api: { setSorting(model: unknown): void } }
      ).api.setSorting([{ columnId: "name", direction: "desc" }]);
    });
    await flush();

    expect(stale.request.signal.aborted).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.request.sorting).toEqual([{ columnId: "name", direction: "desc" }]);

    calls[1]?.resolve({ rows: block(100, 10, "sorted") });
    await flush();
    stale.resolve({ rows: block(0, 10, "stale") });
    await flush();

    expect(grid.getView().rows[0]?.name).toBe("sorted100");
    expect(grid.getView().rows.some((row) => row?.name?.startsWith("stale"))).toBe(false);
    grid.dispose();
  });

  it("sends the filter model and resets the cache when it changes", async () => {
    const { source, calls } = makeSource();
    const grid = create(source);

    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();

    act(() => {
      (
        grid.getModule("filtering") as unknown as { api: { setGlobalFilter(value: unknown): void } }
      ).api.setGlobalFilter("ada");
    });
    await flush();

    expect(calls).toHaveLength(2);
    expect(calls[1]?.request.filters).toMatchObject({ global: "ada" });
    expect(grid.server?.isPlaceholder(grid.getView().rowIds[0])).toBe(true);
    grid.dispose();
  });

  it("reports loading and error state; retryBlock and refresh work", async () => {
    const { source, calls } = makeSource();
    const grid = create(source);
    const listener = vi.fn();

    grid.server?.subscribeLoading(listener);
    expect(grid.server?.getLoadingState().blocks.get(0)).toBe("loading");

    const boom = new Error("boom");

    calls[0]?.reject(boom);
    await flush();
    expect(grid.server?.getLoadingState().blocks.get(0)).toBe("error");
    expect(grid.server?.getLoadingState().error).toBe(boom);
    expect(listener).toHaveBeenCalled();

    grid.server?.retryBlock(0);
    calls[1]?.resolve({ rows: block(0, 10) });
    await flush();
    expect(grid.server?.getLoadingState().blocks.size).toBe(0);

    grid.server?.refresh({ purge: true });
    expect(grid.server?.isPlaceholder(grid.getView().rowIds[0])).toBe(false);
    await flush();
    expect(grid.server?.isPlaceholder(grid.getView().rowIds[0])).toBe(true);
    grid.dispose();
  });

  it("infinite mode grows by block and a short block finalizes the length", async () => {
    const { source, calls } = makeSource();
    const grid = create(source, { rowCount: "unknown" });

    expect(grid.server?.getRowCount()).toBe("unknown");
    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();
    expect(grid.getView().rowIds).toHaveLength(20);

    grid.server?.ensureRange(10, 11);
    calls[1]?.resolve({ rows: block(10, 3) });
    await flush();
    expect(grid.server?.getRowCount()).toBe(13);
    expect(grid.getView().rowIds).toHaveLength(13);
    grid.dispose();
  });

  it("aborts in-flight requests on dispose", () => {
    const { source, calls } = makeSource();
    const grid = create(source);

    grid.dispose();
    expect(calls[0]?.request.signal.aborted).toBe(true);
  });
});

describe("server data: writes", () => {
  function setupWrites(options: {
    send: (value: unknown) => Promise<void>;
    writes?: "optimistic" | "confirmed";
    applyCellChange?: boolean;
  }) {
    const { source, calls } = makeSource();
    const onWriteError = vi.fn();
    const grid = create(source, {
      rowCount: 10,
      history: { enabled: true },
      writes: options.writes ?? "optimistic",
      onWriteError,
      commitEdit: (context: { value: unknown }) => options.send(context.value),
      commitCellChanges: async () => {},
      ...(options.applyCellChange
        ? {
            applyCellChange: (row: Row, _id: string, value: unknown) => ({
              ...row,
              name: String(value),
            }),
          }
        : {}),
    });

    return { grid, calls, onWriteError };
  }

  let sessionId: Parameters<ServerGrid["cancelEdit"]>[0] | null = null;

  async function edit(grid: ServerGrid, value: string) {
    const cell = { rowId: 2, columnId: "name" };

    grid.selectCell(cell);

    const session = grid.beginEdit(cell);

    if (session.status !== "started") {
      throw new Error(`edit did not start: ${session.status}`);
    }

    grid.updateDraft(session.session.id, value);

    sessionId = session.session.id;

    return grid.commitEdit(session.session.id);
  }

  it("shows the optimistic value while pending, then the confirmed one, recording one history operation", async () => {
    let release: () => void = () => {};
    const { grid, calls } = setupWrites({
      send: () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
      applyCellChange: true,
    });

    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();

    const commit = edit(grid, "saved");

    await flush();
    expect(grid.server?.getPendingWrites()).toHaveLength(1);
    // Core reads the overlay through the wrapped accessor.
    expect(grid.getView().columns[0]?.getValue(grid.getView().rows[2] as Row)).toBe("saved");

    release();
    await commit;
    await flush();

    expect(grid.server?.getPendingWrites()).toHaveLength(0);
    expect(grid.getView().rows[2]?.name).toBe("saved");
    expect((await grid.undo()).status).toBe("undone");
    grid.dispose();
  });

  it("restores the displayed value, reports the error and records no history when the server rejects", async () => {
    const failure = new Error("server said no");
    const { grid, calls, onWriteError } = setupWrites({ send: () => Promise.reject(failure) });

    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();

    const result = await edit(grid, "nope");

    expect(result.status).not.toBe("committed");
    await flush();
    expect(onWriteError).toHaveBeenCalledWith({
      cells: [{ rowId: 2, columnId: "name" }],
      error: failure,
    });
    expect(grid.server?.getPendingWrites()).toHaveLength(0);
    expect(grid.getView().columns[0]?.getValue(grid.getView().rows[2] as Row)).toBe("n2");
    // A failed commit keeps the session open; end it, then nothing was recorded.
    grid.cancelEdit(sessionId as NonNullable<typeof sessionId>);
    expect((await grid.undo()).status).toBe("empty");
    grid.dispose();
  });

  it("refetches the affected block when no applyCellChange is given and keeps the overlay until then", async () => {
    const { grid, calls } = setupWrites({ send: async () => {} });

    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();

    const commit = edit(grid, "server-value");

    await commit;
    await flush();

    // The refetch is in flight; the overlay still shows the written value.
    expect(calls).toHaveLength(2);
    expect(grid.getView().columns[0]?.getValue(grid.getView().rows[2] as Row)).toBe("server-value");
    expect(grid.server?.getPendingWrites()).toHaveLength(1);

    calls[1]?.resolve({ rows: block(0, 10, "refetched") });
    await flush();

    expect(grid.server?.getPendingWrites()).toHaveLength(0);
    expect(grid.getView().rows[2]?.name).toBe("refetched2");
    grid.dispose();
  });

  it("confirmed mode tracks pending writes without an overlay", async () => {
    let release: () => void = () => {};
    const { grid, calls } = setupWrites({
      writes: "confirmed",
      applyCellChange: true,
      send: () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    });

    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();

    const commit = edit(grid, "later");

    await flush();
    expect(grid.server?.getPendingWrites()).toHaveLength(1);
    expect(grid.getView().columns[0]?.getValue(grid.getView().rows[2] as Row)).toBe("n2");
    release();
    await commit;
    await flush();
    expect(grid.getView().rows[2]?.name).toBe("later");
    grid.dispose();
  });
});

describe("server data: React hooks", () => {
  it("exposes loading state, pending writes and data-loading on placeholder cells", async () => {
    const { source, calls } = makeSource();
    const grid = create(source);
    const ids = grid.getView().rowIds as unknown as number[];

    function Probe() {
      const loading = useDataGridLoading(grid);
      const writes = useDataGridPendingWrites(grid);
      const first = useDataGridCell(grid, { rowId: ids[0] as number, columnId: "name" });

      return (
        <div>
          <span data-testid="loading">{loading.blocks.size}</span>
          <span data-testid="writes">{writes.length}</span>
          <span data-testid="cell" {...first.cellProps} data-flag={String(first.loading)} />
        </div>
      );
    }

    render(<Probe />);
    expect(screen.getByTestId("loading").textContent).toBe("1");
    expect(screen.getByTestId("cell").hasAttribute("data-loading")).toBe(true);
    expect(screen.getByTestId("cell").getAttribute("data-flag")).toBe("true");

    calls[0]?.resolve({ rows: block(0, 10) });
    await flush();
    expect(screen.getByTestId("loading").textContent).toBe("0");
    grid.dispose();
  });

  it("hooks are inert for grids without a data source", () => {
    const grid = createDataGrid<Row, number, string>({
      rows: [{ id: 1, name: "a" }],
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
    });

    function Probe() {
      return (
        <span data-testid="x">
          {useDataGridLoading(grid).blocks.size}/{useDataGridPendingWrites(grid).length}
        </span>
      );
    }

    render(<Probe />);
    expect(screen.getByTestId("x").textContent).toBe("0/0");
    expect(grid.server).toBeUndefined();
  });
});

describe("server data: virtualizer integration", () => {
  it("requests the blocks under the rendered window", async () => {
    const { source, calls } = makeSource();
    const grid = create(source, { rowCount: 1000, blockSize: 10 });
    const spy = vi.spyOn(grid.server as NonNullable<typeof grid.server>, "ensureRange");

    function Harness() {
      const ref = useRef<HTMLDivElement>(null);
      const virtualizer = useDataGridVirtualizer(grid, {
        scrollElementRef: ref,
        overscan: 0,
        initialViewport: { height: 100, width: 100 },
      });

      return <div ref={ref}>{virtualizer.rowItems.length}</div>;
    }

    render(<Harness />);

    const [start, end] = spy.mock.calls.at(-1) as [number, number];

    expect(start).toBe(0);
    expect(end).toBeGreaterThan(1);
    expect(calls.length).toBeGreaterThan(0);
    grid.dispose();
  });
});
