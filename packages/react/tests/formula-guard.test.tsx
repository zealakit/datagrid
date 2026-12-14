// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DataGrid, createDataGrid } from "../src/index.js";
import type { DataGrid as DataGridInstance } from "../src/index.js";

afterEach(cleanup);

type Row = { id: number; name: string; qty: number };

const rows: Row[] = [{ id: 1, name: "=HYPERLINK(1)", qty: -2 }];

function copyAllText(grid: DataGridInstance<Row, number, string>): string {
  grid.selectCell({ rowId: 1, columnId: "name" });
  grid.setRange({ rowId: 1, columnId: "name" }, { rowId: 1, columnId: "qty" });
  const result = grid.copySelection();

  return result.status === "copied" ? result.text : result.status;
}

describe("formula guard in the adapter", () => {
  it("defaults to prefix-quote for hooks and Base and allows opt-in off via formulaGuard", () => {
    const plain = createDataGrid<Row, number, string>({
      rows,
      columns: [
        { id: "name", getValue: (r) => r.name },
        { id: "qty", getValue: (r) => r.qty },
      ],
      getRowId: (r) => r.id,
    });
    const unguarded = createDataGrid<Row, number, string>({
      rows,
      columns: [
        { id: "name", getValue: (r) => r.name },
        { id: "qty", getValue: (r) => r.qty },
      ],
      getRowId: (r) => r.id,
      formulaGuard: "off",
    });

    expect(copyAllText(plain)).toBe("'=HYPERLINK(1)\t-2");
    expect(copyAllText(unguarded)).toBe("=HYPERLINK(1)\t-2");
  });

  it.each([
    [undefined, "'=HYPERLINK(1)\t-2"],
    ["strip", "HYPERLINK(1)\t-2"],
    ["off", "=HYPERLINK(1)\t-2"],
  ] as const)("Prebuilt DataGrid defaults to prefix-quote (%s)", (mode, expected) => {
    let instance: DataGridInstance<Row, number, string> | undefined;

    render(
      <DataGrid
        rows={rows}
        getRowId={(r) => r.id}
        columns={[
          { id: "name", header: "Name", accessorKey: "name" },
          { id: "qty", header: "Qty", accessorKey: "qty" },
        ]}
        features={{
          selection: "range",
          clipboard: mode ? { copy: true, formulaGuard: mode } : { copy: true },
        }}
        onGridReady={(grid) => {
          instance = grid as DataGridInstance<Row, number, string>;
        }}
      />,
    );

    act(() => {});
    expect(instance && copyAllText(instance)).toBe(expected);
  });
});
