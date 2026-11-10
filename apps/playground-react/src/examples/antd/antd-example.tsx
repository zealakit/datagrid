import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import dayjs from "dayjs";
import {
  AutoComplete,
  ConfigProvider,
  DatePicker,
  Input,
  InputNumber,
  Select,
  theme as antdTheme,
} from "antd";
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
} from "@zealakit/data-grid-react";
import type { DataGridColumn, DataGridEditorProps } from "@zealakit/data-grid-react";
import { ExampleFrame } from "../shared/example-frame";
import { useGridDismiss } from "../shared/use-grid-dismiss";

type Order = {
  id: number;
  product: string;
  quantity: number;
  status: string;
  dueDate: string;
  supplier: string;
};

const statuses = ["Pending", "Packed", "Shipped"];
const suppliers = ["Acme", "Globex", "Initech"];

function usePrefersDark(): boolean {
  const [prefersDark, setPrefersDark] = useState(
    () =>
      typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setPrefersDark(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return prefersDark;
}

function stopGridKeys(event: React.KeyboardEvent): void {
  if (event.key !== "Tab") {
    event.stopPropagation();
  }
}

function TextEditor(props: DataGridEditorProps<Order, number, string>): ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(wrapperRef.current?.querySelector("input") ?? null);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div ref={wrapperRef} onKeyDown={stopGridKeys}>
      <Input
        aria-label="Edit Ant Design product"
        style={{ width: "100%" }}
        {...(error ? { status: "error" as const } : {})}
        value={String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
        onPressEnter={() => void commit()}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="eco-editor-error">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}

function NumberEditor(props: DataGridEditorProps<Order, number, string>): ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(wrapperRef.current?.querySelector("input") ?? null);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div ref={wrapperRef} onKeyDown={stopGridKeys}>
      <InputNumber
        aria-label="Edit Ant Design quantity"
        style={{ width: "100%" }}
        {...(error ? { status: "error" as const } : {})}
        min={1}
        value={typeof value === "number" ? value : null}
        onChange={(next) => setValue(next ?? 0)}
        onPressEnter={() => void commit()}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="eco-editor-error">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}

function SelectEditor(props: DataGridEditorProps<Order, number, string>): ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(wrapperRef.current?.querySelector("input") ?? wrapperRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div
      ref={wrapperRef}
      onKeyDown={(event) => {
        stopGridKeys(event);
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      <Select
        aria-label="Edit Ant Design status"
        style={{ width: "100%" }}
        {...(error ? { status: "error" as const } : {})}
        value={String(value ?? "")}
        options={statuses.map((status) => ({ value: status, label: status }))}
        onChange={(next) => {
          setValue(next);
          void commit();
        }}
      />
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="eco-editor-error">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}

function DateEditor(props: DataGridEditorProps<Order, number, string>): ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(wrapperRef.current?.querySelector("input") ?? null);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div
      ref={wrapperRef}
      onKeyDown={(event) => {
        stopGridKeys(event);
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      <DatePicker
        aria-label="Edit Ant Design due date"
        style={{ width: "100%" }}
        {...(error ? { status: "error" as const } : {})}
        value={value ? dayjs(String(value)) : null}
        onChange={(date) => {
          setValue(date?.format("YYYY-MM-DD") ?? "");
          void commit();
        }}
      />
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="eco-editor-error">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}

function SupplierEditor(props: DataGridEditorProps<Order, number, string>): ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { value, error, a11y, setValue, commit, cancel, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(wrapperRef.current?.querySelector("input") ?? null);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div
      ref={wrapperRef}
      onKeyDown={(event) => {
        stopGridKeys(event);
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    >
      <AutoComplete
        aria-label="Edit Ant Design supplier"
        style={{ width: "100%" }}
        {...(error ? { status: "error" as const } : {})}
        value={String(value ?? "")}
        options={suppliers.map((supplier) => ({ value: supplier }))}
        onChange={(next) => setValue(next)}
        onSelect={(next) => {
          setValue(next);
          void commit();
        }}
      />
      {error && a11y.errorProps ? (
        <p {...a11y.errorProps} className="eco-editor-error">
          {String(error.cause)}
        </p>
      ) : null}
    </div>
  );
}

const rows: Order[] = [
  {
    id: 1,
    product: "Notebook",
    quantity: 4,
    status: "Pending",
    dueDate: "2026-11-20",
    supplier: "Acme",
  },
  {
    id: 2,
    product: "Desk lamp",
    quantity: 2,
    status: "Packed",
    dueDate: "2026-11-22",
    supplier: "Globex",
  },
  {
    id: 3,
    product: "Travel mug",
    quantity: 6,
    status: "Shipped",
    dueDate: "2026-11-18",
    supplier: "Initech",
  },
];

const columns: readonly DataGridColumn<Order, number, string>[] = [
  { id: "product", getValue: (row) => row.product, component: TextEditor },
  { id: "quantity", getValue: (row) => row.quantity, component: NumberEditor },
  { id: "status", getValue: (row) => row.status, component: SelectEditor },
  { id: "dueDate", getValue: (row) => row.dueDate, component: DateEditor },
  { id: "supplier", getValue: (row) => row.supplier, component: SupplierEditor },
];

const grid = createDataGrid<Order, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit: (context) => {
    const value = context.value;

    if (context.column.id === "quantity" && (typeof value !== "number" || value <= 0)) {
      return { valid: false, error: "Quantity must be greater than zero" };
    }

    return String(value ?? "").trim() ? { valid: true } : { valid: false, error: "Required" };
  },
  commitEdit: (context) => {
    (context.row as unknown as Record<string, unknown>)[String(context.column.id)] = context.value;
  },
});

grid.selectCell({ rowId: 1, columnId: "product" });

export function AntdExample() {
  const tableRef = useRef<HTMLDivElement>(null);
  const prefersDark = usePrefersDark();
  useGridDismiss(grid, tableRef, { parseRowId: Number });

  return (
    <ConfigProvider
      theme={{ algorithm: prefersDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm }}
    >
      <ExampleFrame
        title="Ant Design"
        description="Input, InputNumber, Select, DatePicker, and AutoComplete are app-owned editor components. Grid keyboard handling yields to open Ant Design widgets."
        source="src/examples/antd/antd-example.tsx"
      >
        <div ref={tableRef} className="table-wrap">
          <Grid
            grid={grid}
            as="table"
            rowCount={rows.length + 1}
            columnCount={columns.length}
            aria-label="Ant Design orders"
            className="eco-grid"
          >
            <GridHeader as="thead">
              <GridHeaderRow as="tr" rowIndex={1}>
                {columns.map((column, index) => (
                  <GridColumnHeader<Order, number, string>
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
                <GridRow<Order, number> key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
                  {columns.map((column, index) => (
                    <GridCell<Order, number, string>
                      key={String(column.id)}
                      as="td"
                      columnId={column.id}
                      columnIndex={index + 1}
                      data-column-id={String(column.id)}
                      data-row-id={row.id}
                      data-testid={`antd-cell-${row.id}-${String(column.id)}`}
                      onDoubleClick={() => {
                        grid.beginEdit({ rowId: row.id, columnId: column.id });
                      }}
                    >
                      {({ value, editing }) =>
                        editing ? <GridEditor /> : <span>{String(value)}</span>
                      }
                    </GridCell>
                  ))}
                </GridRow>
              ))}
            </GridBody>
          </Grid>
        </div>
        <p className="eco-hint">
          Open the select/date dropdown, use its keyboard controls, then commit. Cells use the same
          grid engine as the other examples.
        </p>
      </ExampleFrame>
    </ConfigProvider>
  );
}
