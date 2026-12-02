// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { DataGridCellAddress } from "../src/types/index.js";
import { createTestGrid } from "./support/render.js";

const cellA: DataGridCellAddress<number, string> = { rowId: 1, columnId: "name" };
const cellD: DataGridCellAddress<number, string> = { rowId: 2, columnId: "role" };

async function commitValue(
  grid: ReturnType<typeof createTestGrid>["grid"],
  cell: DataGridCellAddress<number, string>,
  value: string,
): Promise<void> {
  grid.selectCell(cell);
  grid.beginEdit(cell);
  const session = grid.getState().editing;

  if (!session) {
    throw new Error("expected an editing session");
  }

  grid.updateDraft(session.id, value);
  await grid.commitEdit(session.id);
}

describe("DataGrid command API", () => {
  it("copies the current selection as TSV with dimensions", () => {
    const { grid } = createTestGrid();

    expect(grid.copySelection()).toEqual({ status: "no-selection" });

    grid.selectCell(cellA);
    expect(grid.copySelection()).toEqual({
      status: "copied",
      text: "Ada",
      rows: 1,
      columns: 1,
    });

    grid.setRange(cellA, cellD);
    expect(grid.copySelection()).toEqual({
      status: "copied",
      text: "Ada\tEngineer\nGrace\tAdmiral",
      rows: 2,
      columns: 2,
    });
  });

  it("cuts the selection, clears it in one batch, and records one history operation", async () => {
    const { grid, rows } = createTestGrid();
    grid.setRange(cellA, cellD);

    const result = await grid.cutSelection();

    expect(result).toMatchObject({
      status: "cut",
      text: "Ada\tEngineer\nGrace\tAdmiral",
      rows: 2,
      columns: 2,
      changes: 4,
    });
    expect(rows[0]).toMatchObject({ name: null, role: null });
    expect(rows[1]).toMatchObject({ name: null, role: null });

    const undone = await grid.undo();

    expect(undone.status).toBe("undone");
    if (undone.status === "undone") {
      expect(undone.operation.type).toBe("cut");
      expect(undone.operation.changes).toHaveLength(4);
    }

    expect(rows[0]).toMatchObject({ name: "Ada", role: "Engineer" });
  });

  it("does not report a failed cut as success", async () => {
    const { grid, rows } = createTestGrid({
      commitCellChanges: () => {
        throw new Error("reject");
      },
    });
    grid.selectCell(cellA);

    const result = await grid.cutSelection();

    expect(result.status).toBe("failed");
    if (result.status === "failed") {
      expect(result.reason).toBe("commit-failed");
      expect(result.text).toBe("Ada");
      expect(result.rows).toBe(1);
      expect((result.error as Error).message).toBe("reject");
    }
    expect(rows[0]?.name).toBe("Ada");
  });

  it("pastes TSV text at the active cell and reports dimensions", async () => {
    const { grid, rows } = createTestGrid();
    grid.selectCell(cellA);

    const result = await grid.pasteText("X\tY\nZ\tW");

    expect(result).toEqual({ status: "pasted", rows: 2, columns: 2, changes: 4 });
    expect(rows[0]).toMatchObject({ name: "X", role: "Y" });
    expect(rows[1]).toMatchObject({ name: "Z", role: "W" });
  });

  it("accepts an explicit paste target and rejects invalid input or missing target", async () => {
    const { grid, rows } = createTestGrid();

    await expect(grid.pasteText("X")).resolves.toEqual({
      status: "failed",
      reason: "no-target",
    });

    await expect(grid.pasteText("x".repeat(5_000_001))).resolves.toEqual({
      status: "failed",
      reason: "too-large",
    });

    await expect(grid.pasteText("")).resolves.toEqual({
      status: "failed",
      reason: "no-data",
    });

    await expect(grid.pasteText("X", cellD)).resolves.toEqual({
      status: "pasted",
      rows: 1,
      columns: 1,
      changes: 1,
    });
    expect(rows[1]).toMatchObject({ name: "Grace", role: "X" });
  });

  it("surfaces paste validation errors with cell identity", async () => {
    const { grid } = createTestGrid({
      validateCellChange: (change) =>
        change.value === "bad" ? { valid: false, error: "not allowed" } : { valid: true },
    });
    grid.selectCell(cellA);

    const result = await grid.pasteText("bad");

    expect(result.status).toBe("failed");
    if (result.status === "failed") {
      expect(result.reason).toBe("validation-failed");
      expect(result.errors).toEqual([{ cell: cellA, error: "not allowed" }]);
    }
  });

  it("clears selected cells and records an undoable clear operation", async () => {
    const { grid, rows } = createTestGrid();
    grid.setRange(cellA, cellD);

    await expect(grid.clearSelectedCells()).resolves.toEqual({
      status: "cleared",
      cells: 4,
    });
    expect(rows[0]).toMatchObject({ name: null, role: null });

    const undone = await grid.undo();

    expect(undone.status).toBe("undone");
    if (undone.status === "undone") {
      expect(undone.operation.type).toBe("clear");
    }
    expect(rows[0]).toMatchObject({ name: "Ada", role: "Engineer" });
  });

  it("reports clear failures instead of pretending success", async () => {
    const { grid } = createTestGrid();

    await expect(grid.clearSelectedCells()).resolves.toEqual({
      status: "failed",
      reason: "no-selection",
    });

    grid.selectCell(cellA);
    grid.beginEdit(cellA);

    await expect(grid.clearSelectedCells()).resolves.toEqual({
      status: "failed",
      reason: "editing-active",
    });
  });

  it("propagates undo/redo results and conflicts", async () => {
    const { grid, rows } = createTestGrid();

    await commitValue(grid, cellA, "Updated");

    const undone = await grid.undo();

    expect(undone.status).toBe("undone");
    if (undone.status === "undone") {
      expect(undone.operation.type).toBe("edit");
    }
    expect(rows[0]?.name).toBe("Ada");

    const redone = await grid.redo();

    expect(redone.status).toBe("redone");
    expect(rows[0]?.name).toBe("Updated");

    (rows[0] as unknown as { name: string }).name = "External";

    const conflict = await grid.undo();

    expect(conflict.status).toBe("conflict");
    if (conflict.status === "conflict") {
      expect(conflict.conflicts[0]?.cell).toEqual(cellA);
      expect(conflict.conflicts[0]?.actualValue).toBe("External");
    }
  });

  it("reports empty and disabled history without touching data", async () => {
    const empty = createTestGrid();

    await expect(empty.grid.undo()).resolves.toEqual({ status: "empty" });

    const disabled = createTestGrid({ history: { enabled: false } });

    await expect(disabled.grid.undo()).resolves.toEqual({ status: "disabled" });
  });
});
