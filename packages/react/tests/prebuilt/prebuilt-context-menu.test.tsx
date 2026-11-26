// @vitest-environment jsdom
import { StrictMode, useState } from "react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { DataGrid, createDataGrid } from "../../src/index.js";
import type {
  DataGridCellChange,
  DataGridColumns,
  DataGridContextMenuAction,
  DataGridContextMenuConfig,
} from "../../src/index.js";

type Person = { id: number; name: string; role: string };

const initialRows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text", editable: true },
] satisfies DataGridColumns<Person>;

function cell(container: HTMLElement, rowId: number, columnId: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(
    `[data-row-id="${rowId}"][data-column-id="${columnId}"]`,
  );

  if (!element) {
    throw new Error(`Missing cell ${rowId}/${columnId}.`);
  }

  return element;
}

function renderMenuGrid(
  actions: readonly DataGridContextMenuAction<Person, number, string>[],
  label = "Menu grid",
): {
  readonly container: HTMLElement;
  readonly gridRef: { current: ReturnType<typeof createDataGrid<Person, number, string>> | null };
  readonly onResult: ReturnType<typeof vi.fn>;
} {
  const gridRef: {
    current: ReturnType<typeof createDataGrid<Person, number, string>> | null;
  } = { current: null };
  const onResult = vi.fn();

  function Harness(): ReactElement {
    const [rows, setRows] = useState<readonly Person[]>(initialRows);
    const contextMenu: DataGridContextMenuConfig<Person, number, string> = {
      label: "Cell actions",
      actions,
      onResult,
      render: ({ items, getItemProps }) => (
        <div data-testid="menu-content">
          {items.map((action) => (
            <button
              key={action.id}
              type="button"
              data-testid={`item-${action.id}`}
              {...getItemProps(action)}
            >
              {action.label}
            </button>
          ))}
        </div>
      ),
    };

    return (
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ editing: true, clipboard: true }}
        contextMenu={contextMenu}
        onCellChange={(change: DataGridCellChange<Person, number, string>) => {
          setRows((current) =>
            current.map((row) =>
              row.id === change.cell.rowId ? { ...row, [change.cell.columnId]: change.value } : row,
            ),
          );
        }}
        onCellsChange={(changes) => {
          setRows((current) =>
            changes.reduce(
              (next, change) =>
                next.map((row) =>
                  row.id === change.cell.rowId
                    ? { ...row, [change.cell.columnId]: change.value }
                    : row,
                ),
              current,
            ),
          );
        }}
        onGridReady={(grid) => {
          gridRef.current = grid;
        }}
        aria-label={label}
      />
    );
  }

  const view = render(<Harness />);

  return { container: view.container, gridRef, onResult };
}

afterEach(cleanup);

