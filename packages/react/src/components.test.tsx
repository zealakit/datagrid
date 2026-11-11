// @vitest-environment jsdom
import { StrictMode, useEffect, useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createPortal } from "react-dom";
import {
  Grid,
  GridBody,
  GridCell,
  GridColumnHeader,
  GridEditor,
  GridHeader,
  GridHeaderRow,
  GridRow,
} from "./components";
import { useDataGridState } from "./hooks";
import type { DataGridCellAddress } from "./types";
import { createTestGrid, TextEditor } from "./test-utils";
import type { Person } from "./test-utils";
import type { DataGridEditorProps } from "./types";
import type { GridCellCustomProps } from "./component-types";

afterEach(cleanup);

const cellA: DataGridCellAddress<number, string> = { rowId: 1, columnId: "name" };
const cellB: DataGridCellAddress<number, string> = { rowId: 1, columnId: "role" };

function ComponentGrid({ grid }: { readonly grid: ReturnType<typeof createTestGrid>["grid"] }) {
  return (
    <Grid
      grid={grid}
      as="table"
      aria-label="Component people"
      rowCount={grid.rows.length + 1}
      columnCount={2}
      className="consumer-grid"
      data-testid="component-grid"
    >
      <GridHeader as="thead" className="consumer-head">
        <GridHeaderRow as="tr" rowIndex={1}>
          <GridColumnHeader<Person, number, string>
            as="th"
            columnId="name"
            columnIndex={1}
            scope="col"
            className="consumer-header"
          >
            Name
          </GridColumnHeader>
          <GridColumnHeader<Person, number, string>
            as="th"
            columnId="role"
            columnIndex={2}
            scope="col"
          >
            Role
          </GridColumnHeader>
        </GridHeaderRow>
      </GridHeader>
      <GridBody as="tbody">
        {grid.rows.map((row, rowIndex) => (
          <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
            <GridCell<Person, number, string>
              as="td"
              columnId="name"
              columnIndex={1}
              data-testid={`component-cell-${row.id}-name`}
            >
              {({ value, editing }) =>
                editing ? <GridEditor /> : <span className="consumer-value">{String(value)}</span>
              }
            </GridCell>
            <GridCell<Person, number, string>
              as="td"
              columnId="role"
              columnIndex={2}
              data-testid={`component-cell-${row.id}-role`}
            >
              {({ value, editing }) =>
                editing ? <GridEditor /> : <span className="consumer-value">{String(value)}</span>
              }
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </Grid>
  );
}

function PortalTextEditor(props: DataGridEditorProps<Person, number, string>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, setValue, commit, cancel, registerFocusTarget, a11y } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);

    return () => {
      registerFocusTarget(null);
    };
  }, [registerFocusTarget]);

  return createPortal(
    <input
      {...a11y.editorProps}
      ref={inputRef}
      aria-label="Portal editor"
      value={typeof value === "string" ? value : String(value ?? "")}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          void commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      }}
    />,
    document.body,
  );
}

