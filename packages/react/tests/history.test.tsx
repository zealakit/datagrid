// @vitest-environment jsdom
import type { ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useDataGridHistory } from "../src/history/history.js";
import { getInternal } from "../src/shared/internal.js";
import { useDataGridKeyboard } from "../src/keyboard/keyboard.js";
import type { DataGridCellAddress } from "../src/types/index.js";
import { createTestGrid, GridHarness } from "./support/render.js";

afterEach(cleanup);

const cellA: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "name",
};

function HistoryProbe({
  grid,
}: {
  readonly grid: ReturnType<typeof createTestGrid>["grid"];
}): ReactElement {
  const history = useDataGridHistory(grid);

  return (
    <div
      data-testid="history"
      data-can-undo={String(history.canUndo)}
      data-can-redo={String(history.canRedo)}
      data-undo-depth={history.undoDepth}
      data-redo-depth={history.redoDepth}
    />
  );
}

async function commitEdit(
  grid: ReturnType<typeof createTestGrid>["grid"],
  value: string,
): Promise<void> {
  await act(async () => {
    const started = grid.beginEdit(cellA);

    if (started.status !== "started") {
      throw new Error("expected edit start");
    }

    grid.updateDraft(started.session.id, value);
    await grid.commitEdit(started.session.id);
  });
}

function clickCell(testId: string): HTMLElement {
  const cell = screen.getByTestId(testId);
  fireEvent.click(cell);
  return cell;
}

function expectHistoryAttribute(name: string, value: string): void {
  expect(screen.getByTestId("history").getAttribute(name)).toBe(value);
}

describe("React history integration", () => {
  it("subscribes only to history state and exposes canUndo/canRedo", async () => {
    const { grid } = createTestGrid();
    render(<HistoryProbe grid={grid} />);

    expectHistoryAttribute("data-can-undo", "false");
    expectHistoryAttribute("data-can-redo", "false");

    await commitEdit(grid, "Ada Lovelace");

    await waitFor(() => {
      expectHistoryAttribute("data-can-undo", "true");
    });
    expectHistoryAttribute("data-undo-depth", "1");

    await act(async () => {
      await getInternal(grid).store.undo();
    });

    await waitFor(() => {
      expectHistoryAttribute("data-can-undo", "false");
    });
    expectHistoryAttribute("data-can-redo", "true");
    expectHistoryAttribute("data-redo-depth", "1");
  });

  it("exposes an explicit history reset for external data refreshes", async () => {
    const { grid } = createTestGrid();
    render(<HistoryProbe grid={grid} />);

    await commitEdit(grid, "Before refresh");
    await waitFor(() => {
      expectHistoryAttribute("data-can-undo", "true");
    });

    act(() => {
      grid.clearHistory();
    });

    expectHistoryAttribute("data-can-undo", "false");
    expectHistoryAttribute("data-can-redo", "false");
  });

  it("undoes and redoes an edited cell with keyboard shortcuts", async () => {
    const { grid, rows } = createTestGrid();

    render(
      <>
        <GridHarness grid={grid} />
        <HistoryProbe grid={grid} />
      </>,
    );

    clickCell("cell-1-name");
    fireEvent.keyDown(screen.getByTestId("cell-1-name"), { key: "F2" });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "Edited" } });
    fireEvent.keyDown(input, { key: "Tab" });

    await waitFor(() => {
      expect(grid.getState().editing).toBeNull();
    });
    expect(rows[0]?.name).toBe("Edited");
    expectHistoryAttribute("data-can-undo", "true");

    const cell = screen.getByTestId("cell-1-name");

    expect(
      fireEvent.keyDown(cell, {
        key: "z",
        ctrlKey: true,
      }),
    ).toBe(false);

    await waitFor(() => {
      expect(rows[0]?.name).toBe("Ada");
    });
    expectHistoryAttribute("data-can-redo", "true");

    expect(
      fireEvent.keyDown(cell, {
        key: "z",
        ctrlKey: true,
        shiftKey: true,
      }),
    ).toBe(false);

    await waitFor(() => {
      expect(rows[0]?.name).toBe("Edited");
    });
  });

  it("supports Ctrl+Y redo", async () => {
    const { grid, rows } = createTestGrid();

    render(<GridHarness grid={grid} />);
    await commitEdit(grid, "Ctrl Y");
    act(() => {
      grid.selectCell(cellA);
    });

    const cell = screen.getByTestId("cell-1-name");

    fireEvent.keyDown(cell, { key: "z", ctrlKey: true });
    await waitFor(() => {
      expect(rows[0]?.name).toBe("Ada");
    });

    // History has no DOM focus requirement; the cell is the target.
    expect(
      fireEvent.keyDown(cell, {
        key: "y",
        ctrlKey: true,
      }),
    ).toBe(false);

    await waitFor(() => {
      expect(rows[0]?.name).toBe("Ctrl Y");
    });
  });

  it("leaves native editor undo untouched", async () => {
    const { grid, rows } = createTestGrid();

    render(
      <>
        <GridHarness grid={grid} />
        <HistoryProbe grid={grid} />
      </>,
    );

    clickCell("cell-1-name");
    fireEvent.keyDown(screen.getByTestId("cell-1-name"), { key: "F2" });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "Native" } });

    expect(
      fireEvent.keyDown(input, {
        key: "z",
        ctrlKey: true,
      }),
    ).toBe(true);

    expect(grid.getState().editing?.draftValue).toBe("Native");
    expect(rows[0]?.name).toBe("Ada");
    expectHistoryAttribute("data-can-undo", "false");
  });

  it("does not prevent default when there is no history", () => {
    const { grid } = createTestGrid();

    render(
      <>
        <GridHarness grid={grid} />
        <HistoryProbe grid={grid} />
      </>,
    );

    const cell = clickCell("cell-1-name");

    expect(
      fireEvent.keyDown(cell, {
        key: "z",
        ctrlKey: true,
      }),
    ).toBe(true);
    expect(
      fireEvent.keyDown(cell, {
        key: "y",
        ctrlKey: true,
      }),
    ).toBe(true);
  });

  it("executes one undo when handlers are nested and receive the same event", async () => {
    const { grid, rows } = createTestGrid();

    await commitEdit(grid, "Once");
    act(() => {
      grid.selectCell(cellA);
    });

    function DoubleHarness(): ReactElement {
      const onKeyDown = useDataGridKeyboard(grid);

      return (
        <div role="grid" onKeyDown={onKeyDown}>
          <div
            data-testid="history-inner"
            tabIndex={0}
            onKeyDown={onKeyDown}
            aria-label="history inner"
          />
        </div>
      );
    }

    render(<DoubleHarness />);

    const inner = screen.getByTestId("history-inner");
    inner.focus();

    fireEvent.keyDown(inner, { key: "z", ctrlKey: true });

    await waitFor(() => {
      expect(rows[0]?.name).toBe("Ada");
    });
    expect(grid.getState().version).toBeGreaterThan(0);
  });
});
