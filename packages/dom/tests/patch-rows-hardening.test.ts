// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  createFilteringModule,
  createGroupingModule,
  createPaginationModule,
  type FilteringApi,
  type GroupingApi,
  type PaginationApi,
} from "@zealakit/datagrid/row-model";
import { CORE_MODULE } from "../src/shared/core-module.js";
import { attachGridInteractions } from "../src/interaction/attach-grid.js";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import { exportDataGridCsv } from "../src/shared/export-csv.js";
import { getInternal } from "../src/shared/internal.js";

type Row = { id: number; name: string; group: string; formula: string; amount: number };

describe("P0.1 patchRows & P0.2 same-grid copy/paste + CSV formula guard", () => {
  it("grid.patchRows preserves hidden source rows and never leaks group synthetic rows when filter + pagination + grouping are active", () => {
    const initialRows: Row[] = [
      { id: 1, name: "Alpha", group: "A", formula: "x", amount: 1 },
      { id: 2, name: "Beta", group: "A", formula: "y", amount: 2 },
      { id: 3, name: "Alpha-2", group: "B", formula: "z", amount: 3 },
      { id: 4, name: "Gamma", group: "B", formula: "w", amount: 4 },
    ];

    const grid = createDataGrid<Row, number, string>({
      rows: initialRows,
      columns: [
        { id: "name", getValue: (r) => r.name },
        { id: "group", getValue: (r) => r.group },
      ],
      getRowId: (r) => r.id,
      modules: [
        { name: "filtering", [CORE_MODULE]: createFilteringModule() } as never,
        {
          name: "grouping",
          [CORE_MODULE]: createGroupingModule({
            initial: ["group"],
            defaultExpanded: "all",
          }),
        } as never,
        {
          name: "pagination",
          [CORE_MODULE]: createPaginationModule({ initial: { pageSize: 2, pageIndex: 0 } }),
        } as never,
      ],
    });

    const filterApi = grid.getModule<FilteringApi<string>>("filtering")!.api;
    filterApi.setColumnFilter("name", "Alpha");

    // Patch only row 1 (visible)
    const patchResult = grid.patchRows({ upsert: [{ ...initialRows[0]!, name: "Alpha-Patched" }] });
    expect(patchResult.status).toBe("updated");

    // Clear filter and page size to verify all 4 source rows are intact and no synthetic rows leaked
    filterApi.setColumnFilter("name", undefined);
    grid.getModule<PaginationApi>("pagination")!.api.setPageSize(20);
    grid.getModule<GroupingApi<number, string>>("grouping")!.api.setGrouping([]);

    const finalIds = grid.getView().rowIds;
    expect(finalIds).toEqual([1, 2, 3, 4]);
    expect(grid.getView().rows.find((r) => r.id === 1)?.name).toBe("Alpha-Patched");
    expect(grid.getView().rows.find((r) => r.id === 2)?.name).toBe("Beta");
    expect(grid.getView().rows.find((r) => r.id === 4)?.name).toBe("Gamma");
  });

  it("same-grid copy/paste round-trips =SUM(A1:A5) while external clipboard & CSV stay guarded and -42.5 stays unquoted", async () => {
    const rows: Row[] = [
      {
        id: 1,
        name: "\n=CMD|'/C calc'!A0",
        group: " \t+1+1",
        formula: "=SUM(A1:A5)",
        amount: -42.5,
      },
      { id: 2, name: "plain", group: "B", formula: "target", amount: 10 },
    ];

    const grid = createDataGrid<Row, number, string>({
      rows,
      columns: [
        { id: "name", getValue: (r) => r.name },
        { id: "group", getValue: (r) => r.group },
        { id: "formula", getValue: (r) => r.formula },
        { id: "amount", getValue: (r) => r.amount },
      ],
      getRowId: (r) => r.id,
      commitCellChanges: (changes) => {
        for (const change of changes) {
          (change.row as Record<string, unknown>)[change.column.id] = change.value;
        }
      },
    });

    const csv = exportDataGridCsv(grid);
    expect(csv).toContain("\"'\n=CMD|'/C calc'!A0\"");
    expect(csv).toContain('"\' \t+1+1"');
    expect(csv).toContain("'=SUM(A1:A5)");
    expect(csv).toContain(",-42.5");

    const host = document.createElement("div");
    const detach = attachGridInteractions(host, grid);

    // Select formula cell in row 1 and copy
    grid.selectCell({ rowId: 1, columnId: "formula" });
    const store = new Map<string, string>();
    const clipboardData = {
      setData: (type: string, value: string) => {
        store.set(type, value);
      },
      getData: (type: string) => store.get(type) ?? "",
    } as unknown as DataTransfer;

    const copyEvent = new Event("copy", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(copyEvent, "clipboardData", { value: clipboardData });
    host.dispatchEvent(copyEvent);

    // External clipboard outputs are guarded
    expect(store.get("text/plain")).toBe("'=SUM(A1:A5)");
    expect(store.get("text/html")).toContain("&#39;=SUM(A1:A5)");

    // Paste back into row 2 of the same grid
    grid.selectCell({ rowId: 2, columnId: "formula" });
    const pasteEvent = new Event("paste", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(pasteEvent, "clipboardData", { value: clipboardData });
    host.dispatchEvent(pasteEvent);

    await new Promise((r) => setTimeout(r, 10));
    expect(getInternal(grid).store.getCellValue({ rowId: 2, columnId: "formula" })).toBe(
      "=SUM(A1:A5)",
    );

    detach();
    grid.dispose();
  });

  it("isolates internal clipboard tokens across multiple grids", () => {
    const g1 = createDataGrid<Row, number, string>({
      rows: [{ id: 1, name: "g1", group: "A", formula: "=1+1", amount: 1 }],
      columns: [{ id: "formula", getValue: (r) => r.formula }],
      getRowId: (r) => r.id,
    });
    const g2 = createDataGrid<Row, number, string>({
      rows: [{ id: 1, name: "g2", group: "B", formula: "=2+2", amount: 2 }],
      columns: [{ id: "formula", getValue: (r) => r.formula }],
      getRowId: (r) => r.id,
    });

    const h1 = document.createElement("div");
    const h2 = document.createElement("div");
    const d1 = attachGridInteractions(h1, g1);
    const d2 = attachGridInteractions(h2, g2);

    g1.selectCell({ rowId: 1, columnId: "formula" });
    g2.selectCell({ rowId: 1, columnId: "formula" });

    const s1 = new Map<string, string>();
    const e1 = new Event("copy", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(e1, "clipboardData", {
      value: {
        setData: (k: string, v: string) => s1.set(k, v),
        getData: (k: string) => s1.get(k) ?? "",
      },
    });
    h1.dispatchEvent(e1);

    const s2 = new Map<string, string>();
    const e2 = new Event("copy", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(e2, "clipboardData", {
      value: {
        setData: (k: string, v: string) => s2.set(k, v),
        getData: (k: string) => s2.get(k) ?? "",
      },
    });
    h2.dispatchEvent(e2);

    const tok1 = s1.get("application/x-zealakit-datagrid");
    const tok2 = s2.get("application/x-zealakit-datagrid");
    expect(tok1).toBeTruthy();
    expect(tok2).toBeTruthy();
    expect(tok1).not.toBe(tok2);

    d1();
    d2();
    g1.dispose();
    g2.dispose();
  });
});
