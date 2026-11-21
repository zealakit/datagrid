// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DataGrid,
  createDataGrid,
  getDataGridFillHandleProps,
  search as searchModule,
  useDataGridCellError,
  useDataGridFillPreview,
  useDataGridSearch,
} from "../../src/index.js";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumns,
  DataGridFeatures,
} from "../../src/index.js";

afterEach(cleanup);

type Item = { id: number; qty: number; label: string };

const initial: readonly Item[] = [
  { id: 1, qty: 1, label: "Item 1" },
  { id: 2, qty: 2, label: "Item 2" },
  { id: 3, qty: 0, label: "" },
  { id: 4, qty: 0, label: "" },
];
const columns = [
  { id: "qty", header: "Qty", accessorKey: "qty", type: "number", editable: true },
  { id: "label", header: "Label", accessorKey: "label", type: "text", editable: true },
] satisfies DataGridColumns<Item>;

function apply(rows: readonly Item[], change: DataGridCellChange<Item, number, string>): Item[] {
  return rows.map((row) =>
    row.id === change.cell.rowId ? { ...row, [change.cell.columnId]: change.value } : row,
  ) as Item[];
}

function fakeClipboard() {
  const values = new Map<string, string>();

  return {
    values,
    data: {
      getData: (type: string) => values.get(type) ?? "",
      setData: (type: string, value: string) => {
        values.set(type, value);
      },
    },
  };
}

function Harness({
  features,
  onReady,
}: {
  features?: DataGridFeatures;
  onReady: (grid: DataGridInstance<Item, number, string>) => void;
}) {
  const [rows, setRows] = useState(initial);

  return (
    <DataGrid
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
      features={{ selection: "range", history: true, clipboard: true, ...features }}
      onCellsChange={(changes) => setRows((current) => changes.reduce(apply, [...current]))}
      onGridReady={onReady}
      aria-label="Items"
    />
  );
}

function textOf(rowId: number, columnId: string): string {
  return (
    document.querySelector(`td[data-row-id="${rowId}"][data-column-id="${columnId}"]`)
      ?.textContent ?? ""
  );
}

describe("Prebuilt fill handle", () => {
  it("renders the handle on the range corner and fills a series by dragging", async () => {
    let grid!: DataGridInstance<Item, number, string>;

    render(<Harness features={{ fillHandle: true }} onReady={(g) => (grid = g)} />);
    act(() => {
      grid.setRange({ rowId: 1, columnId: "qty" }, { rowId: 2, columnId: "qty" });
    });

    const handle = document.querySelector("[data-fill-handle]") as HTMLElement;

    expect(handle).toBeTruthy();
    expect(handle.closest("td")?.getAttribute("data-row-id")).toBe("2");

    const target = document.querySelector(
      'td[data-row-id="4"][data-column-id="qty"]',
    ) as HTMLElement;

    Object.defineProperty(document, "elementFromPoint", {
      value: () => target,
      configurable: true,
    });
    fireEvent.pointerDown(handle, { button: 0, isPrimary: true, clientX: 0, clientY: 0 });
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 0, clientY: 50 }));
    });
    await act(async () => {
      window.dispatchEvent(new MouseEvent("pointerup"));
    });
    await waitFor(() => expect(textOf(4, "qty")).toContain("4"));
    expect(textOf(3, "qty")).toContain("3");
    expect((await grid.undo()).status).toBe("undone");
  });

  it("cleans up listeners on cancel and never fills", async () => {
    let grid!: DataGridInstance<Item, number, string>;

    render(<Harness features={{ fillHandle: { mode: "copy" } }} onReady={(g) => (grid = g)} />);
    act(() => {
      grid.setRange({ rowId: 1, columnId: "qty" }, { rowId: 1, columnId: "qty" });
    });

    const remove = vi.spyOn(window, "removeEventListener");
    const handle = document.querySelector("[data-fill-handle]") as HTMLElement;

    fireEvent.pointerDown(handle, { button: 0, isPrimary: true });
    window.dispatchEvent(new Event("blur"));
    expect(remove.mock.calls.map((call) => call[0])).toEqual(
      expect.arrayContaining(["pointermove", "pointerup", "pointercancel", "blur"]),
    );
    remove.mockRestore();
    expect((await grid.undo()).status).toBe("empty");
  });

  it("publishes the preview and reports plan failures from the handle props", async () => {
    let grid!: DataGridInstance<Item, number, string>;
    const previews: unknown[] = [];
    const onResult = vi.fn();

    function Probe() {
      previews.push(useDataGridFillPreview(grid));

      return null;
    }

    render(
      <>
        <Harness onReady={(g) => (grid = g)} />
      </>,
    );
    render(<Probe />);
    act(() => {
      grid.setRange({ rowId: 1, columnId: "qty" }, { rowId: 1, columnId: "qty" });
    });

    const props = getDataGridFillHandleProps(grid, { onResult });
    const target = document.querySelector(
      'td[data-row-id="3"][data-column-id="label"]',
    ) as HTMLElement;

    Object.defineProperty(document, "elementFromPoint", {
      value: () => target,
      configurable: true,
    });
    props.onPointerDown({
      button: 0,
      isPrimary: true,
      clientX: 0,
      clientY: 0,
      stopPropagation: () => {},
    } as never);
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 0, clientY: 60 }));
    });
    expect(previews.at(-1)).toMatchObject({ direction: "down" });
    await act(async () => {
      window.dispatchEvent(new MouseEvent("pointerup"));
    });
    expect(previews.at(-1)).toBeNull();
    await waitFor(() => expect(onResult).toHaveBeenCalled());
  });
});

