// @vitest-environment jsdom
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useDataGridCell } from "../src/state/hooks.js";
import { useDataGridContextMenu } from "../src/context-menu/context-menu.js";
import type {
  DataGrid,
  DataGridContextMenuAction,
  DataGridContextMenuActionResult,
  DataGridContextMenuOptions,
} from "../src/types/index.js";
import { createTestGrid, type Person } from "./support/render.js";

const cellA = { rowId: 1, columnId: "name" };
const cellB = { rowId: 1, columnId: "role" };

const writeText = vi.fn<(text: string) => Promise<void>>();
const readText = vi.fn<() => Promise<string>>();

beforeEach(() => {
  writeText.mockResolvedValue(undefined);
  readText.mockResolvedValue("Pasted");
  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: { writeText, readText },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: undefined,
  });
});

function ContextCell({
  grid,
  row,
  columnId,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly row: Person;
  readonly columnId: string;
}): ReactElement {
  const { cellProps } = useDataGridCell(grid, { rowId: row.id, columnId });

  return (
    <div {...cellProps} data-testid={`menu-cell-${row.id}-${columnId}`}>
      {String(row[columnId as keyof Person])}
    </div>
  );
}

function MenuHarness({
  grid,
  options,
  onLastResult,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly options?: DataGridContextMenuOptions<Person, number, string>;
  readonly onLastResult?: (result: DataGridContextMenuActionResult) => void;
}): ReactElement {
  const menu = useDataGridContextMenu(grid, options);

  return (
    <div>
      <div data-testid="menu-surface" {...menu.contextMenuProps}>
        {grid.rows.map((row) => (
          <div key={row.id}>
            <ContextCell grid={grid} row={row} columnId="name" />
            <ContextCell grid={grid} row={row} columnId="role" />
          </div>
        ))}
      </div>
      <output data-testid="menu-state">
        {menu.state ? `${String(menu.state.cell.rowId)}/${menu.state.cell.columnId}` : "closed"}
      </output>
      <output data-testid="menu-coords">
        {menu.state ? `${menu.state.clientX},${menu.state.clientY}` : "closed"}
      </output>
      <output data-testid="menu-actions">
        {menu.actions.map((action) => action.id).join(",")}
      </output>
      <output data-testid="menu-disabled">
        {menu.actions
          .filter((action) => action.disabled)
          .map((action) => action.id)
          .join(",")}
      </output>
      <button type="button" data-testid="close-menu" onClick={() => menu.close()} />
      <button
        type="button"
        data-testid="execute-custom-twice"
        onClick={() => {
          void menu.execute("custom").then((result) => onLastResult?.(result));
          void menu.execute("custom").then((result) => onLastResult?.(result));
        }}
      />
      {menu.actions.map((action) => (
        <button
          key={action.id}
          type="button"
          data-testid={`execute-${action.id}`}
          onClick={() => {
            void menu.execute(action.id).then((result) => onLastResult?.(result));
          }}
        />
      ))}
    </div>
  );
}

function openMenu(cellTestId = "menu-cell-1-name"): void {
  fireEvent.contextMenu(screen.getByTestId(cellTestId), { clientX: 120, clientY: 80 });
}

