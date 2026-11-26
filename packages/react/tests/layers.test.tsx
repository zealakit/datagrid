// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createLayer, getTopLayer, type LayerHandle } from "@zealakit/ui-engine";
import { DataGrid } from "../src/index.js";
import type { DataGrid as DataGridInstance, DataGridColumns } from "../src/index.js";

/** `[E13]` the cell editor and the context menu take part in the page's one Escape order. */

type Person = { id: number; name: string };
const rows: readonly Person[] = [{ id: 1, name: "Ada" }];
const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
] satisfies DataGridColumns<Person>;

const dismissed: string[] = [];
const layers: LayerHandle[] = [];

/** A layer standing for a dialog around the grid, or a dropdown opened above the editor. */
function layer(name: string, element: Element = document.createElement("div")): void {
  if (!element.isConnected) document.body.append(element);
  const handle: LayerHandle = createLayer({
    element: element as HTMLElement,
    onDismiss: (reason) => {
      dismissed.push(`${name}:${reason}`);
      handle.release();
    },
  });
  layers.push(handle);
}

function mount(): { grid: () => DataGridInstance<Person, number, string>; container: HTMLElement } {
  const ref: { current: DataGridInstance<Person, number, string> | null } = { current: null };
  const view = render(
    <DataGrid<Person, number>
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
      features={{ editing: true }}
      editingBehavior={{ startOnDoubleClick: true }}
      onCellChange={() => {}}
      contextMenu={{
        render: ({ items, getItemProps }) =>
          items.map((item) => (
            <button key={item.id} type="button" {...getItemProps(item)}>
              {item.label}
            </button>
          )),
      }}
      onGridReady={(grid) => {
        ref.current = grid;
      }}
    />,
  );
  return { grid: () => ref.current!, container: view.container };
}

const nameCell = (container: HTMLElement): HTMLElement =>
  container.querySelector<HTMLElement>('[data-row-id="1"][data-column-id="name"]')!;
const escape = (): void => {
  act(() => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  });
};

afterEach(() => {
  cleanup();
  for (const handle of layers.splice(0).reverse()) handle.release();
  dismissed.length = 0;
  document.body.replaceChildren();
});

describe("grid layers", () => {
  it("[E13] three Escapes close a dropdown above the editor, then the edit, then the dialog", () => {
    const { grid, container } = mount();
    layer("dialog", container);
    fireEvent.doubleClick(nameCell(container));
    expect(screen.getByRole("textbox")).toBeTruthy();
    layer("dropdown");
    escape();
    expect(dismissed).toEqual(["dropdown:escape-key"]);
    expect(grid().getState().editing).not.toBeNull();

    escape();
    expect(grid().getState().editing).toBeNull();
    expect(dismissed).toEqual(["dropdown:escape-key"]);

    escape();
    expect(dismissed).toEqual(["dropdown:escape-key", "dialog:escape-key"]);
  });

  it("[E13] Escape during an IME composition leaves the edit alone", () => {
    const { grid, container } = mount();
    fireEvent.doubleClick(nameCell(container));
    act(() => {
      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape", isComposing: true });
    });
    expect(grid().getState().editing).not.toBeNull();
  });

  it("[E13] the grid holds no layer when nothing is being edited", () => {
    const { container } = mount();
    expect(getTopLayer()).toBeNull();
    fireEvent.doubleClick(nameCell(container));
    expect(getTopLayer()).not.toBeNull();
    escape();
    expect(getTopLayer()).toBeNull();
  });

  it("[DG-CM] Escape closes the context menu only, then reaches the dialog around the grid", () => {
    const { container } = mount();
    layer("dialog", container);
    fireEvent.contextMenu(nameCell(container), { clientX: 20, clientY: 30 });
    expect(screen.getByRole("menu")).toBeTruthy();

    escape();
    expect(screen.queryByRole("menu")).toBeNull();
    expect(dismissed).toEqual([]);

    escape();
    expect(dismissed).toEqual(["dialog:escape-key"]);
  });

  it("[DG-CM] a press outside closes the menu; a right press elsewhere still closes it", () => {
    const { container } = mount();
    const outside = document.createElement("p");
    document.body.append(outside);

    fireEvent.contextMenu(nameCell(container), { clientX: 20, clientY: 30 });
    act(() => {
      fireEvent.pointerDown(outside, { button: 0, pointerType: "mouse", isPrimary: true });
    });
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.contextMenu(nameCell(container), { clientX: 20, clientY: 30 });
    act(() => {
      fireEvent.pointerDown(outside, { button: 2, pointerType: "mouse", isPrimary: true });
      fireEvent.contextMenu(outside);
    });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(getTopLayer()).toBeNull();
  });
});
