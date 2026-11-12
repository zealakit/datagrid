import { useRef, useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumns,
  DataGridEditingBehavior,
} from "@zealakit/datagrid-react";
import { ColumnResizeGuide } from "../components/column-resize-guide";
import { FormulaBar } from "./components/formula-bar";

const COLUMN_IDS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
type ColumnId = (typeof COLUMN_IDS)[number];

/** Spreadsheet row: every cell is plain text for now (playground Excel-style). */
type SheetRow = { readonly id: number } & Record<ColumnId, string>;

const ROW_COUNT = 24;

const editingBehavior = {
  startOnDoubleClick: true,
  dismiss: {
    outsideClick: "commit",
    cellClick: "commit",
  },
} as const satisfies DataGridEditingBehavior;

function createSheetRows(): SheetRow[] {
  return Array.from({ length: ROW_COUNT }, (_, index) => {
    const id = index + 1;
    const empty = Object.fromEntries(COLUMN_IDS.map((columnId) => [columnId, ""])) as Record<
      ColumnId,
      string
    >;
    // Seed only the first row; the rest stay blank like an empty worksheet.
    if (index === 0) {
      return { id, ...empty, A: "Sample", B: "Sheet" };
    }
    return { id, ...empty };
  });
}

const columns = COLUMN_IDS.map((columnId) => ({
  id: columnId,
  header: columnId,
  accessorKey: columnId,
  type: "text" as const,
  editable: true,
  width: columnId === "A" ? 160 : 120,
  minWidth: 72,
  cell: ({ value }: { readonly value: string }) => (
    <span className="data-grid-simple__cell-content">{value}</span>
  ),
})) satisfies DataGridColumns<SheetRow>;

function applySheetChange(
  rows: readonly SheetRow[],
  change: DataGridCellChange<SheetRow, number, string>,
): SheetRow[] {
  const columnId = change.cell.columnId as ColumnId;
  if (!COLUMN_IDS.includes(columnId)) {
    return [...rows];
  }
  const nextValue = change.value == null ? "" : String(change.value);
  return rows.map((row) =>
    row.id === change.cell.rowId ? { ...row, [columnId]: nextValue } : row,
  );
}

function applySheetChanges(
  rows: readonly SheetRow[],
  changes: readonly DataGridCellChange<SheetRow, number, string>[],
): SheetRow[] {
  let next = [...rows];
  for (const change of changes) {
    next = applySheetChange(next, change);
  }
  return next;
}

/**
 * Docs Excel-style sheet: blank worksheet with a seeded first row, text-only
 * editing, range selection, clipboard, history, resize, and sticky headers.
 */
export function ExcelStyleGrid() {
  const [rows, setRows] = useState<readonly SheetRow[]>(() => createSheetRows());
  const [grid, setGrid] = useState<DataGridInstance<SheetRow, number, string> | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <div className="demo-stack">
      <div className="excel-sheet">
        {grid ? <FormulaBar grid={grid} /> : <div className="excel-formula-bar" />}
        <div className="excel-sheet__body uc-resize-scroll" ref={scrollRef}>
          <DataGrid
            className="demo-grid excel-table"
            rows={rows}
            columns={columns}
            getRowId={(row) => row.id}
            defaultActiveCell="first"
            features={{
              selection: "range",
              editing: true,
              clipboard: true,
              history: { limit: 50 },
              columnResizing: true,
              rowHeaders: true,
              rowResizing: true,
            }}
            editingBehavior={editingBehavior}
            /* Sticky column header + row-number gutter while scrolling. */
            frozenLayout={{}}
            onCellChange={(change) => {
              setRows((current) => applySheetChange(current, change));
            }}
            onCellsChange={(changes) => {
              setRows((current) => applySheetChanges(current, changes));
            }}
            onGridReady={setGrid}
            aria-label="Spreadsheet"
          />
          <ColumnResizeGuide grid={grid} containerRef={scrollRef} />
        </div>
      </div>
    </div>
  );
}
