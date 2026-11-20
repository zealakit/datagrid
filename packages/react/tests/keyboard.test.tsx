// @vitest-environment jsdom
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useDataGridKeyboard } from "../src/keyboard/keyboard.js";
import type { DataGridCellAddress, DataGridKeyboardResult } from "../src/types/index.js";
import { createTestGrid, GridHarness } from "./support/render.js";

afterEach(cleanup);

const cellA: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "name",
};
const cellAScore: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "role",
};

function clickCell(testId: string): HTMLElement {
  const cell = screen.getByTestId(testId);
  fireEvent.click(cell);
  return cell;
}

describe("React keyboard bridge", () => {
  it("navigates with arrows and moves DOM focus", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const first = clickCell("cell-1-name");
    const prevented = fireEvent.keyDown(first, { key: "ArrowRight" });

    expect(prevented).toBe(false);
    expect(grid.getState().activeCell).toEqual(cellAScore);
    expect(grid.getState().selectedCell).toEqual(cellAScore);

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("cell-1-role"));
    });
  });

  it("selects everything with Ctrl+A and edge-moves with Ctrl+Arrow", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const first = clickCell("cell-1-name");

    expect(fireEvent.keyDown(first, { key: "ArrowRight", ctrlKey: true })).toBe(false);
    await waitFor(() => {
      expect(grid.getState().activeCell?.columnId).toBe(grid.columns.at(-1)?.id);
    });

    expect(fireEvent.keyDown(first, { key: "a", ctrlKey: true })).toBe(false);
    await waitFor(() => {
      expect(grid.getState().range).not.toBeNull();
    });
  });

  it("reports Delete as a clear request and honors bindings", async () => {
    const { grid } = createTestGrid();
    const results: DataGridKeyboardResult<number, string>[] = [];

    function Harness() {
      const onKeyDown = useDataGridKeyboard(grid, {
        onResult: (result) => results.push(result),
        bindings: { "move-down": [{ key: "j" }] },
      });

      return <div role="grid" tabIndex={0} data-testid="bound" onKeyDown={onKeyDown} />;
    }

    act(() => {
      grid.selectCell(cellA);
    });
    render(<Harness />);

    const target = screen.getByTestId("bound");

    fireEvent.keyDown(target, { key: "Delete" });
    await waitFor(() => {
      expect(results.at(-1)).toEqual({ status: "clear-requested" });
    });

    fireEvent.keyDown(target, { key: "j" });
    await waitFor(() => {
      expect(grid.getState().activeCell?.rowId).toBe(2);
    });
  });

  it("handles Tab and Shift+Tab", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const first = clickCell("cell-1-name");

    expect(fireEvent.keyDown(first, { key: "Tab" })).toBe(false);
    expect(grid.getState().activeCell).toEqual(cellAScore);

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("cell-1-role"));
    });

    const second = screen.getByTestId("cell-1-role");

    expect(fireEvent.keyDown(second, { key: "Tab", shiftKey: true })).toBe(false);
    expect(grid.getState().activeCell).toEqual(cellA);

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("cell-1-name"));
    });
  });

  it("starts editing with Enter and cancels with Escape", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const cell = clickCell("cell-1-name");

    expect(fireEvent.keyDown(cell, { key: "Enter" })).toBe(false);

    const input = await screen.findByTestId("editor-input");

    await waitFor(() => {
      expect(document.activeElement).toBe(input);
    });
    expect(grid.getState().editing?.cell).toEqual(cellA);

    fireEvent.keyDown(screen.getByTestId("grid"), { key: "Escape" });

    await waitFor(() => {
      expect(grid.getState().editing).toBeNull();
    });

    expect(document.activeElement).toBe(screen.getByTestId("cell-1-name"));
  });

  it("starts editing with F2", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const cell = clickCell("cell-1-name");

    expect(fireEvent.keyDown(cell, { key: "F2" })).toBe(false);

    const input = await screen.findByTestId("editor-input");

    await waitFor(() => {
      expect(document.activeElement).toBe(input);
    });
    expect(grid.getState().editing?.cell).toEqual(cellA);
  });

  it("preserves a printable character exactly once and commits it", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const cell = clickCell("cell-1-name");

    expect(fireEvent.keyDown(cell, { key: "ế" })).toBe(false);

    const input = (await screen.findByTestId("editor-input")) as HTMLInputElement;

    expect(input.value).toBe("ế");
    expect(grid.getState().editing?.draftValue).toBe("ế");
    expect(grid.getState().editing?.draftValue).not.toBe("ếế");

    fireEvent.keyDown(input, { key: "Tab" });

    await waitFor(() => {
      expect(grid.getState().editing).toBeNull();
    });

    expect(grid.rows[0]?.name).toBe("ế");
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("cell-1-role"));
    });
  });

  it("lets the editor own Enter without navigating", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    clickCell("cell-1-name");
    fireEvent.keyDown(screen.getByTestId("cell-1-name"), { key: "Enter" });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "Ada Lovelace" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(grid.getState().editing).toBeNull();
    });

    expect(grid.rows[0]?.name).toBe("Ada Lovelace");
    expect(grid.getState().activeCell).toEqual(cellA);
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("cell-1-name"));
    });
  });

  it("lets the editor own Escape without committing", async () => {
    const { grid, rows } = createTestGrid();

    render(<GridHarness grid={grid} />);

    clickCell("cell-1-name");
    fireEvent.keyDown(screen.getByTestId("cell-1-name"), { key: "Enter" });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "Changed" } });
    fireEvent.keyDown(input, { key: "Escape" });

    await waitFor(() => {
      expect(grid.getState().editing).toBeNull();
    });

    expect(rows[0]?.name).toBe("Ada");
    expect(grid.getState().activeCell).toEqual(cellA);
  });

  it("does not start editing or navigate during IME composition", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const cell = clickCell("cell-1-name");

    fireEvent.keyDown(cell, { key: "a", isComposing: true });
    fireEvent.keyDown(cell, { key: "b", keyCode: 229 });
    fireEvent.keyDown(cell, { key: "ArrowRight", isComposing: true });

    expect(grid.getState().editing).toBeNull();
    expect(grid.getState().activeCell).toEqual(cellA);
    expect(screen.queryByTestId("editor-input")).toBeNull();
  });

  it("starts type-to-edit once composition has ended", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const cell = clickCell("cell-1-name");

    fireEvent.keyDown(cell, { key: "ế", isComposing: true });

    expect(screen.queryByTestId("editor-input")).toBeNull();

    fireEvent.keyDown(cell, { key: "ế" });

    const input = (await screen.findByTestId("editor-input")) as HTMLInputElement;

    expect(input.value).toBe("ế");
    expect(grid.getState().editing?.draftValue).toBe("ế");
  });

  it("does not prevent default for an editor-claimed key", () => {
    const { grid } = createTestGrid();

    function ClaimHarness() {
      const onKeyDown = useDataGridKeyboard(grid);

      return (
        <div role="grid" onKeyDown={onKeyDown}>
          <button type="button" data-testid="claim" onKeyDown={(event) => event.preventDefault()}>
            Claim
          </button>
        </div>
      );
    }

    act(() => {
      grid.selectCell(cellA);
    });
    render(<ClaimHarness />);

    const button = screen.getByTestId("claim");

    button.focus();

    const prevented = fireEvent.keyDown(button, { key: "ArrowRight" });

    expect(prevented).toBe(false);
    expect(grid.getState().activeCell).toEqual(cellA);
  });

  it("prevents default only for grid-claimed keys", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const cell = clickCell("cell-1-name");

    expect(fireEvent.keyDown(cell, { key: "ArrowRight" })).toBe(false);
    expect(fireEvent.keyDown(cell, { key: "Tab" })).toBe(false);
    expect(fireEvent.keyDown(cell, { key: "c", ctrlKey: true })).toBe(true);
    expect(fireEvent.keyDown(cell, { key: "ArrowRight", shiftKey: true })).toBe(false);

    act(() => {
      grid.selectCell(cellA);
    });

    expect(fireEvent.keyDown(screen.getByTestId("grid"), { key: "Escape" })).toBe(true);
  });

  it("does not execute a command twice from event bubbling", () => {
    const { grid } = createTestGrid();

    function DoubleHarness() {
      const onKeyDown = useDataGridKeyboard(grid);

      return (
        <div role="grid" onKeyDown={onKeyDown}>
          <div data-testid="inner" tabIndex={0} onKeyDown={onKeyDown} aria-label="inner" />
        </div>
      );
    }

    act(() => {
      grid.selectCell(cellA);
    });
    render(<DoubleHarness />);

    const inner = screen.getByTestId("inner");

    inner.focus();

    const versionBefore = grid.getState().version;

    fireEvent.keyDown(inner, { key: "ArrowRight" });

    expect(grid.getState().activeCell).toEqual(cellAScore);
    expect(grid.getState().version).toBe(versionBefore + 1);
  });

  it("waits for an asynchronous commit before moving focus", async () => {
    let resolveCommit: (() => void) | undefined;
    const commit = new Promise<void>((resolve) => {
      resolveCommit = resolve;
    });
    const { grid } = createTestGrid({
      commitEdit: () => commit,
    });

    render(<GridHarness grid={grid} />);

    clickCell("cell-1-name");
    fireEvent.keyDown(screen.getByTestId("cell-1-name"), { key: "F2" });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "Ada Lovelace" } });
    fireEvent.keyDown(input, { key: "Tab" });

    expect(grid.getState().editing?.status).toBe("committing");
    expect(document.activeElement).toBe(input);

    resolveCommit?.();

    await waitFor(() => {
      expect(grid.getState().editing).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("cell-1-role"));
    });
  });

  it("works under Strict Mode without duplicate sessions", async () => {
    const { grid } = createTestGrid();

    render(
      <StrictMode>
        <GridHarness grid={grid} />
      </StrictMode>,
    );

    const cell = clickCell("cell-1-name");

    fireEvent.keyDown(cell, { key: "F2" });

    const inputs = await screen.findAllByTestId("editor-input");

    expect(inputs).toHaveLength(1);
    expect(grid.getState().editing?.id).toBe("edit-1");
    expect(grid.getState().editing?.cell).toEqual(cellA);
  });

  it("navigates by stable IDs rather than array positions", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const cell = screen.getByTestId("cell-2-role");

    fireEvent.click(cell);
    expect(document.activeElement).toBe(cell);

    fireEvent.keyDown(cell, { key: "ArrowLeft" });

    expect(grid.getState().activeCell).toEqual({
      rowId: 2,
      columnId: "name",
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("cell-2-name"));
    });
  });
});

