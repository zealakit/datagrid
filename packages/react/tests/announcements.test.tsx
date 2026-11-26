// @vitest-environment jsdom
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { clearAnnouncements } from "@zealakit/ui-engine";
import { useDataGridAnnouncements } from "../src/announcements/announcements.js";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import type {
  DataGrid,
  DataGridAnnouncementEvent,
  DataGridAnnouncementsOptions,
  DataGridColumn,
} from "../src/types/index.js";

type Person = { id: number; name: string; role: string };

const rows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

function createGrid(options?: {
  readonly validateEdit?: (context: {
    value: unknown;
  }) => { valid: true } | { valid: false; error: unknown };
}): DataGrid<Person, number, string> {
  return createDataGrid<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    commitEdit: (context) => {
      (context.row as unknown as Record<string, unknown>)[String(context.column.id)] =
        context.value;
    },
    commitCellChanges: (changes) => {
      for (const change of changes) {
        (change.row as unknown as Record<string, unknown>)[String(change.column.id)] = change.value;
      }
    },
    ...(options?.validateEdit ? { validateEdit: options.validateEdit } : {}),
  });
}

function Harness({
  grid,
  options,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly options?: DataGridAnnouncementsOptions<number, string>;
}): ReactElement {
  const { announce } = useDataGridAnnouncements(grid, {
    rangeDelayMs: 0,
    ...options,
  });

  return (
    <div>
      <button type="button" data-testid="custom" onClick={() => announce("Custom message")}>
        Custom
      </button>
    </div>
  );
}

/** The page's one live region of this politeness, written by the engine. */
const region = (politeness: "polite" | "assertive" = "polite"): HTMLElement | null =>
  document.querySelector(`[data-zealakit-announcer="${politeness}"]`);
const spoken = (politeness: "polite" | "assertive" = "polite"): string =>
  region(politeness)?.textContent ?? "";

afterEach(() => {
  cleanup();
  clearAnnouncements();
});

