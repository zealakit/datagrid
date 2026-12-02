import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { createLayer, getTopLayer, type LayerHandle } from "@zealakit/ui-engine";
import { DataGrid } from "../../src/index.js";
import type { DataGridColumns } from "../../src/index.js";

/** `[E13]` with real keys and a real pointer: Escape closes one thing at a time. */

type User = { id: number; name: string };
const rows: readonly User[] = [{ id: 1, name: "Ada" }];
const columns = [
  { id: "name", header: "Name", accessorKey: "name", editable: true },
] satisfies DataGridColumns<User>;

let host: HTMLDivElement;
let root: Root;
const layers: LayerHandle[] = [];
const dismissed: string[] = [];

function layer(name: string, element: HTMLElement): void {
  const handle: LayerHandle = createLayer({
    element,
    onDismiss: (reason) => {
      dismissed.push(`${name}:${reason}`);
      handle.release();
    },
  });
  layers.push(handle);
}

const cell = (): HTMLElement =>
  host.querySelector<HTMLElement>('[data-row-id="1"][data-column-id="name"]')!;
const editor = (): HTMLInputElement | null => host.querySelector("input[type=text]");
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 80));

beforeEach(async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <DataGrid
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
    />,
  );
  await settle();
});

afterEach(() => {
  root.unmount();
  for (const handle of layers.splice(0).reverse()) handle.release();
  dismissed.length = 0;
  document.body.replaceChildren();
});

describe("grid layers in a browser", () => {
  it("[E13] dropdown, then edit, then dialog", async () => {
    layer("dialog", host);
    await userEvent.dblClick(cell());
    await settle();
    expect(editor()).not.toBeNull();
    const dropdown = document.createElement("div");
    document.body.append(dropdown);
    layer("dropdown", dropdown);

    await userEvent.keyboard("{Escape}");
    await settle();
    expect(dismissed).toEqual(["dropdown:escape-key"]);
    expect(editor()).not.toBeNull();

    await userEvent.keyboard("{Escape}");
    await settle();
    expect(editor()).toBeNull();
    expect(document.activeElement).toBe(cell());
    expect(dismissed).toEqual(["dropdown:escape-key"]);

    await userEvent.keyboard("{Escape}");
    await settle();
    expect(dismissed).toEqual(["dropdown:escape-key", "dialog:escape-key"]);
  });

  it("[DG-CM] the menu closes first, focus returns to the cell, then the dialog", async () => {
    layer("dialog", host);
    await userEvent.click(cell());
    await userEvent.click(cell(), { button: "right" });
    await settle();
    expect(document.querySelector('[role="menu"]')).not.toBeNull();

    await userEvent.keyboard("{Escape}");
    await settle();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(cell());
    expect(dismissed).toEqual([]);

    await userEvent.keyboard("{Escape}");
    await settle();
    expect(dismissed).toEqual(["dialog:escape-key"]);
  });

  it("[DG-CM] a real press outside closes the menu and leaves no layer", async () => {
    const outside = document.createElement("button");
    outside.textContent = "outside";
    document.body.prepend(outside);
    await userEvent.click(cell(), { button: "right" });
    await settle();
    await userEvent.click(outside);
    await settle();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(getTopLayer()).toBeNull();
  });
});
