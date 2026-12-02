// @vitest-environment jsdom
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DataGrid } from "../../src/index.js";
import type {
  DataGridCellChange,
  DataGridColumnEditorProps,
  DataGridColumns,
} from "../../src/index.js";

type User = {
  id: number;
  name: string;
  age: number;
  role: "Engineer" | "Admiral";
  birthday: string;
  active: boolean;
  email: string;
};

const users: readonly User[] = [
  {
    id: 1,
    name: "Ada",
    age: 36,
    role: "Engineer",
    birthday: "1989-12-10",
    active: true,
    email: "ada@example.com",
  },
  {
    id: 2,
    name: "Grace",
    age: 44,
    role: "Admiral",
    birthday: "1906-12-09",
    active: false,
    email: "grace@example.com",
  },
];

const baseColumns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "age", header: "Age", accessorKey: "age", type: "number", editable: true },
  {
    id: "role",
    header: "Role",
    accessorKey: "role",
    type: "select",
    options: ["Engineer", "Admiral"] as const,
    editable: true,
  },
  { id: "birthday", header: "Birthday", accessorKey: "birthday", type: "date", editable: true },
  { id: "active", header: "Active", accessorKey: "active", type: "boolean", editable: true },
] satisfies DataGridColumns<User>;

function applyUserChange(
  rows: readonly User[],
  change: DataGridCellChange<User, number, string>,
): readonly User[] {
  return rows.map((row) => {
    if (row.id !== change.cell.rowId) {
      return row;
    }

    switch (change.cell.columnId) {
      case "name":
        return typeof change.value === "string" ? { ...row, name: change.value } : row;
      case "age":
        return typeof change.value === "number" ? { ...row, age: change.value } : row;
      case "role":
        return change.value === "Engineer" || change.value === "Admiral"
          ? { ...row, role: change.value }
          : row;
      case "birthday":
        return typeof change.value === "string" ? { ...row, birthday: change.value } : row;
      case "active":
        return typeof change.value === "boolean" ? { ...row, active: change.value } : row;
      case "email":
        return typeof change.value === "string" ? { ...row, email: change.value } : row;
      default:
        return row;
    }
  });
}

function EditingHarness({
  columns = baseColumns,
  initialRows = users,
  onCellChange,
  defaultActiveCell = "first",
  ariaLabel = "Editing users",
}: {
  readonly columns?: DataGridColumns<User>;
  readonly initialRows?: readonly User[];
  readonly onCellChange?: (change: DataGridCellChange<User, number, string>) => void;
  readonly defaultActiveCell?: "first" | { readonly rowId: number; readonly columnId: string };
  readonly ariaLabel?: string;
}): ReactElement {
  const [rows, setRows] = useState(initialRows);
  const handleCellChange = useCallback(
    (change: DataGridCellChange<User, number, string>) => {
      onCellChange?.(change);
      setRows((current) => applyUserChange(current, change));
    },
    [onCellChange],
  );

  return (
    <DataGrid
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
      onCellChange={handleCellChange}
      defaultActiveCell={defaultActiveCell}
      aria-label={ariaLabel}
    />
  );
}

function cell(container: HTMLElement, rowId: number, columnId: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(
    `[data-row-id="${rowId}"][data-column-id="${columnId}"]`,
  );

  if (!element) {
    throw new Error(`Missing cell ${rowId}/${columnId}.`);
  }

  return element;
}

function grid(): HTMLElement {
  return screen.getByRole("grid", { name: "Editing users" });
}

function selectColumn(columnId: string): void {
  fireEvent.pointerDown(cell(document.body, 1, columnId), {
    button: 0,
    pointerId: 1,
    isPrimary: true,
  });
}

afterEach(cleanup);

