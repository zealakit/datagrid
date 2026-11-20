// @vitest-environment jsdom
import { useCallback, useState } from "react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DataGrid, useDataGridHistory } from "../../src/index.js";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumns,
  DataGridFeatures,
} from "../../src/index.js";

type User = { id: number; name: string; role: string };

const initialRows: readonly User[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text", editable: true },
] satisfies DataGridColumns<User>;

function applyChange(
  rows: readonly User[],
  change: DataGridCellChange<User, number, string>,
): readonly User[] {
  return rows.map((row) =>
    row.id === change.cell.rowId
      ? {
          ...row,
          [change.cell.columnId]: String(change.value ?? ""),
        }
      : row,
  );
}

function HistoryProbe({
  grid,
}: {
  readonly grid: DataGridInstance<User, number, string>;
}): ReactElement {
  const history = useDataGridHistory(grid);

  return (
    <div
      data-testid="feature-history"
      data-enabled={String(history.enabled)}
      data-limit={String(history.limit)}
      data-can-undo={String(history.canUndo)}
      data-can-redo={String(history.canRedo)}
      data-undo-depth={String(history.undoDepth)}
    />
  );
}

function FeatureHarness({
  features,
  onReady,
  onCellsChange,
  onCellChange,
  defaultActiveCell = "first",
}: {
  readonly features?: DataGridFeatures;
  readonly onReady?: (grid: DataGridInstance<User, number, string>) => void;
  readonly onCellsChange?: (changes: readonly DataGridCellChange<User, number, string>[]) => void;
  readonly onCellChange?: (change: DataGridCellChange<User, number, string>) => void;
  readonly defaultActiveCell?: "first" | { readonly rowId: number; readonly columnId: string };
}): ReactElement {
  const [rows, setRows] = useState(initialRows);
  const [grid, setGrid] = useState<DataGridInstance<User, number, string> | null>(null);
  const handleReady = useCallback(
    (instance: DataGridInstance<User, number, string>) => {
      setGrid(instance);
      onReady?.(instance);
    },
    [onReady],
  );
  const handleCellChange = useCallback(
    (change: DataGridCellChange<User, number, string>) => {
      onCellChange?.(change);
      setRows((current) => applyChange(current, change));
    },
    [onCellChange],
  );
  const handleCellsChange = useCallback(
    (changes: readonly DataGridCellChange<User, number, string>[]) => {
      onCellsChange?.(changes);
      setRows((current) => changes.reduce(applyChange, current));
    },
    [onCellsChange],
  );

  return (
    <>
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        features={features}
        onCellChange={handleCellChange}
        onCellsChange={handleCellsChange}
        onGridReady={handleReady}
        defaultActiveCell={defaultActiveCell}
        aria-label="Feature users"
      />
      {grid ? <HistoryProbe grid={grid} /> : null}
    </>
  );
}

function grid(): HTMLElement {
  return screen.getByRole("grid", { name: "Feature users" });
}

function cell(container: HTMLElement, rowId: number, columnId: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(
    `[data-row-id="${rowId}"][data-column-id="${columnId}"]`,
  );

  if (!element) {
    throw new Error(`Missing cell ${rowId}/${columnId}.`);
  }

  return element;
}

function lastGrid(onReady: ReturnType<typeof vi.fn>): DataGridInstance<User, number, string> {
  const call = onReady.mock.calls[onReady.mock.calls.length - 1];
  const instance = call?.[0] as DataGridInstance<User, number, string> | undefined;

  if (!instance) {
    throw new Error("Expected a grid instance.");
  }

  return instance;
}

function fakeClipboard(initial?: string): {
  readonly data: DataTransfer;
  readonly values: Map<string, string>;
} {
  const values = new Map<string, string>();

  if (initial !== undefined) {
    values.set("text/plain", initial);
  }

  const data = {
    getData: (type: string) => values.get(type) ?? "",
    setData: (type: string, value: string) => values.set(type, value),
    clearData: () => values.clear(),
    get types() {
      return [...values.keys()];
    },
    items: [],
    files: [],
    setDragImage: () => undefined,
    dropEffect: "none",
    effectAllowed: "all",
  } as unknown as DataTransfer;

  return { data, values };
}

