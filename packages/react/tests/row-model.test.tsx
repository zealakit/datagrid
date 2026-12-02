// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  compareBy,
  createDataGrid,
  filtering,
  getDataGridFilterInputProps,
  getDataGridSortHeaderProps,
  search,
  sorting,
  useDataGridCell,
  useDataGridColumnFilter,
  useDataGridFilters,
  useDataGridSearch,
  useDataGridSorting,
} from "../src/index.js";

afterEach(cleanup);

type Row = { id: number; name: string; team: string };

const rows: Row[] = [
  { id: 1, name: "Zed", team: "blue" },
  { id: 2, name: "Ada", team: "red" },
  { id: 3, name: "Bea", team: "blue" },
];

function make(
  modules = [
    sorting<Row, number, string>(),
    filtering<Row, number, string>(),
    search<Row, number, string>(),
  ],
) {
  return createDataGrid<Row, number, string>({
    rows,
    columns: [
      { id: "name", getValue: (r) => r.name },
      { id: "team", getValue: (r) => r.team },
    ],
    getRowId: (r) => r.id,
    modules,
  });
}

describe("sorting in React", () => {
  it("re-renders with the sort model and exposes aria-sort header props", () => {
    const grid = make();

    function View() {
      const { sorting: model } = useDataGridSorting<string>(grid);
      const props = getDataGridSortHeaderProps(grid, "name");

      return (
        <div>
          <button type="button" data-testid="name-header" {...props}>
            Name
          </button>
          <output data-testid="order">{grid.getView().rowIds.join(",")}</output>
          <output data-testid="model">{model.length}</output>
        </div>
      );
    }

    render(<View />);
    const header = screen.getByTestId("name-header");

    expect(header.getAttribute("aria-sort")).toBe("none");

    fireEvent.click(header);
    expect(screen.getByTestId("order").textContent).toBe("2,3,1");
    expect(screen.getByTestId("name-header").getAttribute("aria-sort")).toBe("ascending");
    expect(screen.getByTestId("name-header").getAttribute("data-sort")).toBe("asc");

    fireEvent.keyDown(screen.getByTestId("name-header"), { key: "Enter" });
    expect(screen.getByTestId("order").textContent).toBe("1,3,2");
    expect(screen.getByTestId("name-header").getAttribute("aria-sort")).toBe("descending");

    fireEvent.keyDown(screen.getByTestId("name-header"), { key: " " });
    expect(screen.getByTestId("model").textContent).toBe("0");
    expect(screen.getByTestId("order").textContent).toBe("1,2,3");
  });

  it("supports shift-click multi sort and priority indexes", () => {
    const grid = make();

    grid
      .getModule<{ toggleSort(c: string, o?: { multi?: boolean }): void }>("sorting")
      ?.api.toggleSort("team");
    grid
      .getModule<{ toggleSort(c: string, o?: { multi?: boolean }): void }>("sorting")
      ?.api.toggleSort("name", { multi: true });

    expect(getDataGridSortHeaderProps(grid, "team")["data-sort-index"]).toBe(1);
    expect(getDataGridSortHeaderProps(grid, "name")["data-sort-index"]).toBe(2);
    expect(grid.getView().rowIds).toEqual([3, 1, 2]);
  });

  it("throws a helpful error when the module is missing", () => {
    const grid = make([]);

    expect(() => getDataGridSortHeaderProps(grid, "name")).toThrow(/Add sorting\(\)/);
  });

  it("exports comparator helpers usable as column comparators", () => {
    const byLength = compareBy<string>((value) => value.length);

    expect(byLength("aa", "b")).toBeGreaterThan(0);
  });
});

