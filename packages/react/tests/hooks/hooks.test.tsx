// @vitest-environment jsdom
import { StrictMode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { useDataGridCell } from "../../src/state/hooks.js";
import { useDataGridEditing } from "../../src/state/hooks.js";
import { useDataGridSelection } from "../../src/state/hooks.js";
import { useDataGridState } from "../../src/state/hooks.js";
import type { DataGridCellAddress, DataGridEditingSessionId } from "../../src/types/index.js";
import { createTestGrid } from "../support/render.js";

afterEach(cleanup);

const cellA: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "name",
};
const cellB: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "role",
};

describe("React grid hooks", () => {
  it("reads and updates the interaction state", () => {
    const { grid } = createTestGrid();
    const { result } = renderHook(() => useDataGridState(grid));

    expect(result.current.activeCell).toBeNull();
    expect(result.current.selectedCell).toBeNull();
    expect(result.current.editing).toBeNull();

    act(() => {
      grid.selectCell(cellA);
    });

    expect(result.current.activeCell).toEqual(cellA);
    expect(result.current.selectedCell).toEqual(cellA);
    expect(result.current.version).toBe(1);
  });

  it("exposes selection and editing hooks", () => {
    const { grid } = createTestGrid();
    const selection = renderHook(() => useDataGridSelection(grid));
    const editing = renderHook(() => useDataGridEditing(grid));

    act(() => {
      grid.selectCell(cellA);
    });

    expect(selection.result.current).toEqual({
      activeCell: cellA,
      selectedCell: cellA,
      range: null,
    });
    expect(editing.result.current).toBeNull();

    act(() => {
      const started = grid.beginEdit(cellA);

      if (started.status !== "started") {
        throw new Error("Expected editing to start");
      }
    });

    expect(editing.result.current?.status).toBe("editing");
    expect(editing.result.current?.cell).toEqual(cellA);
  });

  it("keeps stable snapshots for no-op state changes", () => {
    const { grid } = createTestGrid();
    const { result } = renderHook(() => useDataGridState(grid));

    act(() => {
      grid.selectCell(cellA);
    });

    const state = result.current;

    act(() => {
      grid.selectCell(cellA);
    });

    expect(result.current).toBe(state);
  });

  it("subscribes cells granularly and exposes gridcell attributes", () => {
    const { grid } = createTestGrid();
    const renders = new Map<string, number>();

    function Probe({
      cell,
      label,
    }: {
      readonly cell: DataGridCellAddress<number, string>;
      readonly label: string;
    }) {
      renders.set(label, (renders.get(label) ?? 0) + 1);

      const { cellProps } = useDataGridCell(grid, cell);

      return <div {...cellProps} data-testid={label} />;
    }

    render(
      <>
        <Probe cell={cellA} label="a" />
        <Probe cell={cellB} label="b" />
      </>,
    );

    expect(renders.get("a")).toBe(1);
    expect(renders.get("b")).toBe(1);

    act(() => {
      grid.selectCell(cellA);
    });

    expect(renders.get("a")).toBe(2);
    expect(renders.get("b")).toBe(1);

    const first = screen.getByTestId("a");
    const second = screen.getByTestId("b");

    expect(first.getAttribute("role")).toBe("gridcell");
    expect(first.getAttribute("aria-selected")).toBe("true");
    expect(first.tabIndex).toBe(0);
    expect(second.getAttribute("aria-selected")).toBe("false");
    expect(second.tabIndex).toBe(-1);
  });

  it("does not rerender an unrelated cell when another cell is edited", () => {
    const { grid } = createTestGrid();
    const renders = new Map<string, number>();

    function Probe({
      cell,
      label,
    }: {
      readonly cell: DataGridCellAddress<number, string>;
      readonly label: string;
    }) {
      renders.set(label, (renders.get(label) ?? 0) + 1);
      const state = useDataGridCell(grid, cell);

      return <div data-testid={label}>{String(state.editing)}</div>;
    }

    render(
      <>
        <Probe cell={cellA} label="a" />
        <Probe cell={cellB} label="b" />
      </>,
    );

    act(() => {
      grid.beginEdit(cellA);
    });

    expect(renders.get("a")).toBe(2);
    expect(renders.get("b")).toBe(1);
  });

  it("cleans up cell subscriptions on unmount", () => {
    const { grid } = createTestGrid();

    function Probe() {
      const { cellProps } = useDataGridCell(grid, cellA);
      return <div {...cellProps} />;
    }

    const { unmount } = render(<Probe />);

    unmount();

    expect(() => {
      act(() => {
        grid.selectCell(cellA);
      });
    }).not.toThrow();
  });

  it("does not rerender a cell for draft-only notifications", () => {
    const { grid } = createTestGrid();
    let renders = 0;

    function Probe() {
      renders += 1;
      const state = useDataGridCell(grid, cellA);
      return <div {...state.cellProps} data-testid="draft-probe" />;
    }

    render(<Probe />);

    act(() => {
      grid.selectCell(cellA);
    });

    let sessionId: DataGridEditingSessionId | null = null;

    act(() => {
      const started = grid.beginEdit(cellA);

      if (started.status !== "started") {
        throw new Error("Expected editing to start");
      }

      sessionId = started.session.id;
    });

    const rendersAfterEditStart = renders;

    const activeSessionId = sessionId;

    if (!activeSessionId) {
      throw new Error("Expected a draft session");
    }

    act(() => {
      grid.updateDraft(activeSessionId, "draft value");
    });

    expect(renders).toBe(rendersAfterEditStart);
    expect(grid.getState().editing?.draftValue).toBe("draft value");
  });

  it("works under Strict Mode without duplicating a session", () => {
    const { grid } = createTestGrid();

    function Probe() {
      const state = useDataGridCell(grid, cellA);
      return <div {...state.cellProps} data-testid="strict-cell" />;
    }

    render(
      <StrictMode>
        <Probe />
      </StrictMode>,
    );

    expect(screen.getByTestId("strict-cell").getAttribute("role")).toBe("gridcell");

    act(() => {
      const first = grid.beginEdit(cellA);
      const second = grid.beginEdit(cellA);

      expect(first.status).toBe("started");
      expect(second.status).toBe("session-active");
    });

    expect(grid.getState().editing?.id).toBe("edit-1");
    expect(grid.getState().editing?.cell).toEqual(cellA);
  });
});
