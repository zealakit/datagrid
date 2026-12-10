import { describe, expect, it, vi } from "vitest";
import { parseClipboardHtml, serializeClipboardHtml } from "../src/clipboard/index.js";
import { createGridStore } from "../src/grid/index.js";
import { createCellAddress } from "../src/foundation/index.js";

describe("cell-alignment & clipboard HTML parity", () => {
  it("stores per-cell alignments, notifies only affected cells, and prunes on updateView", () => {
    const rows = [
      { id: "r1", name: "Ada", score: 10 },
      { id: "r2", name: "Grace", score: 20 },
    ];
    const store = createGridStore({
      rows,
      columns: [
        { id: "name", getValue: (r) => r.name, align: "left" },
        { id: "score", getValue: (r) => r.score, align: "right", verticalAlign: "middle" },
      ],
      getRowId: (r) => r.id,
    });

    const cellR1Name = createCellAddress("r1", "name");
    const cellR2Name = createCellAddress("r2", "name");
    const listenerR1 = vi.fn();
    const listenerR2 = vi.fn();
    store.subscribeCell(cellR1Name, listenerR1);
    store.subscribeCell(cellR2Name, listenerR2);

    const v0 = store.getState().dataVersion;
    store.setCellAlignment(cellR1Name, { align: "center", verticalAlign: "bottom" });

    expect(store.getCellAlignment(cellR1Name)).toEqual({
      align: "center",
      verticalAlign: "bottom",
    });
    expect(store.getState().dataVersion).toBe(v0);
    expect(listenerR1).toHaveBeenCalledTimes(1);
    expect(listenerR2).toHaveBeenCalledTimes(0);

    // Rejects invalid CSS tokens cleanly
    store.setCellAlignment(cellR2Name, {
      align: "center; background:url(javascript:alert(1))" as never,
      verticalAlign: "expression(1)" as never,
    });
    expect(store.getCellAlignment(cellR2Name)).toBeUndefined();

    // Prunes deleted row on updateView
    store.updateView({ rows: [rows[1]!] });
    expect(store.getCellAlignment(cellR1Name)).toBeUndefined();

    store.dispose();
  });

  it("round-trips per-cell alignment through HTML clipboard serialize/parse/paste while stripping unsafe styles", async () => {
    const rows = [
      { id: "r1", a: "Hello", b: 42 },
      { id: "r2", a: "Target", b: 0 },
    ];
    const store = createGridStore({
      rows,
      columns: [
        { id: "a", getValue: (r) => r.a },
        { id: "b", getValue: (r) => r.b, align: "right" },
      ],
      getRowId: (r) => r.id,
      commitCellChanges: (changes) => {
        for (const ch of changes) {
          const row = rows.find((r) => r.id === ch.cell.rowId);
          if (row && (ch.cell.columnId === "a" || ch.cell.columnId === "b")) {
            (row as Record<string, unknown>)[ch.cell.columnId] = ch.value;
          }
        }
      },
    });

    store.setCellAlignment(
      { rowId: "r1", columnId: "a" },
      { align: "center", verticalAlign: "top" },
    );
    store.setRange({ rowId: "r1", columnId: "a" }, { rowId: "r1", columnId: "b" });

    const copied = store.copySelection();
    expect(copied.status).toBe("copied");
    if (copied.status !== "copied") throw new Error("expected copied");

    const html = serializeClipboardHtml(copied.data);
    expect(html).toContain('data-align="center"');
    expect(html).toContain("text-align:center");
    expect(html).toContain("vertical-align:top");

    const maliciousHtml = html.replace(
      'style="text-align:center;vertical-align:top"',
      'style="text-align:center;background:url(https://evil.test)"',
    );
    const parsed = parseClipboardHtml(maliciousHtml);
    expect(parsed.status).toBe("ok");
    if (parsed.status !== "ok") throw new Error("expected ok");

    expect(parsed.data.rows[0]?.[0]).toMatchObject({
      kind: "value",
      value: "Hello",
      align: "center",
      verticalAlign: "top",
    });

    const planRes = store.planPaste(parsed.data, { rowId: "r2", columnId: "a" });
    expect(planRes.status).toBe("ready");
    if (planRes.status !== "ready") throw new Error("expected ready");

    const applied = await store.applyPaste(planRes.plan);
    expect(applied.status).toBe("pasted");
    expect(store.getCellAlignment({ rowId: "r2", columnId: "a" })).toEqual({
      align: "center",
      verticalAlign: "top",
    });

    store.dispose();
  });

  it("notifies observed cells when column align/verticalAlign changes in updateView", () => {
    const rows = [{ id: "r1", name: "Ada", score: 10 }];
    const getName = (r: (typeof rows)[number]) => r.name;
    const getScore = (r: (typeof rows)[number]) => r.score;
    const store = createGridStore({
      rows,
      columns: [
        { id: "name", getValue: getName, align: "left" },
        { id: "score", getValue: getScore, align: "right" },
      ],
      getRowId: (r) => r.id,
    });

    const nameListener = vi.fn();
    const scoreListener = vi.fn();
    store.subscribeCell({ rowId: "r1", columnId: "name" }, nameListener);
    store.subscribeCell({ rowId: "r1", columnId: "score" }, scoreListener);

    store.updateView({
      columns: [
        { id: "name", getValue: getName, align: "center", verticalAlign: "bottom" },
        { id: "score", getValue: getScore, align: "right" },
      ],
    });

    expect(nameListener).toHaveBeenCalledTimes(1);
    expect(scoreListener).toHaveBeenCalledTimes(0);
    expect(store.getColumn("name")?.align).toBe("center");
    expect(store.getColumn("name")?.verticalAlign).toBe("bottom");

    store.dispose();
  });

  it("blocks applyPaste from mutating alignments on non-editable cells", async () => {
    const rows = [{ id: "r1", name: "Ada" }];
    let editable = true;
    const store = createGridStore({
      rows,
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
      isCellEditable: () => editable,
      commitCellChanges: () => {},
    });

    const parsed = parseClipboardHtml(
      '<table><tr><td style="text-align:right">Ada</td></tr></table>',
    );
    expect(parsed.status).toBe("ok");
    if (parsed.status !== "ok") throw new Error("expected ok");

    // Value matches existing ("Ada") so plan.changes is empty, but plan.alignments has r1/name.
    const planRes = store.planPaste(parsed.data, { rowId: "r1", columnId: "name" });
    expect(planRes.status).toBe("ready");
    if (planRes.status !== "ready") throw new Error("expected ready");
    expect(planRes.plan.changes).toHaveLength(0);
    expect(planRes.plan.alignments).toHaveLength(1);

    // Revoke editability before applyPaste
    editable = false;
    const result = await store.applyPaste(planRes.plan);
    expect(result.status).toBe("not-editable");
    expect(store.getCellAlignment({ rowId: "r1", columnId: "name" })).toBeUndefined();

    store.dispose();
  });

  it("guards cellAlignment mutators with ensureActive and clears alignments on dispose", () => {
    const store = createGridStore({
      rows: [{ id: "r1", name: "Ada" }],
      columns: [{ id: "name", getValue: (r) => r.name }],
      getRowId: (r) => r.id,
    });

    const cell = createCellAddress("r1", "name");
    store.setCellAlignment(cell, { align: "center" });
    expect(store.getCellAlignment(cell)).toEqual({ align: "center" });

    store.dispose();

    expect(store.getCellAlignment(cell)).toBeUndefined();
    expect(() => store.setCellAlignment(cell, { align: "left" })).toThrow(/disposed/i);
    expect(() => store.setCellsAlignment([{ cell, alignment: { align: "left" } }])).toThrow(
      /disposed/i,
    );
    expect(() => store.clearCellAlignment(cell)).toThrow(/disposed/i);
    expect(() => store.clearAllCellAlignments()).toThrow(/disposed/i);
  });
});
