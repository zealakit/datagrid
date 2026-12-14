// @vitest-environment jsdom
import { StrictMode, useRef } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DataGrid,
  createDataGrid,
  exportDataGridCsvChunks,
  printDataGrid,
  printModelToHtml,
  useDataGridVirtualizer,
} from "../src/index.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type Row = { id: number; name: string };

describe("P0.4 print sanitization, colSpan validation, and iframe cleanup", () => {
  it("blocks CSS hex-escaped @import/url()/-moz-binding and validates colSpan >= 1", () => {
    const html = printModelToHtml({
      headerRows: [
        [
          { label: "A", colSpan: 2 },
          { label: "B", colSpan: -5 },
          { label: "C", colSpan: 1.5 },
        ],
      ],
      columnIds: ["a", "b", "c"],
      rows: [["1", "2", "3"]],
    });

    expect(html).toContain('<th colspan="2">A</th>');
    expect(html).toContain('<th colspan="1">B</th>');
    expect(html).toContain('<th colspan="1">C</th>');

    const grid = createDataGrid<Row, number, string>({
      rows: [{ id: 1, name: "one" }],
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
    });

    vi.useFakeTimers();
    printDataGrid(grid, {
      styles:
        "\\69 mport url(https://evil.test); @\\69mport 'x'; @im@import;port 'y'; background: image-set('z' 1x); \\75 rl(https://evil.test); -moz-binding: url(x);",
    });

    const iframe = document.querySelector("iframe");
    expect(iframe).not.toBeNull();
    const styleText = iframe?.contentDocument?.querySelector("style")?.textContent ?? "";
    expect(styleText).not.toMatch(/url\s*\(/i);
    expect(styleText).not.toMatch(/image-set\s*\(/i);
    expect(styleText).not.toMatch(/@import/i);
    expect(styleText).not.toMatch(/-moz-binding\s*:/i);

    // Deterministic cleanup even when afterprint never fires (timeout fallback)
    vi.advanceTimersByTime(60_000);
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("cleans up print iframe on window focus fallback", () => {
    const grid = createDataGrid<Row, number, string>({
      rows: [{ id: 1, name: "one" }],
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
    });

    printDataGrid(grid);
    expect(document.querySelector("iframe")).not.toBeNull();

    window.dispatchEvent(new Event("focus"));
    expect(document.querySelector("iframe")).toBeNull();
  });
});

describe("P0.5 columnValueGetter prototype guard", () => {
  it("returns empty string for __proto__/constructor/prototype and inherited Object.prototype keys", () => {
    const { container } = render(
      <DataGrid
        rows={[{ id: 1, name: "safe" } as Record<string, unknown>]}
        getRowId={(r) => r.id as number}
        columns={[
          { id: "c1", header: "Proto", accessorKey: "__proto__" as never },
          { id: "c2", header: "Ctor", accessorKey: "constructor" as never },
          { id: "c3", header: "ToStr", accessorKey: "toString" as never },
          { id: "c4", header: "Name", accessorKey: "name" },
        ]}
      />,
    );

    const cells = [...container.querySelectorAll('[role="gridcell"]')].map((el) => el.textContent);
    expect(cells).toEqual(["", "", "", "safe"]);
  });
});

describe("P1.4 exportDataGridCsvChunks selection & cleanup", () => {
  it("streams selection scope chunks without materializing full grid", async () => {
    const grid = createDataGrid<Row, number, string>({
      rows: [
        { id: 1, name: "r1" },
        { id: 2, name: "r2" },
        { id: 3, name: "r3" },
        { id: 4, name: "r4" },
      ],
      columns: [
        { id: "id", getValue: (r) => r.id },
        { id: "name", getValue: (r) => r.name },
      ],
      getRowId: (r) => r.id,
    });

    grid.setRange({ rowId: 2, columnId: "name" }, { rowId: 3, columnId: "name" });

    const chunks: string[] = [];
    for await (const chunk of exportDataGridCsvChunks(grid, {
      scope: "selection",
      chunkSize: 1,
    })) {
      chunks.push(chunk);
    }

    expect(chunks.join("")).toBe("name\r\nr2\r\nr3\r\n");
  });
});

describe("P1.5 virtualizer ref cleanup & React StrictMode", () => {
  it("renders cleanly under React <StrictMode>", () => {
    const { container } = render(
      <StrictMode>
        <DataGrid
          rows={[
            { id: 1, name: "Alpha" },
            { id: 2, name: "Beta" },
          ]}
          getRowId={(r) => r.id}
          columns={[{ id: "name", header: "Name", accessorKey: "name" }]}
        />
      </StrictMode>,
    );

    expect(container.querySelectorAll('[role="gridcell"]').length).toBe(2);
  });

  it("evicts measureRowRef entries when rows unmount or leave the dataset", () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({ id: i, name: `Row ${i}` }));
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
    });

    let measureRowRefFn!: (rowId: number) => (el: HTMLElement | null) => void;

    function Harness() {
      const ref = useRef<HTMLDivElement | null>(null);
      const virt = useDataGridVirtualizer(grid, { scrollElementRef: ref });
      measureRowRefFn = virt.measureRowRef;
      return <div ref={ref} />;
    }

    render(<Harness />);

    const el = document.createElement("div");
    const ref0 = measureRowRefFn(0);
    act(() => {
      ref0(el);
    });
    expect(measureRowRefFn(0)).toBe(ref0);

    // Unmount row 0
    act(() => {
      ref0(null);
    });
    // Re-acquiring ref for row 0 allocates a fresh callback because old one was evicted
    expect(measureRowRefFn(0)).not.toBe(ref0);
  });
});
