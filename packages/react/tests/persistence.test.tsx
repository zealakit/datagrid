// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  columnLayout,
  createDataGrid,
  downloadText,
  exportDataGridCsv,
  exportDataGridCsvChunks,
  filtering,
  getDataGridExportMatrix,
  getDataGridLayoutState,
  getDataGridPrintModel,
  grouping,
  importDataGridCsv,
  pagination,
  printDataGrid,
  printModelToHtml,
  setDataGridLayoutState,
  sorting,
  tree,
  useDataGridExport,
  useDataGridLayoutState,
} from "../src/index.js";
import type { DataGrid, DataGridLayoutState } from "../src/index.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Row = { id: number; name: string; qty: number; parent: number | null };

const rows: Row[] = [
  { id: 1, name: "Ada", qty: 3, parent: null },
  { id: 2, name: 'Say "hi"', qty: 5, parent: 1 },
  { id: 3, name: "=SUM(A1)", qty: -2, parent: 1 },
  { id: 4, name: "multi\nline, comma", qty: 0, parent: null },
];

function make(
  extra: Record<string, unknown> = {},
  kind: "none" | "tree" | "grouping" = "none",
): DataGrid<Row, number, string> {
  return createDataGrid<Row, number, string>({
    rows,
    columns: [
      { id: "name", getValue: (row: Row) => row.name },
      { id: "qty", getValue: (row: Row) => row.qty },
      { id: "extra", getValue: (row: Row) => row.parent },
    ],
    getRowId: (row: Row) => row.id,
    modules: [
      columnLayout({}),
      sorting(),
      filtering(),
      ...(kind === "tree"
        ? [tree({ getParentId: (row: Row) => row.parent })]
        : kind === "grouping"
          ? [grouping()]
          : []),
      pagination({ initial: { pageSize: 10 } }),
    ] as never,
    ...extra,
  } as never);
}

/** A module's API (the grid in these tests always installs it). */
function moduleApi<T>(grid: DataGrid<Row, number, string>, name: string): T {
  return (grid.getModule(name) as unknown as { api: T }).api;
}

