import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { DataGrid } from "../../src/index.js";
import type { DataGridColumns } from "../../src/index.js";

type User = { id: number; name: string; role: string };

const columns = [
  { id: "name", header: "Name", accessorKey: "name", editable: true },
  { id: "role", header: "Role", accessorKey: "role", editable: true },
] satisfies DataGridColumns<User>;

let host: HTMLDivElement;
let root: Root;
let rows: User[];

function mount(onCellChange?: () => void): void {
  rows = [
    { id: 1, name: "Ada", role: "Engineer" },
    { id: 2, name: "Grace", role: "Admiral" },
    { id: 3, name: "Linus", role: "Maintainer" },
  ];
  root.render(
    <DataGrid
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
      aria-label="Browser users"
      features={{ selection: "range", clipboard: true, columnResizing: true }}
      onCellChange={(change) => {
        (change.row as unknown as Record<string, unknown>)[String(change.column.id)] = change.value;
        onCellChange?.();
      }}
      onCellsChange={(changes) => {
        for (const change of changes) {
          (change.row as unknown as Record<string, unknown>)[String(change.column.id)] =
            change.value;
        }
      }}
    />,
  );
}

async function cells(): Promise<HTMLElement[]> {
  await expect.poll(() => host.querySelectorAll('[role="gridcell"]').length).toBeGreaterThan(0);

  return [...host.querySelectorAll<HTMLElement>('[role="gridcell"]')];
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  root.unmount();
  host.remove();
});

describe("DataGrid in a real browser", () => {
  it("moves real focus with roving tabindex while navigating", async () => {
    mount();
    const [first, second] = await cells();

    await userEvent.click(first as HTMLElement);
    expect(document.activeElement).toBe(first);

    await userEvent.keyboard("{ArrowRight}");

    await expect.poll(() => document.activeElement).toBe(second);
    expect(second?.getAttribute("tabindex")).toBe("0");
    expect(first?.getAttribute("tabindex")).toBe("-1");
  });

  it("selects a range with a pointer drag", async () => {
    mount();
    const all = await cells();
    const [first, , , , , last] = all;

    await userEvent.dragAndDrop(first as HTMLElement, last as HTMLElement);

    await expect
      .poll(() => host.querySelectorAll('[role="gridcell"][aria-selected="true"]').length)
      .toBeGreaterThan(1);
  });

  // Only Chromium honors a `clipboardData` passed to a synthetic ClipboardEvent.
  it.skipIf(!navigator.userAgent.includes("Chrome"))(
    "copies and pastes through real ClipboardEvents",
    async () => {
      mount();
      const [first, , third] = await cells();

      await userEvent.click(first as HTMLElement);

      const copyData = new DataTransfer();

      first?.dispatchEvent(
        new ClipboardEvent("copy", { clipboardData: copyData, bubbles: true, cancelable: true }),
      );
      expect(copyData.getData("text/plain")).toBe("Ada");

      await userEvent.click(third as HTMLElement);

      const pasteData = new DataTransfer();

      pasteData.setData("text/plain", "Pasted");
      third?.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: pasteData, bubbles: true, cancelable: true }),
      );

      await expect.poll(() => rows[1]?.name).toBe("Pasted");
    },
  );

  it("type-to-edit commits with Enter and keeps real focus in the grid", async () => {
    mount();
    const [first] = await cells();

    await userEvent.click(first as HTMLElement);
    await userEvent.keyboard("Zed");
    await expect.poll(() => host.querySelector("input")).not.toBeNull();
    await userEvent.keyboard("{Enter}");

    await expect.poll(() => rows[0]?.name).toBe("Zed");
    expect(host.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
  });

  it("resizes a column with a real pointer drag", async () => {
    mount();
    await cells();

    const handle = host.querySelector<HTMLElement>('[role="separator"]');

    expect(handle).not.toBeNull();

    const header = handle?.closest("th") as HTMLElement;
    const before = header.getBoundingClientRect().width;
    const target = host.querySelectorAll<HTMLElement>('[role="gridcell"]')[3] as HTMLElement;

    await userEvent.dragAndDrop(handle as HTMLElement, target, {
      targetPosition: { x: 120, y: 5 },
    });

    await expect.poll(() => header.getBoundingClientRect().width).not.toBe(before);
  });
});
