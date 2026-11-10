// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createDataGrid } from "./create-data-grid";
import { useDataGridFrozenLayout } from "./frozen-layout";
import type { DataGrid, DataGridColumn } from "./types";

type Person = { id: number; name: string; role: string };

const rows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
  { id: 3, name: "Linus", role: "Maintainer" },
];

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

function createGrid(): DataGrid<Person, number, string> {
  return createDataGrid<Person, number, string>({
    rows,
    columns,
    getRowId: (row) => row.id,
    sizing: {
      defaultColumnWidth: 100,
      defaultRowHeight: 30,
      columnWidths: new Map([
        ["name", 120],
        ["role", 80],
      ]),
    },
    headers: {
      rowHeaderWidth: 50,
      columnHeaderHeight: 40,
    },
  });
}

describe("frozen layout helpers", () => {
  it("computes sticky row, column, header, and intersection styles", () => {
    const grid = createGrid();
    const { result } = renderHook(() =>
      useDataGridFrozenLayout(grid, { frozenRows: 2, frozenColumns: 2 }),
    );

    expect(result.current.frozenRows).toBe(2);
    expect(result.current.frozenColumns).toBe(2);
    expect(result.current.getRowStyle(1)).toEqual({
      position: "sticky",
      top: 40,
      zIndex: 2,
    });
    expect(result.current.getRowStyle(2)).toEqual({
      position: "sticky",
      top: 70,
      zIndex: 2,
    });
    expect(result.current.getRowStyle(3)).toBeUndefined();
    expect(result.current.getCellStyle({ rowId: 1, columnId: "name" })).toEqual({
      position: "sticky",
      top: 40,
      left: 50,
      zIndex: 4,
    });
    expect(result.current.getCellStyle({ rowId: 3, columnId: "role" })).toEqual({
      position: "sticky",
      left: 170,
      zIndex: 3,
    });
    expect(result.current.getHeaderRowStyle()).toEqual({
      position: "sticky",
      top: 0,
      zIndex: 6,
    });
    expect(result.current.getColumnHeaderStyle("name")).toEqual({
      position: "sticky",
      top: 0,
      left: 50,
      zIndex: 7,
    });
    expect(result.current.getCornerStyle()).toEqual({
      position: "sticky",
      top: 0,
      left: 0,
      zIndex: 8,
    });
  });

  it("reacts to sizing changes and dynamic view reorder", () => {
    const grid = createGrid();
    const { result } = renderHook(() =>
      useDataGridFrozenLayout(grid, { frozenRows: 2, frozenColumns: 2 }),
    );

    act(() => {
      grid.setColumnWidth("name", 140);
      grid.setRowHeight(1, 50);
    });

    expect(result.current.getColumnHeaderStyle("role")).toMatchObject({ left: 190 });
    expect(result.current.getRowStyle(2)).toMatchObject({ top: 90 });

    act(() => {
      grid.updateView({ rows: [rows[2]!, rows[1]!, rows[0]!] });
    });

    expect(result.current.getRowStyle(3)).toMatchObject({ top: 40 });
    expect(result.current.getRowStyle(2)).toMatchObject({ top: 70 });
    expect(result.current.getRowStyle(1)).toBeUndefined();
  });

  it("clamps frozen counts and does not mutate grid state", () => {
    const grid = createGrid();
    const before = grid.getState();
    const { result } = renderHook(() =>
      useDataGridFrozenLayout(grid, { frozenRows: 99, frozenColumns: 99 }),
    );

    expect(result.current.frozenRows).toBe(rows.length);
    expect(result.current.frozenColumns).toBe(columns.length);
    expect(grid.getState()).toBe(before);
  });

  it("returns no styles when the counts are zero", () => {
    const grid = createGrid();
    const { result } = renderHook(() => useDataGridFrozenLayout(grid));

    expect(result.current.frozenRows).toBe(0);
    expect(result.current.frozenColumns).toBe(0);
    expect(result.current.getRowStyle(1)).toBeUndefined();
    expect(result.current.getCellStyle({ rowId: 1, columnId: "name" })).toBeUndefined();
    expect(result.current.getColumnHeaderStyle("name")).toBeUndefined();
  });
});