describe("layout state", () => {
  it("restoring what was read changes nothing and notifies nobody", () => {
    const grid = make();

    act(() => {
      grid.setColumnWidth("name", 222);
      moduleApi<{ toggleSort(id: string): void }>(grid, "sorting").toggleSort("qty");
    });

    const state = getDataGridLayoutState(grid);
    const listeners = [vi.fn(), vi.fn(), vi.fn()];

    grid.subscribe(listeners[0] as () => void);
    grid.subscribeSizing(listeners[1] as () => void);
    grid.getModule("sorting")?.subscribe(listeners[2] as () => void);

    const result = setDataGridLayoutState(grid, state);

    expect(result.status).toBe("unchanged");
    expect(listeners.every((listener) => listener.mock.calls.length === 0)).toBe(true);
    // The snapshot survives a JSON round trip too.
    expect(setDataGridLayoutState(grid, JSON.parse(JSON.stringify(state))).status).toBe(
      "unchanged",
    );
  });

  it("captures and applies every section", () => {
    const source = make({}, "tree");

    act(() => {
      const columns = source.getModule("columns")?.api as never as {
        setColumnHidden(id: string, hidden: boolean): void;
        pinColumn(id: string, side: "left" | "right" | null): void;
        setColumnOrder(order: string[]): void;
      };

      columns.setColumnHidden("extra", true);
      columns.pinColumn("qty", "left");
      source.setColumnWidth("name", 210);
      moduleApi<{ setSorting(m: unknown): void }>(source, "sorting").setSorting([
        { columnId: "name", direction: "desc" },
      ]);
      moduleApi<{ setFilters(m: unknown): void }>(source, "filtering").setFilters({
        columns: [{ columnId: "name", value: "a" }],
        global: "q",
      });
      moduleApi<{ setExpanded(id: number, e: boolean): void }>(source, "tree").setExpanded(1, true);
      moduleApi<{ setPageSize(n: number): void }>(source, "pagination").setPageSize(2);
    });

    const state = JSON.parse(JSON.stringify(getDataGridLayoutState(source))) as DataGridLayoutState;
    const target = make({}, "tree");
    const result = setDataGridLayoutState(target, state);

    expect(result.status).toBe("applied");
    expect(result.status !== "invalid" && result.dropped).toEqual([]);
    expect(getDataGridLayoutState(target)).toEqual(getDataGridLayoutState(source));
    expect(target.getColumnWidth("name")).toBe(210);
    expect(setDataGridLayoutState(target, state).status).toBe("unchanged");
  });

  it("round-trips the grouping section", () => {
    const source = make({}, "grouping");

    act(() => {
      moduleApi<{ setGrouping(c: string[]): void }>(source, "grouping").setGrouping(["qty"]);
    });

    const state = getDataGridLayoutState(source);
    const target = make({}, "grouping");

    expect(state.grouping).toEqual(["qty"]);
    expect(setDataGridLayoutState(target, state).status).toBe("applied");
    expect(getDataGridLayoutState(target).grouping).toEqual(["qty"]);
    expect(setDataGridLayoutState(target, state).status).toBe("unchanged");
  });

  it("drops unknown columns/rows and reports them without touching the rest", () => {
    const grid = make();
    const result = setDataGridLayoutState(grid, {
      version: 1,
      columnWidths: { name: 150, ghost: 90 },
      sorting: [{ columnId: "ghost", direction: "asc" }],
      expanded: ["999"],
    });

    expect(result.status).toBe("applied");
    expect(result.status !== "invalid" && result.dropped).toEqual(
      expect.arrayContaining(["widths:ghost", "sorting:ghost"]),
    );
    expect(grid.getColumnWidth("name")).toBe(150);
  });

  it("clamps widths with the sizing constraints and stays idempotent", () => {
    const grid = make();

    setDataGridLayoutState(grid, { version: 1, columnWidths: { name: 1 } });
    const first = getDataGridLayoutState(grid);

    expect(grid.getColumnWidth("name")).toBeGreaterThan(1);
    expect(setDataGridLayoutState(grid, first).status).toBe("unchanged");
  });

  it("merge: false resets widths that the stored state does not mention", () => {
    const grid = make();

    grid.setColumnWidth("name", 200);
    grid.setColumnWidth("qty", 180);
    setDataGridLayoutState(grid, { version: 1, columnWidths: { name: 200 } }, { merge: true });
    expect(grid.getSizingState().columnWidths.has("qty")).toBe(true);
    setDataGridLayoutState(grid, { version: 1, columnWidths: { name: 200 } }, { merge: false });
    expect(grid.getSizingState().columnWidths.has("qty")).toBe(false);
  });

  it("limits sections with include and reports missing modules", () => {
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "name", getValue: (row: Row) => row.name }],
      getRowId: (row: Row) => row.id,
    });
    const result = setDataGridLayoutState(grid, {
      version: 1,
      sorting: [{ columnId: "name", direction: "asc" }],
      columnWidths: { name: 140 },
    });

    expect(result.status).toBe("applied");
    expect(result.status !== "invalid" && result.dropped).toContain("sorting:module-missing");
    expect(Object.keys(getDataGridLayoutState(grid, { include: ["widths"] }))).toEqual([
      "version",
      "columnWidths",
    ]);
  });

  it("invalid input never throws and is reported", () => {
    const grid = make();

    for (const input of [null, 5, "x", { version: 9 }, []]) {
      expect(setDataGridLayoutState(grid, input).status).toBe("invalid");
    }
  });

  it("fuzz: garbage never throws or corrupts the layout", () => {
    const grid = make();
    const before = JSON.stringify(getDataGridLayoutState(grid));

    fc.assert(
      fc.property(fc.anything({ withNullPrototype: true }), (input) => {
        expect(() => setDataGridLayoutState(grid, input)).not.toThrow();
      }),
      { numRuns: 200 },
    );
    expect(JSON.stringify(getDataGridLayoutState(grid))).toBe(before);
    expect(() => grid.getView()).not.toThrow();
  });

  it("fuzz: near-valid structures keep the grid consistent", () => {
    const grid = make();
    const id = fc.constantFrom("name", "qty", "extra", "ghost", "__proto__", "");

    fc.assert(
      fc.property(
        fc.record({
          version: fc.constant(1),
          columnView: fc.record({
            order: fc.array(id),
            hidden: fc.array(id),
            pinned: fc.record({ left: fc.array(id), right: fc.array(id) }),
          }),
          columnWidths: fc.dictionary(id, fc.double({ min: -10, max: 1e6 })),
          sorting: fc.array(
            fc.record({ columnId: id, direction: fc.constantFrom("asc", "desc", "x") }),
          ),
          grouping: fc.array(id),
          pagination: fc.record({ pageSize: fc.integer({ min: -5, max: 1e6 }) }),
        }),
        (input) => {
          expect(() => setDataGridLayoutState(grid, input)).not.toThrow();

          const columns = moduleApi<{ getColumnView(): { order: string[] } }>(
            grid,
            "columns",
          ).getColumnView();

          // Unknown or duplicated columns never enter the layout.
          expect([...columns.order].sort()).toEqual(["extra", "name", "qty"]);
        },
      ),
      { numRuns: 150 },
    );
  });

  it("the hook debounces onChange, skips no-op restores and unsubscribes", () => {
    vi.useFakeTimers();

    const grid = make();
    const onChange = vi.fn();
    let controls: ReturnType<typeof useDataGridLayoutState> | null = null;
    const Probe = (): null => {
      controls = useDataGridLayoutState(grid, { onChange, debounceMs: 100 });

      return null;
    };
    const { unmount } = render(<Probe />);

    act(() => {
      grid.setColumnWidth("name", 200);
      grid.setColumnWidth("name", 210);
    });
    expect(onChange).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    const [reported] = onChange.mock.calls[0] as [DataGridLayoutState];

    expect(reported.columnWidths).toEqual({ name: 210 });

    const state = (controls as unknown as ReturnType<typeof useDataGridLayoutState>).getState();

    act(() => {
      (controls as unknown as ReturnType<typeof useDataGridLayoutState>).setState(state);
      vi.advanceTimersByTime(500);
    });
    expect(onChange).toHaveBeenCalledTimes(1);

    unmount();
    act(() => {
      grid.setColumnWidth("name", 300);
      vi.advanceTimersByTime(500);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe("csv export and import", () => {
  const options = { getHeader: (id: string) => id.toUpperCase() };

  it("exports headers and RFC 4180 quoting with the formula guard on by default", () => {
    const csv = exportDataGridCsv(make(), { ...options, scope: "visible" });

    expect(csv.split("\r\n")[0]).toBe("NAME,QTY,EXTRA");
    expect(csv).toContain('"Say ""hi"""');
    expect(csv).toContain("'=SUM(A1)");
    expect(csv).toContain('"multi\nline, comma"');
    // Numbers are never guarded.
    expect(csv).toContain(",-2,");
  });

  it("supports delimiter, BOM, no header and an off guard", () => {
    const csv = exportDataGridCsv(make(), {
      delimiter: ";",
      bom: true,
      headers: false,
      formulaGuard: "off",
    });

    expect(csv.startsWith("﻿Ada;3;")).toBe(true);
    expect(csv).toContain("=SUM(A1)");
  });

  it("scopes: all includes hidden columns, visible does not, selection uses the range", () => {
    const grid = make();

    act(() => {
      moduleApi<{ setColumnHidden(id: string, h: boolean): void }>(grid, "columns").setColumnHidden(
        "extra",
        true,
      );
    });

    expect(getDataGridExportMatrix(grid, { scope: "all" }).columnIds).toEqual([
      "name",
      "qty",
      "extra",
    ]);
    expect(getDataGridExportMatrix(grid, { scope: "visible" }).columnIds).toEqual(["name", "qty"]);

    grid.setRange({ rowId: 2, columnId: "name" }, { rowId: 3, columnId: "qty" });

    const selection = getDataGridExportMatrix(grid, { scope: "selection" });

    expect(selection.rowIds).toEqual([2, 3]);
    expect(selection.columnIds).toEqual(["name", "qty"]);
    expect(selection.rows).toEqual([
      ['Say "hi"', 5],
      ["=SUM(A1)", -2],
    ]);
    expect(
      getDataGridExportMatrix(grid, { scope: "selection", columns: ["qty"] }).columnIds,
    ).toEqual(["qty"]);
  });

  it("selection scope is empty without a selection", () => {
    const matrix = getDataGridExportMatrix(make(), { scope: "selection" });

    expect(matrix.rows).toEqual([]);
  });

  it("the matrix carries typed values and column widths", () => {
    const grid = make();

    grid.setColumnWidth("name", 222);

    const matrix = getDataGridExportMatrix(grid, { scope: "visible", ...options });

    expect(matrix.headers).toEqual(["NAME", "QTY", "EXTRA"]);
    expect(matrix.rows[0]).toEqual(["Ada", 3, null]);
    expect(matrix.columnWidths[0]).toBe(222);
  });

  it("uses a column's clipboard codec and its own guard", () => {
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [
        {
          id: "name",
          getValue: (row) => row.name,
          clipboardCodec: { serialize: (value) => `<${String(value)}>`, formulaGuard: "off" },
        },
      ],
      getRowId: (row: Row) => row.id,
    });

    expect(exportDataGridCsv(grid, { headers: false }).split("\r\n")[0]).toBe("<Ada>");
  });

  it("streams chunks that join to the same CSV", async () => {
    const grid = make();
    const whole = exportDataGridCsv(grid, { ...options, bom: true });
    const chunks: string[] = [];

    for await (const chunk of exportDataGridCsvChunks(grid, {
      ...options,
      bom: true,
      chunkSize: 2,
    })) {
      chunks.push(chunk);
    }

    expect(chunks.length).toBe(2);
    expect(chunks.join("").trimEnd()).toBe(whole);
    expect(chunks.filter((chunk) => chunk.includes("NAME")).length).toBe(1);
  });

  it("streams an empty grid as just the header", async () => {
    const grid = createDataGrid<Row, number, string>({
      rows: [],
      columns: [{ id: "name", getValue: (row: Row) => row.name }],
      getRowId: (row: Row) => row.id,
    });
    const out: string[] = [];

    for await (const chunk of exportDataGridCsvChunks(grid)) {
      out.push(chunk);
    }

    expect(out.join("")).toBe("name\r\n");
  });

  it("streams a server grid block by block", async () => {
    const requested: number[] = [];
    const grid = createDataGrid<Row, number, string>({
      dataSource: {
        async getRows({ start, end }: { start: number; end: number }) {
          requested.push(start);

          return {
            rows: rows.slice(start, end),
            rowCount: rows.length,
          };
        },
      },
      rowCount: rows.length,
      blockSize: 2,
      columns: [{ id: "name", getValue: (row: Row) => row.name }],
      getRowId: (row: Row) => row.id,
    } as never);
    const out: string[] = [];

    for await (const chunk of exportDataGridCsvChunks(grid, {
      chunkSize: 2,
      formulaGuard: "off",
    })) {
      out.push(chunk);
    }

    expect(requested).toEqual(expect.arrayContaining([0, 2]));
    expect(out.join("")).toContain("Ada");
    expect(out.join("")).toContain("=SUM(A1)");
    grid.dispose();
  });

  it("round-trips export → import through paste planning with one history operation", async () => {
    const written: unknown[] = [];
    const editable = (list: Row[]) => {
      const byId = new Map(list.map((row) => [row.id, row] as const));

      return createDataGrid<Row, number, string>({
        rows: list,
        columns: [
          { id: "name", getValue: (row: Row) => row.name },
          {
            id: "qty",
            getValue: (row) => row.qty,
            clipboardCodec: { parse: (text) => Number(text) },
          },
        ],
        getRowId: (row: Row) => row.id,
        history: { enabled: true, recordCommittedValues: true },
        commitCellChanges: async (changes) => {
          for (const change of changes) {
            written.push([change.cell.rowId, change.cell.columnId, change.value]);
            (byId.get(change.cell.rowId) as unknown as Record<string, unknown>)[
              change.cell.columnId
            ] = change.value;
          }
        },
      });
    };
    const source = editable(rows);
    const csv = exportDataGridCsv(source, { formulaGuard: "off", headers: true });
    const blank = editable(rows.map((row) => ({ ...row, name: "", qty: 0 })));

    blank.selectCell({ rowId: 1, columnId: "name" });

    const result = await importDataGridCsv(blank, csv, { hasHeader: true });

    expect(result.status).toBe("pasted");
    expect(written).toContainEqual([2, "name", 'Say "hi"']);
    expect(written).toContainEqual([4, "name", "multi\nline, comma"]);
    expect(written).toContainEqual([3, "qty", -2]);
    expect((await blank.undo()).status).toBe("undone");
    expect((await blank.undo()).status).toBe("empty");
  });

  it("import reports parse failures and honours the target", async () => {
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "name", getValue: (row: Row) => row.name }],
      getRowId: (row: Row) => row.id,
      commitCellChanges: async () => {},
    });
    const bad = await importDataGridCsv(grid, '"unclosed', { delimiter: "," });

    expect(bad.status).not.toBe("pasted");

    const ok = await importDataGridCsv(grid, "x\ny", {
      target: { rowId: 2, columnId: "name" },
    });

    expect(ok.status).toBe("pasted");
  });
});

