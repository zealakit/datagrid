// @vitest-environment jsdom
import { StrictMode, useEffect, useState } from "react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  createDataGrid,
  DataGridEditor,
  useDataGridCell,
  useDataGridContainer,
  useDataGridEditing,
  useDataGridKeyboard,
} from "../src/index.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridColumn,
  DataGridEditorComponent,
  DataGridEditorProps,
} from "../src/types/index.js";
import { TextEditor, type Person } from "./support/render.js";

const WINDOW_SIZE = 4;
const ROW_COUNT = 20;
const createdGrids: DataGrid<Person, number, string>[] = [];

type ScrollHandler = (cell: DataGridCellAddress<number, string>) => void;

type VirtualGridOptions = {
  readonly scrollEnabled?: boolean;
  readonly editor?: DataGridEditorComponent<Person, number, string>;
};

type VirtualGrid = {
  readonly grid: DataGrid<Person, number, string>;
  readonly rows: readonly Person[];
  readonly columns: readonly DataGridColumn<Person, number, string>[];
  readonly scrollCalls: DataGridCellAddress<number, string>[];
  readonly scrollHandlerRef: { current: ScrollHandler | null };
  readonly commitCount: () => number;
};

function createVirtualGrid(options: VirtualGridOptions = {}): VirtualGrid {
  const rows: Person[] = Array.from({ length: ROW_COUNT }, (_, index) => ({
    id: index + 1,
    name: `Person ${index + 1}`,
    role: index % 2 === 0 ? "Engineer" : "Admiral",
  }));
  const columns: readonly DataGridColumn<Person, number, string>[] = [
    { id: "name", getValue: (row) => row.name, component: options.editor ?? TextEditor },
    { id: "role", getValue: (row) => row.role, component: options.editor ?? TextEditor },
  ];
  const scrollCalls: DataGridCellAddress<number, string>[] = [];
  const scrollHandlerRef: { current: ScrollHandler | null } = {
    current: null,
  };
  let commitCount = 0;
  const grid = createDataGrid<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    commitEdit: (context) => {
      commitCount += 1;
      (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
        context.value;
    },
    virtualization: {
      scrollToCell: ({ cell }) => {
        scrollCalls.push(cell);

        if (options.scrollEnabled !== false) {
          scrollHandlerRef.current?.(cell);
        }
      },
      focusTimeoutMs: 100,
    },
  });

  grid.selectCell({ rowId: 1, columnId: "name" });
  createdGrids.push(grid);

  return {
    grid,
    rows,
    columns,
    scrollCalls,
    scrollHandlerRef,
    commitCount: () => commitCount,
  };
}

function VirtualCell({
  grid,
  row,
  column,
  selectionLocked,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly row: Person;
  readonly column: DataGridColumn<Person, number, string>;
  readonly selectionLocked: boolean;
}) {
  const cell = { rowId: row.id, columnId: column.id };
  const { editing, cellProps } = useDataGridCell(grid, cell);

  return (
    <div
      {...cellProps}
      data-testid={`virtual-cell-${row.id}-${column.id}`}
      onClick={(event) => {
        if (!editing && !selectionLocked) {
          grid.selectCell(cell);
          event.currentTarget.focus();
        }
      }}
    >
      {editing ? null : <span>{String(column.getValue(row))}</span>}
      {editing ? <DataGridEditor grid={grid} cell={cell} /> : null}
    </div>
  );
}