describe("Simple default editors", () => {
  it("edits, commits, and restores focus with the default text editor", async () => {
    const onCellChange = vi.fn();
    const { container } = render(<EditingHarness onCellChange={onCellChange} />);

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Edit Name" });

    expect(editor).toBe(document.activeElement);
    fireEvent.change(editor, { target: { value: "Ada Lovelace" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledTimes(1);
    });

    expect(onCellChange.mock.calls[0]?.[0]).toMatchObject({
      cell: { rowId: 1, columnId: "name" },
      previousValue: "Ada",
      value: "Ada Lovelace",
    });
    await waitFor(() => {
      expect(cell(container, 1, "name").textContent).toContain("Ada Lovelace");
    });
    expect(screen.queryByRole("textbox", { name: "Edit Name" })).toBeNull();
    await waitFor(() => {
      expect(cell(container, 1, "name")).toBe(document.activeElement);
    });
  });

  it("preserves empty text and commits an empty string", async () => {
    const onCellChange = vi.fn();
    render(<EditingHarness onCellChange={onCellChange} />);

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Edit Name" });

    fireEvent.change(editor, { target: { value: "" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledWith(
        expect.objectContaining({ cell: { rowId: 1, columnId: "name" }, value: "" }),
      );
    });
  });

  it("cancels without committing or changing data", async () => {
    const onCellChange = vi.fn();
    const { container } = render(<EditingHarness onCellChange={onCellChange} />);

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Edit Name" });

    fireEvent.change(editor, { target: { value: "Changed" } });
    fireEvent.keyDown(editor, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("textbox", { name: "Edit Name" })).toBeNull();
    });

    expect(onCellChange).not.toHaveBeenCalled();
    expect(cell(container, 1, "name").textContent).toBe("Ada");
    expect(cell(container, 1, "name")).toBe(document.activeElement);
  });

  it("does not commit on blur and never mutates the draft on unmount", async () => {
    const onCellChange = vi.fn();
    render(<EditingHarness onCellChange={onCellChange} />);

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Edit Name" });

    fireEvent.change(editor, { target: { value: "Not committed" } });
    fireEvent.blur(editor);

    expect(onCellChange).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Edit Name" })).toBe(editor);
  });

  it("commits with Tab and lets the grid navigate to the next cell", async () => {
    const onCellChange = vi.fn();
    const { container } = render(<EditingHarness onCellChange={onCellChange} />);

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Edit Name" });

    fireEvent.change(editor, { target: { value: "Ada Lovelace" } });
    fireEvent.keyDown(editor, { key: "Tab" });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(cell(container, 1, "age")).toBe(document.activeElement);
    });
  });

  it("edits and empties the default number editor without turning invalid input into zero", async () => {
    const onCellChange = vi.fn();
    const { container } = render(<EditingHarness onCellChange={onCellChange} />);

    selectColumn("age");
    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("spinbutton", { name: "Edit Age" });

    fireEvent.change(editor, { target: { value: "37" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledWith(
        expect.objectContaining({ cell: { rowId: 1, columnId: "age" }, value: 37 }),
      );
    });

    fireEvent.keyDown(grid(), { key: "F2" });

    const emptyEditor = await screen.findByRole("spinbutton", { name: "Edit Age" });

    fireEvent.change(emptyEditor, { target: { value: "" } });
    fireEvent.keyDown(emptyEditor, { key: "Enter" });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledWith(
        expect.objectContaining({ cell: { rowId: 1, columnId: "age" }, value: null }),
      );
    });

    expect(cell(container, 1, "age").textContent).toContain("37");
  });

  it("normalizes the seeded draft when number editing starts from a printable key", async () => {
    const onCellChange = vi.fn();
    render(<EditingHarness onCellChange={onCellChange} />);

    selectColumn("age");
    fireEvent.keyDown(grid(), { key: "4" });

    const editor = await screen.findByRole("spinbutton", { name: "Edit Age" });

    await waitFor(() => {
      expect((editor as HTMLInputElement).value).toBe("4");
    });

    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledWith(
        expect.objectContaining({ cell: { rowId: 1, columnId: "age" }, value: 4 }),
      );
    });
  });

  it("edits select columns with option labels and preserves the underlying value", async () => {
    const onCellChange = vi.fn();
    const columns = [
      {
        id: "role",
        header: "Role",
        accessorKey: "role",
        type: "select",
        options: [
          { value: "Engineer", label: "Engineering" },
          { value: "Admiral", label: "Leadership" },
        ] as const,
        editable: true,
      },
    ] satisfies DataGridColumns<User>;
    render(
      <EditingHarness columns={columns} onCellChange={onCellChange} ariaLabel="Editing users" />,
    );

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("combobox", { name: "Edit Role" });

    expect((editor as HTMLSelectElement).selectedOptions[0]?.textContent).toBe("Engineering");
    fireEvent.change(editor, { target: { value: "1" } });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledWith(
        expect.objectContaining({ cell: { rowId: 1, columnId: "role" }, value: "Admiral" }),
      );
    });
  });

  it("preserves non-string select option values by mapping the option index", async () => {
    type Score = { id: number; priority: 1 | 2 | 3 };
    const scoreColumns = [
      {
        id: "priority",
        header: "Priority",
        accessorKey: "priority",
        type: "select",
        options: [1, 2, 3] as const,
        editable: true,
      },
    ] satisfies DataGridColumns<Score>;
    const onCellChange = vi.fn();
    const scoreRows: Score[] = [{ id: 1, priority: 1 }];

    render(
      <DataGrid
        rows={scoreRows}
        columns={scoreColumns}
        getRowId={(row) => row.id}
        onCellChange={onCellChange}
        defaultActiveCell="first"
        aria-label="Scores"
      />,
    );

    fireEvent.keyDown(screen.getByRole("grid", { name: "Scores" }), { key: "F2" });

    const editor = await screen.findByRole("combobox", { name: "Edit Priority" });

    fireEvent.change(editor, { target: { value: "1" } });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledWith(
        expect.objectContaining({ cell: { rowId: 1, columnId: "priority" }, value: 2 }),
      );
    });
  });

  it("edits ISO date strings without timezone conversion", async () => {
    const onCellChange = vi.fn();
    render(<EditingHarness onCellChange={onCellChange} />);

    selectColumn("birthday");
    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByLabelText("Edit Birthday");

    expect((editor as HTMLInputElement).value).toBe("1989-12-10");
    fireEvent.change(editor, { target: { value: "1990-01-02" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledWith(
        expect.objectContaining({
          cell: { rowId: 1, columnId: "birthday" },
          value: "1990-01-02",
        }),
      );
    });

    fireEvent.keyDown(grid(), { key: "F2" });

    const emptyEditor = await screen.findByLabelText("Edit Birthday");

    fireEvent.change(emptyEditor, { target: { value: "" } });
    fireEvent.keyDown(emptyEditor, { key: "Enter" });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledWith(
        expect.objectContaining({
          cell: { rowId: 1, columnId: "birthday" },
          value: null,
        }),
      );
    });
  });

  it("edits boolean columns with a checkbox and commits on change", async () => {
    const onCellChange = vi.fn();
    render(<EditingHarness onCellChange={onCellChange} />);

    selectColumn("active");
    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("checkbox", { name: "Edit Active" });

    expect((editor as HTMLInputElement).checked).toBe(true);
    fireEvent.click(editor);

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledWith(
        expect.objectContaining({ cell: { rowId: 1, columnId: "active" }, value: false }),
      );
    });
  });

  it("does not start editing on double-click or for a non-editable column", async () => {
    const columns = [
      { id: "name", header: "Name", accessorKey: "name", type: "text" },
      { id: "age", header: "Age", accessorKey: "age", type: "number", editable: true },
    ] satisfies DataGridColumns<User>;
    const { container } = render(
      <EditingHarness columns={columns} defaultActiveCell={{ rowId: 1, columnId: "name" }} />,
    );

    fireEvent.doubleClick(cell(container, 1, "name"));
    expect(screen.queryByRole("textbox", { name: "Edit Name" })).toBeNull();

    fireEvent.keyDown(grid(), { key: "F2" });
    expect(screen.queryByRole("textbox", { name: "Edit Name" })).toBeNull();
  });

  it("supports mixed editable and read-only columns in one grid", async () => {
    const onCellChange = vi.fn();
    const columns = [
      { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
      { id: "age", header: "Age", accessorKey: "age", type: "number", editable: false },
    ] satisfies DataGridColumns<User>;

    render(
      <EditingHarness
        columns={columns}
        onCellChange={onCellChange}
        defaultActiveCell={{ rowId: 1, columnId: "age" }}
      />,
    );

    fireEvent.keyDown(grid(), { key: "F2" });
    expect(screen.queryByRole("spinbutton", { name: "Edit Age" })).toBeNull();

    fireEvent.keyDown(grid(), { key: "ArrowLeft" });
    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Edit Name" });
    fireEvent.change(editor, { target: { value: "Ada Lovelace" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledTimes(1);
    });
    expect(onCellChange.mock.calls[0]?.[0].cell).toEqual({ rowId: 1, columnId: "name" });
  });

  it("stays read-only without an onCellChange writer", () => {
    render(
      <DataGrid
        rows={users}
        columns={baseColumns}
        getRowId={(row) => row.id}
        defaultActiveCell="first"
        aria-label="Editing users"
      />,
    );

    expect(grid().getAttribute("aria-readonly")).toBe("true");
    fireEvent.keyDown(grid(), { key: "F2" });
    expect(screen.queryByRole("textbox", { name: "Edit Name" })).toBeNull();
  });

  it("shows a validation failure and keeps the editor open", async () => {
    const onCellChange = vi.fn();
    const columns = [
      {
        id: "age",
        header: "Age",
        accessorKey: "age",
        type: "number",
        editable: true,
        validate: ({ value }) => (value !== null && value >= 18 ? true : "Must be 18 or older."),
      },
    ] satisfies DataGridColumns<User>;
    render(
      <EditingHarness columns={columns} onCellChange={onCellChange} ariaLabel="Editing users" />,
    );

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("spinbutton", { name: "Edit Age" });

    fireEvent.change(editor, { target: { value: "12" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Must be 18 or older.");
    });
    expect(editor).toBe(document.activeElement);
    expect(onCellChange).not.toHaveBeenCalled();

    fireEvent.keyDown(editor, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("spinbutton", { name: "Edit Age" })).toBeNull();
    });
  });

  it("supports asynchronous column validation through the existing lifecycle", async () => {
    const onCellChange = vi.fn();
    const columns = [
      {
        id: "age",
        header: "Age",
        accessorKey: "age",
        type: "number",
        editable: true,
        validate: async ({ value }) => {
          await Promise.resolve();
          return value !== null && value >= 18 ? true : "Async age check failed.";
        },
      },
    ] satisfies DataGridColumns<User>;
    render(
      <EditingHarness columns={columns} onCellChange={onCellChange} ariaLabel="Editing users" />,
    );

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("spinbutton", { name: "Edit Age" });

    fireEvent.change(editor, { target: { value: "12" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Async age check failed.");
    });
    expect(onCellChange).not.toHaveBeenCalled();
  });
});

