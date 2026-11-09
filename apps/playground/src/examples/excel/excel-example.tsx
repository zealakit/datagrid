import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { createPortal } from "react-dom";
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
  createDataGrid,
} from "@zealamic/data-grid-react";
import type { DataGridColumn, DataGridEditorProps } from "@zealamic/data-grid-react";
import { ExampleFrame } from "../shared/example-frame";
import { useGridDismiss } from "../shared/use-grid-dismiss";

type SheetRow = {
  id: number;
  item: string;
  quantity: number;
  status: string;
  dueDate: string;
  tags: string[];
};

const statuses = ["Open", "In progress", "Done"];
const tagOptions = ["Urgent", "QA", "Review", "Blocked"];

function SheetInputEditor(props: DataGridEditorProps<SheetRow, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, column, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <input
      ref={inputRef}
      className="excel-sheet-input"
      aria-label={`Edit Excel ${String(column.id)}`}
      value={String(value ?? "")}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Tab") {
          event.stopPropagation();
        }
        if (event.key === "Enter") {
          event.preventDefault();
          void commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    />
  );
}

function SheetNumberEditor(props: DataGridEditorProps<SheetRow, number, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <input
      ref={inputRef}
      className="excel-sheet-input"
      aria-label="Edit Excel quantity"
      type="number"
      min={1}
      value={typeof value === "number" ? value : Number(value ?? 0)}
      onChange={(event) => setValue(event.target.valueAsNumber)}
      onKeyDown={(event) => {
        if (event.key !== "Tab") {
          event.stopPropagation();
        }
        if (event.key === "Enter") {
          event.preventDefault();
          void commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    />
  );
}

function SheetSelectEditor(props: DataGridEditorProps<SheetRow, number, string>): ReactElement {
  const selectRef = useRef<HTMLSelectElement>(null);
  const { value, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(selectRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <select
      ref={selectRef}
      className="excel-sheet-input"
      aria-label="Edit Excel status"
      value={String(value ?? "")}
      onChange={(event) => {
        setValue(event.target.value);
        void commit();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") {
          event.stopPropagation();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      {statuses.map((status) => (
        <option key={status} value={status}>
          {status}
        </option>
      ))}
    </select>
  );
}

function SheetMultiSelectEditor(
  props: DataGridEditorProps<SheetRow, number, string>,
): ReactElement {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstOptionRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(true);
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0 });
  const { value, setValue, commit, cancel, registerFocusTarget } = props;
  const selected = Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];

  useEffect(() => {
    registerFocusTarget(triggerRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const rect = triggerRef.current?.getBoundingClientRect();

    if (rect) {
      const estimatedMenuHeight = 240;
      const top =
        rect.bottom + 4 + estimatedMenuHeight > window.innerHeight
          ? Math.max(8, rect.top - estimatedMenuHeight - 4)
          : rect.bottom + 4;

      setPosition({ left: rect.left, top, width: Math.max(rect.width, 190) });
    }

    firstOptionRef.current?.focus();
  }, [open]);

  const toggleTag = (tag: string) => {
    setValue(
      selected.includes(tag) ? selected.filter((entry) => entry !== tag) : [...selected, tag],
    );
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="excel-sheet-input excel-multiselect-trigger"
        aria-label="Edit Excel tags"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") {
            event.stopPropagation();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          } else if (event.key === "Enter" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {selected.length > 0 ? selected.join(", ") : "Select tags"}
      </button>
      {open
        ? createPortal(
            <div
              data-excel-multiselect=""
              className="excel-multiselect-menu"
              role="listbox"
              aria-label="Excel tags"
              aria-multiselectable="true"
              style={{
                left: `${position.left}px`,
                top: `${position.top}px`,
                width: `${position.width}px`,
              }}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === "Escape") {
                  event.preventDefault();
                  cancel();
                }
              }}
            >
              {tagOptions.map((tag, index) => (
                <label key={tag} className="excel-multiselect-option">
                  <input
                    ref={index === 0 ? firstOptionRef : undefined}
                    type="checkbox"
                    checked={selected.includes(tag)}
                    onChange={() => toggleTag(tag)}
                  />
                  {tag}
                </label>
              ))}
              <div className="excel-multiselect-actions">
                <button type="button" onClick={() => cancel()}>
                  Cancel
                </button>
                <button type="button" className="is-primary" onClick={() => void commit()}>
                  Done
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

const rows: SheetRow[] = [
  {
    id: 1,
    item: "Notebook",
    quantity: 4,
    status: "Open",
    dueDate: "2026-12-01",
    tags: ["Urgent", "QA"],
  },
  {
    id: 2,
    item: "Desk lamp",
    quantity: 2,
    status: "In progress",
    dueDate: "2026-12-03",
    tags: ["QA"],
  },
  {
    id: 3,
    item: "Travel mug",
    quantity: 6,
    status: "Done",
    dueDate: "2026-12-05",
    tags: ["Review"],
  },
  {
    id: 4,
    item: "USB-C hub",
    quantity: 3,
    status: "Open",
    dueDate: "2026-12-07",
    tags: ["Urgent"],
  },
];

const columns: readonly DataGridColumn<SheetRow, number, string>[] = [
  { id: "item", getValue: (row) => row.item, component: SheetInputEditor },
  { id: "quantity", getValue: (row) => row.quantity, component: SheetNumberEditor },
  { id: "status", getValue: (row) => row.status, component: SheetSelectEditor },
  { id: "dueDate", getValue: (row) => row.dueDate, component: SheetInputEditor },
  { id: "tags", getValue: (row) => row.tags, component: SheetMultiSelectEditor },
];

const grid = createDataGrid<SheetRow, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit: (context) => {
    if (
      context.column.id === "quantity" &&
      (typeof context.value !== "number" || context.value <= 0)
    ) {
      return { valid: false, error: "Quantity must be greater than zero" };
    }

    return String(context.value ?? "").trim()
      ? { valid: true }
      : { valid: false, error: "Required" };
  },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
});

grid.selectCell({ rowId: 1, columnId: "item" });

export function ExcelExample() {
  const sheetRef = useRef<HTMLDivElement>(null);
  useGridDismiss(grid, sheetRef, { parseRowId: Number });

  return (
    <ExampleFrame
      title="Excel-style sheet"
      description="A theme-aware spreadsheet canvas with gridlines and an accent selection border. Inputs, selects, and a multi-select tag picker are app-owned controls mounted through GridEditor."
      source="src/examples/excel/excel-example.tsx"
    >
      <div ref={sheetRef} className="excel-sheet-wrap">
        <Grid
          grid={grid}
          as="table"
          rowCount={rows.length + 1}
          columnCount={columns.length}
          aria-label="Excel-style sheet"
          className="excel-sheet"
        >
          <GridHeader as="thead">
            <GridHeaderRow as="tr" rowIndex={1}>
              {columns.map((column, index) => (
                <GridColumnHeader<SheetRow, number, string>
                  key={String(column.id)}
                  as="th"
                  columnId={column.id}
                  columnIndex={index + 1}
                  scope="col"
                >
                  {String(column.id)}
                </GridColumnHeader>
              ))}
            </GridHeaderRow>
          </GridHeader>
          <GridBody as="tbody">
            {rows.map((row, rowIndex) => (
              <GridRow<SheetRow, number>
                key={row.id}
                as="tr"
                rowId={row.id}
                rowIndex={rowIndex + 2}
              >
                {columns.map((column, index) => (
                  <GridCell<SheetRow, number, string>
                    key={String(column.id)}
                    as="td"
                    columnId={column.id}
                    columnIndex={index + 1}
                    data-column-id={String(column.id)}
                    data-row-id={row.id}
                    data-testid={`excel-sheet-cell-${row.id}-${String(column.id)}`}
                    onDoubleClick={() => {
                      grid.beginEdit({ rowId: row.id, columnId: column.id });
                    }}
                  >
                    {({ value, editing }) =>
                      editing ? (
                        <div className="excel-sheet-editor">
                          <GridEditor />
                        </div>
                      ) : (
                        <span>{Array.isArray(value) ? value.join(", ") : String(value)}</span>
                      )
                    }
                  </GridCell>
                ))}
              </GridRow>
            ))}
          </GridBody>
        </Grid>
      </div>
      <p className="eco-hint">
        Click to select a cell. Double-click or start typing to edit; the blue border marks the
        active cell. Enter commits, Escape cancels, and clicking another cell commits and moves.
      </p>
    </ExampleFrame>
  );
}
