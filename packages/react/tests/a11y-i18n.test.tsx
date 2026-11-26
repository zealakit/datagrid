// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DataGrid,
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridColumnResizeHandle,
  GridHeader,
  GridHeaderRow,
  GridRow,
  createDataGrid,
  dataGridMessagesEn,
  dataGridMessagesVi,
  dataGridMessagesZhCN,
  useDataGridPinnedOffsets,
  columnLayout,
} from "../src/index.js";
import type {
  DataGrid as DataGridInstance,
  DataGridColumns,
  DataGridFeatures,
  DataGridMessages,
  DataGridPinnedOffsets,
} from "../src/index.js";

afterEach(cleanup);

type Row = { id: number; name: string; qty: number; done: boolean };

const rows: Row[] = [
  { id: 1, name: "Ada", qty: 1, done: true },
  { id: 2, name: "Grace", qty: 2, done: false },
  { id: 3, name: "Linus", qty: 3, done: true },
];
const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "qty", header: "Qty", accessorKey: "qty", type: "number", editable: true },
  { id: "done", header: "Done", accessorKey: "done", type: "boolean", editable: true },
] satisfies DataGridColumns<Row>;

async function violations(container: Element): Promise<string[]> {
  const result = await axe.run(container, {
    // jsdom has no layout or colors.
    rules: { "color-contrast": { enabled: false }, region: { enabled: false } },
  });

  return result.violations.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => node.target).join(" | ")}`,
  );
}

describe("axe: no violations across feature combinations", () => {
  const combos: readonly [string, DataGridFeatures][] = [
    ["default", {}],
    ["range selection", { selection: "range" }],
    ["resizing + row headers", { columnResizing: true, rowResizing: true, rowHeaders: true }],
    ["sorting + filtering", { sorting: true, filtering: true }],
    ["row selection", { rowSelection: "multiple" }],
    ["pagination", { pagination: { pageSize: 2 } }],
    ["fill handle + range", { selection: "range", fillHandle: true }],
    ["virtualization", { virtualization: { height: 120 } }],
  ];

  for (const [name, features] of combos) {
    it(`Prebuilt: ${name}`, async () => {
      const { container } = render(
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={(row) => row.id}
          onCellChange={() => {}}
          features={features}
        />,
      );

      expect(await violations(container)).toEqual([]);
    });
  }

  it("Base components", async () => {
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
    });
    const { container } = render(
      <Grid instance={grid} as="table" rowCount={4} columnCount={1}>
        <GridHeader as="thead">
          <GridHeaderRow as="tr" rowIndex={1}>
            <GridColumnHeader as="th" columnId="name" columnIndex={1}>
              Name
            </GridColumnHeader>
          </GridHeaderRow>
        </GridHeader>
        <GridBody as="tbody">
          {rows.map((row, index) => (
            <GridRow as="tr" key={row.id} rowId={row.id} rowIndex={index + 2}>
              <GridCell as="td" rowId={row.id} columnId="name">
                {row.name}
              </GridCell>
            </GridRow>
          ))}
        </GridBody>
      </Grid>,
    );

    expect(await violations(container)).toEqual([]);
  });
});

describe("cell state data attributes", () => {
  it("marks active, selected, in-range and editing cells for forced-colors CSS", async () => {
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
    });

    render(
      <Grid instance={grid} as="table" rowCount={3} columnCount={1}>
        <GridBody as="tbody">
          {rows.map((row, index) => (
            <GridRow as="tr" key={row.id} rowId={row.id} rowIndex={index + 1}>
              <GridCell as="td" rowId={row.id} columnId="name" data-testid={`c${row.id}`}>
                {row.name}
              </GridCell>
            </GridRow>
          ))}
        </GridBody>
      </Grid>,
    );

    act(() => {
      grid.setRange({ rowId: 1, columnId: "name" }, { rowId: 2, columnId: "name" });
    });

    expect(screen.getByTestId("c1").hasAttribute("data-in-range")).toBe(true);
    expect(screen.getByTestId("c2").hasAttribute("data-in-range")).toBe(true);
    expect(screen.getByTestId("c3").hasAttribute("data-in-range")).toBe(false);
    // The range focus is the active cell.
    expect(screen.getByTestId("c2").hasAttribute("data-active")).toBe(true);
    expect(screen.getByTestId("c1").hasAttribute("data-active")).toBe(false);
    expect(screen.getByTestId("c3").hasAttribute("data-selected")).toBe(false);

    act(() => {
      grid.selectCell({ rowId: 3, columnId: "name" });
    });
    expect(screen.getByTestId("c3").hasAttribute("data-selected")).toBe(true);
    expect(screen.getByTestId("c1").hasAttribute("data-in-range")).toBe(false);

    await act(async () => {
      grid.beginEdit({ rowId: 3, columnId: "name" });
    });
    expect(screen.getByTestId("c3").hasAttribute("data-editing")).toBe(true);
  });
});

describe("tabBehavior and RTL keyboard", () => {
  function Keyboard({
    options,
    dir,
  }: {
    options: Parameters<typeof Grid>[0]["keyboardOptions"];
    dir?: "rtl";
  }): ReactElement {
    const grid = useGridOnce();
    const keyboardProps = options ? { keyboardOptions: options } : {};

    return (
      <div dir={dir}>
        <Grid instance={grid} as="table" rowCount={3} columnCount={3} {...keyboardProps}>
          <GridBody as="tbody">
            {rows.map((row, index) => (
              <GridRow as="tr" key={row.id} rowId={row.id} rowIndex={index + 1}>
                {["a", "b", "c"].map((columnId) => (
                  <GridCell
                    as="td"
                    key={columnId}
                    rowId={row.id}
                    columnId={columnId}
                    data-testid={`k-${row.id}-${columnId}`}
                  >
                    {columnId}
                  </GridCell>
                ))}
              </GridRow>
            ))}
          </GridBody>
        </Grid>
      </div>
    );
  }

  let shared: DataGridInstance<Row, number, string> | null = null;

  function useGridOnce() {
    shared ??= createDataGrid<Row, number, string>({
      rows,
      columns: ["a", "b", "c"].map((id) => ({ id, getValue: (row: Row) => row.name })),
      getRowId: (row) => row.id,
    });

    return shared;
  }

  function press(key: string, init: KeyboardEventInit = {}) {
    const target = document.activeElement ?? document.body;
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });

    act(() => {
      target.dispatchEvent(event);
    });

    return event;
  }

  async function start(options: Parameters<typeof Keyboard>[0]["options"], dir?: "rtl") {
    shared = null;
    render(<Keyboard options={options} {...(dir ? { dir } : {})} />);
    const grid = shared as unknown as DataGridInstance<Row, number, string>;

    act(() => {
      grid.selectCell({ rowId: 1, columnId: "b" });
    });
    screen.getByTestId("k-1-b").focus();

    return grid;
  }

  it("Tab navigates by default and is claimed by the grid", async () => {
    const grid = await start(undefined);
    const event = press("Tab");

    expect(event.defaultPrevented).toBe(true);
    await waitFor(() => expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "c" }));
  });

  it('tabBehavior "exit" leaves Tab to the browser and keeps the active cell', async () => {
    const grid = await start({ tabBehavior: "exit" });

    for (const init of [{}, { shiftKey: true }]) {
      const event = press("Tab", init);

      expect(event.defaultPrevented).toBe(false);
    }

    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "b" });
    // Arrows still navigate.
    press("ArrowRight");
    await waitFor(() => expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "c" }));
  });

  it("swaps ArrowLeft/ArrowRight in an RTL container (computed direction)", async () => {
    const grid = await start(undefined, "rtl");
    const original = window.getComputedStyle;

    // jsdom does not cascade the `dir` attribute into computed direction.
    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const style = original(element, pseudo);

      return new Proxy(style, {
        get: (target, property) =>
          property === "direction" ? "rtl" : Reflect.get(target, property),
      });
    });

    try {
      press("ArrowLeft");
      await waitFor(() => expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "c" }));
      press("ArrowRight");
      press("ArrowRight");
      await waitFor(() => expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "a" }));
      // Home/End stay logical.
      press("End");
      await waitFor(() => expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "c" }));
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("honours an explicit direction option and keeps LTR unchanged", async () => {
    const rtl = await start({ direction: "rtl" });

    press("ArrowRight");
    await waitFor(() => expect(rtl.getState().activeCell).toEqual({ rowId: 1, columnId: "a" }));
    cleanup();

    const ltr = await start({ direction: "ltr" });

    press("ArrowRight");
    await waitFor(() => expect(ltr.getState().activeCell).toEqual({ rowId: 1, columnId: "c" }));
  });
});

describe("RTL resize and pinned offsets", () => {
  it("flips column resize keyboard deltas in RTL", () => {
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
    });
    const original = window.getComputedStyle;
    const direction = { value: "rtl" };

    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const style = original(element, pseudo);

      return new Proxy(style, {
        get: (target, property) =>
          property === "direction" ? direction.value : Reflect.get(target, property),
      });
    });

    try {
      render(
        <Grid instance={grid} as="table" rowCount={1} columnCount={1}>
          <GridHeader as="thead">
            <GridHeaderRow as="tr">
              <GridColumnHeader as="th" columnId="name">
                Name
                <GridColumnResizeHandle columnId="name" data-testid="handle" />
              </GridColumnHeader>
            </GridHeaderRow>
          </GridHeader>
        </Grid>,
      );

      const handle = screen.getByTestId("handle");
      const before = grid.getColumnWidth("name") as number;

      fireEvent.keyDown(handle, { key: "ArrowRight" });
      expect(grid.getColumnWidth("name")).toBe(before - 8);

      direction.value = "ltr";
      fireEvent.keyDown(handle, { key: "ArrowRight" });
      expect(grid.getColumnWidth("name")).toBe(before);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("swaps the physical sticky side for direction rtl and exposes start/end maps", () => {
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: ["a", "b", "c"].map((id) => ({ id, getValue: (row: Row) => row.name })),
      getRowId: (row) => row.id,
      modules: [columnLayout({ initial: { pinned: { left: ["a"], right: ["c"] } } })],
    });
    const offsets: { ltr?: DataGridPinnedOffsets<string>; rtl?: DataGridPinnedOffsets<string> } =
      {};
    const Probe = (): null => {
      offsets.ltr = useDataGridPinnedOffsets<string>(grid);
      offsets.rtl = useDataGridPinnedOffsets<string>(grid, { direction: "rtl" });

      return null;
    };

    render(<Probe />);

    expect(offsets.ltr?.getStyle("a")).toMatchObject({ position: "sticky", left: 0 });
    expect(offsets.rtl?.getStyle("a")).toMatchObject({ position: "sticky", right: 0 });
    expect(offsets.rtl?.getStyle("c")).toMatchObject({ position: "sticky", left: 0 });
    expect([...(offsets.ltr?.start.keys() ?? [])]).toEqual(["a"]);
    expect([...(offsets.ltr?.end.keys() ?? [])]).toEqual(["c"]);
  });
});

describe("touch and pen range selection", () => {
  function setup() {
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
      capabilities: { selection: "range" } as never,
    });

    render(
      <Grid instance={grid} as="table" rowCount={3} columnCount={1} longPressMs={500}>
        <GridBody as="tbody">
          {rows.map((row, index) => (
            <GridRow as="tr" key={row.id} rowId={row.id} rowIndex={index + 1}>
              <GridCell as="td" rowId={row.id} columnId="name" data-testid={`t${row.id}`}>
                {row.name}
              </GridCell>
            </GridRow>
          ))}
        </GridBody>
      </Grid>,
    );

    return grid;
  }

  const down = (testId: string, pointerType: string, x = 10, y = 10) =>
    fireEvent.pointerDown(screen.getByTestId(testId), {
      button: 0,
      buttons: 1,
      pointerId: 7,
      isPrimary: true,
      pointerType,
      clientX: x,
      clientY: y,
    });

  it("a tap selects the cell", () => {
    const grid = setup();

    down("t2", "touch");
    fireEvent.pointerUp(window, { pointerId: 7, pointerType: "touch" });

    expect(grid.getState().selectedCell).toEqual({ rowId: 2, columnId: "name" });
    expect(grid.getRange()).toBeNull();
  });

  it("long-press starts a range that extends as the pointer drags, then restores touch-action", () => {
    vi.useFakeTimers();

    try {
      const grid = setup();
      const table = screen.getByTestId("t1").closest("table") as HTMLElement;

      document.elementFromPoint = () => screen.getByTestId("t3");
      down("t1", "touch");
      vi.advanceTimersByTime(500);

      expect(grid.getRange()?.anchor).toEqual({ rowId: 1, columnId: "name" });
      expect(table.style.touchAction).toBe("none");

      fireEvent.pointerMove(window, {
        buttons: 1,
        pointerId: 7,
        pointerType: "touch",
        clientX: 12,
        clientY: 80,
      });
      expect(grid.getRange()?.focus).toEqual({ rowId: 3, columnId: "name" });

      fireEvent.pointerUp(window, { pointerId: 7, pointerType: "touch" });
      expect(table.style.touchAction).toBe("");
    } finally {
      Reflect.deleteProperty(document, "elementFromPoint");
      vi.useRealTimers();
    }
  });

  it("moving before the long-press leaves the gesture to native panning", () => {
    vi.useFakeTimers();

    try {
      const grid = setup();

      down("t1", "pen");
      fireEvent.pointerMove(window, {
        buttons: 1,
        pointerId: 7,
        pointerType: "pen",
        clientX: 10,
        clientY: 60,
      });
      vi.advanceTimersByTime(800);
      fireEvent.pointerUp(window, { pointerId: 7, pointerType: "pen" });

      expect(grid.getRange()).toBeNull();
      expect(grid.getState().selectedCell).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("pointercancel (native pan took over) ends the gesture without a range", () => {
    vi.useFakeTimers();

    try {
      const grid = setup();

      down("t1", "touch");
      fireEvent.pointerCancel(window, { pointerId: 7 });
      vi.advanceTimersByTime(800);

      expect(grid.getRange()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("mouse pointers keep the immediate range behavior", () => {
    const grid = setup();

    down("t2", "mouse");
    expect(grid.getRange()?.anchor).toEqual({ rowId: 2, columnId: "name" });
    fireEvent.pointerUp(window, { pointerId: 7 });
  });
});

describe("Prebuilt messages", () => {
  const manyRows = Array.from({ length: 6 }, (_, index) => ({
    id: index + 1,
    name: `N${index}`,
    qty: index,
    done: index % 2 === 0,
  }));

  it("keeps English defaults and ships complete vi / zh-CN packs", () => {
    const keys = Object.keys(dataGridMessagesEn) as (keyof DataGridMessages)[];

    expect(Object.keys(dataGridMessagesVi).sort()).toEqual([...keys].sort());
    expect(Object.keys(dataGridMessagesZhCN).sort()).toEqual([...keys].sort());

    for (const key of keys) {
      const english = dataGridMessagesEn[key];
      const vi = dataGridMessagesVi[key];

      expect(typeof vi).toBe(typeof english);

      if (typeof english === "function") {
        expect((vi as (...args: never[]) => string)("x" as never, 2 as never)).toBeTruthy();
      } else {
        expect(vi).not.toBe("");
      }
    }
  });

  it("localizes empty states, controls, pager, filters and the boolean cell", () => {
    render(
      <DataGrid
        rows={manyRows}
        columns={columns}
        getRowId={(row) => row.id}
        messages={dataGridMessagesVi}
        features={{
          selection: "range",
          rowSelection: "multiple",
          pagination: { pageSize: 2 },
          filtering: { quickFilter: true },
          columnResizing: true,
          rowHeaders: true,
        }}
      />,
    );

    expect(screen.getByRole("checkbox", { name: "Chọn tất cả các dòng" })).toBeTruthy();
    expect(screen.getAllByRole("checkbox", { name: "Chọn dòng" }).length).toBe(2);
    expect(screen.getByRole("searchbox", { name: "Lọc dòng" })).toBeTruthy();
    expect(screen.getByText("Trang 1 / 3")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Trang sau" })).toBeTruthy();
    expect(screen.getAllByText("Có").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Chọn toàn bộ bảng")).toBeTruthy();
    expect(screen.getByRole("separator", { name: /Đổi độ rộng cột Name/ })).toBeTruthy();
  });

  it("[X15] the pager announces a page change through the page region, not its own", async () => {
    render(
      <DataGrid
        rows={manyRows}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ pagination: { pageSize: 2 } }}
      />,
    );
    const spoken = (): string =>
      document.querySelector('[data-zealakit-announcer="polite"]')?.textContent ?? "";
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(0);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(spoken()).toBe("");
    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    await waitFor(() => {
      expect(spoken()).toMatch(/2.*3/);
    });
  });

  it("merges partial overrides over English and localizes the empty state", () => {
    render(
      <DataGrid
        rows={[]}
        columns={columns}
        getRowId={(row: Row) => row.id}
        messages={{ noRows: "Nothing here" }}
      />,
    );
    expect(screen.getByText("Nothing here")).toBeTruthy();
    cleanup();

    render(
      <DataGrid
        rows={[]}
        columns={columns}
        getRowId={(row: Row) => row.id}
        messages={dataGridMessagesZhCN}
      />,
    );
    expect(screen.getByText("没有数据行")).toBeTruthy();
  });

  it("localizes built-in validation errors", async () => {
    const grid = { current: null as null | ReturnType<typeof createDataGrid<Row, number, string>> };

    render(
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        onCellChange={() => {}}
        messages={{ enterNumber: "Hãy nhập số." }}
        onGridReady={(instance) => {
          grid.current = instance as never;
        }}
      />,
    );

    const instance = grid.current as NonNullable<typeof grid.current>;
    const target = { rowId: 1, columnId: "qty" };

    instance.selectCell(target);

    const session = instance.beginEdit(target);

    expect(session.status).toBe("started");

    if (session.status !== "started") {
      return;
    }

    instance.updateDraft(session.session.id, "abc");

    const result = await instance.commitEdit(session.session.id);

    expect(result.status).toBe("validation-failed");
    expect(JSON.stringify(result)).toContain("Hãy nhập số.");
  });

  it("localizes the context menu labels", async () => {
    render(
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        messages={dataGridMessagesVi}
        features={{ selection: "range" }}
        contextMenu={{
          render: ({ items, getItemProps }) => (
            <div>
              {items.map((action) => (
                <button key={action.id} type="button" {...getItemProps(action)}>
                  {action.label}
                </button>
              ))}
            </div>
          ),
        }}
      />,
    );

    const cell = document.querySelector("[data-data-grid-cell]") as HTMLElement;

    fireEvent.contextMenu(cell);
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Sao chép" })).toBeTruthy());
    expect(screen.getByRole("menuitem", { name: "Chọn tất cả" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Dán" })).toBeTruthy();
  });
});