function historyAttr(name: string): string | null {
  return screen.getByTestId("feature-history").getAttribute(name);
}

afterEach(cleanup);

describe("Simple feature configuration", () => {
  it("uses safe defaults and does not register disabled interaction handlers", () => {
    const onReady = vi.fn();
    const { container } = render(<FeatureHarness features={{}} onReady={onReady} />);
    const instance = lastGrid(onReady);
    const clipboard = fakeClipboard();

    expect(instance.getCapabilities()).toMatchObject({
      editable: true,
      selectable: true,
      rangeSelectable: false,
      clipboard: { copy: false, cut: false, paste: false },
    });
    expect(historyAttr("data-enabled")).toBe("false");
    expect(screen.queryByRole("separator")).toBeNull();

    fireEvent.pointerDown(cell(container, 1, "name"), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
      buttons: 1,
    });
    fireEvent.pointerMove(cell(container, 2, "role"), {
      pointerId: 1,
      buttons: 1,
    });
    fireEvent.pointerUp(cell(container, 2, "role"), {
      pointerId: 1,
      button: 0,
      buttons: 0,
    });

    expect(instance.getRange()).toBeNull();
    expect(instance.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });

    expect(fireEvent.copy(grid(), { clipboardData: clipboard.data })).toBe(true);
    expect(clipboard.values.size).toBe(0);
  });

  it("can disable selection without registering pointer selection", () => {
    const onReady = vi.fn();
    const { container } = render(
      <FeatureHarness features={{ selection: false }} onReady={onReady} />,
    );
    const instance = lastGrid(onReady);

    expect(instance.getCapabilities().selectable).toBe(false);
    expect(instance.getCapabilities().rangeSelectable).toBe(false);

    fireEvent.pointerDown(cell(container, 1, "name"), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
    });

    expect(instance.getState().activeCell).toBeNull();
    expect(instance.getRange()).toBeNull();
  });

  it("enables range selection and pointer drag composition", () => {
    const onReady = vi.fn();
    const { container } = render(
      <FeatureHarness features={{ selection: "range" }} onReady={onReady} />,
    );
    const instance = lastGrid(onReady);

    expect(instance.getCapabilities().rangeSelectable).toBe(true);

    fireEvent.pointerDown(cell(container, 1, "name"), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
      buttons: 1,
    });
    fireEvent.pointerMove(cell(container, 2, "role"), {
      pointerId: 1,
      buttons: 1,
    });
    fireEvent.pointerUp(cell(container, 2, "role"), {
      pointerId: 1,
      button: 0,
      buttons: 0,
    });

    expect(instance.getRange()).toMatchObject({
      anchor: { rowId: 1, columnId: "name" },
      focus: { rowId: 2, columnId: "role" },
    });
    expect(cell(container, 2, "role").getAttribute("aria-selected")).toBe("true");
  });

  it("composes clipboard copy/paste through the existing event bridge and batch writer", async () => {
    const onReady = vi.fn();
    const onCellsChange = vi.fn();
    const { container } = render(
      <FeatureHarness
        features={{ selection: "range", clipboard: true, history: true }}
        onReady={onReady}
        onCellsChange={onCellsChange}
      />,
    );
    const instance = lastGrid(onReady);
    const clipboard = fakeClipboard();

    instance.setRange({ rowId: 1, columnId: "name" }, { rowId: 1, columnId: "role" });
    expect(fireEvent.copy(grid(), { clipboardData: clipboard.data })).toBe(false);
    expect(clipboard.values.get("text/plain")).toBe("Ada\tEngineer");

    instance.selectCell({ rowId: 2, columnId: "name" });
    clipboard.values.set("text/plain", "Grace Updated\tAdmiral Updated");
    expect(fireEvent.paste(grid(), { clipboardData: clipboard.data })).toBe(false);

    await waitFor(() => {
      expect(onCellsChange).toHaveBeenCalledTimes(1);
    });
    expect(cell(container, 2, "name").textContent).toContain("Grace Updated");
    expect(cell(container, 2, "role").textContent).toContain("Admiral Updated");

    onCellsChange.mockClear();

    const cutClipboard = fakeClipboard();

    instance.setRange({ rowId: 2, columnId: "name" }, { rowId: 2, columnId: "role" });
    expect(fireEvent.cut(grid(), { clipboardData: cutClipboard.data })).toBe(false);
    expect(cutClipboard.values.get("text/plain")).toContain("Grace Updated");

    await waitFor(() => {
      expect(onCellsChange).toHaveBeenCalledTimes(1);
    });
    expect(cell(container, 2, "name").textContent).toBe("");
    expect(cell(container, 2, "role").textContent).toBe("");
    expect(historyAttr("data-can-undo")).toBe("true");

    await instance.undo();

    await waitFor(() => {
      expect(cell(container, 2, "name").textContent).toContain("Grace Updated");
      expect(cell(container, 2, "role").textContent).toContain("Admiral Updated");
    });
  });

  it("enables operation history with the existing stack and keyboard shortcut", async () => {
    const onReady = vi.fn();
    const { container } = render(
      <FeatureHarness features={{ history: { limit: 5 } }} onReady={onReady} />,
    );
    const instance = lastGrid(onReady);

    expect(historyAttr("data-enabled")).toBe("true");
    expect(historyAttr("data-limit")).toBe("5");

    fireEvent.keyDown(grid(), { key: "F2" });
    const editor = await screen.findByRole("textbox", { name: "Edit Name" });

    fireEvent.change(editor, { target: { value: "Ada Lovelace" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(instance.getState().editing).toBeNull();
      expect(historyAttr("data-can-undo")).toBe("true");
    });
    expect(cell(container, 1, "name").textContent).toContain("Ada Lovelace");

    expect(fireEvent.keyDown(grid(), { key: "z", ctrlKey: true })).toBe(false);

    await waitFor(() => {
      expect(cell(container, 1, "name").textContent).toContain("Ada");
      expect(historyAttr("data-can-redo")).toBe("true");
    });
  });

  it("renders resizing controls without recreating the instance and removes them when disabled", () => {
    const onReady = vi.fn();
    const { rerender } = render(
      <FeatureHarness features={{ columnResizing: true }} onReady={onReady} />,
    );
    const instance = lastGrid(onReady);

    expect(screen.getByRole("separator", { name: "Resize Name column" })).toBeTruthy();

    fireEvent.pointerDown(screen.getByRole("separator", { name: "Resize Name column" }), {
      button: 0,
      isPrimary: true,
      pointerId: 4,
      clientX: 100,
    });
    fireEvent.pointerMove(window, { pointerId: 4, clientX: 160, buttons: 1 });
    fireEvent.pointerUp(window, { pointerId: 4, clientX: 160 });

    expect(instance.getColumnWidth("name")).toBe(220);
    expect(onReady).toHaveBeenCalledTimes(1);

    rerender(<FeatureHarness features={{ columnResizing: false }} onReady={onReady} />);

    expect(screen.queryByRole("separator", { name: "Resize Name column" })).toBeNull();
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("renders row headers and row resize handles when row resizing is enabled", () => {
    const onReady = vi.fn();
    const { container, rerender } = render(<FeatureHarness onReady={onReady} />);
    const instance = lastGrid(onReady);

    expect(container.querySelector(".data-grid-simple__row-head")).toBeNull();

    rerender(<FeatureHarness features={{ rowResizing: true }} onReady={onReady} />);

    expect(container.querySelector(".data-grid-simple__row-head")).not.toBeNull();
    expect(screen.getByRole("separator", { name: "Resize row 1" })).toBeTruthy();
    expect(onReady).toHaveBeenCalledTimes(1);

    fireEvent.pointerDown(screen.getByRole("separator", { name: "Resize row 1" }), {
      button: 0,
      isPrimary: true,
      pointerId: 5,
      clientY: 100,
    });
    fireEvent.pointerMove(window, { pointerId: 5, clientY: 130, buttons: 1 });
    fireEvent.pointerUp(window, { pointerId: 5, clientY: 130 });

    expect(instance.getRowHeight(1)).toBe(66);
  });

  it("recreates the managed instance only for capability configuration changes", async () => {
    const onReady = vi.fn();
    const { rerender } = render(
      <FeatureHarness features={{ selection: "cell" }} onReady={onReady} />,
    );

    expect(onReady).toHaveBeenCalledTimes(1);
    const first = lastGrid(onReady);

    rerender(<FeatureHarness features={{ selection: "range" }} onReady={onReady} />);

    await waitFor(() => {
      expect(onReady).toHaveBeenCalledTimes(2);
    });
    expect(lastGrid(onReady)).not.toBe(first);
    expect(lastGrid(onReady).getCapabilities().rangeSelectable).toBe(true);
    await waitFor(() => {
      expect(() => first.subscribe(() => {})).toThrow();
    });
  });

  it("defers a capability change while editing instead of discarding the active session", async () => {
    const onReady = vi.fn();
    const { rerender } = render(<FeatureHarness features={{ editing: true }} onReady={onReady} />);

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Edit Name" });

    fireEvent.change(editor, { target: { value: "Pending value" } });

    rerender(<FeatureHarness features={{ editing: false }} onReady={onReady} />);

    expect(onReady).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("textbox", { name: "Edit Name" })).toBe(editor);

    fireEvent.keyDown(editor, { key: "Escape" });

    await waitFor(() => {
      expect(onReady).toHaveBeenCalledTimes(2);
    });
    expect(lastGrid(onReady).getCapabilities().editable).toBe(false);
    expect(screen.queryByRole("textbox", { name: "Edit Name" })).toBeNull();
  });

  it("forwards feature-specific options and disables capability handlers when false", () => {
    const onReady = vi.fn();
    const { rerender } = render(
      <FeatureHarness
        features={{ clipboard: { copy: true }, history: { limit: 9 } }}
        onReady={onReady}
      />,
    );

    expect(lastGrid(onReady).getCapabilities().clipboard).toEqual({
      copy: true,
      cut: false,
      paste: false,
    });
    expect(historyAttr("data-enabled")).toBe("true");
    expect(historyAttr("data-limit")).toBe("9");

    rerender(
      <FeatureHarness
        features={{ clipboard: { copy: true }, history: { limit: 9 } }}
        onReady={onReady}
      />,
    );
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("supports editable, clipboard, and history convenience aliases", () => {
    const onReady = vi.fn();

    function AliasHarness() {
      const [grid, setGrid] = useState<DataGridInstance<User, number, string> | null>(null);

      return (
        <>
          <DataGrid
            rows={initialRows}
            columns={columns}
            getRowId={(row) => row.id}
            editable
            clipboard
            history
            onCellChange={vi.fn()}
            onCellsChange={vi.fn()}
            onGridReady={(instance) => {
              setGrid(instance);
              onReady(instance);
            }}
            aria-label="Alias feature users"
          />
          {grid ? <HistoryProbe grid={grid} /> : null}
        </>
      );
    }

    render(<AliasHarness />);

    const instance = lastGrid(onReady);

    expect(instance.getCapabilities()).toMatchObject({
      editable: true,
      selectable: true,
      rangeSelectable: false,
      clipboard: { copy: true, cut: true, paste: true },
    });
    expect(historyAttr("data-enabled")).toBe("true");
  });

  it("gives explicit features precedence over convenience aliases", () => {
    const onReady = vi.fn();

    function PrecedenceHarness() {
      const [grid, setGrid] = useState<DataGridInstance<User, number, string> | null>(null);

      return (
        <>
          <DataGrid
            rows={initialRows}
            columns={columns}
            getRowId={(row) => row.id}
            features={{ editing: false, clipboard: false, history: false }}
            editable
            clipboard
            history
            onCellChange={vi.fn()}
            onCellsChange={vi.fn()}
            onGridReady={(instance) => {
              setGrid(instance);
              onReady(instance);
            }}
            aria-label="Precedence feature users"
          />
          {grid ? <HistoryProbe grid={grid} /> : null}
        </>
      );
    }

    render(<PrecedenceHarness />);

    const instance = lastGrid(onReady);

    expect(instance.getCapabilities()).toMatchObject({
      editable: false,
      selectable: true,
      rangeSelectable: false,
      clipboard: { copy: false, cut: false, paste: false },
    });
    expect(historyAttr("data-enabled")).toBe("false");
  });
});