describe("grid announcements", () => {
  it("announces active cell, range, and edit lifecycle through the page's polite region", async () => {
    const grid = createGrid();
    render(<Harness grid={grid} />);

    act(() => {
      grid.selectCell({ rowId: 1, columnId: "name" });
    });

    await waitFor(() => {
      expect(spoken()).toBe("Row 1, column name");
    });

    act(() => {
      grid.setRange({ rowId: 1, columnId: "name" }, { rowId: 2, columnId: "role" });
    });

    await waitFor(() => {
      expect(spoken()).toContain("Range row 1 to 2");
    });

    act(() => {
      grid.beginEdit({ rowId: 1, columnId: "name" });
    });

    await waitFor(() => {
      expect(spoken()).toBe("Editing row 1, column name");
    });

    act(() => {
      grid.cancelEdit(grid.getState().editing?.id ?? ("" as never));
    });

    await waitFor(() => {
      expect(spoken()).toBe("Editing finished");
    });
  });

  it("announces validation failures once", async () => {
    const grid = createGrid({
      validateEdit: () => ({ valid: false, error: "required" }),
    });
    render(<Harness grid={grid} />);

    act(() => {
      grid.beginEdit({ rowId: 1, columnId: "name" });
    });

    const sessionId = grid.getState().editing?.id;

    if (!sessionId) {
      throw new Error("expected editing session");
    }

    act(() => {
      grid.updateDraft(sessionId, "Changed");
    });

    await act(async () => {
      await grid.commitEdit(sessionId);
    });

    await waitFor(() => {
      expect(spoken()).toBe("Validation failed: required");
    });
  });

  it("announces clipboard results and history actions", async () => {
    const grid = createGrid();
    render(<Harness grid={grid} />);

    act(() => {
      grid.selectCell({ rowId: 1, columnId: "name" });
    });

    act(() => {
      grid.copySelection();
    });

    await waitFor(() => {
      expect(spoken()).toBe("Copied 1 row by 1 column");
    });

    act(() => {
      grid.beginEdit({ rowId: 1, columnId: "name" });
    });

    const sessionId = grid.getState().editing?.id;

    if (!sessionId) {
      throw new Error("expected editing session");
    }

    act(() => {
      grid.updateDraft(sessionId, "Updated");
    });

    await act(async () => {
      await grid.commitEdit(sessionId);
      await grid.undo();
    });

    await waitFor(() => {
      expect(spoken()).toBe("Undo");
    });

    await act(async () => {
      await grid.redo();
    });

    await waitFor(() => {
      expect(spoken()).toBe("Redo");
    });
  });

  it("supports a custom formatter without requiring labels", async () => {
    const format = vi.fn((event: DataGridAnnouncementEvent<number, string>) =>
      event.type === "active-cell" ? `Cell ${event.cell.rowId}/${event.cell.columnId}` : null,
    );
    const grid = createGrid();
    render(<Harness grid={grid} options={{ format }} />);

    act(() => {
      grid.selectCell({ rowId: 2, columnId: "role" });
    });

    await waitFor(() => {
      expect(spoken()).toBe("Cell 2/role");
    });
    expect(format).toHaveBeenCalled();
  });

  it("supports assertive politeness and an explicit custom announcement", async () => {
    const grid = createGrid();
    render(<Harness grid={grid} options={{ politeness: "assertive" }} />);

    act(() => {
      screen.getByTestId("custom").click();
    });

    await waitFor(() => {
      expect(spoken("assertive")).toBe("Custom message");
    });
    expect(spoken()).toBe("");
  });

  it("debounces rapid range changes into one announcement", async () => {
    const format = vi.fn((event: DataGridAnnouncementEvent<number, string>) =>
      event.type === "range" ? "Range" : null,
    );
    const grid = createGrid();
    render(<Harness grid={grid} options={{ format, rangeDelayMs: 10 }} />);

    act(() => {
      grid.selectCell({ rowId: 1, columnId: "name" });
      grid.setRange({ rowId: 1, columnId: "name" }, { rowId: 1, columnId: "role" });
      grid.setRange({ rowId: 1, columnId: "name" }, { rowId: 2, columnId: "name" });
      grid.setRange({ rowId: 1, columnId: "name" }, { rowId: 2, columnId: "role" });
    });

    await waitFor(() => {
      expect(spoken()).toBe("Range");
    });

    const rangeCalls = format.mock.calls.filter(([event]) => event.type === "range");
    expect(rangeCalls).toHaveLength(1);
  });

  it("does not announce unrelated data-view updates or draft changes", async () => {
    const format = vi.fn(() => null);
    const grid = createGrid();
    render(<Harness grid={grid} options={{ format }} />);

    act(() => {
      grid.selectCell({ rowId: 1, columnId: "name" });
    });

    const callsBefore = format.mock.calls.length;

    act(() => {
      grid.updateView({
        rows: [
          { id: 1, name: "Ada", role: "Engineer" },
          { id: 2, name: "Grace", role: "Admiral" },
        ],
      });
    });

    expect(format.mock.calls.length).toBe(callsBefore);

    act(() => {
      grid.beginEdit({ rowId: 1, columnId: "name" });
    });

    const sessionId = grid.getState().editing?.id;

    if (!sessionId) {
      throw new Error("expected editing session");
    }

    const callsAfterEditStart = format.mock.calls.length;

    act(() => {
      grid.updateDraft(sessionId, "A");
      grid.updateDraft(sessionId, "Ad");
      grid.updateDraft(sessionId, "Ada");
    });

    expect(format.mock.calls.length).toBe(callsAfterEditStart);
    expect(spoken()).toBe("");
  });

  it("[§6] three grids share one pair of regions and datagrid renders no live region", async () => {
    render(
      <>
        <Harness grid={createGrid()} />
        <Harness grid={createGrid()} />
        <Harness grid={createGrid()} />
      </>,
    );
    act(() => {
      for (const button of screen.getAllByTestId("custom")) button.click();
    });
    await waitFor(() => {
      expect(spoken()).toBe("Custom message");
    });
    expect(document.querySelectorAll('[aria-live="polite"]')).toHaveLength(1);
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(0);
  });

  it("[§6] the same message twice is written twice", async () => {
    render(<Harness grid={createGrid()} />);
    const click = () => act(() => screen.getByTestId("custom").click());
    click();
    await waitFor(() => {
      expect(spoken()).toBe("Custom message");
    });
    const writes: string[] = [];
    const observer = new MutationObserver(() => writes.push(spoken()));
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    click();
    await waitFor(() => {
      expect(writes.at(-1)).toBe("Custom message");
    });
    observer.disconnect();
    expect(writes.some((text) => text === "")).toBe(true);
  });

  it("[NS4] a message is read as text, never as markup", async () => {
    const grid = createGrid();
    render(<Harness grid={grid} options={{ format: () => "<img src=x onerror=alert(1)>" }} />);
    act(() => {
      grid.selectCell({ rowId: 1, columnId: "name" });
    });
    await waitFor(() => {
      expect(spoken()).toBe("<img src=x onerror=alert(1)>");
    });
    expect(region()?.children).toHaveLength(0);
  });

  it("announces nothing when disabled", async () => {
    const grid = createGrid();
    render(<Harness grid={grid} options={{ enabled: false }} />);
    act(() => {
      grid.selectCell({ rowId: 1, columnId: "name" });
      screen.getByTestId("custom").click();
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(spoken()).toBe("");
  });
});