describe("headless context menu", () => {
  it("opens on a cell, resolves stable identity and pointer coordinates, and prevents native menu", () => {
    const { grid } = createTestGrid();

    render(<MenuHarness grid={grid} />);

    const event = fireEvent.contextMenu(screen.getByTestId("menu-cell-1-role"), {
      clientX: 40,
      clientY: 70,
    });

    expect(event).toBe(false);
    expect(screen.getByTestId("menu-state").textContent).toBe("1/role");
    expect(screen.getByTestId("menu-coords").textContent).toBe("40,70");
    expect(grid.getState().activeCell).toEqual(cellB);
    expect(screen.getByTestId("menu-actions").textContent).toContain("copy");
  });

  it("selects an outside cell and preserves a range when right-clicking inside it", () => {
    const { grid } = createTestGrid();

    render(<MenuHarness grid={grid} />);

    act(() => {
      grid.selectCell(cellA);
    });

    openMenu("menu-cell-1-role");

    expect(grid.getState().activeCell).toEqual(cellB);

    act(() => {
      grid.setRange(cellA, cellB);
    });

    openMenu("menu-cell-1-name");

    expect(grid.getState().range).toEqual({ anchor: cellA, focus: cellB });
    expect(grid.getState().activeCell).toEqual(cellB);
  });

  it("restores focus to the active cell when a range was preserved", () => {
    const { grid } = createTestGrid();

    render(<MenuHarness grid={grid} />);

    act(() => {
      grid.setRange(cellA, cellB);
    });

    openMenu("menu-cell-1-name");
    fireEvent.click(screen.getByTestId("close-menu"));

    expect(document.activeElement).toBe(screen.getByTestId("menu-cell-1-role"));
  });

  it("works independently of double-click activation mode", () => {
    const { grid } = createTestGrid({ cellActivationMode: "double-click" });

    render(<MenuHarness grid={grid} />);

    act(() => {
      grid.selectCell(cellA);
    });

    openMenu("menu-cell-1-role");

    expect(grid.getState().activeCell).toEqual(cellB);
    expect(screen.getByTestId("menu-state").textContent).toBe("1/role");
  });

  it("does not open for an active editor, resize handle, or opted-out content", () => {
    const { grid } = createTestGrid();

    render(<MenuHarness grid={grid} />);

    act(() => {
      grid.beginEdit(cellA);
    });

    fireEvent.contextMenu(screen.getByTestId("menu-cell-1-role"));
    expect(screen.getByTestId("menu-state").textContent).toBe("closed");

    act(() => {
      grid.cancelEdit(grid.getState().editing?.id as never);
    });

    const separator = document.createElement("div");

    separator.setAttribute("role", "separator");
    screen.getByTestId("menu-cell-1-name").append(separator);
    fireEvent.contextMenu(separator);
    expect(screen.getByTestId("menu-state").textContent).toBe("closed");
  });

  it("opens from Shift+F10 and the ContextMenu key", () => {
    const { grid } = createTestGrid();
    render(<MenuHarness grid={grid} />);
    act(() => grid.selectCell(cellA));
    const target = screen.getByTestId("menu-cell-1-name");
    target.focus();

    fireEvent.keyDown(target, { key: "F10", shiftKey: true });
    expect(screen.getByTestId("menu-state").textContent).toBe("1/name");
    fireEvent.click(screen.getByTestId("close-menu"));
    expect(screen.getByTestId("menu-state").textContent).toBe("closed");

    fireEvent.keyDown(target, { key: "ContextMenu" });
    expect(screen.getByTestId("menu-state").textContent).toBe("1/name");
  });

  it("supports shouldOpen opt-out and exposes target removal", () => {
    const { grid } = createTestGrid();
    const shouldOpen = vi.fn(() => false);

    render(<MenuHarness grid={grid} options={{ shouldOpen }} />);

    openMenu();
    expect(shouldOpen).toHaveBeenCalled();
    expect(screen.getByTestId("menu-state").textContent).toBe("closed");

    cleanup();
    render(<MenuHarness grid={grid} />);
    openMenu();
    expect(screen.getByTestId("menu-state").textContent).toBe("1/name");

    act(() => {
      grid.updateView({ rows: [{ id: 2, name: "Grace", role: "Admiral" }] });
    });

    expect(screen.getByTestId("menu-state").textContent).toBe("closed");
  });

  it("cleans up listeners when the grid unmounts and can then dispose", () => {
    const { grid } = createTestGrid();
    const view = render(<MenuHarness grid={grid} />);

    openMenu();
    expect(screen.getByTestId("menu-state").textContent).toBe("1/name");

    view.unmount();

    expect(() => {
      grid.dispose();
    }).not.toThrow();
  });

  it("lists deterministic built-ins, ignores duplicate custom IDs, and honors order/hidden/disabled", () => {
    const { grid } = createTestGrid();
    const custom: DataGridContextMenuAction<Person, number, string>[] = [
      {
        id: "custom-late",
        label: "Late",
        order: 300,
        onSelect: () => undefined,
      },
      {
        id: "custom-early",
        label: "Early",
        order: 5,
        onSelect: () => undefined,
      },
      {
        id: "copy",
        label: "Duplicate copy",
        onSelect: () => undefined,
      },
      {
        id: "hidden",
        label: "Hidden",
        hidden: true,
        onSelect: () => undefined,
      },
      {
        id: "disabled",
        label: "Disabled",
        disabled: true,
        onSelect: () => undefined,
      },
    ];

    render(<MenuHarness grid={grid} options={{ actions: custom }} />);
    openMenu();

    const ids = screen.getByTestId("menu-actions").textContent?.split(",") ?? [];

    expect(ids[0]).toBe("custom-early");
    expect(ids).toContain("copy");
    expect(ids.filter((id) => id === "copy")).toHaveLength(1);
    expect(ids).not.toContain("hidden");
    expect(screen.getByTestId("menu-disabled").textContent).toContain("disabled");
    expect(ids.at(-1)).toBe("custom-late");
  });

  it("adds and removes custom actions reactively", () => {
    const { grid } = createTestGrid();
    const custom: DataGridContextMenuAction<Person, number, string> = {
      id: "custom",
      label: "Custom",
      onSelect: () => undefined,
    };
    const view = render(<MenuHarness grid={grid} options={{ actions: [custom] }} />);

    openMenu();
    expect(screen.getByTestId("menu-actions").textContent).toContain("custom");

    view.rerender(<MenuHarness grid={grid} options={{ actions: [] }} />);
    expect(screen.getByTestId("menu-actions").textContent).not.toContain("custom");
  });

  it("executes a custom action exactly once and closes the menu", async () => {
    const { grid } = createTestGrid();
    let resolve: (() => void) | undefined;
    const onSelect = vi.fn(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    const results: DataGridContextMenuActionResult[] = [];

    render(
      <MenuHarness
        grid={grid}
        options={{
          actions: [{ id: "custom", label: "Custom", onSelect }],
        }}
        onLastResult={(result) => results.push(result)}
      />,
    );
    openMenu();

    fireEvent.click(screen.getByTestId("execute-custom-twice"));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("menu-state").textContent).toBe("closed");
    resolve?.();
    await waitFor(() => {
      expect(results.at(-1)).toEqual({ status: "success", actionId: "custom" });
    });
  });

  it("reports async action failures without leaving menu state behind", async () => {
    const { grid } = createTestGrid();
    const error = new Error("custom failed");
    const results: DataGridContextMenuActionResult[] = [];

    render(
      <MenuHarness
        grid={grid}
        options={{
          actions: [
            {
              id: "custom",
              label: "Custom",
              onSelect: () => Promise.reject(error),
            },
          ],
        }}
        onLastResult={(result) => results.push(result)}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByTestId("execute-custom"));

    await waitFor(() => {
      expect(results.at(-1)).toEqual({ status: "failed", actionId: "custom", error });
    });
    expect(screen.getByTestId("menu-state").textContent).toBe("closed");
  });

  it("copies a cell and a range through the existing clipboard serializer", async () => {
    const { grid } = createTestGrid();

    render(<MenuHarness grid={grid} />);
    openMenu();
    fireEvent.click(screen.getByTestId("execute-copy"));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("Ada");
    });

    act(() => {
      grid.setRange(cellA, cellB);
    });
    openMenu("menu-cell-1-name");
    fireEvent.click(screen.getByTestId("execute-copy"));
    await waitFor(() => {
      expect(writeText).toHaveBeenLastCalledWith("Ada\tEngineer");
    });
  });

  it("pastes at the right-click target and respects validation failure", async () => {
    const { grid, rows } = createTestGrid({
      validateCellChange: (change) =>
        change.column.id === "name" && change.value === "Rejected"
          ? { valid: false, error: "Rejected value" }
          : { valid: true },
    });

    render(<MenuHarness grid={grid} />);
    openMenu("menu-cell-1-name");
    readText.mockResolvedValue("Rejected");
    fireEvent.click(screen.getByTestId("execute-paste"));

    await waitFor(() => {
      expect(readText).toHaveBeenCalled();
    });

    expect(rows[0]?.name).toBe("Ada");
  });

  it("cuts only after a successful clipboard write and records one clear history operation", async () => {
    const { grid, rows } = createTestGrid({ history: { enabled: true } });

    render(<MenuHarness grid={grid} />);
    act(() => {
      grid.selectCell(cellA);
    });
    openMenu();
    fireEvent.click(screen.getByTestId("execute-cut"));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("Ada");
    });

    await waitFor(() => {
      expect(rows[0]?.name).toBeNull();
    });

    await act(async () => {
      await grid.undo();
    });

    expect(rows[0]?.name).toBe("Ada");
  });

  it("does not clear a selection that changed while the clipboard write was pending", async () => {
    const { grid, rows } = createTestGrid();
    let resolveWrite: (() => void) | undefined;
    const results: DataGridContextMenuActionResult[] = [];

    writeText.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveWrite = resolve;
        }),
    );

    render(<MenuHarness grid={grid} onLastResult={(result) => results.push(result)} />);
    act(() => {
      grid.selectCell(cellA);
    });
    openMenu();
    fireEvent.click(screen.getByTestId("execute-cut"));

    act(() => {
      grid.selectCell(cellB);
    });

    resolveWrite?.();

    await waitFor(() => {
      expect(results.at(-1)?.status).toBe("failed");
    });
    expect(rows[0]?.name).toBe("Ada");
  });

  it("does not clear the source when the clipboard write fails", async () => {
    const { grid, rows } = createTestGrid();

    writeText.mockRejectedValueOnce(new Error("denied"));

    render(<MenuHarness grid={grid} />);
    act(() => {
      grid.selectCell(cellA);
    });
    openMenu();
    fireEvent.click(screen.getByTestId("execute-cut"));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalled();
    });

    expect(rows[0]?.name).toBe("Ada");
  });

  it("clears a range and select-all uses the existing selection command", async () => {
    const { grid, rows } = createTestGrid();

    render(<MenuHarness grid={grid} />);
    act(() => {
      grid.setRange(cellA, cellB);
    });
    openMenu();
    fireEvent.click(screen.getByTestId("execute-clear"));

    await waitFor(() => {
      expect(rows[0]?.name).toBeNull();
    });

    openMenu();
    fireEvent.click(screen.getByTestId("execute-select-all"));

    expect(grid.getState().range).not.toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("menu-cell-1-name"));
    });
  });

  it("disables mutation actions for a non-editable target while keeping copy available", () => {
    const { grid } = createTestGrid({
      isCellEditable: (context) => context.columnId !== "role",
    });

    render(<MenuHarness grid={grid} />);
    openMenu("menu-cell-1-role");

    const disabled = screen.getByTestId("menu-disabled").textContent ?? "";

    expect(disabled).toContain("paste");
    expect(disabled).toContain("cut");
    expect(disabled).toContain("clear");
    expect(disabled).not.toContain("copy");
  });

  it("disables mutation actions for a read-only grid while keeping copy available", () => {
    const { grid } = createTestGrid({ capabilities: { editable: false } });

    render(<MenuHarness grid={grid} />);
    openMenu();

    const disabled = screen.getByTestId("menu-disabled").textContent ?? "";

    expect(disabled).toContain("paste");
    expect(disabled).toContain("cut");
    expect(disabled).toContain("clear");
    expect(disabled).not.toContain("copy");
  });
});