describe("Prebuilt context menu composition", () => {
  it("opens from a cell right-click with built-in and custom actions", () => {
    const { container } = renderMenuGrid([{ id: "custom", label: "Custom", onSelect: vi.fn() }]);

    fireEvent.contextMenu(cell(container, 1, "name"), { clientX: 20, clientY: 30 });

    const menu = screen.getByRole("menu", { name: "Cell actions" });
    expect(within(menu).getByRole("menuitem", { name: "Copy" })).toBeTruthy();
    expect(within(menu).getByRole("menuitem", { name: "Custom" })).toBeTruthy();
    expect(within(menu).getByTestId("menu-content")).toBeTruthy();
  });

  it("executes a custom action and restores focus", async () => {
    const onSelect = vi.fn();
    const { container, gridRef, onResult } = renderMenuGrid([
      { id: "custom", label: "Custom", onSelect },
    ]);
    const target = cell(container, 1, "name");

    fireEvent.contextMenu(target, { clientX: 20, clientY: 30 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Custom" }));

    await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await waitFor(() => expect(onResult).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(document.activeElement).toBe(target));
    expect(gridRef.current?.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
  });

  it("opens with Shift+F10 and the ContextMenu key", async () => {
    const { container } = renderMenuGrid([], "Keyboard grid");
    const target = cell(container, 1, "name");
    target.focus();

    fireEvent.keyDown(target, { key: "F10", shiftKey: true });
    expect(await screen.findByRole("menu")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    fireEvent.keyDown(target, { key: "ContextMenu" });
    expect(await screen.findByRole("menu")).toBeTruthy();
  });

  it("supports arrow navigation and Escape", async () => {
    const { container } = renderMenuGrid(
      [{ id: "custom", label: "Custom", onSelect: vi.fn() }],
      "Navigation grid",
    );
    fireEvent.contextMenu(cell(container, 1, "name"));
    const menu = await screen.findByRole("menu");
    const items = within(menu).getAllByRole("menuitem");
    const enabled = items.filter((item) => !item.hasAttribute("disabled"));

    await waitFor(() => expect(document.activeElement).toBe(enabled[0]));
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toBe(enabled[1]);
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "End" });
    expect(document.activeElement).toBe(enabled[enabled.length - 1]);
    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("closes on an outside pointerdown without stealing focus back", async () => {
    const { container } = renderMenuGrid([], "Outside grid");
    const target = cell(container, 1, "name");
    fireEvent.contextMenu(target);
    await screen.findByRole("menu");

    fireEvent.pointerDown(document.body, { button: 0, isPrimary: true, pointerType: "mouse" });

    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(document.activeElement).not.toBe(target);
  });

  it("closes on a capture-phase scroll outside the menu", async () => {
    const { container } = renderMenuGrid([], "Scroll grid");
    fireEvent.contextMenu(cell(container, 1, "name"));
    await screen.findByRole("menu");

    const scroller = document.createElement("div");
    scroller.style.overflow = "auto";
    scroller.style.height = "40px";
    const content = document.createElement("div");
    content.style.height = "200px";
    scroller.append(content);
    document.body.append(scroller);

    fireEvent.scroll(scroller);

    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    scroller.remove();
  });

  it("renders disabled actions as disabled and does not execute them", () => {
    const onSelect = vi.fn();
    const { container } = renderMenuGrid([
      { id: "disabled", label: "Disabled", disabled: true, onSelect },
    ]);

    fireEvent.contextMenu(cell(container, 1, "name"));
    const item = screen.getByRole("menuitem", { name: "Disabled" });

    expect(item.hasAttribute("disabled")).toBe(true);
    fireEvent.click(item);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("keeps two Prebuilt context menus independent", async () => {
    const first = renderMenuGrid([], "First menu grid");
    const second = renderMenuGrid([], "Second menu grid");

    fireEvent.contextMenu(cell(first.container, 1, "name"));
    expect(await screen.findByRole("menu")).toBeTruthy();
    fireEvent.pointerDown(document.body, { button: 0, isPrimary: true, pointerType: "mouse" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

    fireEvent.contextMenu(cell(second.container, 2, "role"));
    const menu = await screen.findByRole("menu");

    expect(screen.getAllByRole("menu")).toHaveLength(1);
    expect(within(menu).getByRole("menuitem", { name: "Copy" })).toBeTruthy();
  });

  it("works with an external instance", async () => {
    const grid = createDataGrid<Person, number, string>({
      rows: initialRows,
      columns: [
        { id: "name", getValue: (row) => row.name },
        { id: "role", getValue: (row) => row.role },
      ],
      getRowId: (row) => row.id,
      capabilities: { editable: false, clipboard: { copy: true } },
    });
    const contextMenu: DataGridContextMenuConfig<Person, number, string> = {
      render: ({ items, getItemProps }) => (
        <div>
          {items.map((action) => (
            <button key={action.id} type="button" {...getItemProps(action)}>
              {action.label}
            </button>
          ))}
        </div>
      ),
    };

    const { container } = render(
      <DataGrid instance={grid} contextMenu={contextMenu} aria-label="External menu grid" />,
    );

    fireEvent.contextMenu(cell(container, 1, "name"));
    expect(await screen.findByRole("menu")).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Copy" })).toBeTruthy();
    cleanup();
    grid.dispose();
  });

  it("creates one menu under Strict Mode", async () => {
    const { container } = render(
      <StrictMode>
        <DataGrid
          rows={initialRows}
          columns={columns}
          getRowId={(row) => row.id}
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
          aria-label="Strict menu grid"
        />
      </StrictMode>,
    );

    fireEvent.contextMenu(cell(container, 1, "name"));
    expect(await screen.findAllByRole("menu")).toHaveLength(1);
  });
});