function VirtualHarness({ virtualGrid }: { readonly virtualGrid: VirtualGrid }): ReactElement {
  const { grid, rows, columns, scrollHandlerRef } = virtualGrid;
  const [start, setStart] = useState(0);
  const editing = useDataGridEditing(grid);
  const onKeyDown = useDataGridKeyboard(grid);
  const { gridProps } = useDataGridContainer(grid);

  useEffect(() => {
    scrollHandlerRef.current = (cell) => {
      const index = rows.findIndex((row) => row.id === cell.rowId);
      const nextStart = Math.max(
        0,
        Math.min(rows.length - WINDOW_SIZE, index - Math.floor(WINDOW_SIZE / 2)),
      );

      setStart(nextStart);
    };

    return () => {
      scrollHandlerRef.current = null;
    };
  }, [rows, scrollHandlerRef]);

  const visibleRows = rows.slice(start, start + WINDOW_SIZE);

  return (
    <section>
      <div>
        <button
          type="button"
          data-testid="virtual-window-prev"
          onClick={() => setStart((value) => Math.max(0, value - WINDOW_SIZE))}
        >
          Previous window
        </button>
        <button
          type="button"
          data-testid="virtual-window-next"
          onClick={() =>
            setStart((value) => Math.min(rows.length - WINDOW_SIZE, value + WINDOW_SIZE))
          }
        >
          Next window
        </button>
        <span data-testid="virtual-window-range">
          {start + 1}-{start + visibleRows.length}
        </span>
      </div>

      <div
        {...gridProps}
        aria-label="Virtual test grid"
        data-testid="virtual-grid"
        onKeyDown={onKeyDown}
      >
        {visibleRows.map((row) => (
          <div role="row" key={row.id}>
            {columns.map((column) => (
              <VirtualCell
                key={String(column.id)}
                grid={grid}
                row={row}
                column={column}
                selectionLocked={editing !== null}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function clickCell(rowId: number, columnId = "name"): HTMLElement {
  const cell = screen.getByTestId(`virtual-cell-${rowId}-${columnId}`);
  fireEvent.click(cell);
  return cell;
}

function pressArrowDown(): void {
  fireEvent.keyDown(screen.getByTestId("virtual-grid"), {
    key: "ArrowDown",
  });
}

afterEach(() => {
  cleanup();

  for (const grid of createdGrids) {
    grid.dispose();
  }

  createdGrids.length = 0;
});

describe("virtualized React integration", () => {
  it("focuses a mounted adjacent target without requesting a scroll", async () => {
    const virtualGrid = createVirtualGrid();

    render(<VirtualHarness virtualGrid={virtualGrid} />);

    const first = clickCell(1);
    expect(document.activeElement).toBe(first);

    pressArrowDown();

    await waitFor(() => {
      expect(virtualGrid.grid.getState().activeCell).toEqual({
        rowId: 2,
        columnId: "name",
      });
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("virtual-cell-2-name"));
    });

    expect(virtualGrid.scrollCalls).toHaveLength(0);
  });

  it("requests an unmounted target and focuses it after registration", async () => {
    const virtualGrid = createVirtualGrid();

    render(<VirtualHarness virtualGrid={virtualGrid} />);

    clickCell(1);

    for (let rowId = 2; rowId <= 4; rowId += 1) {
      pressArrowDown();
      await waitFor(() => {
        expect(virtualGrid.grid.getState().activeCell?.rowId).toBe(rowId);
      });
    }

    pressArrowDown();

    await waitFor(() => {
      expect(virtualGrid.grid.getState().activeCell?.rowId).toBe(5);
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("virtual-cell-5-name"));
    });

    expect(virtualGrid.scrollCalls.some((cell) => cell.rowId === 5)).toBe(true);
  });

  it("keeps only the latest focus request during rapid navigation", async () => {
    const virtualGrid = createVirtualGrid();

    render(<VirtualHarness virtualGrid={virtualGrid} />);

    clickCell(1);

    for (let index = 0; index < 10; index += 1) {
      pressArrowDown();
    }

    await waitFor(() => {
      expect(virtualGrid.grid.getState().activeCell?.rowId).toBe(11);
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("virtual-cell-11-name"));
    });

    expect(virtualGrid.scrollCalls.length).toBeGreaterThan(0);
  });

  it("does not hang or corrupt state when a target never mounts", async () => {
    const virtualGrid = createVirtualGrid({ scrollEnabled: false });

    render(<VirtualHarness virtualGrid={virtualGrid} />);

    clickCell(1);

    for (let index = 0; index < 4; index += 1) {
      pressArrowDown();
    }

    await waitFor(() => {
      expect(virtualGrid.grid.getState().activeCell?.rowId).toBe(5);
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 150);
      });
    });

    expect(virtualGrid.grid.getState().activeCell?.rowId).toBe(5);
    expect(document.activeElement).not.toBe(screen.queryByTestId("virtual-cell-5-name"));
  });

  it("commits and navigates to an unmounted target", async () => {
    const virtualGrid = createVirtualGrid();

    render(<VirtualHarness virtualGrid={virtualGrid} />);

    clickCell(4);
    fireEvent.keyDown(screen.getByTestId("virtual-grid"), { key: "F2" });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "Person 4 updated" } });
    fireEvent.keyDown(screen.getByTestId("virtual-grid"), { key: "Enter" });

    await waitFor(() => {
      expect(virtualGrid.grid.getState().editing).toBeNull();
    });
    await waitFor(() => {
      expect(virtualGrid.grid.getState().activeCell?.rowId).toBe(5);
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("virtual-cell-5-name"));
    });

    expect(virtualGrid.rows[3]?.name).toBe("Person 4 updated");
    expect(virtualGrid.commitCount()).toBe(1);
  });

  it("preserves editing state across unmount and remount", async () => {
    const virtualGrid = createVirtualGrid();

    render(<VirtualHarness virtualGrid={virtualGrid} />);

    clickCell(1);
    fireEvent.keyDown(screen.getByTestId("virtual-grid"), { key: "F2" });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "Ada Virtual" } });

    const sessionId = virtualGrid.grid.getState().editing?.id;

    expect(sessionId).toBeDefined();

    fireEvent.click(screen.getByTestId("virtual-window-next"));

    await waitFor(() => {
      expect(screen.queryByTestId("editor-input")).toBeNull();
    });

    expect(virtualGrid.grid.getState().editing?.id).toBe(sessionId);
    expect(virtualGrid.grid.getState().editing?.draftValue).toBe("Ada Virtual");
    expect(virtualGrid.commitCount()).toBe(0);

    fireEvent.click(screen.getByTestId("virtual-window-prev"));

    const remountedInput = await screen.findByTestId("editor-input");

    expect((remountedInput as HTMLInputElement).value).toBe("Ada Virtual");
    expect(virtualGrid.grid.getState().editing?.id).toBe(sessionId);
    expect(virtualGrid.grid.getState().editing?.draftValue).toBe("Ada Virtual");

    await waitFor(() => {
      expect(document.activeElement).toBe(remountedInput);
    });
  });

  it("prevents an expired editor from updating state", async () => {
    const captureRef: {
      current: DataGridEditorProps<Person, number, string> | null;
    } = { current: null };

    function CaptureEditor(props: DataGridEditorProps<Person, number, string>): ReactElement {
      captureRef.current = props;

      return (
        <input
          data-testid="capture-editor"
          value={String(props.value ?? "")}
          onChange={(event) => props.setValue(event.target.value)}
        />
      );
    }

    const virtualGrid = createVirtualGrid({ editor: CaptureEditor });

    render(<VirtualHarness virtualGrid={virtualGrid} />);

    clickCell(1);
    fireEvent.keyDown(screen.getByTestId("virtual-grid"), { key: "F2" });

    await screen.findByTestId("capture-editor");

    const session = virtualGrid.grid.getState().editing;

    expect(session).not.toBeNull();

    act(() => {
      if (session) {
        virtualGrid.grid.cancelEdit(session.id);
      }
    });

    const staleEditor = captureRef.current;

    if (!staleEditor) {
      throw new Error("Expected editor props to be captured");
    }

    act(() => {
      staleEditor.setValue("stale");
    });

    await expect(staleEditor.commit()).resolves.toMatchObject({ status: "invalid-session" });

    expect(virtualGrid.grid.getState().editing).toBeNull();
    expect(virtualGrid.rows[0]?.name).toBe("Person 1");
    expect(virtualGrid.commitCount()).toBe(0);
  });

  it("restores focus after cancellation", async () => {
    const virtualGrid = createVirtualGrid();

    render(<VirtualHarness virtualGrid={virtualGrid} />);

    const cell = clickCell(1);

    fireEvent.keyDown(screen.getByTestId("virtual-grid"), { key: "F2" });
    await screen.findByTestId("editor-input");

    fireEvent.keyDown(screen.getByTestId("virtual-grid"), { key: "Escape" });

    await waitFor(() => {
      expect(virtualGrid.grid.getState().editing).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(cell);
    });
  });

  it("preserves range membership across virtualized mount cycles", () => {
    const virtualGrid = createVirtualGrid();

    render(<VirtualHarness virtualGrid={virtualGrid} />);

    act(() => {
      virtualGrid.grid.setRange({ rowId: 1, columnId: "name" }, { rowId: 5, columnId: "role" });
    });

    expect(virtualGrid.grid.getRange()).toMatchObject({
      rowStart: 1,
      rowEnd: 5,
      columnStart: "name",
      columnEnd: "role",
    });
    expect(virtualGrid.grid.isCellInRange({ rowId: 4, columnId: "score" })).toBe(false);
    expect(virtualGrid.grid.isCellInRange({ rowId: 4, columnId: "role" })).toBe(true);

    fireEvent.click(screen.getByTestId("virtual-window-next"));

    expect(screen.getByTestId("virtual-cell-5-name").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("virtual-cell-5-role").getAttribute("tabindex")).toBe("0");

    fireEvent.click(screen.getByTestId("virtual-window-prev"));

    expect(screen.getByTestId("virtual-cell-1-name").getAttribute("aria-selected")).toBe("true");
    expect(virtualGrid.grid.getRange()?.focus).toEqual({
      rowId: 5,
      columnId: "role",
    });
  });

  it("works under Strict Mode without duplicate editors or sessions", async () => {
    const virtualGrid = createVirtualGrid();

    render(
      <StrictMode>
        <VirtualHarness virtualGrid={virtualGrid} />
      </StrictMode>,
    );

    clickCell(1);

    for (let index = 0; index < 4; index += 1) {
      pressArrowDown();
    }

    await waitFor(() => {
      expect(virtualGrid.grid.getState().activeCell?.rowId).toBe(5);
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("virtual-cell-5-name"));
    });

    fireEvent.keyDown(screen.getByTestId("virtual-grid"), { key: "F2" });

    const inputs = await screen.findAllByTestId("editor-input");

    expect(inputs).toHaveLength(1);
    expect(virtualGrid.grid.getState().editing?.id).toBe("edit-1");
  });
});
