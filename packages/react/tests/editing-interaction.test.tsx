// @vitest-environment jsdom
import { StrictMode, useState } from "react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DataGrid } from "../src/index.js";
import type {
  DataGrid as DataGridInstance,
  DataGridCellChange,
  DataGridColumns,
  DataGridEditingBehavior,
} from "../src/index.js";

type Person = { id: number; name: string; role: string };

const initialRows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns = [
  {
    id: "name",
    header: "Name",
    accessorKey: "name",
    type: "text",
    editable: true,
    validate: ({ value }) => (String(value ?? "").trim() ? true : "Name is required"),
  },
  { id: "role", header: "Role", accessorKey: "role", type: "text", editable: true },
] satisfies DataGridColumns<Person>;

function cell(container: HTMLElement, rowId: number, columnId: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(
    `[data-row-id="${rowId}"][data-column-id="${columnId}"]`,
  );

  if (!element) {
    throw new Error(`Missing cell ${rowId}/${columnId}.`);
  }

  return element;
}

function renderGrid(
  behavior: DataGridEditingBehavior | undefined,
  label = "Editing grid",
): {
  readonly container: HTMLElement;
  readonly gridRef: { current: DataGridInstance<Person, number, string> | null };
  readonly onCommit: ReturnType<typeof vi.fn>;
  readonly unmount: () => void;
} {
  const gridRef: { current: DataGridInstance<Person, number, string> | null } = {
    current: null,
  };
  const onCommit = vi.fn<(change: DataGridCellChange<Person, number, string>) => void>();

  function Harness(): ReactElement {
    const [rows, setRows] = useState<readonly Person[]>(initialRows);

    return (
      <DataGrid<Person, number>
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        {...(behavior ? { editingBehavior: behavior } : {})}
        onCellChange={(change) => {
          onCommit(change);
          setRows((current) =>
            current.map((row) =>
              row.id === change.cell.rowId ? { ...row, [change.cell.columnId]: change.value } : row,
            ),
          );
        }}
        onGridReady={(grid) => {
          gridRef.current = grid;
        }}
        aria-label={label}
      />
    );
  }

  const view = render(<Harness />);

  return { container: view.container, gridRef, onCommit, unmount: view.unmount };
}

function openNameEditor(container: HTMLElement): HTMLInputElement {
  fireEvent.doubleClick(cell(container, 1, "name"));
  return screen.getByRole("textbox", { name: /Edit Name/i }) as HTMLInputElement;
}

afterEach(cleanup);

