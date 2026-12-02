// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { DataGrid } from "../../src/index.js";
import type { DataGrid as DataGridInstance, DataGridColumns } from "../../src/index.js";

type Person = { id: number; name: string; role: string; city: string };

const rows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer", city: "London" },
  { id: 2, name: "Grace", role: "Admiral", city: "New York" },
  { id: 3, name: "Linus", role: "Maintainer", city: "Helsinki" },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", width: 100 },
  { id: "role", header: "Role", accessorKey: "role", type: "text", width: 120 },
  { id: "city", header: "City", accessorKey: "city", type: "text", width: 80 },
] satisfies DataGridColumns<Person>;

function header(container: HTMLElement, columnId: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(`thead th[data-column-id="${columnId}"]`);

  if (!element) {
    throw new Error(`Missing header ${columnId}.`);
  }

  return element;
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

function rowHeader(container: HTMLElement, rowId: number): HTMLElement {
  const element = container.querySelector<HTMLElement>(
    `th.data-grid-simple__row-head[data-row-id="${rowId}"]`,
  );

  if (!element) {
    throw new Error(`Missing row header ${rowId}.`);
  }

  return element;
}

afterEach(cleanup);

describe("Prebuilt frozen layout integration", () => {
  it("applies multiple frozen columns, frozen rows, and intersections", () => {
    const gridRef: { current: DataGridInstance<Person, number, string> | null } = {
      current: null,
    };
    const { container } = render(
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ rowHeaders: true, columnResizing: true }}
        frozenLayout={{ frozenRows: 1, frozenColumns: [0, 1] }}
        onGridReady={(grid) => {
          gridRef.current = grid;
        }}
        aria-label="Frozen Prebuilt"
      />,
    );

    expect(gridRef.current).not.toBeNull();
    expect(header(container, "name").style).toMatchObject({
      position: "sticky",
      top: "0px",
      left: "48px",
      zIndex: "7",
    });
    expect(header(container, "role").style).toMatchObject({
      position: "sticky",
      top: "0px",
      left: "148px",
      zIndex: "7",
    });
    expect(header(container, "city").style).toMatchObject({
      position: "sticky",
      top: "0px",
      zIndex: "6",
    });
    expect(header(container, "city").style.left).toBe("");
    expect(header(container, "name").dataset["frozenColumn"]).toBe("true");
    expect(header(container, "role").dataset["frozenColumn"]).toBe("true");
    expect(header(container, "city").dataset["frozenColumn"]).toBeUndefined();

    expect(cell(container, 1, "name").style).toMatchObject({
      position: "sticky",
      top: "30px",
      left: "48px",
      zIndex: "4",
    });
    expect(cell(container, 1, "role").style).toMatchObject({
      position: "sticky",
      top: "30px",
      left: "148px",
      zIndex: "4",
    });
    expect(cell(container, 2, "name").style).toMatchObject({
      position: "sticky",
      left: "48px",
      zIndex: "3",
    });
    expect(cell(container, 2, "name").style.top).toBe("");
    expect(cell(container, 2, "name").dataset["frozenRegion"]).toBe("frozen-column");
    expect(cell(container, 1, "name").dataset["frozenRegion"]).toBe("intersection");
    expect(cell(container, 2, "city").dataset["frozenRegion"]).toBeUndefined();

    expect(rowHeader(container, 1).style).toMatchObject({
      position: "sticky",
      top: "30px",
      left: "0px",
      zIndex: "4",
    });
    expect(rowHeader(container, 2).style).toMatchObject({
      position: "sticky",
      left: "0px",
      zIndex: "5",
    });
    expect(rowHeader(container, 2).style.top).toBe("");
  });

  it("recalculates offsets after column resizing", () => {
    const gridRef: { current: DataGridInstance<Person, number, string> | null } = {
      current: null,
    };
    const { container } = render(
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ rowHeaders: true, columnResizing: true }}
        frozenLayout={{ frozenRows: 1, frozenColumns: [0, 1] }}
        onGridReady={(grid) => {
          gridRef.current = grid;
        }}
        aria-label="Resizable frozen Prebuilt"
      />,
    );

    act(() => {
      gridRef.current?.setColumnWidth("name", 140);
    });

    expect(header(container, "role").style.left).toBe("188px");
    expect(cell(container, 1, "role").style.left).toBe("188px");
    expect(cell(container, 2, "role").style.left).toBe("188px");
  });

  it("keeps non-frozen Prebuilt markup unchanged when frozenLayout is absent", () => {
    const { container } = render(
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ rowHeaders: true, columnResizing: true }}
        aria-label="Unfrozen Prebuilt"
      />,
    );

    expect(header(container, "name").style.position).toBe("relative");
    expect(cell(container, 1, "name").style.position).toBe("relative");
    expect(rowHeader(container, 1).style.position).toBe("relative");
    expect(header(container, "name").dataset["frozenColumn"]).toBeUndefined();
  });

  it("uses the supplied row header and header offsets", () => {
    const { container } = render(
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ rowHeaders: true }}
        frozenLayout={{
          frozenRows: 1,
          frozenColumns: [0],
          columnHeaderHeight: 44,
        }}
        aria-label="Custom offsets"
      />,
    );

    expect(header(container, "name").style.left).toBe("48px");
    expect(cell(container, 1, "name").style).toMatchObject({
      top: "44px",
      left: "48px",
    });
  });

  it("pins trailing columns with sticky right and edge markers", () => {
    const { container } = render(
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        frozenLayout={{ frozenColumns: ["name", "city"] }}
        aria-label="Start and end frozen"
      />,
    );

    expect(header(container, "name").dataset["frozenEdge"]).toBe("start");
    expect(header(container, "city").dataset["frozenEdge"]).toBe("end");
    expect(header(container, "city").style.right).toBe("0px");
    expect(cell(container, 1, "city").style.right).toBe("0px");
    expect(cell(container, 1, "city").dataset["frozenEdge"]).toBe("end");
    expect(header(container, "role").dataset["frozenColumn"]).toBeUndefined();
  });
});