describe("headless components API", () => {
  it("renders a complete grid with custom table markup and attributes", () => {
    const { grid } = createTestGrid();

    render(<ComponentGrid grid={grid} />);

    const root = screen.getByTestId("component-grid");

    expect(root.tagName).toBe("TABLE");
    expect(root.getAttribute("role")).toBe("grid");
    expect(root.getAttribute("aria-label")).toBe("Component people");
    expect(root.getAttribute("aria-rowcount")).toBe("3");
    expect(root.getAttribute("aria-colcount")).toBe("2");
    expect(root.getAttribute("aria-multiselectable")).toBe("true");
    expect(root.className).toBe("consumer-grid");
    expect(root.querySelector("thead")).toBeTruthy();
    expect(root.querySelector("tbody")).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Name" }).tagName).toBe("TH");
    expect(screen.getByTestId("component-cell-1-name").tagName).toBe("TD");
    expect(screen.getByTestId("component-cell-1-name").className).toBe("");
    expect(screen.getByTestId("component-cell-1-name").getAttribute("aria-selected")).toBe("false");
    expect(screen.getByTestId("component-cell-1-name").tabIndex).toBe(-1);
  });

  it("mounts a portal editor through the existing editor slot", async () => {
    const { grid, rows } = createTestGrid({ editor: PortalTextEditor });

    render(<ComponentGrid grid={grid} />);

    act(() => {
      grid.selectCell(cellA);
      screen.getByTestId("component-cell-1-name").focus();
    });
    fireEvent.keyDown(screen.getByTestId("component-grid"), { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Portal editor" });

    expect(editor).toBe(document.activeElement);
    fireEvent.change(editor, { target: { value: "Portal Ada" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await act(async () => {
      await Promise.resolve();
    });

    expect(rows[0]?.name).toBe("Portal Ada");
    expect(screen.queryByRole("textbox", { name: "Portal editor" })).toBeNull();
    expect(screen.getByTestId("component-cell-1-name")).toBe(document.activeElement);
  });

  it("supports header render props and default headless div semantics", () => {
    const { grid } = createTestGrid();

    render(
      <Grid grid={grid} aria-label="Default component grid">
        <GridHeader>
          <GridHeaderRow rowIndex={1}>
            <GridColumnHeader<Person, number, string> columnId="name" columnIndex={1}>
              {({ column, columnHeaderProps }) => (
                <span data-testid="header-render-props">
                  {String(column.id)}:{columnHeaderProps.role}
                </span>
              )}
            </GridColumnHeader>
          </GridHeaderRow>
        </GridHeader>
        <GridBody>
          <GridRow rowId={1} rowIndex={2}>
            <GridCell<Person, number, string> columnId="name" columnIndex={1}>
              {({ value }) => <span>{String(value)}</span>}
            </GridCell>
          </GridRow>
        </GridBody>
      </Grid>,
    );

    expect(screen.getByRole("grid").tagName).toBe("DIV");
    expect(screen.getAllByRole("rowgroup")).toHaveLength(2);
    expect(screen.getByTestId("header-render-props").textContent).toBe("name:columnheader");
    expect(screen.getByRole("columnheader")).toBeTruthy();
    expect(screen.getByRole("gridcell").tagName).toBe("DIV");
  });

  it("supports row and cell render props with stable identity and state", () => {
    const { grid } = createTestGrid();
    const seen: string[] = [];

    function ProbeRow({ rowId }: { readonly rowId: number }) {
      return (
        <GridRow<Person, number> as="div" rowId={rowId} className="probe-row">
          {({ rowId: id }) => (
            <GridCell<Person, number, string> as="div" columnId="name">
              {({ value, active, selected, editing }) => {
                seen.push(`${id}:${String(value)}:${active}:${selected}:${editing}`);
                return <span>{String(value)}</span>;
              }}
            </GridCell>
          )}
        </GridRow>
      );
    }

    render(
      <Grid grid={grid} aria-label="Probe grid">
        <ProbeRow rowId={1} />
      </Grid>,
    );

    expect(seen.at(-1)).toBe("1:Ada:false:false:false");

    act(() => {
      grid.selectCell(cellA);
    });

    expect(seen.at(-1)).toBe("1:Ada:true:true:false");
    expect(screen.getByText("Ada").closest(".probe-row")).toBeTruthy();
  });

  it("handles keyboard navigation and updates ARIA selection", async () => {
    const { grid } = createTestGrid();

    render(<ComponentGrid grid={grid} />);

    const root = screen.getByTestId("component-grid");
    const nameCell = screen.getByTestId("component-cell-1-name");

    act(() => {
      grid.selectCell(cellA);
      nameCell.focus();
    });

    await act(async () => {
      fireEvent.keyDown(root, { key: "ArrowRight" });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(grid.getState().activeCell).toEqual(cellB);
    expect(screen.getByTestId("component-cell-1-name").getAttribute("aria-selected")).toBe("false");
    expect(screen.getByTestId("component-cell-1-name").tabIndex).toBe(-1);
    expect(screen.getByTestId("component-cell-1-role").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("component-cell-1-role").tabIndex).toBe(0);
    expect(document.activeElement).toBe(screen.getByTestId("component-cell-1-role"));
  });

  it("mounts only the active editor, commits, and restores focus", async () => {
    const { grid, rows } = createTestGrid();

    render(<ComponentGrid grid={grid} />);

    const root = screen.getByTestId("component-grid");

    act(() => {
      grid.selectCell(cellA);
      screen.getByTestId("component-cell-1-name").focus();
    });

    fireEvent.keyDown(root, { key: "F2" });

    expect(screen.getAllByRole("textbox", { name: "Edit cell" })).toHaveLength(1);

    const editor = screen.getByRole("textbox", { name: "Edit cell" });

    fireEvent.change(editor, { target: { value: "Ada Component" } });
    fireEvent.click(screen.getByTestId("editor-save"));

    await act(async () => {
      await Promise.resolve();
    });

    expect(rows[0]?.name).toBe("Ada Component");
    expect(screen.getByTestId("component-cell-1-name").textContent).toBe("Ada Component");
    expect(grid.getState().editing).toBeNull();
    expect(screen.getByTestId("component-cell-1-name")).toBe(document.activeElement);
  });

  it("cancels an edit without changing data", async () => {
    const { grid, rows } = createTestGrid();

    render(<ComponentGrid grid={grid} />);

    act(() => {
      grid.selectCell(cellA);
      screen.getByTestId("component-cell-1-name").focus();
    });
    fireEvent.keyDown(screen.getByTestId("component-grid"), { key: "F2" });
    fireEvent.change(screen.getByRole("textbox", { name: "Edit cell" }), {
      target: { value: "Discarded" },
    });
    fireEvent.click(screen.getByTestId("editor-cancel"));

    await act(async () => {
      await Promise.resolve();
    });

    expect(rows[0]?.name).toBe("Ada");
    expect(screen.getByTestId("component-cell-1-name").textContent).toBe("Ada");
    expect(grid.getState().editing).toBeNull();
  });

  it("shows async validation errors through the existing editor contract", async () => {
    const { grid } = createTestGrid({
      validateEdit: async (context) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return String(context.value ?? "").trim()
          ? { valid: true }
          : { valid: false, error: "Required" };
      },
      editor: TextEditor,
    });

    render(<ComponentGrid grid={grid} />);

    act(() => {
      grid.selectCell(cellA);
      screen.getByTestId("component-cell-1-name").focus();
    });
    fireEvent.keyDown(screen.getByTestId("component-grid"), { key: "F2" });
    fireEvent.change(screen.getByRole("textbox", { name: "Edit cell" }), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByTestId("editor-save"));

    expect((await screen.findByTestId("editor-error")).textContent).toBe("Required");
    expect(screen.getByRole("textbox", { name: "Edit cell" }).getAttribute("aria-invalid")).toBe(
      "true",
    );
    expect(grid.getState().editing).not.toBeNull();
  });

  it("keeps rerenders granular for selection and data changes", async () => {
    const { grid } = createTestGrid();
    const renders = new Map<string, number>();

    function CountedCell({
      rowId,
      columnId,
    }: {
      readonly rowId: number;
      readonly columnId: string;
    }) {
      return (
        <GridCell<Person, number, string> as="div" rowId={rowId} columnId={columnId}>
          {({ value }) => {
            const key = `${rowId}-${columnId}`;
            renders.set(key, (renders.get(key) ?? 0) + 1);
            return <span>{String(value)}</span>;
          }}
        </GridCell>
      );
    }

    render(
      <Grid grid={grid} aria-label="Granular grid">
        <GridBody>
          <GridRow rowId={1}>
            <CountedCell rowId={1} columnId="name" />
            <CountedCell rowId={1} columnId="role" />
          </GridRow>
        </GridBody>
      </Grid>,
    );

    expect(renders.get("1-name")).toBe(1);
    expect(renders.get("1-role")).toBe(1);

    act(() => {
      grid.selectCell(cellA);
    });

    expect(renders.get("1-name")).toBe(2);
    expect(renders.get("1-role")).toBe(1);

    await act(async () => {
      const started = grid.beginEdit(cellA);

      if (started.status !== "started") {
        throw new Error("Expected edit");
      }

      grid.updateDraft(started.session.id, "Updated");
      await grid.commitEdit(started.session.id);
    });

    expect(renders.get("1-name")).toBe(4);
    expect(renders.get("1-role")).toBe(1);
  });

  it("works under StrictMode and cleans up subscriptions on unmount", () => {
    const { grid } = createTestGrid();

    const { unmount } = render(
      <StrictMode>
        <ComponentGrid grid={grid} />
      </StrictMode>,
    );

    expect(screen.getByTestId("component-cell-1-name")).toBeTruthy();

    unmount();

    expect(() => {
      act(() => {
        grid.selectCell(cellB);
      });
    }).not.toThrow();
  });

  it("coexists with the hooks API and shares the same state", () => {
    const { grid } = createTestGrid();

    function SelectionProbe() {
      const selection = useDataGridState(grid);
      return (
        <output data-testid="component-state">{selection.activeCell?.columnId ?? "none"}</output>
      );
    }

    render(
      <>
        <ComponentGrid grid={grid} />
        <SelectionProbe />
      </>,
    );

    act(() => {
      grid.selectCell(cellB);
    });

    expect(screen.getByTestId("component-state").textContent).toBe("role");
    expect(screen.getByTestId("component-cell-1-role").getAttribute("aria-selected")).toBe("true");
  });

  it("supports consumer-owned virtualization and restores focus after remount", async () => {
    const scrollCalls: string[] = [];
    const { grid } = createTestGrid({
      virtualization: {
        scrollToCell: ({ cell }) => {
          scrollCalls.push(`${String(cell.rowId)}/${String(cell.columnId)}`);
        },
      },
    });

    function VirtualHarness({ showSecondRow }: { readonly showSecondRow: boolean }) {
      return (
        <Grid grid={grid} aria-label="Virtual component grid">
          <GridBody>
            <GridRow rowId={1}>
              <GridCell<Person, number, string> as="div" columnId="name">
                {({ value }) => <span>{String(value)}</span>}
              </GridCell>
            </GridRow>
            {showSecondRow ? (
              <GridRow rowId={2}>
                <GridCell<Person, number, string> as="div" columnId="name">
                  {({ value }) => <span>{String(value)}</span>}
                </GridCell>
              </GridRow>
            ) : null}
          </GridBody>
        </Grid>
      );
    }

    const { rerender } = render(<VirtualHarness showSecondRow={false} />);

    act(() => {
      grid.selectCell(cellA);
      screen.getByText("Ada").parentElement?.focus();
    });

    await act(async () => {
      fireEvent.keyDown(screen.getByRole("grid", { name: "Virtual component grid" }), {
        key: "ArrowDown",
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(grid.getState().activeCell).toEqual({ rowId: 2, columnId: "name" });
    expect(scrollCalls).toEqual(["2/name"]);
    expect(screen.queryByText("Grace")).toBeNull();

    rerender(<VirtualHarness showSecondRow />);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const graceCell = screen.getByText("Grace").parentElement;

    expect(graceCell).toBeTruthy();
    expect(document.activeElement).toBe(graceCell);
  });

  it("composes custom cell props without replacing internal cell behaviour", () => {
    const { grid } = createTestGrid();
    const onCustomClick = vi.fn();

    function CustomCellGrid() {
      return (
        <Grid grid={grid} as="table" aria-label="Custom cell grid" columnCount={1}>
          <GridBody as="tbody">
            <GridRow as="tr" rowId={1} rowIndex={2}>
              <GridCell<Person, number, string>
                as="td"
                columnId="name"
                columnIndex={1}
                className="consumer-cell"
                style={{ color: "red" }}
                customProps={
                  (({ value }: { readonly value: unknown }) => ({
                    className: "custom-cell",
                    "data-custom": String(value),
                    "aria-label": "Custom name cell",
                    "aria-selected": true,
                    role: "presentation",
                    tabIndex: 7,
                    id: "custom-cell-id",
                    style: { color: "blue", backgroundColor: "yellow" },
                    onClick: onCustomClick,
                  })) as unknown as GridCellCustomProps
                }
              >
                {({ value }) => String(value)}
              </GridCell>
            </GridRow>
          </GridBody>
        </Grid>
      );
    }

    render(<CustomCellGrid />);

    const cell = screen.getByRole("gridcell", { name: "Custom name cell" });

    expect(cell.getAttribute("role")).toBe("gridcell");
    expect(cell.getAttribute("aria-selected")).toBe("false");
    expect(cell.getAttribute("tabIndex")).not.toBe("7");
    expect(cell.getAttribute("id")).not.toBe("custom-cell-id");
    expect(cell.hasAttribute("data-data-grid-cell")).toBe(true);
    expect(cell.getAttribute("data-custom")).toBe("Ada");
    expect(cell.className).toContain("consumer-cell");
    expect(cell.className).toContain("custom-cell");
    expect(cell.style.color).toBe("red");
    expect(cell.style.backgroundColor).toBe("yellow");

    fireEvent.click(cell);
    expect(onCustomClick).toHaveBeenCalledTimes(1);
  });
});