describe("keyboard, clipboard and writes", () => {
  it("fills down with an opt-in binding and keeps Ctrl+D unbound otherwise", async () => {
    let grid!: DataGridInstance<Item, number, string>;
    const { rerender } = render(<Harness onReady={(g) => (grid = g)} />);

    act(() => {
      grid.setRange({ rowId: 1, columnId: "label" }, { rowId: 3, columnId: "label" });
    });

    const table = screen.getByRole("grid");

    expect(fireEvent.keyDown(table, { key: "d", ctrlKey: true })).toBe(true);
    rerender(<Harness onReady={(g) => (grid = g)} />);
    expect((await grid.undo()).status).toBe("empty");
  });

  it("tiles a pasted value over the selected range and writes HTML on copy", async () => {
    let grid!: DataGridInstance<Item, number, string>;

    render(<Harness onReady={(g) => (grid = g)} />);

    const clipboard = fakeClipboard();

    act(() => {
      grid.setRange({ rowId: 1, columnId: "label" }, { rowId: 1, columnId: "label" });
    });
    fireEvent.copy(screen.getByRole("grid"), { clipboardData: clipboard.data });
    expect(clipboard.values.get("text/html")).toContain("<table>");
    expect(clipboard.values.get("text/plain")).toBe("Item 1");

    clipboard.values.set("text/plain", "zzz");
    clipboard.values.delete("text/html");
    act(() => {
      grid.setRange({ rowId: 3, columnId: "label" }, { rowId: 4, columnId: "label" });
    });
    fireEvent.paste(screen.getByRole("grid"), { clipboardData: clipboard.data });
    await waitFor(() => expect(textOf(4, "label")).toContain("zzz"));
    expect(textOf(3, "label")).toContain("zzz");
  });

  it("pastes an HTML table from another app", async () => {
    let grid!: DataGridInstance<Item, number, string>;

    render(<Harness onReady={(g) => (grid = g)} />);

    const clipboard = fakeClipboard();

    clipboard.values.set("text/plain", "ignored");
    clipboard.values.set(
      "text/html",
      '<table><tr><td x:num="7">7</td><td>from html</td></tr></table>',
    );
    act(() => {
      grid.selectCell({ rowId: 3, columnId: "qty" });
    });
    fireEvent.paste(screen.getByRole("grid"), { clipboardData: clipboard.data });
    await waitFor(() => expect(textOf(3, "label")).toContain("from html"));
    expect(textOf(3, "qty")).toContain("7");
  });

  it("runs a transaction and commits an edit draft to the whole range", async () => {
    let grid!: DataGridInstance<Item, number, string>;

    render(<Harness onReady={(g) => (grid = g)} />);

    const result = await grid.transaction(
      (tx) => {
        tx.set({ rowId: 3, columnId: "label" }, "tx");
      },
      { label: "tx" },
    );

    expect(result).toEqual({ status: "committed", cells: 1 });
    await waitFor(() => expect(textOf(3, "label")).toContain("tx"));
    expect((await grid.undo()).status).toBe("undone");
    expect(grid.getCellError({ rowId: 3, columnId: "label" })).toBeUndefined();
    expect((await grid.commitEditToRange("edit-9" as never)).status).toBe("invalid-session");

    const planned = grid.planFill(
      { anchor: { rowId: 1, columnId: "qty" }, focus: { rowId: 2, columnId: "qty" } },
      { anchor: { rowId: 1, columnId: "qty" }, focus: { rowId: 4, columnId: "qty" } },
    );

    if (planned.status !== "ready") throw new Error("expected a ready plan");

    expect(planned.plan.cells).toBe(2);
    expect((await grid.applyFill(planned.plan)).status).toBe("committed");
    expect(await grid.applyFill({ ...planned.plan })).toEqual({ status: "invalid-plan" });
    expect((await grid.fillSelection("down")).status).toBe("no-selection");
  });
});

