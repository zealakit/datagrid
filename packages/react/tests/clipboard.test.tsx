// @vitest-environment jsdom
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  createDataGrid,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridClipboard,
  useDataGridContainer,
} from "../src/index.js";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridCellChange,
  DataGridClipboardOperationResult,
  DataGridColumn,
} from "../src/types/index.js";

type Person = {
  id: number;
  name: string;
  score: number;
  role: string;
};

type FakeClipboard = {
  readonly data: DataTransfer;
  readonly values: Map<string, string>;
  readonly setData: (type: string, value: string) => void;
};

const cellA = { rowId: 1, columnId: "name" } as const;

afterEach(cleanup);

function createFakeClipboard(options?: {
  readonly initialText?: string;
  readonly setDataThrows?: boolean;
}): FakeClipboard {
  const values = new Map<string, string>();

  if (options?.initialText !== undefined) {
    values.set("text/plain", options.initialText);
  }

  const setData = (type: string, value: string): void => {
    if (options?.setDataThrows) {
      throw new Error("denied");
    }

    values.set(type, value);
  };

  const data = {
    getData: (type: string) => values.get(type) ?? "",
    setData,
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

  return { data, values, setData };
}

function applyChanges(changes: readonly DataGridCellChange<Person, number, string>[]): void {
  for (const change of changes) {
    const next = change.value === null ? "" : String(change.value);

    if (change.cell.columnId === "name") {
      change.row.name = next;
    } else if (change.cell.columnId === "role") {
      change.row.role = next;
    } else {
      change.row.score = Number(next);
    }
  }
}

function createClipboardGrid(options?: {
  readonly commit?: (
    changes: readonly DataGridCellChange<Person, number, string>[],
  ) => void | Promise<void>;
  readonly validate?: (
    change: DataGridCellChange<Person, number, string>,
  ) =>
    | { valid: true }
    | { valid: false; error: unknown }
    | Promise<{ valid: true } | { valid: false; error: unknown }>;
}): {
  grid: DataGrid<Person, number, string>;
  rows: Person[];
  commit: ReturnType<typeof vi.fn>;
  validate: ReturnType<typeof vi.fn>;
} {
  const rows: Person[] = [
    { id: 1, name: "Ada", score: 10, role: "Engineer" },
    { id: 2, name: "Grace", score: 20, role: "Admiral" },
  ];
  const commit = vi.fn(options?.commit ?? ((changes) => applyChanges(changes)));
  const validate = vi.fn(options?.validate ?? (() => ({ valid: true as const })));
  const columns: readonly DataGridColumn<Person, number, string>[] = [
    { id: "name", getValue: (row) => row.name },
    { id: "score", getValue: (row) => row.score },
    { id: "role", getValue: (row) => row.role },
  ];
  const grid = createDataGrid<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    validateCellChange: validate,
    commitCellChanges: commit,
  });

  return { grid, rows, commit, validate };
}

function ClipboardHarness({
  grid,
  onResult,
  pasteOverflow,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly onResult: (result: DataGridClipboardOperationResult<number, string>) => void;
  readonly pasteOverflow?: "reject" | "clip";
}): ReactElement {
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: grid.rows.length,
    columnCount: grid.columns.length,
  });
  const { clipboardProps } = useDataGridClipboard(grid, {
    onResult,
    ...(pasteOverflow ? { pasteOverflow } : {}),
  });

  return (
    <div {...gridProps} {...clipboardProps} aria-label="Clipboard grid">
      {grid.rows.map((row, rowIndex) => (
        <div {...getDataGridRowProps({ rowIndex: rowIndex + 1 })} key={row.id}>
          {grid.columns.map((column) => (
            <ClipboardCell key={String(column.id)} grid={grid} row={row} column={column} />
          ))}
        </div>
      ))}
    </div>
  );
}

function ClipboardCell({
  grid,
  row,
  column,
}: {
  readonly grid: DataGrid<Person, number, string>;
  readonly row: Person;
  readonly column: DataGridColumn<Person, number, string>;
}): ReactElement {
  const cell: DataGridCellAddress<number, string> = {
    rowId: row.id,
    columnId: column.id,
  };
  const { cellProps } = useDataGridCell(grid, cell);

  return (
    <div
      {...cellProps}
      data-testid={`clip-cell-${row.id}-${column.id}`}
      style={{ width: 80, height: 24 }}
    >
      {String(column.getValue(row))}
    </div>
  );
}