describe("Prebuilt editing interaction", () => {
  it("starts editing on double-click when configured", async () => {
    const { container } = renderGrid({ startOnDoubleClick: true });
    const input = openNameEditor(container);

    expect(input).toBeTruthy();
    expect(input.value).toBe("Ada");
  });

  it("does not start editing on double-click by default", () => {
    const { container } = renderGrid(undefined);

    fireEvent.doubleClick(cell(container, 1, "name"));

    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("commits and selects another cell when cellClick is commit", async () => {
    const { container, gridRef, onCommit } = renderGrid({
      startOnDoubleClick: true,
      dismiss: { cellClick: "commit" },
    });
    const input = openNameEditor(container);

    fireEvent.change(input, { target: { value: "Ada Lovelace" } });
    fireEvent.pointerDown(cell(container, 2, "role"));

    await waitFor(() => {
      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(gridRef.current?.getState().activeCell).toEqual({ rowId: 2, columnId: "role" });
    });
    expect(gridRef.current?.getState().editing).toBeNull();
    expect(document.activeElement).toBe(cell(container, 2, "role"));
  });

  it("commits on an outside click without changing selection", async () => {
    const { container, gridRef, onCommit } = renderGrid({
      startOnDoubleClick: true,
      dismiss: { outsideClick: "commit" },
    });
    const input = openNameEditor(container);

    fireEvent.change(input, { target: { value: "Ada Lovelace" } });
    fireEvent.pointerDown(document.body);

    await waitFor(() => expect(onCommit).toHaveBeenCalledTimes(1));
    expect(gridRef.current?.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
    expect(gridRef.current?.getState().editing).toBeNull();
  });

  it("commits when clicking a page-level form control outside the editor", async () => {
    const { container, gridRef, onCommit } = renderGrid({
      startOnDoubleClick: true,
      dismiss: { outsideClick: "commit" },
    });
    const input = openNameEditor(container);

    fireEvent.change(input, { target: { value: "Ada Lovelace" } });

    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = "Search";
    document.body.append(search);
    fireEvent.pointerDown(search);

    await waitFor(() => expect(onCommit).toHaveBeenCalledTimes(1));
    expect(gridRef.current?.getState().editing).toBeNull();
    search.remove();
  });

  it("keeps the session and selection when a cell click commit is rejected", async () => {
    const { container, gridRef, onCommit } = renderGrid({
      startOnDoubleClick: true,
      dismiss: { cellClick: "commit" },
    });
    const input = openNameEditor(container);

    fireEvent.change(input, { target: { value: "" } });
    fireEvent.pointerDown(cell(container, 2, "role"));

    await screen.findByRole("alert");

    expect(onCommit).not.toHaveBeenCalled();
    expect(gridRef.current?.getState().activeCell).toEqual({ rowId: 1, columnId: "name" });
    expect(gridRef.current?.getState().editing?.draftValue).toBe("");
    expect(screen.getByRole("textbox")).toBe(input);
  });

  it("cancels on outside click when configured", async () => {
    const { container, gridRef, onCommit } = renderGrid({
      startOnDoubleClick: true,
      dismiss: { outsideClick: "cancel" },
    });
    openNameEditor(container);

    fireEvent.pointerDown(document.body);

    expect(gridRef.current?.getState().editing).toBeNull();
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("does not dismiss when the outside target is exempt", async () => {
    const { container, gridRef, onCommit } = renderGrid({
      startOnDoubleClick: true,
      dismiss: {
        outsideClick: "commit",
        isExempt: (target) => target instanceof HTMLElement && target.dataset["exempt"] === "true",
      },
    });
    openNameEditor(container);

    const exemptButton = document.createElement("button");
    exemptButton.dataset["exempt"] = "true";
    document.body.appendChild(exemptButton);
    fireEvent.pointerDown(exemptButton);

    expect(onCommit).not.toHaveBeenCalled();
    expect(gridRef.current?.getState().editing).not.toBeNull();
    exemptButton.remove();
  });

  it("does not dismiss for an editor-owned portal marker", () => {
    const { container, gridRef, onCommit } = renderGrid({
      startOnDoubleClick: true,
      dismiss: { outsideClick: "commit" },
    });
    openNameEditor(container);

    const portal = document.createElement("div");
    const portalButton = document.createElement("button");
    portal.setAttribute("data-datagrid-editor", "");
    portal.append(portalButton);
    document.body.append(portal);
    fireEvent.pointerDown(portalButton);

    expect(onCommit).not.toHaveBeenCalled();
    expect(gridRef.current?.getState().editing).not.toBeNull();
    portal.remove();
  });

  it("never commits on scroll or unmount", async () => {
    const { container, gridRef, onCommit, unmount } = renderGrid({
      startOnDoubleClick: true,
      dismiss: { outsideClick: "commit", cellClick: "commit" },
    });
    openNameEditor(container);

    fireEvent.scroll(document);
    expect(onCommit).not.toHaveBeenCalled();
    expect(gridRef.current?.getState().editing).not.toBeNull();

    unmount();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("keeps two Prebuilt instances independent", async () => {
    const first = renderGrid(
      { startOnDoubleClick: true, dismiss: { outsideClick: "commit" } },
      "First grid",
    );
    const second = renderGrid({ startOnDoubleClick: true }, "Second grid");
    const firstInput = openNameEditor(first.container);
    const secondGrid = screen.getByRole("grid", { name: "Second grid" });

    fireEvent.doubleClick(cell(secondGrid as HTMLElement, 1, "name"));
    const inputs = screen.getAllByRole("textbox");

    expect(inputs).toHaveLength(2);
    fireEvent.change(firstInput, { target: { value: "First" } });
    fireEvent.pointerDown(document.body);

    await waitFor(() => expect(first.onCommit).toHaveBeenCalledTimes(1));
    expect(second.onCommit).not.toHaveBeenCalled();
    expect(second.gridRef.current?.getState().editing).not.toBeNull();
  });

  it("starts one editing session under Strict Mode", async () => {
    const gridRef: { current: DataGridInstance<Person, number, string> | null } = {
      current: null,
    };

    function Harness(): ReactElement {
      const [rows, setRows] = useState<readonly Person[]>(initialRows);

      return (
        <DataGrid<Person, number>
          rows={rows}
          columns={columns}
          getRowId={(row) => row.id}
          editingBehavior={{ startOnDoubleClick: true }}
          onCellChange={(change) => {
            setRows((current) =>
              current.map((row) =>
                row.id === change.cell.rowId
                  ? { ...row, [change.cell.columnId]: change.value }
                  : row,
              ),
            );
          }}
          onGridReady={(grid) => {
            gridRef.current = grid;
          }}
          aria-label="Strict grid"
        />
      );
    }

    const { container } = render(
      <StrictMode>
        <Harness />
      </StrictMode>,
    );

    fireEvent.doubleClick(cell(container, 1, "name"));

    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(gridRef.current?.getState().editing).not.toBeNull();
  });
});
