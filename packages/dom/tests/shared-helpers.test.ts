import { describe, expect, it } from "vitest";
import { createDataGrid } from "../src/grid/create-data-grid.js";
import { formatDefaultAnnouncement } from "../src/shared/announcements.js";
import {
  downloadText,
  exportDataGridCsv,
  getDataGridExportMatrix,
  importDataGridCsv,
} from "../src/shared/export-csv.js";
import { getDataGridLayoutState, setDataGridLayoutState } from "../src/shared/layout-state.js";
import {
  dataGridMessagesEn,
  dataGridMessagesVi,
  dataGridMessagesZhCN,
  resolveDataGridMessages,
} from "../src/shared/messages.js";
import { isDataGridError, isDataGridNoop, isDataGridSuccess } from "../src/shared/results.js";
import {
  between,
  compareBy,
  compareDate,
  compareNumber,
  compareText,
  equals,
  flattenSubRows,
  inSet,
  includesText,
} from "../src/shared/row-model-functions.js";

type TreeNode = {
  readonly id: number;
  readonly children?: readonly TreeNode[];
};

describe("dom/shared helpers", () => {
  it("classifies result objects", () => {
    expect(isDataGridSuccess({ status: "committed" })).toBe(true);
    expect(isDataGridNoop({ status: "unchanged" })).toBe(true);
    const err = Object.assign(new Error("boom"), { code: "DG1001" });
    expect(isDataGridError(err)).toBe(true);
    expect(isDataGridError(new Error("plain"))).toBe(false);
    expect(isDataGridError("nope")).toBe(false);
    expect(isDataGridSuccess({ status: "failed" })).toBe(false);
    expect(isDataGridNoop({ status: "committed" })).toBe(false);
  });

  it("resolves built-in message locales", () => {
    expect(resolveDataGridMessages(dataGridMessagesEn).noRows).toBeTruthy();
    expect(resolveDataGridMessages(dataGridMessagesVi).noRows).toBeTruthy();
    expect(resolveDataGridMessages(dataGridMessagesZhCN).noRows).toBeTruthy();
    expect(resolveDataGridMessages({ noRows: "Empty" }).noRows).toBe("Empty");
    expect(resolveDataGridMessages().noRows).toBeTruthy();
  });

  it("formats default announcements", () => {
    expect(
      formatDefaultAnnouncement({
        type: "active-cell",
        cell: { rowId: "1", columnId: "name" },
        previousCell: null,
      }),
    ).toContain("1");
    expect(formatDefaultAnnouncement({ type: "range", range: null, previousRange: null })).toBe(
      "Range cleared",
    );
    expect(
      formatDefaultAnnouncement({
        type: "range",
        range: {
          rowStart: 1,
          rowEnd: 2,
          columnStart: 0,
          columnEnd: 1,
        } as never,
        previousRange: null,
      }),
    ).toContain("Range row");
    expect(
      formatDefaultAnnouncement({ type: "edit-start", cell: { rowId: "1", columnId: "name" } }),
    ).toContain("Editing");
    expect(
      formatDefaultAnnouncement({
        type: "edit-end",
        cell: { rowId: "1", columnId: "name" },
      }),
    ).toBe("Editing finished");
    expect(
      formatDefaultAnnouncement({
        type: "edit-validation-failed",
        cell: { rowId: "1", columnId: "name" },
        error: "Required",
      }),
    ).toContain("Required");
    expect(
      formatDefaultAnnouncement({
        type: "clipboard",
        operation: "copy",
        status: "success",
        rows: 1,
        columns: 1,
      }),
    ).toBe("Copied 1 row by 1 column");
    expect(
      formatDefaultAnnouncement({
        type: "clipboard",
        operation: "cut",
        status: "success",
        rows: 2,
        columns: 3,
      }),
    ).toBe("Cut 2 rows by 3 columns");
    expect(
      formatDefaultAnnouncement({
        type: "clipboard",
        operation: "paste",
        status: "success",
      }),
    ).toBe("Pasted");
    expect(
      formatDefaultAnnouncement({
        type: "clipboard",
        operation: "paste",
        status: "failure",
      }),
    ).toContain("Paste failed");
  });

  it("runs row-model comparators, filters, and sub-row flatteners", () => {
    expect(compareText("a", "b")).toBeLessThan(0);
    expect(compareText(null, "b")).toBeGreaterThan(0);
    expect(compareText("a", null)).toBeLessThan(0);
    expect(compareText(null, null)).toBe(0);
    expect(compareNumber(1, 2)).toBeLessThan(0);
    expect(compareNumber(null, 1)).toBeLessThan(0);
    expect(compareNumber(1, null)).toBeGreaterThan(0);
    expect(compareDate(new Date(100), new Date(200))).toBeLessThan(0);
    expect(compareDate(null, new Date(200))).toBeLessThan(0);
    expect(compareBy((r: { v: number }) => r.v, compareNumber)({ v: 1 }, { v: 2 })).toBeLessThan(0);
    expect(equals("x", "x")).toBe(true);
    expect(equals("x", "y")).toBe(false);
    expect(includesText("hello", "ell")).toBe(true);
    expect(includesText("hello", "")).toBe(true);
    expect(between(5, [1, 10])).toBe(true);
    expect(between(20, [1, 10])).toBe(false);
    expect(inSet("a", new Set(["a", "b"]))).toBe(true);
    expect(inSet("c", new Set(["a", "b"]))).toBe(false);
    expect(
      flattenSubRows<TreeNode, number>(
        [
          { id: 1, children: [{ id: 2 }] },
          { id: 3, children: [] },
        ],
        (r) => r.children,
        (r) => r.id,
      ).rows.length,
    ).toBe(3);
  });

  it("exports/imports CSV and round-trips layout state", async () => {
    const data = [
      { id: 1, name: "=Ada", score: 10 },
      { id: 2, name: "Grace", score: 20 },
    ];
    const grid = createDataGrid({
      rows: data,
      getRowId: (r) => r.id,
      columns: [
        { id: "name", getValue: (r) => r.name },
        { id: "score", getValue: (r) => r.score },
      ],
      commitEdit: ({ row, column, value }) => {
        if (column.id === "name") row.name = String(value);
      },
    });

    const matrixAll = getDataGridExportMatrix(grid, { scope: "all" });
    expect(matrixAll.headers).toEqual(["name", "score"]);
    expect(matrixAll.rows.length).toBe(2);

    const matrixVisible = getDataGridExportMatrix(grid, {
      scope: "visible",
      columns: ["name"],
    });
    expect(matrixVisible.headers).toEqual(["name"]);
    expect(matrixVisible.rows[0]?.length).toBe(1);

    const csv = exportDataGridCsv(grid, { scope: "all" });
    expect(csv).toContain("Grace");

    grid.selectCell({ rowId: 1, columnId: "name" });
    const matrixSel = getDataGridExportMatrix(grid, { scope: "selection" });
    expect(matrixSel.rows.length).toBe(1);

    const pasted = await importDataGridCsv(grid, "Linus");
    expect(pasted).toBeDefined();

    grid.setColumnWidth("name", 240);
    const layout = getDataGridLayoutState(grid);
    expect(layout.version).toBe(1);
    const unchanged = setDataGridLayoutState(grid, layout);
    expect(unchanged.status).toBe("unchanged");
    grid.resetColumnWidth("name");
    const applied = setDataGridLayoutState(grid, layout);
    expect(applied.status).toBe("applied");

    const invalid = setDataGridLayoutState(grid, "not-valid-layout");
    expect(invalid.issues.length).toBeGreaterThan(0);

    grid.dispose();
  });

  it("round-trips layout state with columns, sorting, filtering, grouping, tree, pagination", () => {
    const data = [
      { id: 1, name: "Ada", group: "Eng" },
      { id: 2, name: "Grace", group: "Ops" },
    ];
    let columnView = {
      order: ["name", "group"] as readonly unknown[],
      hidden: new Set<unknown>(),
      pinned: { left: [] as readonly unknown[], right: [] as readonly unknown[] },
    };
    let sorting: readonly { columnId: unknown; direction: "asc" | "desc" }[] = [
      { columnId: "name", direction: "asc" },
    ];
    let filters: { columns: readonly { columnId: unknown; value: unknown }[]; global?: unknown } = {
      columns: [{ columnId: "group", value: "Eng" }],
      global: "Ada",
    };
    let grouping: readonly unknown[] = ["group"];
    let expanded = "all" as "all" | readonly unknown[];
    let pageSize = 10;

    const grid = createDataGrid({
      rows: data,
      getRowId: (r) => r.id,
      columns: [
        { id: "name", getValue: (r) => r.name },
        { id: "group", getValue: (r) => r.group },
      ],
      modules: [
        {
          name: "columns",
          init: () => ({
            api: {
              getColumnView: () => columnView,
              setColumnView: (v: typeof columnView) => {
                columnView = v;
              },
            },
          }),
        },
        {
          name: "sorting",
          init: () => ({
            api: {
              getSorting: () => sorting,
              setSorting: (v: typeof sorting) => {
                sorting = v;
              },
            },
          }),
        },
        {
          name: "filtering",
          init: () => ({
            api: {
              getFilters: () => filters,
              setFilters: (v: typeof filters) => {
                filters = v;
              },
            },
          }),
        },
        {
          name: "grouping",
          init: () => ({
            api: {
              getGrouping: () => grouping,
              setGrouping: (v: typeof grouping) => {
                grouping = v;
              },
              getRowKind: () => "data",
            },
          }),
        },
        {
          name: "tree",
          init: () => ({
            api: {
              getTreeState: () => ({ expanded }),
              expandAll: () => {
                expanded = "all";
              },
              collapseAll: () => {
                expanded = [];
              },
              setExpanded: () => {},
            },
          }),
        },
        {
          name: "pagination",
          init: () => ({
            api: {
              getPaginationState: () => ({ pageSize }),
              setPageSize: (n: number) => {
                pageSize = n;
              },
            },
          }),
        },
      ],
    });
    const snap = getDataGridLayoutState(grid);
    expect(snap.version).toBe(1);
    expect(setDataGridLayoutState(grid, snap).status).toBe("unchanged");
    const nextSnap = {
      ...snap,
      columns: {
        order: ["group", "name"],
        hidden: ["group"],
        pinned: { left: ["name"], right: [] },
      },
      widths: { name: 220 },
      sorting: [{ columnId: "group", direction: "desc" as const }],
      filters: { columns: [{ columnId: "name", value: "Ada" }], global: "" },
      grouping: [],
      expanded: ["1"],
      pagination: { pageSize: 25 },
    };
    expect(setDataGridLayoutState(grid, nextSnap).status).toBe("applied");
    grid.dispose();

    const bare = createDataGrid({
      rows: [{ id: 1, name: "Ada" }],
      getRowId: (r) => r.id,
      columns: [{ id: "name", getValue: (r) => r.name }],
    });
    const bareRes = setDataGridLayoutState(bare, nextSnap);
    expect("dropped" in bareRes ? bareRes.dropped.length : 0).toBeGreaterThan(0);
    bare.dispose();

    downloadText("test.csv", "a,b", "text/csv");
  });
});
