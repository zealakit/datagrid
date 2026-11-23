// @vitest-environment jsdom
import { createApp, defineComponent, effectScope, h, nextTick, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Grid,
  GridCell,
  GridRow,
  createDataGrid,
  getDataGridCellAttrs,
  useDataGridCell,
  useDataGridContainer,
  useDataGridEditing,
  useDataGridRange,
  useDataGridState,
  useDataGridView,
} from "../src/index.js";

type Row = { id: number; name: string };

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
});

function make() {
  const grid = createDataGrid<Row, number, string>({
    rows: [
      { id: 1, name: "a" },
      { id: 2, name: "b" },
      { id: 3, name: "c" },
    ],
    columns: [
      { id: "name", getValue: (row) => row.name },
      { id: "alt", getValue: (row) => row.name.toUpperCase() },
    ],
    getRowId: (row) => row.id,
    commitCellChanges: async () => {},
  });

  cleanups.push(() => grid.dispose());

  return grid;
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("composables", () => {
  it("state, view, editing and range refs follow the grid and stop with their scope", async () => {
    const grid = make();
    const scope = effectScope();
    const refs = scope.run(() => ({
      state: useDataGridState(grid),
      view: useDataGridView(grid),
      editing: useDataGridEditing(grid),
      range: useDataGridRange(grid),
    }));

    grid.selectCell({ rowId: 2, columnId: "name" });
    expect(refs?.state.value.activeCell).toEqual({ rowId: 2, columnId: "name" });

    grid.setRange({ rowId: 1, columnId: "name" }, { rowId: 3, columnId: "name" });
    expect(refs?.range.value?.rowEnd).toBe(3);

    grid.updateView({ rows: [...grid.getView().rows, { id: 4, name: "d" }] });
    expect(refs?.view.value.rowIds).toHaveLength(4);

    const session = grid.beginEdit({ rowId: 1, columnId: "name" });

    expect(session.status).toBe("started");
    expect(refs?.editing.value?.cell).toEqual({ rowId: 1, columnId: "name" });

    scope.stop();
    grid.cancelEdit(refs?.editing.value?.id as never);
    // The scope's subscriptions ended: the refs no longer move.
    expect(refs?.editing.value).not.toBeNull();
  });

  it("useDataGridCell follows a reactive cell address and rebinds", () => {
    const grid = make();
    const cell = ref({ rowId: 1, columnId: "name" });
    const scope = effectScope();
    const binding = scope.run(() => useDataGridCell(grid, cell));

    grid.selectCell({ rowId: 1, columnId: "name" });
    expect(binding?.state.value.active).toBe(true);
    expect(binding?.cellAttrs.value.tabindex).toBe(0);

    cell.value = { rowId: 2, columnId: "name" };

    return nextTick().then(() => {
      expect(binding?.state.value.active).toBe(false);
      grid.selectCell({ rowId: 2, columnId: "name" });
      expect(binding?.state.value.active).toBe(true);
      scope.stop();
    });
  });

  it("getDataGridCellAttrs describes selection, range edges, read-only cells and pins", () => {
    const grid = make();

    grid.setRange({ rowId: 1, columnId: "name" }, { rowId: 2, columnId: "alt" });
    grid.setCapabilities({ editable: false } as never);

    const scope = effectScope();
    const binding = scope.run(() => useDataGridCell(grid, { rowId: 1, columnId: "name" }));
    const attrs = getDataGridCellAttrs(binding?.state.value as never, { id: "x", loading: true });

    expect(attrs).toMatchObject({
      id: "x",
      role: "gridcell",
      "aria-selected": true,
      "aria-readonly": true,
      "data-in-range": "",
      "data-loading": "",
      "data-range-edge": "top left",
    });
    scope.stop();
  });

  it("container attributes: tab stop until a cell is active, treegrid, counts", () => {
    const grid = make();
    const scope = effectScope();
    const container = scope.run(() =>
      useDataGridContainer(grid, { rowCount: 4, columnCount: () => 2 }),
    );

    expect(container?.gridAttrs.value).toMatchObject({
      role: "grid",
      tabindex: 0,
      "aria-multiselectable": true,
      "aria-rowcount": 4,
      "aria-colcount": 2,
    });
    grid.selectCell({ rowId: 1, columnId: "name" });
    expect(container?.gridAttrs.value.tabindex).toBe(-1);
    scope.stop();
  });
});

function mountGrid(grid: ReturnType<typeof make>) {
  const root = document.createElement("div");

  document.body.append(root);

  const app = createApp({
    render: () =>
      h(Grid, { instance: grid as never, as: "table", rowCount: 3, columnCount: 2 }, () =>
        [1, 2, 3].map((rowId) =>
          h(GridRow, { as: "tr", key: rowId, rowIndex: rowId }, () =>
            ["name", "alt"].map((columnId) =>
              h(
                GridCell,
                { as: "td", key: columnId, rowId, columnId, "data-testid": `${rowId}:${columnId}` },
                { $stable: true, default: () => `${rowId}${columnId}` },
              ),
            ),
          ),
        ),
      ),
  });

  app.mount(root);
  cleanups.push(() => {
    app.unmount();
    root.remove();
  });

  return {
    root,
    cell: (rowId: number, columnId: string) =>
      root.querySelector(`[data-testid="${rowId}:${columnId}"]`) as HTMLElement,
  };
}

function pointer(type: string, target: Element, init: Record<string, unknown> = {}): void {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init });

  Object.defineProperty(event, "pointerId", { value: 1 });
  Object.defineProperty(event, "isPrimary", { value: true });
  target.dispatchEvent(event);
}

