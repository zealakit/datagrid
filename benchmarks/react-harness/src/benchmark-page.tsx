import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";
import {
  DataGridEditor,
  createDataGrid,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridContainer,
  useDataGridHistory,
  useDataGridKeyboard,
} from "@zealakit/datagrid-react";
import type {
  DataGrid,
  DataGridCellAddress,
  DataGridColumn,
  DataGridEditorProps,
} from "@zealakit/datagrid-react";

type BenchRow = { id: number; name: string; role: string };

type BenchMetrics = {
  totalCellRenders: number;
  cellRenders: Record<string, number>;
};

type BenchOperation = {
  readonly ms: number;
  readonly totalCellRenders: number;
  readonly cellRenders: Record<string, number>;
};

type BenchApi = {
  readonly rowCount: number;
  readonly virtual: boolean;
  readonly mountedCells: number;
  readonly initialRenderMs: number;
  readonly history: {
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    readonly undoDepth: number;
    readonly redoDepth: number;
  };
  resetMetrics(): void;
  getMetrics(): BenchMetrics;
  updateCell(): Promise<BenchOperation>;
  selectCell(rowIndex: number): Promise<BenchOperation>;
  setRange(fromRow: number, toRow: number): Promise<BenchOperation>;
  clearRange(): Promise<BenchOperation>;
  beginEdit(): Promise<BenchOperation>;
  commitEditing(): Promise<BenchOperation>;
  undo(): Promise<BenchOperation>;
  redo(): Promise<BenchOperation>;
  setWindowStart(start: number): Promise<BenchOperation>;
};

declare global {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- ambient Window merging needs an interface
  interface Window {
    __bench?: BenchApi;
  }
}

const WINDOW_SIZE = 60;
const metrics: BenchMetrics = {
  totalCellRenders: 0,
  cellRenders: {},
};

let latestHistory = {
  canUndo: false,
  canRedo: false,
  undoDepth: 0,
  redoDepth: 0,
};

function resetMetrics(): void {
  metrics.totalCellRenders = 0;

  for (const key of Object.keys(metrics.cellRenders)) {
    delete metrics.cellRenders[key];
  }
}

function snapshotMetrics(): BenchMetrics {
  return {
    totalCellRenders: metrics.totalCellRenders,
    cellRenders: { ...metrics.cellRenders },
  };
}

