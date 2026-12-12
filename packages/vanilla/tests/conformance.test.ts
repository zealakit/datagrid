// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  announceDataGrid,
  attachDataGridCell,
  attachDataGridContainer,
  attachDataGridEditor,
  createDataGrid,
} from "../src/index.js";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const fn of cleanups.splice(0)) {
    fn();
  }
});

describe("Vanilla DOM adapter", () => {
  it("attaches container, cells, and editor with roving tabindex and keyboard selection", () => {
    const host = document.createElement("div");
    const rowEl = document.createElement("div");
    rowEl.setAttribute("role", "row");
    const cellA = document.createElement("div");
    const cellB = document.createElement("div");
    rowEl.append(cellA, cellB);
    host.append(rowEl);
    document.body.append(host);

    const grid = createDataGrid({
      rows: [{ id: 1, a: "alpha", b: "beta" }],
      columns: [
        { id: "a", getValue: (r) => r.a },
        { id: "b", getValue: (r) => r.b },
      ],
      getRowId: (r) => r.id,
    });

    const c1 = attachDataGridContainer(host, { grid, rowCount: 1, columnCount: 2 });
    const c2 = attachDataGridCell(cellA, { grid, cell: { rowId: 1, columnId: "a" } });
    const c3 = attachDataGridCell(cellB, { grid, cell: { rowId: 1, columnId: "b" } });
    const c4 = announceDataGrid(grid);

    cleanups.push(c1, c2, c3, c4, () => {
      grid.dispose();
      host.remove();
    });

    expect(host.getAttribute("role")).toBe("grid");
    expect(cellA.getAttribute("role")).toBe("gridcell");
    grid.selectCell({ rowId: 1, columnId: "a" });
    expect(cellA.getAttribute("tabindex")).toBe("0");
    expect(cellB.getAttribute("tabindex")).toBe("-1");

    grid.selectCell({ rowId: 1, columnId: "b" });
    expect(cellA.getAttribute("tabindex")).toBe("-1");
    expect(cellB.getAttribute("tabindex")).toBe("0");

    const input = document.createElement("input");
    host.append(input);
    const detachEditor = attachDataGridEditor(grid, { rowId: 1, columnId: "a" }, input);
    detachEditor();
  });

  it("handles 0-row grids, RTL arrow mirroring, IME keyCode 229, and Escape dismissal", async () => {
    const emptyHost = document.createElement("div");
    document.body.append(emptyHost);
    const emptyGrid = createDataGrid({
      rows: [],
      columns: [{ id: "a", getValue: () => "" }],
      getRowId: (r: { id: number }) => r.id,
    });
    const detachEmpty = attachDataGridContainer(emptyHost, { grid: emptyGrid });
    expect(emptyHost.getAttribute("tabindex")).toBe("-1");
    detachEmpty();
    emptyGrid.dispose();
    emptyHost.remove();

    const host = document.createElement("div");
    host.setAttribute("dir", "rtl");
    const cellA = document.createElement("div");
    const cellB = document.createElement("div");
    host.append(cellA, cellB);
    document.body.append(host);

    const grid = createDataGrid({
      rows: [{ id: 1, a: "alpha", b: "beta" }],
      columns: [
        { id: "a", getValue: (r) => r.a },
        { id: "b", getValue: (r) => r.b },
      ],
      getRowId: (r) => r.id,
      commitEdit: () => {},
    });

    const c1 = attachDataGridContainer(host, { grid });
    const c2 = attachDataGridCell(cellA, { grid, cell: { rowId: 1, columnId: "a" } });
    const c3 = attachDataGridCell(cellB, { grid, cell: { rowId: 1, columnId: "b" } });
    cleanups.push(c1, c2, c3, () => {
      grid.dispose();
      host.remove();
    });

    grid.selectCell({ rowId: 1, columnId: "a" });
    // In RTL, ArrowLeft moves forward to column "b"
    host.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(grid.getState().activeCell?.columnId).toBe("b");

    // IME keyCode 229 does not open edit
    host.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true }));
    expect(grid.getState().editing).toBeNull();

    // Escape on editor layer cancels edit
    grid.beginEdit({ rowId: 1, columnId: "a" });
    const input = document.createElement("input");
    cellA.append(input);
    const detachEditor = attachDataGridEditor(grid, { rowId: 1, columnId: "a" }, input);
    cleanups.push(detachEditor);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await Promise.resolve();
    expect(grid.getState().editing).toBeNull();
  });

  it("restores inline styles on container and cell cleanup", () => {
    const host = document.createElement("div");
    host.style.maxWidth = "600px";
    host.style.overflowX = "hidden";
    const cell = document.createElement("div");
    cell.style.textAlign = "left";
    cell.style.verticalAlign = "top";
    host.append(cell);
    document.body.append(host);

    const grid = createDataGrid({
      rows: [{ id: 1, a: "alpha" }],
      columns: [{ id: "a", getValue: (r) => r.a, align: "center", verticalAlign: "bottom" }],
      getRowId: (r) => r.id,
      embedded: { maxHeight: 300 },
    });

    const detachContainer = attachDataGridContainer(host, { grid });
    const detachCell = attachDataGridCell(cell, { grid, cell: { rowId: 1, columnId: "a" } });

    expect(host.style.maxWidth).toBe("100%");
    expect(host.style.overflowX).toBe("auto");
    expect(host.style.maxHeight).toBe("300px");
    expect(cell.style.textAlign).toBe("center");
    expect(cell.style.verticalAlign).toBe("bottom");

    detachCell();
    detachContainer();

    expect(host.style.maxWidth).toBe("600px");
    expect(host.style.overflowX).toBe("hidden");
    expect(host.style.maxHeight).toBe("");
    expect(cell.style.textAlign).toBe("left");
    expect(cell.style.verticalAlign).toBe("top");

    grid.dispose();
    host.remove();
  });
});