describe("React advanced keyboard navigation", () => {
  it("handles Home, End, and Ctrl/Meta boundaries", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const first = clickCell("cell-1-name");
    const secondColumn = screen.getByTestId("cell-1-role");

    expect(fireEvent.keyDown(secondColumn, { key: "Home" })).toBe(false);
    expect(grid.getState().activeCell).toEqual(cellA);

    expect(fireEvent.keyDown(first, { key: "End" })).toBe(false);
    expect(grid.getState().activeCell).toEqual(cellAScore);

    expect(fireEvent.keyDown(secondColumn, { key: "End", ctrlKey: true })).toBe(false);
    expect(grid.getState().activeCell).toEqual({ rowId: 2, columnId: "role" });

    expect(fireEvent.keyDown(secondColumn, { key: "Home", metaKey: true })).toBe(false);
    expect(grid.getState().activeCell).toEqual(cellA);
  });

  it("supports Shift+Home/End range extension", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const cell = clickCell("cell-1-role");

    expect(fireEvent.keyDown(cell, { key: "Home", shiftKey: true })).toBe(false);
    expect(grid.getState().range).toEqual({
      anchor: cellAScore,
      focus: cellA,
    });
  });

  it("uses the configured page size for PageDown", () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} keyboardOptions={{ pageRowCount: 1 }} />);

    const cell = clickCell("cell-1-name");

    expect(fireEvent.keyDown(cell, { key: "PageDown" })).toBe(false);
    expect(grid.getState().activeCell).toEqual({ rowId: 2, columnId: "name" });
  });

  it("leaves advancing keys to the editor while editing and during composition", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    const cell = clickCell("cell-1-name");

    expect(fireEvent.keyDown(cell, { key: "Home", isComposing: true })).toBe(true);
    expect(grid.getState().activeCell).toEqual(cellA);

    fireEvent.keyDown(cell, { key: "Enter" });
    const input = await screen.findByTestId("editor-input");

    expect(fireEvent.keyDown(input, { key: "End" })).toBe(true);
    expect(grid.getState().activeCell).toEqual(cellA);
    expect(grid.getState().editing?.cell).toEqual(cellA);
  });
});

