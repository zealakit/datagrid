// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataGrid, Grid, GridCell, GridRow, createDataGrid } from "../src/index.js";
import type { DataGridColumns, DataGridProps, GridCellProps } from "../src/index.js";

afterEach(cleanup);

const PAYLOAD = "<img src=x onerror=alert(1)>";
const SCRIPT = "<script>window.__pwned = true</script>";

type Row = { id: number; text: string; pick: string; date: string; note: string };

const rows: Row[] = [{ id: 1, text: PAYLOAD, pick: PAYLOAD, date: SCRIPT, note: SCRIPT }];

const columns = [
  { id: "text", header: PAYLOAD, accessorKey: "text", editable: true },
  {
    id: "pick",
    header: "Pick",
    accessorKey: "pick",
    type: "select",
    options: [{ value: PAYLOAD, label: PAYLOAD }],
    editable: true,
  },
  { id: "date", header: "Date", accessorKey: "date", type: "date", editable: true },
  { id: "note", header: "Note", accessorKey: "note", editable: true },
] satisfies DataGridColumns<Row>;

function noInjectedElements(root: HTMLElement): void {
  expect(root.querySelector("img")).toBeNull();
  expect(root.querySelector("script")).toBeNull();
  expect((window as unknown as { __pwned?: boolean }).__pwned).toBeUndefined();
}

describe("rendering untrusted cell values", () => {
  it("shows values and headers from every built-in renderer as text", () => {
    const { container } = render(
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        onCellChange={() => {}}
        aria-label="Untrusted"
      />,
    );

    noInjectedElements(container);
    expect(container.textContent).toContain(PAYLOAD);
    expect(container.textContent).toContain(SCRIPT);
  });

  it("keeps values as text inside every built-in editor", async () => {
    const { container } = render(
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        onCellChange={() => {}}
        aria-label="Untrusted editors"
        defaultActiveCell="first"
      />,
    );
    const grid = screen.getByRole("grid");

    fireEvent.keyDown(grid, { key: "F2" });
    await screen.findByRole("textbox");
    noInjectedElements(container);

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });

    for (const key of ["ArrowRight", "F2"]) {
      fireEvent.keyDown(document.activeElement ?? grid, { key });
      await act(async () => {});
      noInjectedElements(container);
    }

    expect(container.textContent).not.toContain("[object");
  });

  it("renders custom cell renderers as the application wrote them (text by default)", () => {
    const { container } = render(
      <DataGrid
        rows={rows}
        columns={[
          {
            id: "text",
            header: "Text",
            accessorKey: "text",
            cell: ({ value }) => <span>{String(value)}</span>,
          },
        ]}
        getRowId={(row) => row.id}
        aria-label="Custom"
      />,
    );

    noInjectedElements(container);
    expect(container.textContent).toContain(PAYLOAD);
  });

  it("renders Base Components children as text", () => {
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "text", getValue: (row) => row.text }],
      getRowId: (row) => row.id,
    });
    const { container } = render(
      <Grid instance={grid} aria-label="Base">
        <GridRow rowId={1}>
          <GridCell rowId={1} columnId="text">
            {PAYLOAD}
          </GridCell>
        </GridRow>
      </Grid>,
    );

    noInjectedElements(container);
    expect(container.textContent).toContain(PAYLOAD);
  });

  it("cannot be handed dangerouslySetInnerHTML through typed props", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    // @ts-expect-error - the Prebuilt grid props omit dangerouslySetInnerHTML
    const props: Partial<DataGridProps<Row, number>> = { dangerouslySetInnerHTML: { __html: "x" } };
    // @ts-expect-error - Base cell props omit it too
    const cellProps: Partial<GridCellProps> = { dangerouslySetInnerHTML: { __html: "x" } };

    void props;
    void cellProps;
    error.mockRestore();
  });
});