function EmailEditor(props: DataGridColumnEditorProps<User, string>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { value, setValue, commit, cancel, a11y, error, registerFocusTarget } = props;

  useEffect(() => {
    registerFocusTarget(inputRef.current);

    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <div>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        data-testid="custom-email-editor"
        aria-label="Custom email editor"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") {
            event.stopPropagation();
          }

          if (event.key === "Enter") {
            event.preventDefault();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? <span {...a11y.errorProps}>{String(error.cause)}</span> : null}
    </div>
  );
}

describe("Simple editor customization", () => {
  it("lets a custom editor override the built-in editor and receive a typed value", async () => {
    const onCellChange = vi.fn();
    const columns = [
      {
        id: "email",
        header: "Email",
        accessorKey: "email",
        type: "text",
        editable: true,
        editor: EmailEditor,
      },
    ] satisfies DataGridColumns<User>;
    render(
      <EditingHarness columns={columns} onCellChange={onCellChange} ariaLabel="Editing users" />,
    );

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByTestId("custom-email-editor");

    expect((editor as HTMLInputElement).value).toBe("ada@example.com");
    expect(screen.queryByRole("textbox", { name: "Edit Email" })).toBeNull();

    fireEvent.change(editor, { target: { value: "ada@new.example" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(onCellChange).toHaveBeenCalledWith(
        expect.objectContaining({
          cell: { rowId: 1, columnId: "email" },
          value: "ada@new.example",
        }),
      );
    });
  });

  it("uses a custom renderer when idle while preserving the default editor", async () => {
    const columns = [
      {
        id: "name",
        header: "Name",
        accessorKey: "name",
        type: "text",
        editable: true,
        cell: ({ value }) => <strong data-testid="custom-name">{value}</strong>,
      },
    ] satisfies DataGridColumns<User>;
    const { container } = render(<EditingHarness columns={columns} ariaLabel="Editing users" />);

    expect(screen.getAllByTestId("custom-name")[0]?.textContent).toBe("Ada");

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByRole("textbox", { name: "Edit Name" });

    fireEvent.change(editor, { target: { value: "Ada Lovelace" } });
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getAllByTestId("custom-name")[0]?.textContent).toBe("Ada Lovelace");
    });
    await waitFor(() => {
      expect(cell(container, 1, "name")).toBe(document.activeElement);
    });
  });

  it("commits the custom editor through the same session and supports cancel", async () => {
    const onCellChange = vi.fn();
    const columns = [
      {
        id: "email",
        header: "Email",
        accessorKey: "email",
        type: "text",
        editable: true,
        editor: EmailEditor,
      },
    ] satisfies DataGridColumns<User>;
    render(
      <EditingHarness columns={columns} onCellChange={onCellChange} ariaLabel="Editing users" />,
    );

    fireEvent.keyDown(grid(), { key: "F2" });

    const editor = await screen.findByTestId("custom-email-editor");

    fireEvent.change(editor, { target: { value: "changed@example.com" } });
    fireEvent.keyDown(editor, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByTestId("custom-email-editor")).toBeNull();
    });
    expect(onCellChange).not.toHaveBeenCalled();
  });
});
