// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { memo, useRef } from "react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getInternal } from "../src/shared/internal.js";
import {
  DataGrid,
  createDataGrid,
  useDataGridAutoScroll,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
  useDataGridRangeSelection,
  useDataGridVirtualizer,
} from "../src/index.js";
import type {
  DataGrid as DataGridInstance,
  DataGridColumns,
  DataGridVirtualizer,
} from "../src/index.js";

afterEach(cleanup);

type Row = { id: number; name: string };

const ROW_HEIGHT = 20;
const VIEWPORT = 100;

function makeRows(count: number): Row[] {
  return Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `Row ${index + 1}` }));
}

/** jsdom has no layout: give the scroll element a viewport and a writable scroll offset. */
function mockScroll(element: HTMLElement, viewport = VIEWPORT) {
  const state = { top: 0, left: 0 };

  Object.defineProperty(element, "clientHeight", { configurable: true, get: () => viewport });
  Object.defineProperty(element, "clientWidth", { configurable: true, get: () => 300 });
  Object.defineProperty(element, "scrollTop", {
    configurable: true,
    get: () => state.top,
    set: (value: number) => {
      state.top = value;
    },
  });
  Object.defineProperty(element, "scrollLeft", {
    configurable: true,
    get: () => state.left,
    set: (value: number) => {
      state.left = value;
    },
  });

  return state;
}

function setup(rowCount: number) {
  return createDataGrid<Row, number, string>({
    rows: makeRows(rowCount),
    columns: [{ id: "name", getValue: (row) => row.name }],
    getRowId: (row) => row.id,
    sizing: { defaultRowHeight: ROW_HEIGHT, minimumRowHeight: 10 },
    virtualization: { focusTimeoutMs: 200 },
  });
}

const cellRenders = new Map<number, number>();
let lastVirtualizer: DataGridVirtualizer<number, string> | null = null;

const VirtualCell = memo(function VirtualCell({
  grid,
  rowId,
}: {
  grid: DataGridInstance<Row, number, string>;
  rowId: number;
}) {
  const { cellProps } = useDataGridCell(grid, { rowId, columnId: "name" });

  cellRenders.set(rowId, (cellRenders.get(rowId) ?? 0) + 1);

  return (
    <div {...cellProps} data-testid={`cell-${rowId}`}>
      {rowId}
    </div>
  );
});

function Harness({ grid }: { grid: DataGridInstance<Row, number, string> }): ReactElement {
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useDataGridVirtualizer(grid, { scrollElementRef: scrollRef, overscan: 2 });
  const { gridProps } = useDataGridContainer(grid);
  const onKeyDown = useDataGridKeyboard(grid);

  lastVirtualizer = virtualizer;

  return (
    <div ref={scrollRef} data-testid="scroller" style={{ height: VIEWPORT, overflow: "auto" }}>
      <div
        {...gridProps}
        onKeyDown={onKeyDown}
        style={{ height: virtualizer.totalHeight, position: "relative" }}
      >
        {virtualizer.rowItems.map((item) => (
          <div key={item.id} style={{ position: "absolute", top: item.start, height: item.size }}>
            <VirtualCell grid={grid} rowId={item.id} />
          </div>
        ))}
      </div>
    </div>
  );
}

function renderHarness(grid: DataGridInstance<Row, number, string>) {
  const view = render(<Harness grid={grid} />);
  const scroller = screen.getByTestId("scroller");
  const state = mockScroll(scroller);

  // Re-measure with the mocked geometry.
  act(() => {
    fireEvent.scroll(scroller);
  });

  return { ...view, scroller, state };
}

function mountedIds(): number[] {
  return screen
    .queryAllByTestId(/^cell-/)
    .map((element) => Number(element.dataset.testid?.replace("cell-", "")));
}

