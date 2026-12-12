// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import { attachGridInteractions } from "../src/interaction/attach-grid.js";
import { getInternal } from "../src/shared/internal.js";
import { createCellStateReader } from "../src/state/cell-state.js";

describe("DataGrid embedded mode & HTML clipboard parity", () => {
  it("does not steal focus on mount or passive updateView when embedded", async () => {
    const hostInput = document.createElement("input");
    document.body.append(hostInput);
    hostInput.focus();
    expect(document.activeElement).toBe(hostInput);

    const grid = createDataGrid({
      rows: [{ id: "1", title: "A" }],
      columns: [{ id: "title", getValue: (r) => r.title }],
      getRowId: (r) => r.id,
      embedded: true,
    });

    const container = document.createElement("div");
    document.body.append(container);
    const detach = attachGridInteractions(container, grid);

    grid.updateView({ rows: [{ id: "1", title: "B" }] });
    await Promise.resolve();
    expect(document.activeElement).toBe(hostInput);

    detach();
    hostInput.remove();
    container.remove();
    grid.dispose();
  });

  it("respects ignoreKey, stops propagation on handled keys, and fires onBoundaryExit", () => {
    const onBoundaryExit = vi.fn();
    const grid = createDataGrid({
      rows: [{ id: "1", a: "X", b: "Y" }],
      columns: [
        { id: "a", getValue: (r) => r.a },
        { id: "b", getValue: (r) => r.b },
      ],
      getRowId: (r) => r.id,
      embedded: {
        ignoreKey: (e) => e.key === "F6",
        onBoundaryExit,
      },
    });

    const container = document.createElement("div");
    document.body.append(container);
    const detach = attachGridInteractions(container, grid);

    const parentListener = vi.fn();
    document.body.addEventListener("keydown", parentListener);

    grid.selectCell({ rowId: "1", columnId: "a" });

    // Host shortcut F6 bubbles untouched
    const f6 = new KeyboardEvent("keydown", { key: "F6", bubbles: true, cancelable: true });
    container.dispatchEvent(f6);
    expect(parentListener).toHaveBeenCalledTimes(1);

    // ArrowRight is consumed by grid & stopped from bubbling
    const right = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    });
    container.dispatchEvent(right);
    expect(parentListener).toHaveBeenCalledTimes(1);

    // ArrowUp at row 0 triggers onBoundaryExit("top")
    const up = new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true });
    container.dispatchEvent(up);
    expect(onBoundaryExit).toHaveBeenCalledWith("top", up);

    // Escape outside editing triggers onBoundaryExit("escape")
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    container.dispatchEvent(esc);
    expect(onBoundaryExit).toHaveBeenCalledWith("escape", esc);

    document.body.removeEventListener("keydown", parentListener);
    detach();
    container.remove();
    grid.dispose();
  });

  it("writes text/html on copy and clears selection on outside pointerdown in embedded mode", () => {
    const grid = createDataGrid({
      rows: [{ id: "1", a: "Cell" }],
      columns: [{ id: "a", getValue: (r) => r.a, align: "right" }],
      getRowId: (r) => r.id,
      embedded: true,
    });

    const container = document.createElement("div");
    const outside = document.createElement("button");
    document.body.append(container, outside);
    const detach = attachGridInteractions(container, grid);

    grid.selectCell({ rowId: "1", columnId: "a" });
    expect(grid.getState().selectedCell).not.toBeNull();

    const setData = vi.fn();
    const copyEvent = new Event("copy", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(copyEvent, "clipboardData", {
      value: { setData, getData: () => "" },
    });
    container.dispatchEvent(copyEvent);
    expect(setData).toHaveBeenCalledWith("text/plain", "Cell");
    expect(setData).toHaveBeenCalledWith(
      "text/html",
      expect.stringContaining('data-align="right"'),
    );

    outside.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(grid.getState().selectedCell).toBeNull();

    detach();
    container.remove();
    outside.remove();
    grid.dispose();
  });

  it("updates cell-state reader alignment immediately during updateView({ columns })", () => {
    const getVal = (r: { id: string; a: string }) => r.a;
    const grid = createDataGrid({
      rows: [{ id: "1", a: "Cell" }],
      columns: [{ id: "a", getValue: getVal, align: "left" }],
      getRowId: (r) => r.id,
    });

    const cell = { rowId: "1", columnId: "a" };
    const read = createCellStateReader(getInternal(grid), cell);
    expect(read().align).toBe("left");

    const observedAligns: Array<string | undefined> = [];
    grid.subscribeCell(cell, () => {
      observedAligns.push(read().align);
    });

    grid.updateView({
      columns: [{ id: "a", getValue: getVal, align: "right", verticalAlign: "middle" }],
    });

    expect(observedAligns).toEqual(["right"]);
    expect(read().align).toBe("right");
    expect(read().verticalAlign).toBe("middle");

    grid.dispose();
  });

  it("stops propagation for handled tree keys in embedded mode", () => {
    const setExpanded = vi.fn();
    const grid = createDataGrid({
      rows: [{ id: "1", name: "Parent" }],
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
      embedded: true,
      modules: [
        {
          name: "tree",
          init: () => ({
            api: {
              getRowInfo: () => ({ canExpand: true, expanded: false, parentId: null }),
              setExpanded,
            },
          }),
        },
      ],
    });

    const container = document.createElement("div");
    document.body.append(container);
    const detach = attachGridInteractions(container, grid);

    const parentListener = vi.fn();
    document.body.addEventListener("keydown", parentListener);

    grid.selectCell({ rowId: "1", columnId: "name" });
    const right = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    });
    container.dispatchEvent(right);

    expect(setExpanded).toHaveBeenCalledWith("1", true);
    expect(right.defaultPrevented).toBe(true);
    expect(parentListener).not.toHaveBeenCalled();

    document.body.removeEventListener("keydown", parentListener);
    detach();
    container.remove();
    grid.dispose();
  });
});
