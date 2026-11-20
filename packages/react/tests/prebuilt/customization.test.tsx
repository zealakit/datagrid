// @vitest-environment jsdom
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DataGrid } from "../../src/index.js";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumnEditorProps,
  DataGridColumns,
  DataGridFeatures,
  DataGridHeaderCustomProps,
  DataGridRowCustomProps,
} from "../../src/index.js";

type Person = {
  id: number;
  name: string;
  status: "Active" | "Paused";
  score: number;
};

const people: readonly Person[] = [
  { id: 1, name: "Ada", status: "Active", score: 98 },
  { id: 2, name: "Grace", status: "Paused", score: 87 },
];

function applyChange(
  rows: readonly Person[],
  change: DataGridCellChange<Person, number, string>,
): readonly Person[] {
  return rows.map((row) =>
    row.id === change.cell.rowId && change.cell.columnId === "name"
      ? { ...row, name: typeof change.value === "string" ? change.value : row.name }
      : row,
  );
}

function NameEditor(props: DataGridColumnEditorProps<Person, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, setValue, commit, cancel, registerFocusTarget, a11y } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);

    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <input
      {...a11y.editorProps}
      ref={inputRef}
      aria-label="Custom name editor"
      value={value}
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

const columns = [
  {
    id: "name",
    accessorKey: "name",
    type: "text",
    editable: true,
    editor: NameEditor,
    header: ({ columnIndex }) => (
      <span data-testid="custom-name-header">
        Name <span className="header-hint">({columnIndex})</span>
      </span>
    ),
    headerProps: ({ columnIndex }) => ({
      className: "custom-name-header",
      "data-header-index": columnIndex,
      "aria-label": "Custom name header",
      style: { color: "rgb(9, 9, 9)" },
    }),
    cellProps: ({ row, value, active, selected }) => ({
      ...(selected
        ? { className: "custom-name-selected" }
        : active
          ? { className: "custom-name-active" }
          : {}),
      "data-name-value": String(value),
      "aria-label": `Name ${row.name}`,
    }),
  },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "text",
    cell: ({ value }) => (
      <span className="status-badge" data-testid="status-badge" data-status={value}>
        {value}
      </span>
    ),
    cellProps: ({ selected, value }) => ({
      className: "custom-status-cell",
      "data-status-cell": String(value),
      "data-selected": selected ? "yes" : "no",
    }),
  },
  { id: "score", header: "Score", accessorKey: "score", type: "number" },
] satisfies DataGridColumns<Person>;

const defaultFeatures: DataGridFeatures = {
  selection: "range",
  columnResizing: true,
  rowResizing: true,
};

function CustomizationHarness({
  features = defaultFeatures,
  onReady,
  withRowHeader = true,
}: {
  readonly features?: DataGridFeatures;
  readonly onReady?: (grid: DataGridInstance<Person, number, string>) => void;
  readonly withRowHeader?: boolean;
}): ReactElement {
  const [rows, setRows] = useState(people);
  const [grid, setGrid] = useState<DataGridInstance<Person, number, string> | null>(null);
  const handleReady = useCallback(
    (instance: DataGridInstance<Person, number, string>) => {
      setGrid(instance);
      onReady?.(instance);
    },
    [onReady],
  );
  const handleChange = useCallback((change: DataGridCellChange<Person, number, string>) => {
    setRows((current) => applyChange(current, change));
  }, []);
  const rowProps = useCallback(
    ({
      row,
      rowIndex,
    }: {
      readonly row: Person;
      readonly rowId: number;
      readonly rowIndex: number;
    }) =>
      ({
        className: `custom-row custom-row-${rowIndex}`,
        "data-owner": row.name,
        "aria-label": `Row ${row.name}`,
        ...(row.status === "Paused" ? { style: { color: "rgb(100, 0, 0)" } } : {}),
      }) satisfies DataGridRowCustomProps,
    [],
  );

  return (
    <>
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        features={features}
        onCellChange={handleChange}
        onGridReady={handleReady}
        rowProps={rowProps}
        {...(withRowHeader
          ? {
              getRowHeader: ({
                row,
                rowId,
                label,
                rowIndex,
              }: {
                readonly row: Person;
                readonly rowId: number;
                readonly label: string | null;
                readonly rowIndex: number;
              }) => (
                <span data-testid={`custom-row-head-${rowId}`}>
                  {label ?? String(rowIndex + 1)} · {row.name}
                </span>
              ),
            }
          : {})}
        defaultActiveCell="first"
        aria-label="Customization people"
      />
      {grid ? (
        <span data-testid="customization-grid-ready">
          {grid.getCapabilities().selectable ? "yes" : "no"}
        </span>
      ) : null}
    </>
  );
}