function setup(): {
  grid: DataGrid<Person, number, string>;
  rows: Person[];
  commit: ReturnType<typeof vi.fn>;
  validate: ReturnType<typeof vi.fn>;
  results: DataGridClipboardOperationResult<number, string>[];
} {
  const { grid, rows, commit, validate } = createClipboardGrid();
  const results: DataGridClipboardOperationResult<number, string>[] = [];

  render(<ClipboardHarness grid={grid} onResult={(result) => results.push(result)} />);

  return { grid, rows, commit, validate, results };
}

describe("React clipboard integration", () => {
  it("ignores events another handler already prevented", () => {
    const { grid } = createClipboardGrid();
    const clipboard = createFakeClipboard();
    const captured: DataGridClipboardOperationResult<number, string>[] = [];

    render(
      <div onCopyCapture={(event) => event.preventDefault()}>
        <ClipboardHarness grid={grid} onResult={(result) => captured.push(result)} />
      </div>,
    );
    act(() => {
      grid.selectCell(cellA);
    });

    fireEvent.copy(screen.getByTestId("clip-cell-1-name"), {
      clipboardData: clipboard.data,
    });

    expect(clipboard.values.get("text/plain")).toBeUndefined();
    expect(captured).toEqual([]);
  });

  it("copies the selected range and writes TSV to the clipboard", () => {
    const { grid, results } = setup();
    const clipboard = createFakeClipboard();

    act(() => {
      grid.setRange(cellA, { rowId: 2, columnId: "role" });
    });

    const notPrevented = fireEvent.copy(screen.getByTestId("clip-cell-1-name"), {
      clipboardData: clipboard.data,
    });

    expect(notPrevented).toBe(false);
    expect(clipboard.values.get("text/plain")).toBe("Ada\t10\tEngineer\nGrace\t20\tAdmiral");
    expect(results.at(-1)).toEqual({
      operation: "copy",
      status: "copied",
      rows: 2,
      columns: 3,
    });
  });

  it("cuts a range, writes the clip first, and applies the batch update", async () => {
    const { grid, rows, commit, results } = setup();
    const clipboard = createFakeClipboard();

    act(() => {
      grid.setRange(cellA, { rowId: 1, columnId: "role" });
    });

    const notPrevented = fireEvent.cut(screen.getByTestId("clip-cell-1-name"), {
      clipboardData: clipboard.data,
    });

    expect(notPrevented).toBe(false);
    expect(clipboard.values.get("text/plain")).toBe("Ada\t10\tEngineer");

    await waitFor(() => {
      expect(results.at(-1)).toMatchObject({
        operation: "cut",
        status: "cut",
        changes: 3,
      });
    });

    expect(commit).toHaveBeenCalledTimes(1);
    expect(rows[0]).toMatchObject({ name: "", role: "", score: 0 });
  });

  it("pastes external TSV into the active cell", async () => {
    const { grid, rows, results } = setup();
    const clipboard = createFakeClipboard({
      initialText: "Ada Lovelace\t99\nGrace Hopper\t100",
    });

    act(() => {
      grid.selectCell(cellA);
    });

    const notPrevented = fireEvent.paste(screen.getByTestId("clip-cell-1-name"), {
      clipboardData: clipboard.data,
    });

    expect(notPrevented).toBe(false);

    await waitFor(() => {
      expect(results.at(-1)).toMatchObject({
        operation: "paste",
        status: "pasted",
        rows: 2,
        columns: 2,
      });
    });

    expect(rows[0]).toMatchObject({ name: "Ada Lovelace", score: 99 });
    expect(rows[1]).toMatchObject({ name: "Grace Hopper", score: 100 });
    expect(screen.getByTestId("clip-cell-2-name").textContent).toContain("Grace Hopper");
  });

  it("prefers structured internal clipboard data over TSV text", async () => {
    const { grid, commit } = setup();
    const clipboard = createFakeClipboard();

    act(() => {
      grid.selectCell({ rowId: 1, columnId: "score" });
    });

    fireEvent.copy(screen.getByTestId("clip-cell-1-score"), {
      clipboardData: clipboard.data,
    });

    expect(clipboard.values.get("text/plain")).toBe("10");

    act(() => {
      grid.selectCell({ rowId: 2, columnId: "score" });
    });

    fireEvent.paste(screen.getByTestId("clip-cell-2-score"), {
      clipboardData: clipboard.data,
    });

    await waitFor(() => {
      expect(commit).toHaveBeenCalled();
    });

    const changes = commit.mock.calls[0]?.[0] as readonly DataGridCellChange<
      Person,
      number,
      string
    >[];

    expect(changes[0]?.value).toBe(10);
  });

  it("does not handle oversized or out-of-bounds pastes", () => {
    const { grid, results } = setup();
    const malformed = createFakeClipboard({ initialText: "x".repeat(5_000_001) });
    const outOfBounds = createFakeClipboard({ initialText: "1\n2" });

    act(() => {
      grid.selectCell(cellA);
    });

    expect(
      fireEvent.paste(screen.getByTestId("clip-cell-1-name"), {
        clipboardData: malformed.data,
      }),
    ).toBe(true);
    expect(results.at(-1)).toMatchObject({
      operation: "paste",
      status: "failed",
      reason: "too-large",
    });

    act(() => {
      grid.selectCell({ rowId: 2, columnId: "role" });
    });

    expect(
      fireEvent.paste(screen.getByTestId("clip-cell-2-role"), {
        clipboardData: outOfBounds.data,
      }),
    ).toBe(true);
    expect(results.at(-1)).toMatchObject({
      operation: "paste",
      status: "failed",
      reason: "invalid-target",
    });
  });

  it("clips overflowing pastes when pasteOverflow is clip", async () => {
    const { grid, rows } = createClipboardGrid();
    const results: DataGridClipboardOperationResult<number, string>[] = [];
    const clipboard = createFakeClipboard({ initialText: "1\n2\n3" });

    render(
      <ClipboardHarness
        grid={grid}
        pasteOverflow="clip"
        onResult={(result) => results.push(result)}
      />,
    );
    act(() => {
      grid.selectCell({ rowId: 2, columnId: "role" });
    });
    fireEvent.paste(screen.getByTestId("clip-cell-2-role"), { clipboardData: clipboard.data });

    await waitFor(() => {
      expect(results.at(-1)).toMatchObject({ status: "pasted", clipped: { rows: 2, columns: 0 } });
    });
    expect(rows[1]?.role).toBe("1");
  });

  it("surfaces validation failures without applying data", async () => {
    const { grid, rows, commit } = setup();
    const clipboard = createFakeClipboard({ initialText: "\t" });

    act(() => {
      grid.selectCell(cellA);
    });

    // Replace validation with a required-name rule for this operation.
    const strict = createClipboardGrid({
      validate: (change) =>
        change.cell.columnId === "name" &&
        (change.value === null || String(change.value).trim() === "")
          ? { valid: false, error: "required" }
          : { valid: true },
    });
    const strictResults: DataGridClipboardOperationResult<number, string>[] = [];
    cleanup();
    render(
      <ClipboardHarness grid={strict.grid} onResult={(result) => strictResults.push(result)} />,
    );
    act(() => {
      strict.grid.selectCell(cellA);
    });

    fireEvent.paste(screen.getByTestId("clip-cell-1-name"), {
      clipboardData: clipboard.data,
    });

    await waitFor(() => {
      expect(strictResults.at(-1)).toMatchObject({
        operation: "paste",
        status: "failed",
        reason: "validation-failed",
      });
    });

    expect(strict.commit).not.toHaveBeenCalled();
    expect(strict.rows[0]?.name).toBe("Ada");
    expect(commit).not.toHaveBeenCalled();
    expect(rows[0]?.name).toBe("Ada");
  });

  it("keeps clipboard data when the cut batch fails", async () => {
    const { grid, rows } = createClipboardGrid({
      commit: () => {
        throw new Error("rejected");
      },
    });
    const results: DataGridClipboardOperationResult<number, string>[] = [];
    const clipboard = createFakeClipboard();

    render(<ClipboardHarness grid={grid} onResult={(result) => results.push(result)} />);
    act(() => {
      grid.selectCell(cellA);
    });

    fireEvent.cut(screen.getByTestId("clip-cell-1-name"), {
      clipboardData: clipboard.data,
    });

    await waitFor(() => {
      expect(results.at(-1)).toMatchObject({
        operation: "cut",
        status: "failed",
        reason: "commit-failed",
      });
    });

    expect(rows[0]?.name).toBe("Ada");
    expect(clipboard.values.get("text/plain")).toBe("Ada");
  });

  it("does not intercept clipboard events inside editor-owned inputs", () => {
    const { grid, results } = setup();
    const clipboard = createFakeClipboard({ initialText: "external" });
    const input = document.createElement("input");
    input.dataset.testid = "editor-like-input";
    screen.getByTestId("clip-cell-1-name").append(input);

    act(() => {
      grid.selectCell(cellA);
    });

    expect(fireEvent.copy(input, { clipboardData: clipboard.data })).toBe(true);
    expect(fireEvent.paste(input, { clipboardData: clipboard.data })).toBe(true);
    expect(clipboard.values.get("text/plain")).toBe("external");
    expect(results).toEqual([]);
  });

  it("handles missing clipboard data and permission failures without preventing default", () => {
    const { grid, results } = setup();
    const denied = createFakeClipboard({ setDataThrows: true });

    act(() => {
      grid.selectCell(cellA);
    });

    expect(
      fireEvent.copy(screen.getByTestId("clip-cell-1-name"), {
        clipboardData: null,
      }),
    ).toBe(true);
    expect(results.at(-1)).toMatchObject({
      operation: "copy",
      status: "failed",
      reason: "unavailable",
    });

    expect(
      fireEvent.copy(screen.getByTestId("clip-cell-1-name"), {
        clipboardData: denied.data,
      }),
    ).toBe(true);
    expect(results.at(-1)).toMatchObject({
      operation: "copy",
      status: "failed",
      reason: "unavailable",
    });
    expect(denied.values.get("text/plain")).toBeUndefined();
  });

  it("reports no-selection without preventing the browser default", () => {
    const { results } = setup();
    const clipboard = createFakeClipboard();

    expect(
      fireEvent.copy(screen.getByTestId("clip-cell-1-name"), {
        clipboardData: clipboard.data,
      }),
    ).toBe(true);
    expect(results.at(-1)).toMatchObject({
      operation: "copy",
      status: "failed",
      reason: "no-selection",
    });
    expect(clipboard.values.get("text/plain")).toBeUndefined();
  });

  it("does not paste without a target or when validation is asynchronous", async () => {
    const { results } = setup();
    const clipboard = createFakeClipboard({ initialText: "x" });

    expect(
      fireEvent.paste(screen.getByTestId("clip-cell-1-name"), {
        clipboardData: clipboard.data,
      }),
    ).toBe(true);
    expect(results.at(-1)).toMatchObject({
      operation: "paste",
      status: "failed",
      reason: "no-target",
    });

    let resolveValidation!: (value: { valid: true }) => void;
    const pending = new Promise<{ valid: true }>((resolve) => {
      resolveValidation = resolve;
    });
    const asyncGrid = createClipboardGrid({
      validate: () => pending,
    });

    cleanup();
    render(<ClipboardHarness grid={asyncGrid.grid} onResult={(result) => results.push(result)} />);
    act(() => {
      asyncGrid.grid.selectCell(cellA);
    });

    fireEvent.paste(screen.getByTestId("clip-cell-1-name"), {
      clipboardData: clipboard.data,
    });

    await Promise.resolve();
    expect(results.at(-1)).toMatchObject({
      operation: "paste",
      status: "failed",
      reason: "no-target",
    });

    resolveValidation({ valid: true });

    await waitFor(() => {
      expect(results.at(-1)).toMatchObject({
        operation: "paste",
        status: "pasted",
      });
    });
  });
});

describe("React copy limit", () => {
  it("reports too-large instead of copying an oversized selection", async () => {
    const rows = Array.from({ length: 10_001 }, (_, id) => ({ id: id + 1, name: "n", role: "r" }));
    const { createDataGrid } = await import("../src/index.js");
    const grid = createDataGrid<(typeof rows)[number], number, string>({
      rows,
      columns: [
        { id: "name", getValue: (row) => row.name },
        { id: "role", getValue: (row) => row.role },
        ...Array.from({ length: 8 }, (_, index) => ({
          id: `c${index}`,
          getValue: (row: (typeof rows)[number]) => row.name,
        })),
      ],
      getRowId: (row) => row.id,
    });

    grid.selectCell({ rowId: 1, columnId: "name" });
    grid.selectAll();

    expect(grid.copySelection()).toEqual({ status: "too-large", cells: 100_010 });
    await expect(grid.cutSelection()).resolves.toBeDefined();
  });
});