describe("filtering in React", () => {
  it("wires an input to a column filter and reports counts", () => {
    const grid = make();

    function View() {
      const { filteredRowCount, sourceRowCount } = useDataGridFilters<string>(grid);
      const column = useDataGridColumnFilter<string>(grid, "team");
      const input = getDataGridFilterInputProps(grid, "team", { controls: "grid-1" });

      return (
        <div>
          <input data-testid="team" aria-label="Team" {...input} />
          <output data-testid="counts">{`${filteredRowCount}/${sourceRowCount}`}</output>
          <output data-testid="value">{String(column.value ?? "")}</output>
        </div>
      );
    }

    render(<View />);
    expect(screen.getByTestId("team").getAttribute("aria-controls")).toBe("grid-1");

    fireEvent.change(screen.getByTestId("team"), { target: { value: "blue" } });

    expect(screen.getByTestId("counts").textContent).toBe("2/3");
    expect(screen.getByTestId("value").textContent).toBe("blue");
    expect(grid.getView().rowIds).toEqual([1, 3]);
  });
});

describe("search in React", () => {
  it("exposes match flags on cells and moves focus with next", () => {
    const grid = make();

    function Cell({ rowId, columnId }: { rowId: number; columnId: string }) {
      const state = useDataGridCell(grid, { rowId, columnId });

      return (
        <div
          {...state.cellProps}
          data-testid={`c-${rowId}-${columnId}`}
          data-match={String(state.searchMatch)}
          data-current={String(state.searchCurrent)}
        />
      );
    }

    function View() {
      const result = useDataGridSearch<number, string>(grid);

      return (
        <div>
          <button type="button" data-testid="next" onClick={() => result.next()} />
          <output data-testid="count">{result.matchCount}</output>
          <Cell rowId={1} columnId="team" />
          <Cell rowId={2} columnId="team" />
          <Cell rowId={3} columnId="team" />
        </div>
      );
    }

    render(<View />);

    act(() => {
      grid.getModule<{ setQuery(q: string): void }>("search")?.api.setQuery("blue");
    });

    expect(screen.getByTestId("count").textContent).toBe("2");
    expect(screen.getByTestId("c-1-team").getAttribute("data-match")).toBe("true");
    expect(screen.getByTestId("c-2-team").getAttribute("data-match")).toBe("false");
    expect(screen.getByTestId("c-1-team").hasAttribute("data-search-match")).toBe(true);

    fireEvent.click(screen.getByTestId("next"));
    expect(screen.getByTestId("c-1-team").getAttribute("data-current")).toBe("true");
    expect(screen.getByTestId("c-1-team").getAttribute("data-search-match")).toBe("current");
    expect(grid.getState().activeCell).toEqual({ rowId: 1, columnId: "team" });
  });
});

import {
  between,
  compareDate,
  compareNumber,
  compareText,
  equals,
  includesText,
  inSet,
  isEmpty,
  isNotEmpty,
  notEquals,
  regex,
  startsWith,
} from "../src/index.js";

describe("exported helper functions", () => {
  it("wrap the core comparators and filter functions", () => {
    expect(compareText("a", "b")).toBeLessThan(0);
    expect(compareNumber(2, 1)).toBe(1);
    expect(compareDate(new Date(1), new Date(1))).toBe(0);
    expect(includesText("Ünïcode", "unicode")).toBe(true);
    expect(equals("a", "a")).toBe(true);
    expect(notEquals("a", "b")).toBe(true);
    expect(inSet("a", ["a", "b"])).toBe(true);
    expect(between(5, [1, 9])).toBe(true);
    expect(isEmpty("")).toBe(true);
    expect(isNotEmpty("x")).toBe(true);
    expect(startsWith("Alpha", "al")).toBe(true);
    expect(regex("abc", "^a")).toBe(true);
  });

  it("built-in modules cannot be initialized directly", () => {
    expect(() => sorting().init({} as never)).toThrow(/built in/);
  });

  it("hooks report counts and stay inert without the module for optional readers", () => {
    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
    });

    expect(() => getDataGridFilterInputProps(grid, "name")).toThrow(/Add filtering\(\)/);
    expect(grid.getModule("search")).toBeUndefined();
  });
});