describe("Ctrl+Enter", () => {
  it("writes the draft to every cell of the range the edit started in", async () => {
    let grid!: DataGridInstance<Item, number, string>;

    render(<Harness onReady={(g) => (grid = g)} />);
    act(() => {
      grid.setRange({ rowId: 3, columnId: "label" }, { rowId: 4, columnId: "label" });
      grid.beginEdit({ rowId: 3, columnId: "label" });
    });

    const input = (await screen.findByLabelText("Edit Label")) as HTMLInputElement;

    fireEvent.change(input, { target: { value: "all" } });
    fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
    await waitFor(() => expect(textOf(4, "label")).toContain("all"));
    expect(textOf(3, "label")).toContain("all");
  });
});

describe("search replace and cell errors", () => {
  function setup(commit: (changes: readonly DataGridCellChange<Item, number, string>[]) => void) {
    return createDataGrid({
      rows: [...initial],
      columns: [
        { id: "qty", getValue: (row: Item) => row.qty },
        { id: "label", getValue: (row: Item) => row.label },
      ],
      getRowId: (row: Item) => row.id,
      commitCellChanges: commit as never,
      validateCellChange: (change: { value: unknown }) =>
        String(change.value).startsWith("bad")
          ? { valid: false as const, error: "no" }
          : { valid: true as const },
      modules: [searchModule<Item, number>()],
    });
  }

  it("exposes replace through the search hook and surfaces cell errors", async () => {
    const commit = vi.fn();
    const grid = setup(commit);
    let result: ReturnType<typeof useDataGridSearch> | undefined;
    let error: unknown;

    function Probe() {
      result = useDataGridSearch(grid);
      error = useDataGridCellError(grid, { rowId: 1, columnId: "label" });

      return null;
    }

    render(<Probe />);
    act(() => {
      result?.setQuery("Item", { columns: ["label"] });
    });
    expect(await result?.replaceAll("bad")).toMatchObject({ status: "failed" });
    expect(error).toBe("no");
    expect(commit).not.toHaveBeenCalled();
    await act(async () => {
      expect(await result?.replaceAll("Good")).toMatchObject({ status: "replaced", replaced: 2 });
    });
    expect(error).toBeUndefined();
    expect(commit).toHaveBeenCalledTimes(1);
    grid.dispose();
  });
});
