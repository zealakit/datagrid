// @vitest-environment jsdom
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DataGrid } from "../../src/index.js";
import type { DataGridColumns, DataGridProps } from "../../src/index.js";
import type { DataGrid as DataGridInstance } from "../../src/types/index.js";

type User = {
  id: number;
  name: string;
  role: "Engineer" | "Admiral";
  active: boolean;
  joined: string;
};

const users: readonly User[] = [
  { id: 1, name: "Ada", role: "Engineer", active: true, joined: "2024-01-15" },
  { id: 2, name: "Grace", role: "Admiral", active: false, joined: "2023-06-01" },
  { id: 3, name: "Linus", role: "Engineer", active: true, joined: "2022-11-20" },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text" },
  {
    id: "role",
    header: "Role",
    accessorKey: "role",
    type: "select",
    options: ["Engineer", "Admiral"] as const,
  },
  { id: "active", header: "Active", accessorKey: "active", type: "boolean" },
  { id: "joined", header: "Joined", accessorKey: "joined", type: "date" },
] satisfies DataGridColumns<User>;

const getRowId = (row: User): number => row.id;

function cell(container: HTMLElement, rowId: number, columnId: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(
    `[data-row-id="${rowId}"][data-column-id="${columnId}"]`,
  );

  if (!element) {
    throw new Error(`Missing cell ${rowId}/${columnId}.`);
  }

  return element;
}

function renderGrid(props: Partial<DataGridProps<User, number>> = {}): ReturnType<typeof render> {
  return render(
    <DataGrid
      rows={users}
      columns={columns}
      getRowId={getRowId}
      aria-label="Simple users"
      {...props}
    />,
  );
}

afterEach(cleanup);

