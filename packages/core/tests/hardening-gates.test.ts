import { describe, expect, it } from "vitest";
const now = (): number =>
  (globalThis as unknown as { performance: { now(): number } }).performance.now();
import {
  CLIPBOARD_MAX_CELLS,
  guardFormulaText,
  parseClipboardHtml,
  serializeClipboardData,
  serializeClipboardHtml,
} from "../src/clipboard/index.js";
import { createCellAddress } from "../src/foundation/index.js";
import { createGridStore } from "../src/grid/index.js";
import { type GridColumn } from "../src/index.js";
import {
  createFilteringModule,
  createGroupingModule,
  createSearchModule,
  createTreeModule,
  flattenSubRows,
  regex,
  type FilterExpression,
  type FilteringApi,
  type GroupRowId,
  type GroupingApi,
  type SearchApi,
} from "../src/row-model/index.js";

type TextRow = { id: number; name: string; group?: string; value?: number };

describe("P0.2 formula guard & P0.5 html entity prototype lookup", () => {
  it("escapes leading newline and tab+plus formulas while keeping finite numeric literals unquoted", () => {
    expect(guardFormulaText("\n=CMD|'/C calc'!A0", "prefix-quote")).toBe("'\n=CMD|'/C calc'!A0");
    expect(guardFormulaText(" \t+1+1", "prefix-quote")).toBe("' \t+1+1");
    expect(guardFormulaText("\uFEFF=1+1", "prefix-quote")).toBe("'\uFEFF=1+1");
    expect(guardFormulaText("\u0000=1+1", "prefix-quote")).toBe("'\u0000=1+1");
    expect(guardFormulaText("\uFEFF=1+1", "strip")).toBe("1+1");
    expect(guardFormulaText("-42.5", "prefix-quote")).toBe("-42.5");
    expect(guardFormulaText("+1e-5", "prefix-quote")).toBe("+1e-5");

    const tsv = serializeClipboardData({
      rows: [
        [
          { kind: "value", value: "\n=CMD|x" },
          { kind: "value", value: " \t+1+1" },
          { kind: "value", value: -42.5 },
          { kind: "value", value: "-42.5" },
        ],
      ],
    });
    expect(tsv).toContain("'\n=CMD|x");
    expect(tsv).toContain("' \t+1+1");
    expect(tsv).toContain("\t-42.5\t-42.5");

    const html = serializeClipboardHtml({
      rows: [
        [
          { kind: "value", value: "\n=CMD|x" },
          { kind: "value", value: "-42.5" },
        ],
      ],
    });
    expect(html).toContain("&#39;<br>=CMD|x");
    expect(html).toContain(">-42.5<");
  });

  it("does not resolve Object.prototype properties as HTML named entities", () => {
    const parsed = parseClipboardHtml(
      "<table><tbody><tr><td>&constructor;&toString;&amp;</td></tr></tbody></table>",
    );
    expect(parsed.status).toBe("ok");
    if (parsed.status === "ok") {
      const cell = parsed.data.rows[0]?.[0];
      expect(cell && "value" in cell ? cell.value : undefined).toBe("&constructor;&toString;&");
    }
  });
});

describe("P0.3 ReDoS & FilterExpression depth gates", () => {
  it("rejects catastrophic backtracking regex (a+)+$ across 10k rows in < 10 ms", () => {
    const evilInput = `${"a".repeat(30)}!`;
    const rows = Array.from({ length: 10_000 }, (_, i) => ({ id: i, name: evilInput }));
    const start = now();
    let matched = 0;
    for (const row of rows) {
      if (regex(row.name, "(a+)+$", row)) {
        matched += 1;
      }
    }
    const elapsed = now() - start;

    expect(matched).toBe(0);
    expect(elapsed).toBeLessThan(10);

    // Nested alternation group ((a|a))+$ and multiple unbounded quantifiers a+a+...b
    expect(regex("aaaaaaaaaaaaaaaaaaaaaaaa!", "((a|a))+$", { id: 1, name: "" })).toBe(false);
    expect(regex("aaaaaaaaaaaaaaaaaaaaaaaa!", "a+a+a+a+a+a+a+a+b", { id: 1, name: "" })).toBe(
      false,
    );
    // Repeated optional quantifiers a?a?...a...
    expect(regex("a".repeat(30), `${"a?".repeat(30)}${"a".repeat(30)}`, { id: 1, name: "" })).toBe(
      false,
    );
  });

  it("ignores Object.prototype keys like toString in BUILTIN_FILTERS / evaluateExpression", () => {
    const store = createGridStore<TextRow, number, string>({
      rows: [{ id: 1, name: "hello" }],
      columns: [{ id: "name", getValue: (r) => r.name, filter: { fn: "expression" } }],
      getRowId: (r) => r.id,
      modules: [createFilteringModule()],
    });
    const filterHandle = store.getModule("filtering")!;

    expect(() => {
      (filterHandle.api as FilteringApi<string>).setColumnFilter("name", {
        columnId: "name",
        fn: "toString" as never,
        value: "hello",
      });
    }).not.toThrow();
    expect(store.getState().rows).toHaveLength(1);
  });

  it("handles depth-5000 FilterExpression without stack overflow", () => {
    let expr: FilterExpression<string> = {
      columnId: "name",
      fn: "equals",
      value: "target",
    };
    for (let i = 0; i < 5000; i += 1) {
      expr = { op: "not", arg: expr };
    }

    const store = createGridStore<TextRow, number, string>({
      rows: [{ id: 1, name: "target" }],
      columns: [{ id: "name", getValue: (r) => r.name, filter: { fn: "expression" } }],
      getRowId: (r) => r.id,
      modules: [createFilteringModule()],
    });
    const filterHandle = store.getModule("filtering")!;

    expect(() => {
      (filterHandle.api as FilteringApi<string>).setColumnFilter("name", expr);
    }).not.toThrow();
    expect(store.getState().rows).toHaveLength(0);
  });
});