function cell(container: HTMLElement, rowId: number, columnId: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(
    `[data-row-id="${rowId}"][data-column-id="${columnId}"]`,
  );

  if (!element) {
    throw new Error(`Missing cell ${rowId}/${columnId}.`);
  }

  return element;
}

beforeEach(() => {
  // Keep pointer-capture and layout-independent tests deterministic in jsdom.
  Element.prototype.setPointerCapture ??= () => undefined;
  Element.prototype.releasePointerCapture ??= () => undefined;
});

afterEach(cleanup);

describe("Simple rendering customization", () => {
  it("keeps default rendering unchanged", () => {
    const defaultColumns = [
      { id: "name", header: "Name", accessorKey: "name" },
      { id: "status", header: "Status", accessorKey: "status" },
    ] satisfies DataGridColumns<Person>;

    const { container } = render(
      <DataGrid
        rows={people}
        columns={defaultColumns}
        getRowId={(row) => row.id}
        aria-label="Default people"
      />,
    );

    expect(screen.getByRole("columnheader", { name: "Name" }).textContent).toBe("Name");
    expect(screen.getByRole("columnheader", { name: "Status" }).textContent).toBe("Status");
    expect(cell(container, 1, "name").textContent).toBe("Ada");
    expect(cell(container, 2, "status").textContent).toBe("Paused");
    expect(container.querySelector(".status-badge")).toBeNull();
  });

  it("composes custom cells, headers, row props, and row headers", () => {
    const onReady = vi.fn();
    const { container } = render(<CustomizationHarness onReady={onReady} />);
    const nameCell = cell(container, 1, "name");
    const statusCell = cell(container, 1, "status");
    const header = screen.getByRole("columnheader", { name: "Custom name header" });
    const row = container.querySelector<HTMLElement>('tr[data-row-id="1"]');
    const pausedRow = container.querySelector<HTMLElement>('tr[data-row-id="2"]');

    expect(nameCell.textContent).toBe("Ada");
    expect(statusCell.querySelector('[data-testid="status-badge"]')?.textContent).toBe("Active");
    expect(screen.getByTestId("custom-name-header").textContent).toContain("Name");
    expect(header.className).toContain("custom-name-header");
    expect(header.getAttribute("data-header-index")).toBe("1");
    expect(header.style.color).toBe("rgb(9, 9, 9)");
    expect(header.style.position).toBe("relative");
    expect(header.tagName).toBe("TH");
    expect(statusCell.getAttribute("data-status-cell")).toBe("Active");
    expect(statusCell.getAttribute("data-selected")).toBe("no");

    expect(row?.getAttribute("role")).toBe("row");
    expect(row?.getAttribute("aria-rowindex")).toBe("2");
    expect(row?.getAttribute("data-row-id")).toBe("1");
    expect(row?.getAttribute("data-owner")).toBe("Ada");
    expect(row?.getAttribute("aria-label")).toBe("Row Ada");
    expect(row?.className).toContain("custom-row");
    expect(row?.style.height).toBe("36px");
    expect(pausedRow?.style.color).toBe("rgb(100, 0, 0)");
    expect(pausedRow?.style.height).toBe("36px");

    const rowHeader = screen.getByTestId("custom-row-head-1");
    const rowHeaderElement = rowHeader.closest<HTMLElement>('[role="rowheader"]');

    expect(rowHeader.textContent).toContain("Ada");
    expect(rowHeaderElement).not.toBeNull();
    expect(screen.getByRole("separator", { name: "Resize row 1" })).toBeTruthy();

    const grid = onReady.mock.calls[0]?.[0] as DataGridInstance<Person, number, string>;

    fireEvent.pointerDown(rowHeaderElement as HTMLElement, {
      button: 0,
      isPrimary: true,
      pointerId: 12,
    });
    expect(grid.isRowSelected(1)).toBe(true);
    expect(rowHeaderElement?.getAttribute("aria-selected")).toBe("true");
  });

  it("uses state-aware cell props without replacing cell behaviour", async () => {
    const onReady = vi.fn();
    const { container } = render(<CustomizationHarness onReady={onReady} />);
    const grid = onReady.mock.calls[0]?.[0] as DataGridInstance<Person, number, string>;
    const nameCell = cell(container, 1, "name");
    const statusCell = cell(container, 1, "status");

    expect(nameCell.getAttribute("role")).toBe("gridcell");
    expect(nameCell.getAttribute("aria-selected")).toBe("true");
    expect(nameCell.getAttribute("tabIndex")).toBe("0");
    expect(nameCell.hasAttribute("data-data-grid-cell")).toBe(true);
    expect(nameCell.getAttribute("data-name-value")).toBe("Ada");

    await act(async () => {
      grid.selectCell({ rowId: 1, columnId: "status" });
    });

    expect(statusCell.getAttribute("aria-selected")).toBe("true");
    expect(statusCell.getAttribute("data-selected")).toBe("yes");

    await act(async () => {
      grid.selectCell({ rowId: 1, columnId: "name" });
    });

    expect(nameCell.getAttribute("aria-selected")).toBe("true");
    expect(nameCell.className).toContain("custom-name-selected");
    expect(nameCell.getAttribute("aria-label")).toBe("Name Ada");
  });

  it("preserves column selection, resize, and header interactions", () => {
    const onReady = vi.fn();
    render(<CustomizationHarness onReady={onReady} />);
    const grid = onReady.mock.calls[0]?.[0] as DataGridInstance<Person, number, string>;
    const header = screen.getByRole("columnheader", { name: "Custom name header" });
    const resize = screen.getByRole("separator", { name: "Resize Name column" });

    expect(header.getAttribute("aria-selected")).toBe("false");
    expect(header.getAttribute("aria-colindex")).toBe("2");

    fireEvent.pointerDown(header, {
      button: 0,
      isPrimary: true,
      pointerId: 10,
      clientX: 100,
    });
    fireEvent.pointerUp(header, { pointerId: 10, button: 0, clientX: 100 });

    expect(grid.isColumnSelected("name")).toBe(true);
    expect(header.getAttribute("aria-selected")).toBe("true");

    act(() => {
      fireEvent.pointerDown(resize, {
        button: 0,
        isPrimary: true,
        pointerId: 11,
        clientX: 100,
      });
      fireEvent.pointerMove(window, { pointerId: 11, clientX: 160, buttons: 1 });
      fireEvent.pointerUp(window, { pointerId: 11, clientX: 160 });
    });

    expect(grid.getColumnWidth("name")).toBe(220);
  });

  it("composes row and cell event handlers exactly once", () => {
    const onRowClick = vi.fn();
    const onCellClick = vi.fn();
    const eventColumns = [
      {
        id: "name",
        header: "Name",
        accessorKey: "name",
        cellProps: { onClick: onCellClick },
      },
    ] satisfies DataGridColumns<Person>;

    const { container } = render(
      <DataGrid
        rows={people}
        columns={eventColumns}
        getRowId={(row) => row.id}
        rowProps={() => ({ onClick: onRowClick })}
        aria-label="Event people"
      />,
    );

    fireEvent.click(cell(container, 1, "name"));

    expect(onCellClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });

  it("does not let header props replace or duplicate header interactions", () => {
    const onReady = vi.fn();
    const onPointerDown = vi.fn();
    const headersOnlyColumns = [
      {
        id: "name",
        header: "Name",
        accessorKey: "name",
        headerProps: {
          onPointerDown,
        } as unknown as DataGridHeaderCustomProps,
      },
    ] satisfies DataGridColumns<Person>;

    render(
      <DataGrid
        rows={people}
        columns={headersOnlyColumns}
        getRowId={(row) => row.id}
        features={{ selection: "range", columnResizing: true }}
        onGridReady={onReady}
        aria-label="Header interaction people"
      />,
    );

    const header = screen.getByRole("columnheader", { name: /Name/ });
    const grid = onReady.mock.calls[0]?.[0] as DataGridInstance<Person, number, string>;

    fireEvent.pointerDown(header, {
      button: 0,
      isPrimary: true,
      pointerId: 13,
    });

    expect(onPointerDown).not.toHaveBeenCalled();
    expect(grid.isColumnSelected("name")).toBe(true);
    expect(header.getAttribute("aria-selected")).toBe("true");
  });

  it("keeps custom editors on the existing session lifecycle", async () => {
    const onReady = vi.fn();
    const { container } = render(<CustomizationHarness onReady={onReady} />);
    const nameCell = cell(container, 1, "name");

    fireEvent.focus(nameCell);
    fireEvent.keyDown(nameCell, { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Custom name editor" });
    fireEvent.change(editor, { target: { value: "Ada Lovelace" } });

    expect(nameCell.getAttribute("data-name-value")).toBe("Ada");
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(cell(container, 1, "name").textContent).toBe("Ada Lovelace");
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(cell(container, 1, "name"));
    });
  });

  it("updates presentation customization without recreating the instance", () => {
    const onReady = vi.fn();
    const { rerender } = render(
      <CustomizationHarness
        features={{ selection: "range", columnResizing: true }}
        onReady={onReady}
      />,
    );

    expect(screen.getByRole("separator", { name: "Resize Name column" })).toBeTruthy();
    expect(onReady).toHaveBeenCalledTimes(1);

    rerender(
      <CustomizationHarness
        features={{ selection: "range", columnResizing: false }}
        onReady={onReady}
      />,
    );

    expect(screen.queryByRole("separator", { name: "Resize Name column" })).toBeNull();
    expect(screen.getByTestId("custom-name-header")).toBeTruthy();
    expect(onReady).toHaveBeenCalledTimes(1);
  });
});
