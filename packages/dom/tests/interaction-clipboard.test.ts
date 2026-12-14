// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import { attachGridInteractions } from "../src/interaction/attach-grid.js";
import { getInternal } from "../src/shared/internal.js";

describe("DOM interaction clipboard & server timer hygiene", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("writes text/plain synchronously on cut before async store mutation finishes", async () => {
    let resolveCut: (() => void) | undefined;
    const grid = createDataGrid({
      rows: [{ id: 1, name: "Ada" }],
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
      commitCellChanges: () =>
        new Promise<void>((resolve) => {
          resolveCut = resolve;
        }),
    });

    const el = document.createElement("div");
    document.body.append(el);
    const detach = attachGridInteractions(el, grid);

    grid.selectCell({ rowId: 1, columnId: "name" });

    const setData = vi.fn();
    const cutEvent = new Event("cut", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(cutEvent, "clipboardData", {
      value: { setData, getData: () => "" },
    });

    el.dispatchEvent(cutEvent);

    // Must be called synchronously during the cut event dispatch!
    expect(setData).toHaveBeenCalledTimes(3);
    expect(setData).toHaveBeenCalledWith("text/plain", "Ada");
    expect(setData).toHaveBeenCalledWith("text/html", expect.stringContaining("Ada"));
    expect(setData).toHaveBeenCalledWith("application/x-zealakit-datagrid", expect.any(String));
    expect(cutEvent.defaultPrevented).toBe(true);

    resolveCut?.();
    await Promise.resolve();
    detach();
    grid.dispose();
    el.remove();
  });

  it("cancels pending confirm() timer when createServerDataGrid is disposed", async () => {
    vi.useFakeTimers();
    const getRowsSpy = vi.fn(async () => ({
      rows: [{ id: 1, name: "Ada" }],
      rowCount: 1,
    }));

    const grid = createDataGrid({
      dataSource: { getRows: getRowsSpy },
      blockSize: 10,
      getRowId: (r: { id: number; name: string }) => r.id,
      columns: [{ id: "name", getValue: (r) => r.name }],
      commitEdit: async () => {},
    });

    await vi.runAllTimersAsync();
    getRowsSpy.mockClear();

    grid.beginEdit({ rowId: 1, columnId: "name" });
    const session = grid.getState().editing!;
    grid.updateDraft(session.id, "Grace");
    await grid.commitEdit(session.id);

    // Dispose before the 0ms confirm() timer fires
    grid.dispose();
    await vi.runAllTimersAsync();

    expect(getRowsSpy).not.toHaveBeenCalled();
  });

  it("calls store.copySelection and store.createCutPlan only once per clipboard event", async () => {
    const grid = createDataGrid({
      rows: [{ id: 1, name: "Ada" }],
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
      commitCellChanges: () => {},
    });

    const internal = getInternal(grid);
    const copySpy = vi.spyOn(internal.store, "copySelection");
    const cutPlanSpy = vi.spyOn(internal.store, "createCutPlan");

    const el = document.createElement("div");
    document.body.append(el);
    const detach = attachGridInteractions(el, grid);

    grid.selectCell({ rowId: 1, columnId: "name" });

    const setData = vi.fn();
    const copyEvent = new Event("copy", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(copyEvent, "clipboardData", {
      value: { setData, getData: () => "" },
    });
    el.dispatchEvent(copyEvent);
    expect(copySpy).toHaveBeenCalledTimes(1);

    const cutEvent = new Event("cut", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(cutEvent, "clipboardData", {
      value: { setData, getData: () => "" },
    });
    el.dispatchEvent(cutEvent);
    expect(cutPlanSpy).toHaveBeenCalledTimes(1);

    await Promise.resolve();
    detach();
    grid.dispose();
    el.remove();
  });
});
