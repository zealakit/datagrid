import { describe, expect, it } from "vitest";
import {
  CORE_PACKAGE_NAME,
  createCellAddress,
  createGridStore,
  formatAdapterIdentity,
  handleKeyboardInput,
} from "../src/index.js";

describe("core foundation", () => {
  it("identifies itself as the private core package", () => {
    expect(CORE_PACKAGE_NAME).toBe("@zealakit/datagrid-core");
  });

  it("formats an adapter identity", () => {
    expect(formatAdapterIdentity("@zealakit/datagrid-react")).toBe(
      "@zealakit/datagrid-react (core: @zealakit/datagrid-core)",
    );
  });

  it("exports the identity and store foundation", () => {
    const store = createGridStore({
      rows: [{ id: "row-1" }],
      columns: [{ id: "name", getValue: (row) => row.id }],
      getRowId: (row) => row.id,
    });
    const cell = createCellAddress("row-1", "name");

    store.setActiveCell(cell);

    expect(store.getState().activeCell).toEqual(cell);
  });

  it("exports the keyboard interaction surface", async () => {
    const store = createGridStore({
      rows: [{ id: "row-1", name: "Ada" }],
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
    });
    const cell = createCellAddress("row-1", "name");

    store.selectCell(cell);

    const result = await handleKeyboardInput(store, {
      key: "F2",
      shiftKey: false,
      ctrlKey: false,
      altKey: false,
      metaKey: false,
      isPrintable: false,
      isComposing: false,
      editorClaimsKey: false,
    });

    expect(result.status).toBe("edit-started");
    expect(store.getState().editing?.cell).toEqual(cell);
  });

  it("exports the headless editing surface", async () => {
    const store = createGridStore({
      rows: [{ id: "row-1", name: "Ada" }],
      columns: [{ id: "name", getValue: (row) => row.name }],
      getRowId: (row) => row.id,
    });
    const cell = createCellAddress("row-1", "name");
    const started = store.beginEdit(cell);

    expect(started.status).toBe("started");
    if (started.status !== "started") {
      throw new Error("Expected editing to start");
    }

    store.updateDraft(started.session.id, "Ada Lovelace");

    const result = await store.commitEdit(started.session.id);

    expect(result.status).toBe("committed");
    if (result.status !== "committed") {
      throw new Error("Expected commit to succeed");
    }

    expect(result.change).toMatchObject({
      type: "edit-committed",
      cell,
      previousValue: "Ada",
      value: "Ada Lovelace",
    });
  });
});