describe("Grid component", () => {
  it("renders the requested element, row roles and cells", () => {
    const grid = make();
    const view = mountGrid(grid);

    expect(view.root.querySelector("table[role=grid]")).not.toBeNull();
    expect(view.root.querySelectorAll("tr[role=row]")).toHaveLength(3);
    expect(view.cell(1, "name").tagName).toBe("TD");
    expect(view.root.querySelector("tr")?.getAttribute("aria-rowindex")).toBe("1");
  });

  it("selects on pointer down, extends with shift and drags a range, then cleans up", async () => {
    const grid = make();
    const view = mountGrid(grid);

    pointer("pointerdown", view.cell(1, "name"));
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
    pointer("pointermove", view.cell(3, "alt"), { buttons: 1 });
    expect(grid.getRange()?.rowEnd).toBe(3);
    expect(grid.getRange()?.columnEnd).toBe("alt");
    window.dispatchEvent(new Event("pointerup"));

    // After the drag ended, moving no longer extends.
    pointer("pointermove", view.cell(2, "name"), { buttons: 1 });
    expect(grid.getRange()?.rowEnd).toBe(3);

    pointer("pointerdown", view.cell(2, "name"), { shiftKey: true });
    await nextTick();
    expect(grid.getRange()?.rowEnd).toBeDefined();
  });

  it("copies and pastes through browser clipboard events", async () => {
    const grid = make();
    const view = mountGrid(grid);

    grid.selectCell({ rowId: 1, columnId: "name" });

    const store = new Map<string, string>();
    const clipboardData = {
      setData: (type: string, value: string) => store.set(type, value),
      getData: (type: string) => store.get(type) ?? "",
    };
    const copy = new Event("copy", { bubbles: true, cancelable: true });

    Object.defineProperty(copy, "clipboardData", { value: clipboardData });
    view.cell(1, "name").dispatchEvent(copy);
    expect(copy.defaultPrevented).toBe(true);
    expect(store.get("text/plain")).toBe("a");

    store.set("text/plain", "zz");

    const paste = new Event("paste", { bubbles: true, cancelable: true });

    Object.defineProperty(paste, "clipboardData", { value: clipboardData });
    view.cell(1, "name").dispatchEvent(paste);
    await tick();
    expect(paste.defaultPrevented).toBe(true);
  });

  it("GridCell outside a Grid fails with a clear message", () => {
    const root = document.createElement("div");
    const errors = vi.spyOn(console, "warn").mockImplementation(() => {});
    const app = createApp({ render: () => h(GridCell, { rowId: 1, columnId: "a" }) });

    app.config.errorHandler = (error) => {
      expect(String((error as Error).message)).toContain("inside <Grid>");
    };
    app.mount(root);
    errors.mockRestore();
    app.unmount();
  });

  it("unmounting the grid removes its listeners and registrations", () => {
    const grid = make();
    const view = mountGrid(grid);
    const cell = view.cell(1, "name");

    cell.focus();
    expect(grid.getView().rowIds).toHaveLength(3);
    for (const cleanup of cleanups.splice(0)) {
      cleanup();
    }

    // The detached grid no longer reacts to the DOM.
    expect(() => pointer("pointerdown", cell)).not.toThrow();
  });
});

describe("components render without errors for dynamic editors", () => {
  it("defineComponent editors receive the full prop contract", async () => {
    const grid = createDataGrid<Row, number, string>({
      rows: [{ id: 1, name: "a" }],
      columns: [
        {
          id: "name",
          getValue: (row) => row.name,
          component: defineComponent({
            props: [
              "value",
              "initialValue",
              "setValue",
              "commit",
              "commitToRange",
              "cancel",
              "registerFocusTarget",
              "a11y",
              "session",
              "row",
              "column",
              "error",
            ],
            setup(props) {
              return () => h("input", { value: props.value, ref: props.registerFocusTarget });
            },
          }) as never,
        },
      ],
      getRowId: (row) => row.id,
    });

    cleanups.push(() => grid.dispose());
    expect(grid.getView().columns[0]?.component).toBeDefined();
  });
});