describe("React keyboard result callbacks", () => {
  it("reports one result for a navigation action", async () => {
    const { grid } = createTestGrid();
    const results: DataGridKeyboardResult<number, string>[] = [];

    render(
      <GridHarness grid={grid} keyboardOptions={{ onResult: (result) => results.push(result) }} />,
    );

    const first = clickCell("cell-1-name");

    fireEvent.keyDown(first, { key: "ArrowRight" });

    await waitFor(() => {
      expect(results).toHaveLength(1);
    });
    expect(results[0]).toMatchObject({
      status: "navigated",
      navigation: { status: "moved", to: cellAScore },
    });
  });

  it("reports a blocked commit without reporting navigation", async () => {
    const { grid } = createTestGrid({
      validateEdit: () => ({ valid: false, error: "required" }),
    });
    const results: DataGridKeyboardResult<number, string>[] = [];
    const blocked = vi.fn();

    render(
      <GridHarness
        grid={grid}
        keyboardOptions={{
          onResult: (result) => results.push(result),
          onCommitBlocked: blocked,
        }}
      />,
    );

    const cell = clickCell("cell-1-name");

    fireEvent.keyDown(cell, { key: "Enter" });
    const input = await screen.findByTestId("editor-input");
    fireEvent.change(input, { target: { value: "changed" } });
    fireEvent.keyDown(input, { key: "Tab" });

    await waitFor(() => {
      expect(blocked).toHaveBeenCalledTimes(1);
    });

    expect(blocked.mock.calls[0]?.[0]).toMatchObject({ status: "validation-failed" });
    expect(results.at(-1)).toMatchObject({ status: "commit-blocked" });
    expect(results.some((result) => result.status === "navigated")).toBe(false);
    expect(grid.getState().activeCell).toEqual(cellA);
    expect(grid.getState().editing).not.toBeNull();
  });

  it("does not call onCommitBlocked for a successful commit", async () => {
    const { grid } = createTestGrid();
    const results: DataGridKeyboardResult<number, string>[] = [];
    const blocked = vi.fn();

    render(
      <GridHarness
        grid={grid}
        keyboardOptions={{
          onResult: (result) => results.push(result),
          onCommitBlocked: blocked,
        }}
      />,
    );

    const cell = clickCell("cell-1-name");

    fireEvent.keyDown(cell, { key: "Enter" });
    const input = await screen.findByTestId("editor-input");
    fireEvent.change(input, { target: { value: "changed" } });
    fireEvent.keyDown(input, { key: "Tab" });

    await waitFor(() => {
      expect(results.at(-1)?.status).toBe("commit-completed");
    });

    expect(blocked).not.toHaveBeenCalled();
    expect(grid.getState().activeCell).toEqual(cellAScore);
  });
});
