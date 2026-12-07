// @vitest-environment jsdom
import { createApp, defineComponent, h, nextTick } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import {
  DataGrid,
  GridBody,
  GridColumnHeader,
  GridColumnResizeHandle,
  GridCornerHeader,
  GridHeader,
  GridHeaderRow,
  GridRowHeader,
  GridRowResizeHandle,
  GridSelectableColumnHeader,
  createDataGrid,
  dataGridMessagesEn,
  dataGridMessagesVi,
  dataGridMessagesZhCN,
  useDataGridAnnouncements,
  useDataGridClipboard,
  useDataGridColumnIds,
  useDataGridColumnSize,
  useDataGridExport,
  useDataGridHistory,
  useDataGridLayoutState,
  useDataGridModule,
  useDataGridRowIds,
  useDataGridRowSize,
  useDataGridSelection,
  useDataGridSizing,
} from "../src/index.js";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const fn of cleanups.splice(0)) {
    fn();
  }
});

describe("Vue 3-tier adapter", () => {
  it("renders Prebuilt <DataGrid> with header, rows, cells, and announcements", async () => {
    const host = document.createElement("div");
    document.body.append(host);

    const rows = [
      { id: 1, name: "Ada" },
      { id: 2, name: "Grace" },
    ];
    const columns = [
      { id: "name", header: "Name", getValue: (row: { name: string }) => row.name, editable: true },
    ];

    const App = defineComponent({
      setup() {
        return () =>
          h(DataGrid, {
            rows,
            columns: columns as never,
            getRowId: (r: unknown) => (r as { id: number }).id,
            ariaLabel: "People",
          });
      },
    });

    const app = createApp(App);
    app.mount(host);
    cleanups.push(() => {
      app.unmount();
      host.remove();
    });
    await nextTick();

    expect(host.querySelector('[role="grid"]')?.getAttribute("aria-label")).toBe("People");
    expect(host.querySelectorAll('[role="columnheader"]').length).toBe(1);
    expect(host.querySelectorAll('[role="gridcell"]').length).toBe(2);

    const firstCell = host.querySelector('[role="gridcell"]') as HTMLElement;
    firstCell.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await nextTick();
    const input = host.querySelector("input") as HTMLInputElement | null;
    if (input) {
      input.value = "Linus";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await nextTick();
    }
    firstCell.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await nextTick();
    const input2 = host.querySelector("input") as HTMLInputElement | null;
    if (input2) {
      input2.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await nextTick();
    }
  });

  it("exposes composables and Base Components cleanly", async () => {
    const grid = createDataGrid({
      rows: [{ id: 1, name: "Ada" }],
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
    });

    const host = document.createElement("div");
    document.body.append(host);

    const App = defineComponent({
      setup() {
        const sel = useDataGridSelection(grid);
        const rowIds = useDataGridRowIds(grid);
        const colIds = useDataGridColumnIds(grid);
        const mod = useDataGridModule(grid, "none");
        const sizing = useDataGridSizing(grid);
        const colSize = useDataGridColumnSize(grid, "name");
        const rowSize = useDataGridRowSize(grid, 1);
        const history = useDataGridHistory(grid);
        const clipboard = useDataGridClipboard(grid);
        const announcements = useDataGridAnnouncements(grid);
        const layout = useDataGridLayoutState(grid);
        const exp = useDataGridExport(grid);

        expect(rowIds.value).toEqual([1]);
        expect(colIds.value).toEqual(["name"]);
        expect(mod.api).toBeUndefined();
        expect(sel.value.activeCell).toBeNull();
        expect(sizing.value.columnWidths.size).toBe(0);
        expect(typeof colSize.width.value).toBe("number");
        expect(typeof rowSize.height.value).toBe("number");
        colSize.setWidth(220);
        colSize.resetWidth();
        rowSize.setHeight(48);
        rowSize.resetHeight();
        expect(history.state.value.undoDepth).toBe(0);
        history.undo();
        history.redo();
        history.clearHistory();
        expect(typeof clipboard.copy).toBe("function");
        clipboard.copy();
        void clipboard.cut();
        void clipboard.pasteText("Ada");
        void clipboard.clearSelection();
        expect(typeof announcements.announce).toBe("function");
        announcements.announce("Hello");
        const snap = layout.getLayout();
        expect(snap.version).toBe(1);
        expect(layout.setLayout(snap).status).toBe("unchanged");
        expect(exp.exportCsv()).toContain("Ada");
        expect(exp.getMatrix().rows.length).toBe(1);
        void exp.importCsv("Ada");

        return () =>
          h("div", [
            h(GridHeader, null, () =>
              h(GridHeaderRow, null, () => [
                h(GridCornerHeader, { instance: grid }),
                h(GridCornerHeader),
                h(GridColumnHeader, { colIndex: 1, sortDirection: "asc" }, () => "Name"),
                h(GridColumnHeader, null, () => "Plain"),
                h(GridSelectableColumnHeader, { instance: grid, columnId: "name" }, () => "Sel"),
                h(GridColumnResizeHandle, { as: "div" }),
              ]),
            ),
            h(GridBody, null, () => [
              h(GridRowHeader, { instance: grid, rowId: 1 }, () => "1"),
              h(GridRowHeader, null, () => "2"),
              h(GridRowResizeHandle, { as: "div" }),
            ]),
          ]);
      },
    });

    const app = createApp(App);
    app.mount(host);
    cleanups.push(() => {
      app.unmount();
      host.remove();
      grid.dispose();
    });
    await nextTick();
    host.querySelectorAll('[role="columnheader"]').forEach((el) => (el as HTMLElement).click());
    host.querySelectorAll('[role="rowheader"]').forEach((el) => (el as HTMLElement).click());

    expect(dataGridMessagesEn.noRows).toBeTruthy();
    expect(dataGridMessagesVi.noRows).toBeTruthy();
    expect(dataGridMessagesZhCN.noRows).toBeTruthy();
    expect(host.querySelector('[role="separator"]')).not.toBeNull();

    const disabledAnnouncements = useDataGridAnnouncements(grid, { enabled: false });
    disabledAnnouncements.announce("");
    const formattedAnnouncements = useDataGridAnnouncements(grid, {
      format: () => "Custom",
    });
    formattedAnnouncements.announce("Custom");

    const customHost = document.createElement("div");
    document.body.append(customHost);
    const customApp = createApp({
      setup() {
        return () =>
          h(
            DataGrid,
            {
              rows: [{ id: 1, name: "Ada" }],
              columns: [
                {
                  id: "name",
                  header: "Name",
                  getValue: (r: unknown) => (r as { name: string }).name,
                },
              ] as never,
              getRowId: (r: unknown) => (r as { id: number }).id,
              ariaLabel: "Slotted",
            },
            {
              header: ({ column }: { column: { header?: string } }) =>
                h("span", column.header ?? ""),
              cell: ({ value }: { value: unknown }) => h("strong", String(value)),
            },
          );
      },
    });
    customApp.mount(customHost);
    cleanups.push(() => {
      customApp.unmount();
      customHost.remove();
    });
    await nextTick();
    expect(customHost.querySelector("strong")?.textContent).toBe("Ada");

    const emptyHost = document.createElement("div");
    document.body.append(emptyHost);
    const emptyApp = createApp({
      setup() {
        return () =>
          h(DataGrid, {
            rows: [],
            columns: [{ id: "name", header: "Name", getValue: () => "" }] as never,
            getRowId: (r: unknown) => (r as { id: number }).id,
          });
      },
    });
    emptyApp.mount(emptyHost);
    cleanups.push(() => {
      emptyApp.unmount();
      emptyHost.remove();
    });
    await nextTick();
    expect(
      emptyHost.querySelector('[role="row"] [role="gridcell"] [role="status"]'),
    ).not.toBeNull();
  });

  it("virtualizes 10,000 rows with spacers, scrolls past row 50, and handles RTL/IME", async () => {
    const rows = Array.from({ length: 10_000 }, (_, i) => ({
      id: i,
      name: `Row ${i}`,
    }));
    const host = document.createElement("div");
    document.body.append(host);
    const app = createApp({
      setup() {
        return () =>
          h(DataGrid, {
            rows,
            columns: [
              {
                id: "name",
                header: "Name",
                getValue: (r: unknown) => (r as { name: string }).name,
              },
            ] as never,
            getRowId: (r: unknown) => (r as { id: number }).id,
            virtualize: true,
            rowHeight: 36,
            overscan: 2,
            maxHeight: 360,
            ariaLabel: "Virtual 10k",
          });
      },
    });
    app.mount(host);
    cleanups.push(() => {
      app.unmount();
      host.remove();
    });
    await nextTick();

    const scroller = host.firstElementChild as HTMLElement;
    expect(host.querySelector('[data-grid-virtual-spacer="bottom"]')).not.toBeNull();
    expect(host.textContent).toContain("Row 0");
    expect(host.textContent).not.toContain("Row 100");

    // Scroll to row 100 (100 * 36 = 3600)
    scroller.scrollTop = 3600;
    scroller.dispatchEvent(new Event("scroll"));
    await nextTick();

    expect(host.querySelector('[data-grid-virtual-spacer="top"]')).not.toBeNull();
    expect(host.textContent).toContain("Row 100");
    expect(host.textContent).not.toContain("Row 0");

    // Select a visible cell, then Ctrl+End jumps to last row via scrollToCell
    const visibleCell = host.querySelector('[role="gridcell"]') as HTMLElement;
    visibleCell.dispatchEvent(new MouseEvent("pointerdown", { button: 0, bubbles: true }));
    await nextTick();
    const gridEl = host.querySelector('[role="grid"]') as HTMLElement;
    gridEl.setAttribute("dir", "rtl");
    gridEl.dispatchEvent(
      new KeyboardEvent("keydown", { key: "End", ctrlKey: true, metaKey: true, bubbles: true }),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    await nextTick();
    expect(host.textContent).toContain("Row 9999");

    // IME keyCode 229 is ignored by grid keydown
    const before = scroller.scrollTop;
    gridEl.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true }),
    );
    await nextTick();
    expect(scroller.scrollTop).toBe(before);
    expect(host.querySelector("input")).toBeNull();
  });
});
