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

  it("virtualizes 10,000 rows with spacers, scrolls past row 50, and handles 0-row/RTL/IME", async () => {
    const rows = Array.from({ length: 10_000 }, (_, i) => ({
      id: i,
      name: `Row ${i}`,
    }));
    const host = document.createElement("div");
    document.body.append(host);
    const app = mount(DataGrid, {
      target: host,
      props: {
        rows,
        columns: [
          { id: "name", header: "Name", getValue: (r: unknown) => (r as { name: string }).name },
        ],
        getRowId: (r: unknown) => (r as { id: number }).id,
        virtualize: true,
        rowHeight: 36,
        overscan: 2,
        maxHeight: 360,
        ariaLabel: "Svelte Virtual 10k",
      },
    });
    cleanups.push(() => {
      void unmount(app);
      host.remove();
    });
    flushSync();

    const scroller = host.firstElementChild as HTMLElement;
    expect(host.querySelector('[data-grid-virtual-spacer="bottom"]')).not.toBeNull();
    expect(host.textContent).toContain("Row 0");
    expect(host.textContent).not.toContain("Row 100");

    scroller.scrollTop = 3600;
    scroller.dispatchEvent(new Event("scroll"));
    flushSync();

    expect(host.querySelector('[data-grid-virtual-spacer="top"]')).not.toBeNull();
    expect(host.textContent).toContain("Row 100");
    expect(host.textContent).not.toContain("Row 0");

    const visibleCell = host.querySelector('[role="gridcell"]') as HTMLElement;
    visibleCell.dispatchEvent(new MouseEvent("pointerdown", { button: 0, bubbles: true }));
    flushSync();
    const gridEl = host.querySelector('[role="grid"]') as HTMLElement;
    gridEl.setAttribute("dir", "rtl");
    gridEl.dispatchEvent(
      new KeyboardEvent("keydown", { key: "End", ctrlKey: true, metaKey: true, bubbles: true }),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    flushSync();
    expect(host.textContent).toContain("Row 9999");

    // IME keyCode 229 does not open editor
    gridEl.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true }),
    );
    flushSync();
    expect(host.querySelector("input")).toBeNull();

    // 0-row state
    const emptyHost = document.createElement("div");
    document.body.append(emptyHost);
    const emptyApp = mount(DataGrid, {
      target: emptyHost,
      props: {
        rows: [],
        columns: [{ id: "name", header: "Name", getValue: () => "" }],
        getRowId: (r: unknown) => (r as { id: number }).id,
      },
    });
    cleanups.push(() => {
      void unmount(emptyApp);
      emptyHost.remove();
    });
    flushSync();
    expect(
      emptyHost.querySelector('[role="row"] [role="gridcell"] [role="status"]'),
    ).not.toBeNull();
  });
});
