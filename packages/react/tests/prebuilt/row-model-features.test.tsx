// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DataGrid } from "../../src/index.js";
import type { DataGridColumns } from "../../src/index.js";

afterEach(cleanup);

type User = { id: number; name: string; team: string; age: number };

const users: User[] = [
  { id: 1, name: "Zed", team: "blue", age: 40 },
  { id: 2, name: "Ada", team: "red", age: 30 },
  { id: 3, name: "Bea", team: "blue", age: 20 },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name" },
  { id: "team", header: "Team", accessorKey: "team", filterFn: "equals" },
  { id: "age", header: "Age", accessorKey: "age", type: "number", sortable: false },
] satisfies DataGridColumns<User>;

function names(): string[] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("gridcell")[0]?.textContent ?? "");
}

describe("Prebuilt sorting", () => {
  it("sorts by clicking headers, exposes aria-sort and honors sortable: false", () => {
    render(
      <DataGrid
        rows={users}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ sorting: true }}
        aria-label="Users"
      />,
    );

    const nameHeader = screen.getByRole("columnheader", { name: /Name/ });

    expect(nameHeader.getAttribute("aria-sort")).toBe("none");
    expect(names()).toEqual(["Zed", "Ada", "Bea"]);

    fireEvent.click(nameHeader);
    expect(names()).toEqual(["Ada", "Bea", "Zed"]);
    expect(screen.getByRole("columnheader", { name: /Name/ }).getAttribute("aria-sort")).toBe(
      "ascending",
    );

    fireEvent.click(screen.getByRole("columnheader", { name: /Name/ }));
    expect(names()).toEqual(["Zed", "Bea", "Ada"]);

    expect(screen.getByRole("columnheader", { name: /Age/ }).hasAttribute("aria-sort")).toBe(false);
  });

  it("starts from an initial sort model and does not mutate the rows", () => {
    const before = users.map((u) => u.id);

    render(
      <DataGrid
        rows={users}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ sorting: { initial: [{ columnId: "name", direction: "desc" }] } }}
        aria-label="Users"
      />,
    );

    expect(names()).toEqual(["Zed", "Bea", "Ada"]);
    expect(users.map((u) => u.id)).toEqual(before);
  });
});

describe("Prebuilt filtering", () => {
  it("filters with the quick filter and per-column inputs", () => {
    render(
      <DataGrid
        rows={users}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ filtering: { quickFilterLabel: "Search users" } }}
        aria-label="Users"
      />,
    );

    fireEvent.change(screen.getByRole("searchbox", { name: "Search users" }), {
      target: { value: "bea" },
    });
    expect(names()).toEqual(["Bea"]);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search users" }), {
      target: { value: "" },
    });
    expect(names()).toEqual(["Zed", "Ada", "Bea"]);

    fireEvent.change(screen.getByRole("textbox", { name: "Filter Team" }), {
      target: { value: "blue" },
    });
    expect(names()).toEqual(["Zed", "Bea"]);
  });

  it("can hide the quick filter or the column filters", () => {
    render(
      <DataGrid
        rows={users}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ filtering: { quickFilter: false, columnFilters: false } }}
        aria-label="Users"
      />,
    );

    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByRole("textbox", { name: /Filter/ })).toBeNull();
  });

  it("sorting and filtering compose and survive row replacement", () => {
    const view = render(
      <DataGrid
        rows={users}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ sorting: true, filtering: true }}
        aria-label="Users"
      />,
    );

    fireEvent.click(screen.getByRole("columnheader", { name: /Name/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Filter Team" }), {
      target: { value: "blue" },
    });
    expect(names()).toEqual(["Bea", "Zed"]);

    view.rerender(
      <DataGrid
        rows={[...users, { id: 4, name: "Amy", team: "blue", age: 5 }]}
        columns={columns}
        getRowId={(row) => row.id}
        features={{ sorting: true, filtering: true }}
        aria-label="Users"
      />,
    );
    expect(names()).toEqual(["Amy", "Bea", "Zed"]);
  });
});
