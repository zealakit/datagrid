// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import { useDataGridFrozenLayout } from "../src/frozen-layout/frozen-layout.js";
import type { DataGrid, DataGridColumn } from "../src/types/index.js";

type Person = { id: number; name: string; role: string; city: string };

const rows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer", city: "London" },
  { id: 2, name: "Grace", role: "Admiral", city: "New York" },
  { id: 3, name: "Linus", role: "Maintainer", city: "Helsinki" },
];

const columns: readonly DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
  { id: "city", getValue: (row) => row.city },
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
      useDataGridFrozenLayout(grid, { frozenRows: 2, frozenColumns: [0, 1] }),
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
      useDataGridFrozenLayout(grid, { frozenRows: 2, frozenColumns: ["name", "role"] }),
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

  it("exposes frozen-region metadata for cells, headers, and row headers", () => {
    const grid = createGrid();
    const { result } = renderHook(() =>
      useDataGridFrozenLayout(grid, { frozenRows: 2, frozenColumns: [0, 1] }),
    );

    expect(result.current.getCellLayout({ rowId: 1, columnId: "name" })).toMatchObject({
      region: "intersection",
      frozenRow: true,
      frozenColumn: true,
      top: 40,
      left: 50,
      zIndex: 4,
    });
    expect(result.current.getCellLayout({ rowId: 3, columnId: "role" })).toMatchObject({
      region: "frozen-column",
      frozenRow: false,
      frozenColumn: true,
      left: 170,
      zIndex: 3,
    });
    expect(result.current.getCellLayout({ rowId: 3, columnId: "city" })).toBeUndefined();
    expect(result.current.getHeaderCellLayout("name")).toMatchObject({
      frozen: true,
      left: 50,
      top: 0,
      zIndex: 7,
    });
    expect(result.current.getHeaderCellLayout("city")).toMatchObject({
      frozen: false,
      top: 0,
      zIndex: 6,
    });
    expect(result.current.getRowHeaderLayout(1)).toMatchObject({
      frozenRow: true,
      top: 40,
      left: 0,
      zIndex: 4,
    });
    expect(result.current.getRowHeaderLayout(3)).toMatchObject({
      frozenRow: false,
      left: 0,
      zIndex: 5,
    });
  });

  it("is stable across rerenders when the view and sizes do not change", () => {
    const grid = createGrid();
    const { result, rerender } = renderHook(() =>
      useDataGridFrozenLayout(grid, { frozenRows: 2, frozenColumns: [0, 1] }),
    );
    const first = result.current;

    rerender();

    expect(result.current).toBe(first);
  });

  it("recalculates frozen columns after reorder and hidden columns", () => {
    const grid = createGrid();
    const { result } = renderHook(() => useDataGridFrozenLayout(grid, { frozenColumns: [0, 1] }));

    act(() => {
      grid.updateView({
        columns: [columns[1]!, columns[0]!, columns[2]!],
      });
    });

    // Index pins follow the visible order: role then name become the leading pair.
    expect(result.current.frozenColumns).toBe(2);
    expect(result.current.getHeaderCellLayout("role")).toMatchObject({ left: 50 });
    expect(result.current.getHeaderCellLayout("name")).toMatchObject({ left: 130 });

    act(() => {
      grid.updateView({ columns: [columns[1]!] });
    });

    expect(result.current.frozenColumns).toBe(1);
    expect(result.current.getHeaderCellLayout("role")).toMatchObject({ left: 50 });
  });

  it("ignores unknown refs and does not mutate grid state", () => {
    const grid = createGrid();
    const before = grid.getState();
    const { result } = renderHook(() =>
      useDataGridFrozenLayout(grid, { frozenRows: 99, frozenColumns: [0, 1, 2, 99, "missing"] }),
    );

    expect(result.current.frozenRows).toBe(rows.length);
    expect(result.current.frozenColumns).toBe(columns.length);
    expect(grid.getState()).toBe(before);
  });

  it("returns no styles when no columns are requested", () => {
    const grid = createGrid();
    const { result } = renderHook(() => useDataGridFrozenLayout(grid));

    expect(result.current.frozenRows).toBe(0);
    expect(result.current.frozenColumns).toBe(0);
    expect(result.current.frozenEndColumns).toBe(0);
    expect(result.current.getRowStyle(1)).toBeUndefined();
    expect(result.current.getCellStyle({ rowId: 1, columnId: "name" })).toBeUndefined();
    expect(result.current.getColumnHeaderStyle("name")).toBeUndefined();
  });

  it("freezes leading and trailing columns by id without overlap", () => {
    const grid = createGrid();
    const { result } = renderHook(() =>
      useDataGridFrozenLayout(grid, { frozenColumns: ["name", "city"] }),
    );

    expect(result.current.frozenColumns).toBe(1);
    expect(result.current.frozenEndColumns).toBe(1);
    expect(result.current.getCellStyle({ rowId: 1, columnId: "name" })).toEqual({
      position: "sticky",
      left: 50,
      zIndex: 3,
    });
    expect(result.current.getCellStyle({ rowId: 1, columnId: "city" })).toEqual({
      position: "sticky",
      right: 0,
      zIndex: 3,
    });
    expect(result.current.getCellStyle({ rowId: 1, columnId: "role" })).toBeUndefined();
    expect(result.current.getCellLayout({ rowId: 2, columnId: "city" })).toMatchObject({
      region: "frozen-column",
      frozenColumn: true,
      frozenColumnEdge: "end",
      right: 0,
    });
    expect(result.current.getHeaderCellLayout("city")).toMatchObject({
      frozen: true,
      frozenColumnEdge: "end",
      right: 0,
      top: 0,
      zIndex: 7,
    });
  });

  it("accepts mixed index and id refs for start pins", () => {
    const grid = createGrid();
    const { result } = renderHook(() =>
      useDataGridFrozenLayout(grid, { frozenColumns: [0, "role"] }),
    );

    expect(result.current.frozenColumns).toBe(2);
    expect(result.current.getHeaderCellLayout("name")).toMatchObject({
      frozenColumnEdge: "start",
      left: 50,
    });
    expect(result.current.getHeaderCellLayout("role")).toMatchObject({
      frozenColumnEdge: "start",
      left: 170,
    });
  });

  it("ignores middle selections that are not contiguous from an edge", () => {
    const grid = createGrid();
    const { result } = renderHook(() => useDataGridFrozenLayout(grid, { frozenColumns: [1] }));

    expect(result.current.frozenColumns).toBe(0);
    expect(result.current.frozenEndColumns).toBe(0);
    expect(result.current.getColumnHeaderStyle("role")).toBeUndefined();
  });

  it("recalculates trailing sticky offsets after resize and reorder", () => {
    const grid = createGrid();
    const { result } = renderHook(() =>
      useDataGridFrozenLayout(grid, { frozenColumns: ["name", "city"] }),
    );

    act(() => {
      grid.setColumnWidth("city", 140);
    });

    expect(result.current.getHeaderCellLayout("city")).toMatchObject({ right: 0 });

    act(() => {
      // name + city become a contiguous trailing pair after role.
      grid.updateView({
        columns: [columns[1]!, columns[0]!, columns[2]!],
      });
    });

    expect(result.current.frozenColumns).toBe(0);
    expect(result.current.frozenEndColumns).toBe(2);
    expect(result.current.getHeaderCellLayout("city")).toMatchObject({
      frozenColumnEdge: "end",
      right: 0,
    });
    expect(result.current.getHeaderCellLayout("name")).toMatchObject({
      frozenColumnEdge: "end",
      right: 140,
    });
    expect(result.current.getHeaderCellLayout("role")).toMatchObject({ frozen: false });
  });
});