function createRows(count: number): BenchRow[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Row ${index + 1}`,
    role: index % 2 === 0 ? "Engineer" : "Admiral",
  }));
}

function BenchEditor(props: DataGridEditorProps<BenchRow, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const registerFocusTarget = props.registerFocusTarget;

  useEffect(() => {
    registerFocusTarget(inputRef.current);

    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <input
      ref={inputRef}
      data-testid="bench-editor"
      aria-label="Benchmark editor"
      value={String(props.value ?? "")}
      onChange={(event) => props.setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.stopPropagation();
          void props.commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          props.cancel();
        }
      }}
    />
  );
}

const columns: readonly DataGridColumn<BenchRow, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: BenchEditor },
  { id: "role", getValue: (row) => row.role, component: BenchEditor },
];

function createBenchGrid(
  rowCount: number,
  scrollToCell: (cell: DataGridCellAddress<number, string>) => void,
  virtual: boolean,
): {
  readonly grid: DataGrid<BenchRow, number, string>;
  readonly rows: BenchRow[];
} {
  const rows = createRows(rowCount);
  const grid = createDataGrid<BenchRow, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    commitEdit: (context) => {
      context.row[context.column.id as "name" | "role"] = String(context.value ?? "");
    },
    commitCellChanges: (changes) => {
      for (const change of changes) {
        (change.row as unknown as Record<string, unknown>)[String(change.column.id)] = change.value;
      }
    },
    history: { limit: 50 },
    ...(virtual
      ? {
          virtualization: {
            scrollToCell: ({ cell }) => scrollToCell(cell),
            focusTimeoutMs: 1000,
          },
        }
      : {}),
  });

  grid.selectCell({ rowId: 1, columnId: "name" });

  return { grid, rows };
}

function BenchCell({
  grid,
  row,
  column,
}: {
  readonly grid: DataGrid<BenchRow, number, string>;
  readonly row: BenchRow;
  readonly column: DataGridColumn<BenchRow, number, string>;
}): ReactElement {
  const cell = { rowId: row.id, columnId: column.id };
  const { editing, cellProps } = useDataGridCell(grid, cell);
  const key = `${row.id}/${column.id}`;
  metrics.totalCellRenders += 1;
  metrics.cellRenders[key] = (metrics.cellRenders[key] ?? 0) + 1;

  return (
    <td
      {...cellProps}
      data-testid={`bench-cell-${row.id}-${column.id}`}
      style={{ padding: 2, whiteSpace: "nowrap" }}
    >
      {editing ? <DataGridEditor grid={grid} cell={cell} /> : String(column.getValue(row))}
    </td>
  );
}

function HistoryProbe({ grid }: { readonly grid: DataGrid<BenchRow, number, string> }): null {
  latestHistory = useDataGridHistory(grid);

  return null;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

function parsePositiveInteger(value: string | null, fallback: number): number {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function BenchmarkPage(): ReactElement {
  const params = new URLSearchParams(window.location.search);
  const rowCount = parsePositiveInteger(params.get("rows"), 100);
  const virtual = params.get("virtual") === "1";
  const mountStart = useRef(performance.now());
  const initialRenderRef = useRef(0);
  const scrollRef = useRef<(cell: DataGridCellAddress<number, string>) => void>(() => undefined);
  const tableRef = useRef<HTMLTableElement>(null);
  const [{ grid, rows }] = useState(() =>
    createBenchGrid(rowCount, (cell) => scrollRef.current(cell), virtual),
  );
  const [start, setStart] = useState(0);
  const onKeyDown = useDataGridKeyboard(grid);
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: rows.length,
    columnCount: columns.length,
  });
  const visibleRows = useMemo(
    () => (virtual ? rows.slice(start, start + WINDOW_SIZE) : rows),
    [virtual, rows, start],
  );

  useEffect(() => {
    scrollRef.current = (cell) => {
      if (!virtual) {
        return;
      }

      const nextStart = Math.max(
        0,
        Math.min(
          cell.rowId - 1 - Math.floor(WINDOW_SIZE / 2),
          Math.max(0, rows.length - WINDOW_SIZE),
        ),
      );

      setStart(nextStart);
    };

    return () => {
      scrollRef.current = () => undefined;
    };
  }, [rows.length, virtual]);

  useLayoutEffect(() => {
    initialRenderRef.current = performance.now() - mountStart.current;
  }, []);

  useLayoutEffect(() => {
    const measured = (startTime: number): Promise<BenchOperation> =>
      nextFrame().then(() => ({
        ms: performance.now() - startTime,
        ...snapshotMetrics(),
      }));

    const dispatchHistory = (shiftKey: boolean): Promise<BenchOperation> => {
      const startTime = performance.now();
      const target =
        tableRef.current?.querySelector<HTMLElement>("[data-data-grid-cell]") ?? tableRef.current;

      target?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "z",
          ctrlKey: true,
          shiftKey,
          bubbles: true,
          cancelable: true,
        }),
      );

      return measured(startTime);
    };

    const api: BenchApi = {
      rowCount,
      virtual,
      mountedCells: visibleRows.length * columns.length,
      initialRenderMs: initialRenderRef.current,
      get history() {
        return latestHistory;
      },
      resetMetrics,
      getMetrics: snapshotMetrics,
      updateCell: () => {
        const startTime = performance.now();
        const started = grid.beginEdit({ rowId: 1, columnId: "name" });

        if (started.status === "started") {
          grid.updateDraft(
            started.session.id,
            String(grid.getState().editing?.initialValue ?? "") === "Changed" ? "Row 1" : "Changed",
          );
          return grid.commitEdit(started.session.id).then(() => measured(startTime));
        }

        return measured(startTime);
      },
      selectCell: (rowIndex) => {
        const startTime = performance.now();
        const row = rows[Math.max(0, Math.min(rowIndex, rows.length - 1))];

        if (row) {
          grid.selectCell({ rowId: row.id, columnId: "name" });
        }

        return measured(startTime);
      },
      setRange: (fromRow, toRow) => {
        const startTime = performance.now();
        const first = rows[Math.max(0, Math.min(fromRow, rows.length - 1))];
        const last = rows[Math.max(0, Math.min(toRow, rows.length - 1))];

        if (first && last) {
          grid.setRange(
            { rowId: first.id, columnId: "name" },
            { rowId: last.id, columnId: "role" },
          );
        }

        return measured(startTime);
      },
      clearRange: () => {
        const startTime = performance.now();
        grid.clearRange();
        return measured(startTime);
      },
      beginEdit: () => {
        const startTime = performance.now();
        grid.beginEdit({ rowId: visibleRows[0]?.id ?? 1, columnId: "name" });
        return measured(startTime);
      },
      commitEditing: () => {
        const startTime = performance.now();
        const sessionId = grid.getState().editing?.id;

        if (!sessionId) {
          return measured(startTime);
        }

        return grid.commitEdit(sessionId).then(() => measured(startTime));
      },
      undo: () => dispatchHistory(false),
      redo: () => dispatchHistory(true),
      setWindowStart: (nextStart) => {
        const startTime = performance.now();
        setStart(
          Math.max(0, Math.min(Math.floor(nextStart), Math.max(0, rows.length - WINDOW_SIZE))),
        );
        return measured(startTime);
      },
    };

    window.__bench = api;

    return () => {
      delete window.__bench;
    };
  }, [grid, rowCount, rows, virtual, visibleRows]);

  return (
    <main style={{ fontFamily: "sans-serif", padding: 16 }}>
      <h1>Zealakit Data Grid benchmark</h1>
      <p data-testid="bench-summary">
        {rowCount} rows · {virtual ? `virtual (${WINDOW_SIZE})` : "non-virtual"} ·{" "}
        {visibleRows.length * columns.length} mounted cells
      </p>
      <HistoryProbe grid={grid} />
      <div style={{ maxHeight: "80vh", overflow: "auto" }}>
        <table
          {...gridProps}
          ref={tableRef}
          aria-label="Benchmark grid"
          onKeyDown={onKeyDown}
          style={{ borderCollapse: "collapse", fontSize: 12 }}
        >
          <tbody>
            {visibleRows.map((row, index) => (
              <tr {...getDataGridRowProps({ rowIndex: start + index + 1 })} key={row.id}>
                {columns.map((column) => (
                  <BenchCell key={String(column.id)} grid={grid} row={row} column={column} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