describe("Simple DataGrid foundation", () => {
  it("renders a complete grid with default composition, headers, and display values", () => {
    const { container } = renderGrid();
    const grid = screen.getByRole("grid", { name: "Simple users" });

    expect(grid.tagName).toBe("TABLE");
    expect(grid.getAttribute("aria-rowcount")).toBe("4");
    expect(grid.getAttribute("aria-colcount")).toBe("4");
    expect(grid.getAttribute("aria-readonly")).toBe("true");
    expect(screen.getByRole("columnheader", { name: "Name" }).tagName).toBe("TH");
    expect(cell(container, 1, "name").textContent).toBe("Ada");
    expect(cell(container, 1, "role").textContent).toBe("Engineer");
    expect(cell(container, 1, "active").textContent).toBe("Yes");
    expect(cell(container, 1, "joined").textContent).toBe("2024-01-15");
    expect(cell(container, 1, "name").getAttribute("role")).toBe("gridcell");
    expect(cell(container, 1, "name").getAttribute("aria-readonly")).toBe("true");
  });

  it("keeps grid-managed table ARIA, counts, role, and tab stop", () => {
    const unsafeProps = {
      role: "table",
      tabIndex: 5,
      "aria-rowcount": 999,
      "aria-colcount": 1,
      "aria-multiselectable": false,
      "aria-readonly": false,
      "aria-label": "Managed table attributes",
    } as unknown as Partial<DataGridProps<User, number>>;

    renderGrid(unsafeProps);

    const grid = screen.getByRole("grid", { name: "Managed table attributes" });

    expect(grid.tagName).toBe("TABLE");
    expect(grid.getAttribute("role")).toBe("grid");
    expect(grid.getAttribute("tabIndex")).toBe("0");
    expect(grid.getAttribute("aria-rowcount")).toBe("4");
    expect(grid.getAttribute("aria-colcount")).toBe("4");
    expect(grid.getAttribute("aria-multiselectable")).toBe("true");
    expect(grid.getAttribute("aria-readonly")).toBe("true");
  });

  it("uses selection and keyboard behavior from the existing Advanced components", () => {
    const { container } = renderGrid({ defaultActiveCell: "first" });
    const grid = screen.getByRole("grid", { name: "Simple users" });
    const nameCell = cell(container, 1, "name");
    const roleCell = cell(container, 1, "role");

    expect(nameCell.getAttribute("aria-selected")).toBe("true");
    expect(nameCell.getAttribute("tabindex")).toBe("0");
    expect(roleCell.getAttribute("tabindex")).toBe("-1");

    fireEvent.keyDown(grid, { key: "ArrowRight" });

    expect(roleCell.getAttribute("aria-selected")).toBe("true");
    expect(roleCell.getAttribute("tabindex")).toBe("0");
    expect(nameCell.getAttribute("tabindex")).toBe("-1");

    fireEvent.pointerDown(cell(container, 2, "name"), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
    });

    expect(cell(container, 2, "name").getAttribute("aria-selected")).toBe("true");
    expect(cell(container, 2, "name").getAttribute("tabindex")).toBe("0");
  });

  it("keeps selection-driven cell rerenders local to affected cells", () => {
    const renders = new Map<string, number>();
    const trackedColumns = [
      {
        id: "name",
        header: "Name",
        accessorKey: "name",
        cell: ({ row }) => {
          const key = `name/${row.id}`;
          renders.set(key, (renders.get(key) ?? 0) + 1);
          return row.name;
        },
      },
      {
        id: "role",
        header: "Role",
        accessorKey: "role",
        cell: ({ row }) => {
          const key = `role/${row.id}`;
          renders.set(key, (renders.get(key) ?? 0) + 1);
          return row.role;
        },
      },
    ] satisfies DataGridColumns<User>;
    const { container } = render(
      <DataGrid
        rows={users}
        columns={trackedColumns}
        getRowId={getRowId}
        defaultActiveCell={{ rowId: 1, columnId: "name" }}
        aria-label="Tracked users"
      />,
    );

    renders.clear();

    fireEvent.pointerDown(cell(container, 2, "name"), {
      button: 0,
      pointerId: 2,
      isPrimary: true,
    });

    expect(renders.get("name/1")).toBe(1);
    expect(renders.get("name/2")).toBe(1);
    expect(renders.get("role/1")).toBeUndefined();
    expect(renders.get("role/2")).toBeUndefined();
    expect(renders.get("role/3")).toBeUndefined();
  });

  it("preserves row identity and the active cell across row reorder and insertion", async () => {
    const { container, rerender } = renderGrid({
      defaultActiveCell: { rowId: 2, columnId: "name" },
    });
    const reordered = [users[1]!, users[0]!, users[2]!];

    rerender(
      <DataGrid
        rows={reordered}
        columns={columns}
        getRowId={getRowId}
        defaultActiveCell={{ rowId: 2, columnId: "name" }}
        aria-label="Simple users"
      />,
    );

    await waitFor(() => {
      expect(cell(container, 2, "name").getAttribute("tabindex")).toBe("0");
    });

    const dataRows = container.querySelectorAll("tbody tr[data-row-id]");

    expect(dataRows[0]?.getAttribute("data-row-id")).toBe("2");
    expect(dataRows[1]?.getAttribute("data-row-id")).toBe("1");

    rerender(
      <DataGrid
        rows={[
          ...reordered,
          { id: 4, name: "Margaret", role: "Admiral", active: true, joined: "2021-03-04" },
        ]}
        columns={columns}
        getRowId={getRowId}
        defaultActiveCell={{ rowId: 2, columnId: "name" }}
        aria-label="Simple users"
      />,
    );

    await waitFor(() => {
      expect(cell(container, 4, "name").textContent).toBe("Margaret");
    });

    expect(cell(container, 2, "name").getAttribute("tabindex")).toBe("0");
  });

  it("applies updated columns and renderers through the existing view update", async () => {
    const { container, rerender } = renderGrid();
    const updatedColumns = [
      {
        id: "role",
        header: "Role",
        accessorKey: "role",
        type: "select",
        options: ["Engineer", "Admiral"] as const,
      },
      {
        id: "name",
        header: "Full name",
        accessorKey: "name",
        type: "text",
        cell: ({ value }) => <strong data-testid="upper-name">{value.toUpperCase()}</strong>,
      },
    ] satisfies DataGridColumns<User>;

    rerender(
      <DataGrid
        rows={users}
        columns={updatedColumns}
        getRowId={getRowId}
        aria-label="Simple users"
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole("columnheader", { name: "Full name" })).toBeTruthy();
    });

    expect(screen.queryByRole("columnheader", { name: "Active" })).toBeNull();
    expect(screen.getAllByTestId("upper-name")[0]?.textContent).toBe("ADA");
    expect(container.querySelector('[data-column-id="active"]')).toBeNull();
  });

  it("applies column updates under Strict Mode without a stale column model", async () => {
    const updatedColumns = [
      {
        id: "role",
        header: "Role",
        accessorKey: "role",
        type: "select",
        options: ["Engineer", "Admiral"] as const,
      },
      {
        id: "name",
        header: "Full name",
        accessorKey: "name",
        type: "text",
        cell: ({ value }) => <strong data-testid="strict-name">{value.toUpperCase()}</strong>,
      },
    ] satisfies DataGridColumns<User>;
    const { rerender } = render(
      <StrictMode>
        <DataGrid
          rows={users}
          columns={columns}
          getRowId={getRowId}
          defaultActiveCell={{ rowId: 1, columnId: "name" }}
          aria-label="Strict columns"
        />
      </StrictMode>,
    );

    rerender(
      <StrictMode>
        <DataGrid
          rows={users}
          columns={updatedColumns}
          getRowId={getRowId}
          aria-label="Strict columns"
        />
      </StrictMode>,
    );

    await waitFor(() => {
      expect(screen.getByRole("columnheader", { name: "Full name" })).toBeTruthy();
    });

    expect(screen.getAllByTestId("strict-name")[0]?.textContent).toBe("ADA");
  });

  it("supports default header humanization and type-based display formatting", () => {
    const defaultColumns = [
      { id: "firstName", accessorKey: "name" },
      { id: "isActive", accessorKey: "active", type: "boolean" },
      {
        id: "roleLabel",
        accessorKey: "role",
        type: "select",
        options: [
          { value: "Engineer", label: "Engineering" },
          { value: "Admiral", label: "Leadership" },
        ] as const,
      },
    ] satisfies DataGridColumns<User>;
    const { container } = render(
      <DataGrid
        rows={users}
        columns={defaultColumns}
        getRowId={getRowId}
        aria-label="Default columns"
      />,
    );

    expect(screen.getByRole("columnheader", { name: "First Name" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Is Active" })).toBeTruthy();
    expect(cell(container, 1, "roleLabel").textContent).toBe("Engineering");
    expect(cell(container, 2, "isActive").textContent).toBe("No");
  });

  it("renders default and custom empty states", () => {
    const { rerender } = render(
      <DataGrid rows={[]} columns={columns} getRowId={getRowId} aria-label="Empty rows" />,
    );

    expect(screen.getByText("No rows")).toBeTruthy();

    rerender(
      <DataGrid
        rows={[]}
        columns={columns}
        getRowId={getRowId}
        emptyState={<span>Nothing here</span>}
        aria-label="Empty rows"
      />,
    );

    expect(screen.getByText("Nothing here")).toBeTruthy();

    rerender(<DataGrid rows={users} columns={[]} getRowId={getRowId} aria-label="Empty columns" />);

    expect(screen.getByText("No columns")).toBeTruthy();
  });

  it("creates one instance across ordinary rerenders and exposes it through onGridReady", () => {
    const onGridReady = vi.fn();

    const { rerender } = renderGrid({ onGridReady });

    expect(onGridReady).toHaveBeenCalledTimes(1);
    const instance = onGridReady.mock.calls[0]?.[0] as
      | DataGridInstance<User, number, string>
      | undefined;

    expect(instance).toBeDefined();

    rerender(
      <DataGrid
        rows={users}
        columns={columns}
        getRowId={getRowId}
        onGridReady={onGridReady}
        aria-label="Simple users"
      />,
    );

    expect(onGridReady).toHaveBeenCalledTimes(1);
    expect(onGridReady.mock.calls[0]?.[0]).toBe(instance);
  });

  it("creates one instance under Strict Mode and disposes it on unmount", async () => {
    const readyGrid: { current: DataGridInstance<User, number, string> | null } = {
      current: null,
    };
    let readyCount = 0;
    const onGridReady = (grid: DataGridInstance<User, number, string>): void => {
      readyGrid.current = grid;
      readyCount += 1;
    };
    const { unmount } = render(
      <StrictMode>
        <DataGrid
          rows={users}
          columns={columns}
          getRowId={getRowId}
          onGridReady={onGridReady}
          aria-label="Strict grid"
        />
      </StrictMode>,
    );

    expect(readyCount).toBe(1);

    const instance = readyGrid.current;

    if (!instance) {
      throw new Error("Expected onGridReady to run.");
    }

    unmount();

    await act(async () => {
      await Promise.resolve();
    });

    expect(() => instance.subscribe(() => {})).toThrow();
  });
});