describe("download, print and hooks", () => {
  it("downloads through a Blob URL and revokes it", () => {
    vi.useFakeTimers();

    const createObjectURL = vi.fn(() => "blob:x");
    const revokeObjectURL = vi.fn();

    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    downloadText("data.csv", "a,b");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:x");
    expect(document.querySelector("a[download]")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("useDataGridExport binds the helpers and downloads with a BOM", () => {
    const grid = make();
    const createObjectURL = vi.fn(() => "blob:y");
    let blob: Blob | null = null;

    createObjectURL.mockImplementation(((value: Blob) => {
      blob = value;

      return "blob:y";
    }) as never);
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    let api: ReturnType<typeof useDataGridExport<Row, number, string>> | null = null;
    const Probe = (): null => {
      api = useDataGridExport(grid);

      return null;
    };

    render(<Probe />);

    const bound = api as unknown as ReturnType<typeof useDataGridExport<Row, number, string>>;

    expect(bound.toCsv().startsWith("name,qty,extra")).toBe(true);
    expect(bound.getMatrix().rows).toHaveLength(4);
    bound.download("x.csv");
    expect(blob).not.toBeNull();
    vi.unstubAllGlobals();
  });

  it("the print model carries header groups and escapes every value", () => {
    const grid = createDataGrid<Row, number, string>({
      rows: [{ id: 1, name: "<script>alert(1)</script>", qty: 1, parent: null }],
      columns: [
        { id: "name", getValue: (row: Row) => row.name },
        { id: "qty", getValue: (row: Row) => row.qty },
      ],
      getRowId: (row: Row) => row.id,
      modules: [columnLayout({ groups: [{ id: "Info", children: ["name", "qty"] }] })] as never,
    });
    const model = getDataGridPrintModel(grid, { getHeader: (id: string) => `${id}<b>` });

    expect(model.headerRows).toHaveLength(2);
    expect(model.headerRows[0]).toEqual([{ label: "Info", colSpan: 2 }]);
    expect(model.headerRows[1]?.map((cell) => cell.label)).toEqual(["name<b>", "qty<b>"]);

    const html = printModelToHtml(model);

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('colspan="2"');
  });

  it("printDataGrid sanitizes styles and removes the hidden iframe if win.print throws", () => {
    const grid = createDataGrid<Row, number, string>({
      rows: [{ id: 1, name: "Ada", qty: 1, parent: null }],
      columns: [
        { id: "name", getValue: (row: Row) => row.name },
        { id: "qty", getValue: (row: Row) => row.qty },
      ],
      getRowId: (row: Row) => row.id,
    });

    const originalCreate = document.createElement.bind(document);
    let capturedFrame: HTMLIFrameElement | null = null;
    const createSpy = vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const el = originalCreate(tagName);
      if (tagName.toLowerCase() === "iframe") {
        capturedFrame = el as HTMLIFrameElement;
        const fakeDoc = document.implementation.createHTMLDocument("print");
        Object.defineProperty(el, "contentDocument", { value: fakeDoc, configurable: true });
        Object.defineProperty(el, "contentWindow", {
          value: {
            addEventListener: vi.fn(),
            focus: vi.fn(),
            print: () => {
              throw new Error("print blocked");
            },
          },
          configurable: true,
        });
      }
      return el;
    });

    try {
      expect(() =>
        printDataGrid(grid, {
          title: "Orders",
          styles:
            "@import url('https://evil.example/x.css'); body { color: black; }</style><script>alert(1)</script>",
        }),
      ).toThrow("print blocked");

      expect(capturedFrame).not.toBeNull();
      expect(capturedFrame!.isConnected).toBe(false);
      const styleText = capturedFrame!.contentDocument?.querySelector("style")?.textContent ?? "";
      expect(styleText).not.toContain("@import");
      expect(styleText).not.toContain("</style");
      expect(capturedFrame!.contentDocument?.querySelector("table td")?.textContent).toBe("Ada");
    } finally {
      createSpy.mockRestore();
      grid.dispose();
    }
  });
});
