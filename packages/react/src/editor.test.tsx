// @vitest-environment jsdom
import { useEffect, useRef, useState, type ReactElement } from "react";
import { createPortal } from "react-dom";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { DataGridCellAddress, DataGridColumn, DataGridEditorProps } from "./types";
import { createDataGrid } from "./create-data-grid";
import { createTestGrid, GridHarness, TextEditor, type Person } from "./test-utils";

afterEach(cleanup);

const cellA: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "name",
};
const cellB: DataGridCellAddress<number, string> = {
  rowId: 1,
  columnId: "role",
};

describe("React editor integration", () => {
  it("mounts only the active editing cell and focuses its editor", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);

    fireEvent.click(screen.getByTestId("cell-1-name"));

    act(() => {
      const started = grid.beginEdit(cellA);

      expect(started.status).toBe("started");
    });

    const inputs = await screen.findAllByTestId("editor-input");

    expect(inputs).toHaveLength(1);

    const input = screen.getByTestId("editor-input");

    await waitFor(() => {
      expect(document.activeElement).toBe(input);
    });
    expect(grid.getState().editing?.cell).toEqual(cellA);
  });

  it("sends draft updates through the Core session", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);
    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "Ada Lovelace" } });

    expect(grid.getState().editing?.draftValue).toBe("Ada Lovelace");
  });

  it("commits through the lifecycle and restores cell focus", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);
    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "Ada Lovelace" } });
    fireEvent.click(screen.getByTestId("editor-save"));

    await waitFor(() => {
      expect(grid.getState().editing).toBeNull();
    });

    expect(grid.rows[0]?.name).toBe("Ada Lovelace");
    expect(screen.getByTestId("cell-1-name").textContent).toContain("Ada Lovelace");

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("cell-1-name"));
    });
  });

  it("cancels without committing and restores cell focus", async () => {
    const { grid, rows } = createTestGrid();

    render(<GridHarness grid={grid} />);
    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "Changed" } });
    fireEvent.click(screen.getByTestId("editor-cancel"));

    await waitFor(() => {
      expect(grid.getState().editing).toBeNull();
    });

    expect(rows[0]?.name).toBe("Ada");

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("cell-1-name"));
    });
  });

  it("exposes validation errors and keeps the session active", async () => {
    const { grid } = createTestGrid({
      validateEdit: (context) =>
        context.column.id === "name" && !String(context.value).trim()
          ? { valid: false, error: "Name is required" }
          : { valid: true },
      editor: TextEditor,
    });

    render(<GridHarness grid={grid} />);
    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });

    const input = await screen.findByTestId("editor-input");

    fireEvent.change(input, { target: { value: "" } });
    fireEvent.click(screen.getByTestId("editor-save"));

    const error = await screen.findByRole("alert");

    expect(error.textContent).toBe("Name is required");
    expect(grid.getState().editing?.status).toBe("editing");
    expect(grid.getState().editing?.cell).toEqual(cellA);
  });

  it("does not commit or cancel when the editor unmounts", async () => {
    const { grid } = createTestGrid();
    const view = render(<GridHarness grid={grid} />);

    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });

    await screen.findByTestId("editor-input");

    view.unmount();

    expect(grid.getState().editing?.cell).toEqual(cellA);
    expect(grid.getState().editing?.status).toBe("editing");

    grid.dispose();
  });

  it("keeps editing active when focus moves into a portal popover", async () => {
    function PopoverEditor(props: DataGridEditorProps<Person, number, string>): ReactElement {
      const [open, setOpen] = useState(false);
      const mainRef = useRef<HTMLInputElement>(null);
      const popoverRef = useRef<HTMLInputElement>(null);
      const { registerFocusTarget } = props;

      useEffect(() => {
        if (open) {
          registerFocusTarget(popoverRef.current);
        } else {
          registerFocusTarget(mainRef.current);
        }

        return () => {
          registerFocusTarget(null);
        };
      }, [open, registerFocusTarget]);

      return (
        <div>
          <input ref={mainRef} data-testid="main-editor" aria-label="Main" />
          <button type="button" onClick={() => setOpen(true)}>
            Open popover
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Close popover
          </button>
          {open
            ? createPortal(
                <input ref={popoverRef} data-testid="popover-editor" aria-label="Popover" />,
                document.body,
              )
            : null}
        </div>
      );
    }

    const { grid } = createTestGrid({ editor: PopoverEditor });

    render(<GridHarness grid={grid} />);
    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });

    await screen.findByTestId("main-editor");
    fireEvent.click(screen.getByText("Open popover"));

    const popover = await screen.findByTestId("popover-editor");

    await waitFor(() => {
      expect(document.activeElement).toBe(popover);
    });
    expect(grid.getState().editing?.cell).toEqual(cellA);
    expect(grid.getState().editing?.status).toBe("editing");

    fireEvent.click(screen.getByText("Close popover"));

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("main-editor"));
    });
    expect(grid.getState().editing?.cell).toEqual(cellA);
  });

  it("exposes initialValue and discriminated commit/cancel results", async () => {
    let captured: DataGridEditorProps<Person, number, string> | null = null;

    function CaptureEditor(props: DataGridEditorProps<Person, number, string>): ReactElement {
      captured = props;
      return <button type="button">Capture</button>;
    }

    const { grid, rows } = createTestGrid({ editor: CaptureEditor });

    render(<GridHarness grid={grid} />);
    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });

    await waitFor(() => {
      expect(captured).not.toBeNull();
    });

    const editor = captured as DataGridEditorProps<Person, number, string> | null;

    if (!editor) {
      throw new Error("Expected editor props");
    }

    expect(editor.value).toBe("Ada");
    expect(editor.initialValue).toBe("Ada");

    act(() => {
      editor.setValue("Ada Lovelace");
    });

    expect(grid.getState().editing?.draftValue).toBe("Ada Lovelace");
    expect(grid.getState().editing?.initialValue).toBe("Ada");

    let commitResult: Awaited<ReturnType<typeof editor.commit>>;

    await act(async () => {
      commitResult = await editor.commit();
    });

    expect(commitResult?.status).toBe("committed");
    expect(rows[0]?.name).toBe("Ada Lovelace");

    act(() => {
      grid.beginEdit(cellA);
    });

    await waitFor(() => {
      expect(captured).not.toBeNull();
    });

    const nextEditor = captured as DataGridEditorProps<Person, number, string> | null;

    if (!nextEditor) {
      throw new Error("Expected editor props");
    }

    const cancelResult = nextEditor.cancel();

    expect(cancelResult?.status).toBe("cancelled");
    expect(grid.getState().editing).toBeNull();
  });

  it("observes different editor components per column", async () => {
    function NameEditor(props: DataGridEditorProps<Person, number, string>): ReactElement {
      return (
        <input
          data-testid="name-editor"
          aria-label="Name editor"
          value={String(props.value)}
          readOnly
        />
      );
    }

    function RoleEditor(props: DataGridEditorProps<Person, number, string>): ReactElement {
      return (
        <input
          data-testid="role-editor"
          aria-label="Role editor"
          value={String(props.value)}
          readOnly
        />
      );
    }

    const rows: Person[] = [{ id: 1, name: "Ada", role: "Engineer" }];
    const columns: readonly DataGridColumn<Person, number, string>[] = [
      { id: "name", getValue: (row) => row.name, component: NameEditor },
      { id: "role", getValue: (row) => row.role, component: RoleEditor },
    ];
    const grid = createDataGrid<Person, number, string>({
      rows,
      columns,
      getRowId: (row) => row.id,
    });

    render(<GridHarness grid={grid} />);
    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });
    await screen.findByTestId("name-editor");

    act(() => {
      const sessionId = grid.getState().editing?.id;

      if (sessionId) {
        grid.cancelEdit(sessionId);
      }
    });

    act(() => {
      grid.beginEdit(cellB);
    });
    await screen.findByTestId("role-editor");
  });

  it("supports the deprecated editor alias for existing column definitions", async () => {
    const rows: Person[] = [{ id: 1, name: "Ada", role: "Engineer" }];
    const columns: readonly DataGridColumn<Person, number, string>[] = [
      { id: "name", getValue: (row) => row.name, editor: TextEditor },
    ];
    const grid = createDataGrid<Person, number, string>({
      rows,
      columns,
      getRowId: (row) => row.id,
    });

    render(<GridHarness grid={grid} />);
    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });

    expect(await screen.findByTestId("editor-input")).toBeTruthy();
  });

  it("prefers component over the legacy editor alias", async () => {
    function PrimaryEditor(): ReactElement {
      return <span data-testid="primary-editor">Primary</span>;
    }

    function LegacyEditor(): ReactElement {
      return <span data-testid="legacy-editor">Legacy</span>;
    }

    const rows: Person[] = [{ id: 1, name: "Ada", role: "Engineer" }];
    const columns: readonly DataGridColumn<Person, number, string>[] = [
      {
        id: "name",
        getValue: (row) => row.name,
        component: PrimaryEditor,
        editor: LegacyEditor,
      },
    ];
    const grid = createDataGrid<Person, number, string>({
      rows,
      columns,
      getRowId: (row) => row.id,
    });

    render(<GridHarness grid={grid} />);
    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });

    expect(await screen.findByTestId("primary-editor")).toBeTruthy();
    expect(screen.queryByTestId("legacy-editor")).toBeNull();
  });

  it("mounts at most one editor when starting a new cell session", async () => {
    const { grid } = createTestGrid();

    render(<GridHarness grid={grid} />);
    fireEvent.click(screen.getByTestId("cell-1-name"));
    act(() => {
      grid.beginEdit(cellA);
    });

    await screen.findByTestId("editor-input");

    act(() => {
      const started = grid.beginEdit(cellB);

      expect(started.status).toBe("session-active");
    });

    expect(screen.getAllByTestId("editor-input")).toHaveLength(1);
    expect(grid.getState().editing?.cell).toEqual(cellA);
  });
});