describe("P1.5 tree depth-5000 & strict weak ordering gates", () => {
  it("handles depth-5000 tree datasets cleanly without stack overflow", () => {
    type TreeRow = { id: number; name: string; subRows?: TreeRow[] };
    let leaf: TreeRow = { id: 4999, name: "node-4999" };
    for (let i = 4998; i >= 0; i -= 1) {
      leaf = { id: i, name: `node-${i}`, subRows: [leaf] };
    }

    const flattened = flattenSubRows(
      [leaf],
      (r) => r.subRows,
      (r) => r.id,
    );
    expect(flattened.rows).toHaveLength(5000);

    const store = createGridStore<TreeRow, number, string>({
      rows: flattened.rows,
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
      modules: [
        createTreeModule<TreeRow, number, string>({
          getParentId: (r) => flattened.parentIds.get(r.id) ?? null,
          defaultExpanded: "all",
        }),
      ],
    });

    expect(store.getState().rows.length).toBeLessThanOrEqual(5000);
    expect(store.getState().rows.length).toBeGreaterThan(0);
  });
});

describe("P1.1, P1.2, P1.3 scaling & bulk operation gates", () => {
  it("non-ASCII search scales linearly (T(10N)/T(N) < 15)", () => {
    const makeStore = (n: number) => {
      const rows: TextRow[] = Array.from({ length: n }, (_, i) => ({
        id: i,
        name: i % 100 === 0 ? "Café crème brûlée" : `Résume item number ${i} — naïve façade`,
      }));
      return createGridStore<TextRow, number, string>({
        rows,
        columns: [{ id: "name", getValue: (r) => r.name }],
        getRowId: (r) => r.id,
        modules: [createSearchModule()],
      });
    };

    const sSmall = makeStore(2000);
    const sLarge = makeStore(20_000);

    const sSmallHandle = sSmall.getModule("search")!;
    const sLargeHandle = sLarge.getModule("search")!;
    // Warm up JIT before timing
    (sSmallHandle.api as SearchApi<number, string>).setQuery("warmup");
    (sLargeHandle.api as SearchApi<number, string>).setQuery("warmup");

    const t0 = now();
    (sSmallHandle.api as SearchApi<number, string>).setQuery("creme");
    const tSmall = Math.max(0.1, now() - t0);

    const t1 = now();
    (sLargeHandle.api as SearchApi<number, string>).setQuery("creme");
    const tLarge = now() - t1;

    expect((sLargeHandle.getState() as { matchCount: number }).matchCount).toBe(200);
    expect(tLarge / tSmall).toBeLessThan(15);
  });

  it("100k-row fast updateView skips cellAlignment prune & full row scan", () => {
    const rows: TextRow[] = Array.from({ length: 100_000 }, (_, i) => ({
      id: i,
      name: `row-${i}`,
    }));
    const store = createGridStore<TextRow, number, string>({
      rows,
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
      modules: [createFilteringModule()],
    });

    const t0 = now();
    store.patchRows({ upsert: [{ id: 50_000, name: "patched" }] });
    const elapsed = now() - t0;

    expect(elapsed).toBeLessThan(200);
    expect(store.getRow(50_000)?.name).toBe("patched");
  });

  it("grouping expand/collapse reuses cached tree and prunes stale internRoots", () => {
    const rows: TextRow[] = Array.from({ length: 10_000 }, (_, i) => ({
      id: i,
      name: `item-${i}`,
      group: `G-${i % 50}`,
      value: 1,
    }));
    const columns: GridColumn<TextRow, string>[] = [
      { id: "group", getValue: (r) => r.group },
      { id: "name", getValue: (r) => r.name },
      { id: "value", getValue: (r) => r.value, aggregate: "sum" },
    ];
    const store = createGridStore<TextRow, number, string>({
      rows,
      columns,
      getRowId: (r) => r.id,
      modules: [createGroupingModule({ initial: ["group"], defaultExpanded: "all" })],
    });
    const groupApi = store.getModule("grouping")!.api as GroupingApi<number, string>;

    const t0 = now();
    groupApi.collapseAll();
    groupApi.expandAll();
    const toggleElapsed = now() - t0;

    expect(toggleElapsed).toBeLessThan(250);
    expect(store.getState().rows.length).toBeGreaterThan(50);

    // Replace with disjoint groups to verify stale keys don't break or bloat
    store.updateView({
      rows: [{ id: 1, name: "x", group: "NEW-G" }],
    });
    groupApi.expandAll();
    expect(store.getState().rows.length).toBe(2);
  });

  it("supports multi-level grouping when defaultExpanded is false", () => {
    type MultiRow = { id: number; region: string; city: string };
    const store = createGridStore<MultiRow, number, string>({
      rows: [
        { id: 1, region: "US", city: "NYC" },
        { id: 2, region: "US", city: "LA" },
        { id: 3, region: "EU", city: "Paris" },
      ],
      columns: [
        { id: "region", getValue: (r) => r.region },
        { id: "city", getValue: (r) => r.city },
      ],
      getRowId: (r) => r.id,
      modules: [createGroupingModule({ initial: ["region", "city"], defaultExpanded: false })],
    });
    const groupApi = store.getModule("grouping")!.api as GroupingApi<number, string>;

    // Initially collapsed: only top-level regions (US, EU)
    expect(store.getState().rows).toHaveLength(2);
    const usGroupId = store.getNavigationOrder().rowIds[0] as unknown as GroupRowId;
    groupApi.setGroupExpanded(usGroupId, true);
    // Expanded US reveals NYC and LA sub-groups
    expect(store.getState().rows).toHaveLength(4);
    const nycGroupId = store.getNavigationOrder().rowIds[1] as unknown as GroupRowId;
    groupApi.setGroupExpanded(nycGroupId, true);
    // Expanded NYC reveals data row 1
    expect(store.getState().rows).toHaveLength(5);
  });

  it("clearSelectedCells and commitEditToRange respect CLIPBOARD_MAX_CELLS", async () => {
    const rowCount = 1001;
    const colCount = 101; // 101,101 > 100,000
    const rows = Array.from({ length: rowCount }, (_, i) => ({ id: i }));
    const columns: GridColumn<{ id: number }, string>[] = Array.from(
      { length: colCount },
      (_, c) => ({
        id: `c${c}`,
        getValue: () => "v",
      }),
    );
    const store = createGridStore<{ id: number }, number, string>({
      rows,
      columns,
      getRowId: (r) => r.id,
      commitCellChanges: () => {},
      validateCellChange: () => ({ valid: false, error: "bad" }),
    });

    store.setRange(createCellAddress(0, "c0"), createCellAddress(rowCount - 1, `c${colCount - 1}`));
    const clearResult = await store.clearSelectedCells();
    expect(clearResult.status).toBe("too-large");
    if (clearResult.status === "too-large") {
      expect(clearResult.cells).toBeGreaterThan(CLIPBOARD_MAX_CELLS);
    }

    const begun = store.beginEdit(createCellAddress(0, "c0"));
    expect(begun.status).toBe("started");
    if (begun.status === "started") {
      const rangeEditResult = await store.commitEditToRange(begun.session.id);
      expect(rangeEditResult.status).toBe("too-large");
      expect(store.getState().editing).not.toBeNull();
    }
  });

  it("commitEditToRange preserves active edit session when validation fails", async () => {
    const store = createGridStore<TextRow, number, string>({
      rows: [
        { id: 1, name: "a" },
        { id: 2, name: "b" },
      ],
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
      commitCellChanges: () => {},
      validateCellChange: () => ({ valid: false, error: "invalid" }),
    });

    store.setRange(createCellAddress(1, "name"), createCellAddress(2, "name"));
    const begun = store.beginEdit(createCellAddress(1, "name"));
    expect(begun.status).toBe("started");
    if (begun.status === "started") {
      store.updateDraft(begun.session.id, "bad-value");
      const res = await store.commitEditToRange(begun.session.id);
      expect(res.status).toBe("validation-failed");
      expect(store.getState().editing?.draftValue).toBe("bad-value");
    }
  });
});