describe("useDataGridVirtualizer", () => {
  it("renders only the viewport plus overscan and reports the total height", () => {
    const grid = setup(1000);

    renderHarness(grid);

    // 100px / 20px = rows 1..6 visible (index 0..5), overscan 2 below.
    expect(mountedIds()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(lastVirtualizer?.totalHeight).toBe(1000 * ROW_HEIGHT);
  });

  it("windows rows on scroll and renders only entering and leaving cells", () => {
    const grid = setup(1000);
    const { scroller, state } = renderHarness(grid);

    cellRenders.clear();
    state.top = ROW_HEIGHT; // scroll exactly one row
    act(() => {
      fireEvent.scroll(scroller);
    });

    expect(mountedIds()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // Only the entering row mounted; rows that stayed did not render again.
    expect([...cellRenders.keys()]).toEqual([9]);
  });

  it("positions items from Core row heights and updates on a single resize", () => {
    const grid = setup(100);
    const { scroller } = renderHarness(grid);

    act(() => {
      grid.setRowHeight(2, 60);
    });

    const starts = lastVirtualizer?.rowItems.map((item) => item.start);

    expect(starts?.slice(0, 4)).toEqual([0, 20, 80, 100]);
    expect(lastVirtualizer?.totalHeight).toBe(100 * ROW_HEIGHT + 40);
    expect(scroller).toBeTruthy();
  });

  it("keeps the scroll position stable when a row above the viewport changes size", () => {
    const grid = setup(100);
    const { scroller, state } = renderHarness(grid);

    state.top = ROW_HEIGHT * 10;
    act(() => {
      fireEvent.scroll(scroller);
    });
    act(() => {
      grid.setRowHeight(3, ROW_HEIGHT + 30);
    });

    expect(state.top).toBe(ROW_HEIGHT * 10 + 30);
  });

  it("does not shift the scroll when a row below the anchor changes", () => {
    const grid = setup(100);
    const { scroller, state } = renderHarness(grid);

    state.top = ROW_HEIGHT * 10;
    act(() => {
      fireEvent.scroll(scroller);
    });
    act(() => {
      grid.setRowHeight(50, 80);
    });

    expect(state.top).toBe(ROW_HEIGHT * 10);
  });

  it("is the grid's scrollToCell handler: focus lands on an unmounted cell", async () => {
    const grid = setup(1000);
    const { state } = renderHarness(grid);

    grid.selectCell({ rowId: 1, columnId: "name" });
    await act(async () => {
      grid.selectCell({ rowId: 500, columnId: "name" });
      await getInternal(grid).focus.requestFocus({ rowId: 500, columnId: "name" }, "navigation");
    });

    expect(state.top).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByTestId("cell-500")).toBeTruthy());
  });

  it("navigates with the keyboard through many rows without losing focus", async () => {
    const grid = setup(300);

    renderHarness(grid);
    await act(async () => {
      grid.selectCell({ rowId: 1, columnId: "name" });
    });
    screen.getByTestId("cell-1").focus();

    for (let step = 2; step <= 60; step += 1) {
      await act(async () => {
        fireEvent.keyDown(document.activeElement ?? document.body, { key: "ArrowDown" });
      });
      await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId(`cell-${step}`)));
    }
  });

  it("returns the previous scroll handler on unmount and ignores unknown cells", () => {
    const grid = setup(50);
    const { unmount } = renderHarness(grid);

    expect(() => lastVirtualizer?.scrollToCell({ rowId: 99_999, columnId: "name" })).not.toThrow();
    unmount();
    expect(() => grid.selectCell({ rowId: 3, columnId: "name" })).not.toThrow();
  });

  it("scales scrolling when the content exceeds maxScrollSize", () => {
    const grid = setup(1000);
    const ScaledHarness = (): ReactElement => {
      const scrollRef = useRef<HTMLDivElement>(null);
      const virtualizer = useDataGridVirtualizer(grid, {
        scrollElementRef: scrollRef,
        overscan: 0,
        maxScrollSize: 2000,
      });

      lastVirtualizer = virtualizer;

      return (
        <div ref={scrollRef} data-testid="scaled">
          {virtualizer.rowItems.map((item) => (
            <span key={item.id} data-testid={`s-${item.id}`} data-start={item.start} />
          ))}
        </div>
      );
    };

    render(<ScaledHarness />);

    const scroller = screen.getByTestId("scaled");
    const state = mockScroll(scroller);

    expect(lastVirtualizer?.totalHeight).toBe(2000);
    expect((lastVirtualizer?.rowScale ?? 0) > 1).toBe(true);

    state.top = 950; // near the end of the 2000px scroll range
    act(() => {
      fireEvent.scroll(scroller);
    });

    const ids = screen.queryAllByTestId(/^s-/).map((el) => Number(el.dataset.testid?.slice(2)));

    // 950/1900 of the way through 1000 rows.
    expect(Math.min(...ids)).toBeGreaterThan(400);
    // Items are positioned relative to the DOM scroll offset.
    const first = screen.getByTestId(`s-${Math.min(...ids)}`);

    expect(Number(first.dataset.start)).toBeGreaterThan(900);
    expect(Number(first.dataset.start)).toBeLessThan(1000);
  });

  it("windows columns when axis is both", () => {
    const grid = createDataGrid<Row, number, string>({
      rows: makeRows(5),
      columns: Array.from({ length: 50 }, (_, index) => ({
        id: `c${index}`,
        getValue: (row: Row) => row.name,
      })),
      getRowId: (row) => row.id,
      sizing: { defaultRowHeight: ROW_HEIGHT, minimumRowHeight: 10, defaultColumnWidth: 100 },
    });
    const BothHarness = (): ReactElement => {
      const scrollRef = useRef<HTMLDivElement>(null);
      const virtualizer = useDataGridVirtualizer(grid, {
        scrollElementRef: scrollRef,
        axis: "both",
        columnOverscan: 1,
        keepColumnIds: ["c0"],
      });

      lastVirtualizer = virtualizer as never;

      return (
        <div ref={scrollRef} data-testid="both">
          {virtualizer.columnItems.map((item) => (
            <span key={item.id} data-testid={`col-${item.id}`} />
          ))}
        </div>
      );
    };

    render(<BothHarness />);

    const scroller = screen.getByTestId("both");
    const state = mockScroll(scroller);

    state.left = 2000;
    act(() => {
      fireEvent.scroll(scroller);
    });

    const columns = screen.queryAllByTestId(/^col-/).map((el) => el.dataset.testid);

    expect(columns).toContain("col-c0");
    expect(columns).toContain("col-c20");
    expect(columns).not.toContain("col-c10");
    expect(columns.length).toBeLessThan(10);
  });

  it("measureRow reports a rounded height to Core sizing once", () => {
    const grid = setup(10);

    renderHarness(grid);
    act(() => {
      lastVirtualizer?.measureRow(1, 44.4);
    });
    expect(grid.getRowHeight(1)).toBe(44);

    const listener = vi.fn();
    const unsubscribe = grid.subscribeSizing(listener);

    lastVirtualizer?.measureRow(1, 44.2);
    lastVirtualizer?.measureRow(1, 0);
    unsubscribe();
    expect(listener).not.toHaveBeenCalled();
  });

  it("measureRowRef returns a stable ref per row and observes elements", () => {
    const grid = setup(10);
    const observed: Element[] = [];
    const unobserved: Element[] = [];

    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly callback: ResizeObserverCallback) {
          (globalThis as { __ro?: unknown }).__ro = this;
        }

        observe(element: Element) {
          observed.push(element);
        }

        unobserve(element: Element) {
          unobserved.push(element);
        }

        disconnect() {}

        fire(target: Element, height: number) {
          this.callback(
            [{ target, borderBoxSize: [{ blockSize: height }], contentRect: { height } } as never],
            this as never,
          );
        }
      },
    );

    try {
      renderHarness(grid);

      const ref = lastVirtualizer?.measureRowRef(3);

      expect(lastVirtualizer?.measureRowRef(3)).toBe(ref);

      const element = document.createElement("div");

      act(() => {
        ref?.(element);
      });
      expect(observed).toContain(element);

      act(() => {
        (globalThis as unknown as { __ro: { fire(t: Element, h: number): void } }).__ro.fire(
          element,
          52,
        );
      });
      expect(grid.getRowHeight(3)).toBe(52);

      act(() => {
        ref?.(null);
      });
      expect(unobserved).toContain(element);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("useDataGridAutoScroll", () => {
  function Scroller({
    onReady,
  }: {
    onReady: (api: ReturnType<typeof useDataGridAutoScroll>, element: HTMLElement) => void;
  }): ReactElement {
    const ref = useRef<HTMLDivElement>(null);
    const api = useDataGridAutoScroll({ scrollElementRef: ref, edgeSize: 40, maxSpeed: 30 });

    return (
      <div
        ref={(element) => {
          ref.current = element;

          if (element) {
            onReady(api, element);
          }
        }}
        data-testid="auto"
      />
    );
  }

  function frames() {
    const callbacks: FrameRequestCallback[] = [];

    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callbacks.push(callback);

      return callbacks.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});

    return {
      run() {
        const pending = callbacks.splice(0);

        for (const callback of pending) {
          callback(0);
        }
      },
      pending: () => callbacks.length,
    };
  }

  function prepare() {
    const raf = frames();
    let api: ReturnType<typeof useDataGridAutoScroll> | null = null;
    let element: HTMLElement | null = null;

    render(
      <Scroller
        onReady={(next, el) => {
          api = next;
          element = el;
        }}
      />,
    );

    const state = mockScroll(element as unknown as HTMLElement);

    (element as unknown as HTMLElement).getBoundingClientRect = () =>
      ({ top: 0, left: 0, bottom: 100, right: 300, width: 300, height: 100 }) as DOMRect;

    return { raf, api: api as unknown as ReturnType<typeof useDataGridAutoScroll>, state };
  }

  it("scrolls faster the further the pointer is past the edge, then stops", () => {
    const { raf, api, state } = prepare();
    const seen: { x: number; y: number }[] = [];

    try {
      api.start({ x: 150, y: 120 }, (point) => seen.push(point));
      raf.run();
      const near = state.top;

      expect(near).toBeGreaterThan(0);

      api.update({ x: 150, y: 400 });
      raf.run();
      expect(state.top - near).toBeGreaterThan(near);
      // The callback receives the pointer clamped inside the container.
      expect(seen.at(-1)).toEqual({ x: 150, y: 99 });

      api.stop();
      const stopped = state.top;

      raf.run();
      expect(state.top).toBe(stopped);
      expect(raf.pending()).toBe(0);
    } finally {
      api.stop();
      vi.unstubAllGlobals();
    }
  });

  it("scrolls up and left near the top-left edges and ignores the middle", () => {
    const { raf, api, state } = prepare();

    try {
      state.top = 500;
      state.left = 500;
      api.start({ x: 5, y: 5 });
      raf.run();
      expect(state.top).toBeLessThan(500);
      expect(state.left).toBeLessThan(500);

      const top = state.top;

      api.update({ x: 150, y: 50 });
      raf.run();
      expect(state.top).toBe(top);
    } finally {
      api.stop();
      vi.unstubAllGlobals();
    }
  });

  it("stops on pointerup, pointercancel and blur", () => {
    const { raf, api, state } = prepare();

    try {
      for (const type of ["pointerup", "pointercancel", "blur"]) {
        api.start({ x: 150, y: 300 });
        raf.run();
        expect(raf.pending()).toBe(1);
        window.dispatchEvent(new Event(type));
        const stopped = state.top;

        raf.run();
        expect(state.top).toBe(stopped);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("falls back to timers without requestAnimationFrame and stops on unmount", () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestAnimationFrame", undefined);
    vi.stubGlobal("cancelAnimationFrame", undefined);

    let api: ReturnType<typeof useDataGridAutoScroll> | null = null;
    let element: HTMLElement | null = null;
    const { unmount } = render(
      <Scroller
        onReady={(next, el) => {
          api = next;
          element = el;
        }}
      />,
    );
    const state = mockScroll(element as unknown as HTMLElement);

    (element as unknown as HTMLElement).getBoundingClientRect = () =>
      ({ top: 0, left: 0, bottom: 100, right: 300 }) as DOMRect;

    try {
      (api as unknown as ReturnType<typeof useDataGridAutoScroll>).start({ x: 150, y: 300 });
      vi.advanceTimersByTime(40);
      expect(state.top).toBeGreaterThan(0);

      unmount();
      const stopped = state.top;

      vi.advanceTimersByTime(100);
      expect(state.top).toBe(stopped);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});

describe("range drag auto-scroll", () => {
  it("keeps extending the range while the container scrolls and stops on pointer up", () => {
    const callbacks: FrameRequestCallback[] = [];

    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callbacks.push(callback);

      return callbacks.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});

    const grid = createDataGrid<Row, number, string>({
      rows: makeRows(20),
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
      capabilities: { selection: "range" } as never,
    });
    const DragHarness = (): ReactElement => {
      const ref = useRef<HTMLDivElement>(null);
      const autoScroll = useDataGridAutoScroll({ scrollElementRef: ref });
      const { selectionProps } = useDataGridRangeSelection(grid, { autoScroll });
      const { gridProps } = useDataGridContainer(grid);

      return (
        <div ref={ref} data-testid="drag-scroller">
          <div {...gridProps} onPointerDown={selectionProps.onPointerDown}>
            {makeRows(20).map((row) => (
              <VirtualCell key={row.id} grid={grid} rowId={row.id} />
            ))}
          </div>
        </div>
      );
    };

    try {
      render(<DragHarness />);

      const scroller = screen.getByTestId("drag-scroller");
      const state = mockScroll(scroller);

      scroller.getBoundingClientRect = () =>
        ({ top: 0, left: 0, bottom: 100, right: 300 }) as DOMRect;
      document.elementFromPoint = () => screen.getByTestId("cell-6");

      fireEvent.pointerDown(screen.getByTestId("cell-2"), {
        button: 0,
        buttons: 1,
        pointerId: 1,
        isPrimary: true,
        clientX: 50,
        clientY: 40,
      });
      // Pointer dragged below the container edge.
      fireEvent.pointerMove(window, { buttons: 1, pointerId: 1, clientX: 50, clientY: 300 });

      for (const callback of callbacks.splice(0)) {
        callback(0);
      }

      expect(state.top).toBeGreaterThan(0);
      expect(grid.getRange()?.focus).toEqual({ rowId: 6, columnId: "name" });

      fireEvent.pointerUp(window, { pointerId: 1 });
      const stopped = state.top;

      for (const callback of callbacks.splice(0)) {
        callback(0);
      }

      expect(state.top).toBe(stopped);
    } finally {
      Reflect.deleteProperty(document, "elementFromPoint");
      vi.unstubAllGlobals();
    }
  });
});

describe("Prebuilt virtualization", () => {
  const columns = [
    { id: "name", header: "Name", accessorKey: "name", type: "text" },
  ] satisfies DataGridColumns<Row>;

  function bodyRows(): number {
    return document.querySelectorAll("tbody tr:not([data-data-grid-spacer])").length;
  }

  it("windows rows when enabled and keeps aria row positions and the total count", () => {
    render(
      <DataGrid
        rows={makeRows(400)}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ virtualization: { overscan: 3, height: 200 } }}
      />,
    );

    expect(bodyRows()).toBeGreaterThan(0);
    expect(bodyRows()).toBeLessThan(40);
    expect(screen.getByRole("grid").getAttribute("aria-rowcount")).toBe("401");
    expect(screen.getByText("Row 1")).toBeTruthy();
    expect(screen.queryByText("Row 400")).toBeNull();
  });

  it("virtualizes automatically above 1000 rows and can be disabled", () => {
    const { unmount } = render(
      <DataGrid rows={makeRows(1500)} columns={columns} getRowId={(row) => row.id} />,
    );

    expect(bodyRows()).toBeLessThan(100);
    unmount();

    render(
      <DataGrid
        rows={makeRows(1100)}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ virtualization: false }}
      />,
    );
    expect(bodyRows()).toBe(1100);
  });

  it("does not virtualize small grids by default", () => {
    render(<DataGrid rows={makeRows(30)} columns={columns} getRowId={(row) => row.id} />);
    expect(bodyRows()).toBe(30);
    expect(document.querySelector(".data-grid-simple__viewport")).toBeNull();
  });

  it("works with an external instance", () => {
    const grid = createDataGrid<Row, number, string>({
      rows: makeRows(300),
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
    });

    render(<DataGrid instance={grid} features={{ virtualization: { height: 150 } }} />);
    expect(bodyRows()).toBeLessThan(40);
  });
});
