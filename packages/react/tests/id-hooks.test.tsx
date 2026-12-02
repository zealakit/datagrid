// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createDataGrid, useDataGridColumnIds, useDataGridRowIds } from "../src/index.js";

afterEach(cleanup);

type Row = { id: number; name: string };

const rows: Row[] = [
  { id: 1, name: "Ada" },
  { id: 2, name: "Grace" },
  { id: 3, name: "Linus" },
];

function make() {
  return createDataGrid<Row, number, string>({
    rows,
    columns: [{ id: "name", getValue: (row) => row.name }],
    getRowId: (row) => row.id,
  });
}

describe("row and column ID hooks", () => {
  it("re-render only when the order changes, not when a row object is replaced", () => {
    const grid = make();
    const renders: Array<readonly number[]> = [];
    const columnRenders: Array<readonly string[]> = [];

    function View() {
      renders.push(useDataGridRowIds(grid));
      columnRenders.push(useDataGridColumnIds(grid));

      return null;
    }

    render(<View />);
    expect(renders).toHaveLength(1);

    act(() => {
      grid.patchRows({ upsert: [{ id: 2, name: "Hopper" }] });
    });
    expect(renders).toHaveLength(1);

    act(() => {
      grid.patchRows({ order: [3, 2, 1] });
    });
    expect(renders).toHaveLength(2);
    expect(renders[1]).toEqual([3, 2, 1]);
    expect(columnRenders[1]).toBe(columnRenders[0]);
  });

  it("patchRows appends and removes through the public grid", () => {
    const grid = make();

    grid.patchRows({ upsert: [{ id: 4, name: "Dijkstra" }], remove: [1] });

    expect(grid.getView().rowIds).toEqual([2, 3, 4]);
    expect(grid.getView().rows.map((row) => row.name)).toEqual(["Grace", "Linus", "Dijkstra"]);
  });
});
