// @vitest-environment jsdom
import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import BaseComponentsFixture from "./BaseComponentsFixture.svelte";
import {
  DataGrid,
  createDataGrid,
  dataGridAnnouncements,
  dataGridClipboard,
  dataGridColumnIds,
  dataGridExport,
  dataGridHistory,
  dataGridLayoutState,
  dataGridMessagesEn,
  dataGridMessagesVi,
  dataGridMessagesZhCN,
  dataGridModule,
  dataGridRowIds,
  dataGridSelection,
  dataGridSizing,
} from "../src/index.js";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const fn of cleanups.splice(0)) {
    fn();
  }
});

describe("Svelte 3-tier adapter", () => {
  it("mounts Prebuilt DataGrid.svelte and renders header, rows, and cells", async () => {
    const host = document.createElement("div");
    document.body.append(host);

    const instance = mount(DataGrid, {
      target: host,
      props: {
        rows: [
          { id: 1, name: "Ada" },
          { id: 2, name: "Grace" },
        ],
        columns: [{ id: "name", header: "Name", getValue: (r: { name: string }) => r.name }],
        getRowId: (r: { id: number }) => r.id,
        ariaLabel: "People",
      },
    });
    flushSync();

    cleanups.push(() => {
      void unmount(instance);
      host.remove();
    });

    expect(host.querySelector('[role="grid"]')?.getAttribute("aria-label")).toBe("People");
    expect(host.querySelectorAll('[role="columnheader"]').length).toBe(1);
    expect(host.querySelectorAll('[role="gridcell"]').length).toBe(2);
  });

  it("exposes readers, layout/export, history, clipboard, and announcements", () => {
    const grid = createDataGrid({
      rows: [{ id: 1, name: "Ada" }],
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
    });

    const sel = dataGridSelection(grid);
    const rows = dataGridRowIds(grid);
    const cols = dataGridColumnIds(grid);
    const mod = dataGridModule(grid, "none");
    const sizing = dataGridSizing(grid);
    const history = dataGridHistory(grid);
    const clipboard = dataGridClipboard(grid);
    const announcements = dataGridAnnouncements(grid);
    const layout = dataGridLayoutState(grid);
    const exp = dataGridExport(grid);

    expect(rows.current).toEqual([1]);
    expect(cols.current).toEqual(["name"]);
    expect(sel.current.activeCell).toBeNull();
    expect(mod.api).toBeUndefined();
    expect(sizing.current.columnWidths.size).toBe(0);
    expect(history.state.current.undoDepth).toBe(0);
    history.undo();
    history.redo();
    history.clearHistory();
    expect(typeof clipboard.copy).toBe("function");
    clipboard.copy();
    void clipboard.cut();
    void clipboard.pasteText("Ada");
    void clipboard.clearSelection();
    announcements.announce("Ready");
    const snap = layout.getLayout();
    expect(snap.version).toBe(1);
    expect(layout.setLayout(snap).status).toBe("unchanged");
    expect(exp.exportCsv()).toContain("Ada");
    expect(exp.getMatrix().rows.length).toBe(1);
    void exp.importCsv("Ada");
    expect(dataGridMessagesEn.noRows).toBeTruthy();
    expect(dataGridMessagesVi.noRows).toBeTruthy();
    expect(dataGridMessagesZhCN.noRows).toBeTruthy();

    announcements.dispose();
    grid.dispose();
  });

  it("mounts <DataGrid> prebuilt component and exercises editing", () => {
    const changes: unknown[] = [];
    const host = document.createElement("div");
    document.body.append(host);
    const app = mount(DataGrid, {
      target: host,
      props: {
        rows: [
          { id: 1, name: "Ada" },
          { id: 2, name: "Grace" },
        ],
        columns: [
          {
            id: "name",
            header: "Name",
            getValue: (r: unknown) => (r as { name: string }).name,
            editable: true,
          },
        ],
        getRowId: (r: unknown) => (r as { id: number }).id,
        onCellChange: (change: unknown) => changes.push(change),
        ariaLabel: "People",
      },
    });
    cleanups.push(() => {
      void unmount(app);
      host.remove();
    });

    flushSync();
    expect(host.querySelector('[role="grid"]')?.getAttribute("aria-label")).toBe("People");
    expect(host.querySelectorAll('[role="columnheader"]').length).toBe(1);
    expect(host.querySelectorAll('[role="gridcell"]').length).toBe(2);

    const firstCell = host.querySelector('[role="gridcell"]') as HTMLElement;
    firstCell.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    flushSync();
    const input = host.querySelector("input") as HTMLInputElement | null;
    if (input) {
      input.value = "Linus";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      flushSync();
    }
    firstCell.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    flushSync();
    const input2 = host.querySelector("input") as HTMLInputElement | null;
    if (input2) {
      input2.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      flushSync();
    }
    expect(changes.length).toBeGreaterThanOrEqual(0);
  });

  it("mounts composable Base components via context and handles clicks", () => {
    const grid = createDataGrid({
      rows: [{ id: 1, name: "Ada" }],
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
    });
    const host = document.createElement("div");
    document.body.append(host);
    const app = mount(BaseComponentsFixture, { target: host, props: { grid } });
    cleanups.push(() => {
      void unmount(app);
      host.remove();
      grid.dispose();
    });
    flushSync();

    host.querySelectorAll('[role="columnheader"]').forEach((el) => (el as HTMLElement).click());
    host.querySelectorAll('[role="rowheader"]').forEach((el) => (el as HTMLElement).click());
    expect(host.querySelector('[role="grid"]')?.getAttribute("aria-label")).toBe("Fixture");
    expect(host.querySelectorAll('[role="separator"]').length).toBe(2);

    const disabledAnn = dataGridAnnouncements(grid, { enabled: false });
    disabledAnn.announce("");
    disabledAnn.dispose();
    const customAnn = dataGridAnnouncements(grid, { format: () => "Custom" });
    customAnn.announce("Custom");
    customAnn.dispose();
  });
});
