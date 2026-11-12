import { expect, test, type Page } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

const GRID = { name: "Prebuilt employee grid" } as const;

function cell(page: Page, rowId: number, columnId: string) {
  return page.getByTestId(`adg-cell-${rowId}-${columnId}`);
}

test("is the featured default example with the full dataset", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("tab", { name: /Prebuilt DataGrid/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("heading", { name: "Prebuilt DataGrid" })).toBeVisible();
  await expect(page.getByRole("grid", GRID)).toBeVisible();
  await expect(page.getByTestId("adg-status-total")).toHaveText("100");
  await expect(page.getByTestId("adg-status-visible")).toHaveText("100");
  await expect(page.getByTestId("adg-status-selected")).toHaveText("Row 1 · Name");
  await expect(page.getByTestId("adg-status-editing")).toHaveText("none");
  await expect(page.getByTestId("adg-header-name")).toHaveText("Name (antd)");
  await expect(page.getByTestId("adg-header-email")).toHaveText("Email (shadcn/ui)");
  await expect(page.getByTestId("adg-header-department")).toHaveText("Department (MUI)");
});

test("edits text, number, and date cells through the real editing lifecycle", async ({ page }) => {
  await page.goto("/");

  const nameCell = cell(page, 1, "name");
  await nameCell.click();
  await page.keyboard.press("F2");

  const nameInput = page.getByRole("textbox", { name: "Edit name (antd)" });
  await expect(nameInput).toBeFocused();
  await nameInput.fill("Radia Turing Updated");
  await nameInput.press("Enter");

  await expect(nameCell).toHaveText("Radia Turing Updated");
  await expect(page.getByTestId("adg-status-editing")).toHaveText("none");

  const emailCell = cell(page, 1, "email");
  await emailCell.click();
  await page.keyboard.press("F2");

  const emailInput = page.getByRole("textbox", { name: "Edit email (shadcn/ui)" });
  await emailInput.fill("radia.turing@example.com");
  await emailInput.press("Enter");

  await expect(emailCell).toHaveText("radia.turing@example.com");

  const ageCell = cell(page, 1, "age");
  await ageCell.click();
  await page.keyboard.press("F2");
  const ageInput = page.getByRole("spinbutton", { name: "Edit age" });
  await ageInput.fill("17");
  await ageInput.press("Enter");

  await expect(page.getByRole("alert")).toHaveText("Age must be a whole number between 18 and 70");
  await expect(page.getByTestId("adg-status-editing")).toContainText("Row 1 · Age");
  await page.keyboard.press("Escape");
  await expect(ageCell).toHaveText("45");

  const dateCell = cell(page, 1, "joinDate");
  await dateCell.click();
  await page.keyboard.press("F2");
  const dateInput = page.getByLabel("Edit join date");
  await dateInput.fill("2021-03-04");
  await dateInput.press("Enter");

  await expect(dateCell).toHaveText("2021-03-04");
});

test("edits select, checkbox, and multi-select cells", async ({ page }) => {
  await page.goto("/");

  const roleCell = cell(page, 1, "role");
  await roleCell.click();
  await page.keyboard.press("F2");
  await page.getByRole("combobox", { name: "Edit role" }).selectOption("Engineer");

  await expect(roleCell).toHaveText("Engineer");

  const departmentCell = cell(page, 1, "department");
  await departmentCell.click();
  await page.keyboard.press("F2");
  await page.getByRole("combobox", { name: "Edit department (MUI)" }).click();
  await page.getByRole("option", { name: "Data" }).click();

  await expect(departmentCell).toHaveText("Data");

  const activeCell = cell(page, 1, "active");
  await activeCell.click();
  await page.keyboard.press("F2");
  await page.getByRole("checkbox", { name: "Edit active" }).click();

  await expect(activeCell).toHaveText("Enabled");

  const skillsCell = cell(page, 1, "skills");
  await skillsCell.click();
  await page.keyboard.press("F2");

  const picker = page.getByRole("dialog", { name: "Select skills" });
  await expect(picker).toBeVisible();

  await picker.getByRole("checkbox", { name: "React" }).click();
  await picker.getByRole("checkbox", { name: "Figma" }).click();
  await picker.getByRole("button", { name: "Done" }).click();

  await expect(skillsCell).toHaveText("React");
  await expect(page.getByTestId("adg-status-editing")).toHaveText("none");

  // Escape discards the draft instead of committing it.
  await skillsCell.click();
  await page.keyboard.press("F2");
  await page
    .getByRole("dialog", { name: "Select skills" })
    .getByRole("checkbox", { name: "SQL" })
    .click();
  await page.keyboard.press("Escape");
  await expect(skillsCell).toHaveText("React");
});

test("filters rows with search and restores every row when cleared", async ({ page }) => {
  await page.goto("/");

  const search = page.getByTestId("adg-search");
  await search.fill("radia.turing@example.com");

  await expect(page.getByTestId("adg-status-visible")).toHaveText("1");
  await expect(page.getByTestId("adg-row-2")).toHaveCount(0);
  await expect(cell(page, 1, "name")).toBeVisible();

  await search.fill("no-such-employee");
  await expect(page.getByTestId("adg-status-visible")).toHaveText("0");
  await expect(page.getByText("No employees match this view.")).toBeVisible();

  await page.getByRole("button", { name: "Clear", exact: true }).click();

  await expect(search).toHaveValue("");
  await expect(page.getByTestId("adg-status-visible")).toHaveText("100");
  await expect(cell(page, 2, "name")).toHaveText("Dennis Thompson");
});

test("filters by enum and number, then removes the filters", async ({ page }) => {
  await page.goto("/");

  await page.getByLabel("Filter column").selectOption("role");
  await page
    .getByRole("group", { name: "Filter values" })
    .getByRole("checkbox", { name: "Designer" })
    .check();
  await page.getByTestId("adg-add-filter").click();

  await expect(page.getByTestId("adg-status-filters")).toHaveText("1 active");
  await expect(page.getByTestId("adg-status-visible")).toHaveText("21");

  await page.getByLabel("Filter column").selectOption("salary");
  await page.getByLabel("Filter operator").selectOption("gt");
  await page.getByLabel("Filter value").fill("110000");
  await page.getByTestId("adg-add-filter").click();

  await expect(page.getByTestId("adg-status-filters")).toHaveText("2 active");
  await expect(page.getByTestId("adg-status-visible")).not.toHaveText("21");

  await page.getByRole("button", { name: /^Remove filter Role/ }).click();
  await page.getByRole("button", { name: /^Remove filter Salary/ }).click();

  await expect(page.getByTestId("adg-status-filters")).toHaveText("none");
  await expect(page.getByTestId("adg-status-visible")).toHaveText("100");
});

test("sorts ascending and descending while keeping stable row identity", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("adg-sort-column").selectOption("salary");
  await page.getByRole("button", { name: "Desc", exact: true }).click();

  await expect(page.getByTestId("adg-status-sort")).toHaveText("Salary ↓");
  await expect(page.getByTestId("adg-table").locator("tbody tr").first()).toHaveAttribute(
    "data-testid",
    "adg-row-14",
  );
  await expect(cell(page, 14, "salary")).toHaveText("$117,500");

  await page.getByRole("button", { name: "Asc", exact: true }).click();

  await expect(page.getByTestId("adg-status-sort")).toHaveText("Salary ↑");
  await expect(cell(page, 14, "salary")).toHaveText("$117,500");

  await page.getByTestId("adg-sort-column").selectOption("");

  await expect(page.getByTestId("adg-status-sort")).toHaveText("none");
  await expect(page.getByTestId("adg-table").locator("tbody tr").first()).toHaveAttribute(
    "data-testid",
    "adg-row-1",
  );
});

test("resizes columns and rows from the built-in handles", async ({ page }) => {
  await page.goto("/");

  const header = page.getByTestId("adg-header-name");
  const beforeColumn = (await header.boundingBox())?.width ?? 0;
  const columnHandle = page.getByRole("separator", { name: "Resize Name (antd) column" });

  await columnHandle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");

  const afterColumn = (await header.boundingBox())?.width ?? 0;
  expect(afterColumn).toBeGreaterThan(beforeColumn);

  const row = page.getByTestId("adg-row-3");
  const beforeRow = (await row.boundingBox())?.height ?? 0;
  const rowHandle = row.getByRole("separator");

  await rowHandle.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");

  const afterRow = (await row.boundingBox())?.height ?? 0;
  expect(afterRow).toBeGreaterThan(beforeRow);

  // Double-clicking a column handle auto-fits that column.
  const wideHandle = page.getByRole("separator", { name: "Resize Email (shadcn/ui) column" });
  await wideHandle.dblclick();
  await expect(cell(page, 1, "email")).toBeVisible();
});

test("keeps a resized column width across a sorted view change", async ({ page }) => {
  await page.goto("/");

  const header = page.getByTestId("adg-header-name");
  const before = (await header.boundingBox())?.width ?? 0;
  const handle = page.getByRole("separator", { name: "Resize Name (antd) column" });

  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");

  const resized = (await header.boundingBox())?.width ?? 0;
  expect(resized).toBeGreaterThan(before);

  await page.getByTestId("adg-sort-column").selectOption("salary");
  await expect(page.getByTestId("adg-status-sort")).toHaveText("Salary ↑");

  const afterSort = (await header.boundingBox())?.width ?? 0;
  expect(afterSort).toBeCloseTo(resized, 0);
});

test("disables editing and range selection without leaving broken keys", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("adg-toggle-editing").uncheck();

  await cell(page, 1, "name").click();
  await page.keyboard.press("F2");
  await expect(page.getByRole("textbox", { name: "Edit name (antd)" })).toHaveCount(0);

  await cell(page, 1, "name").dblclick();
  await expect(page.getByRole("textbox", { name: "Edit name (antd)" })).toHaveCount(0);

  // Navigation still works while editing is disabled.
  await page.keyboard.press("ArrowRight");
  await expect(cell(page, 1, "age")).toBeFocused();

  await page.getByTestId("adg-toggle-editing").check();
  await cell(page, 1, "age").click();
  await page.keyboard.press("F2");
  await expect(page.getByRole("spinbutton", { name: "Edit age" })).toBeVisible();
  await page.keyboard.press("Escape");

  await cell(page, 1, "name").click();
  await page.keyboard.press("Shift+ArrowRight");
  await expect(page.getByTestId("adg-status-range")).toHaveText("1 × 2");

  await page.getByTestId("adg-toggle-rangeSelection").uncheck();
  await expect(page.getByTestId("adg-status-range")).toHaveText("—");

  await page.keyboard.press("Shift+ArrowRight");
  await expect(page.getByTestId("adg-status-range")).toHaveText("—");

  // Single-cell pointer selection still works with the range feature off.
  await cell(page, 3, "name").click();
  await expect(cell(page, 3, "name")).toHaveAttribute("aria-selected", "true");
});

test("disables copy and undo through feature configuration", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  await page.getByTestId("adg-toggle-copy").uncheck();
  await cell(page, 1, "name").click();
  await page.keyboard.press(`${modifier}+C`);
  await expect(page.getByTestId("adg-status-clipboard")).toHaveText("—");

  await page.getByTestId("adg-toggle-copy").check();
  await cell(page, 1, "name").click();
  await page.keyboard.press(`${modifier}+C`);
  await expect(page.getByTestId("adg-status-clipboard")).toHaveText("copied 1×1");

  await cell(page, 1, "name").click();
  await page.keyboard.press("F2");
  const input = page.getByRole("textbox", { name: "Edit name (antd)" });
  await input.fill("Undo Toggle");
  await input.press("Enter");
  await expect(cell(page, 1, "name")).toHaveText("Undo Toggle");

  await page.getByTestId("adg-toggle-history").uncheck();
  await cell(page, 1, "name").click();
  await page.keyboard.press(`${modifier}+Z`);
  await expect(cell(page, 1, "name")).toHaveText("Undo Toggle");

  await page.getByTestId("adg-toggle-history").check();
  await cell(page, 1, "name").click();
  await page.keyboard.press("F2");
  const restoredInput = page.getByRole("textbox", { name: "Edit name (antd)" });
  await restoredInput.fill("History Restored");
  await restoredInput.press("Enter");
  await expect(cell(page, 1, "name")).toHaveText("History Restored");

  await page.keyboard.press(`${modifier}+Z`);
  await expect(cell(page, 1, "name")).toHaveText("Undo Toggle");
});

test("copies, pastes, and undoes one clipboard operation", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  await cell(page, 1, "name").click();
  await page.keyboard.press(`${modifier}+C`);
  await expect(page.getByTestId("adg-status-clipboard")).toHaveText("copied 1×1");

  await cell(page, 2, "name").click();
  await page.keyboard.press(`${modifier}+V`);

  await expect(page.getByTestId("adg-status-clipboard")).toHaveText("pasted 1×1");
  await expect(cell(page, 2, "name")).toHaveText("Radia Turing");
  await expect(page.getByTestId("adg-status-history")).toHaveText("undo 1 · redo 0");

  await page.keyboard.press(`${modifier}+Z`);
  await expect(cell(page, 2, "name")).toHaveText("Dennis Thompson");

  await page.keyboard.press(`${modifier}+Shift+Z`);
  await expect(cell(page, 2, "name")).toHaveText("Radia Turing");
});

test("selects rows, columns, and the whole grid from headers", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("adg-rowhead-2").click();
  await expect(page.getByTestId("adg-status-range")).toHaveText("1 × 10");

  await page.getByTestId("adg-header-email").click();
  await expect(page.getByTestId("adg-status-range")).toHaveText("100 × 1");

  await page.getByLabel("Select entire grid").click();
  await expect(page.getByTestId("adg-status-range")).toHaveText("100 × 10");
});

test("keeps the Excel comparison tab available", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("tab", { name: "Excel" }).click();
  await expect(page.getByRole("grid", { name: "Excel-style sheet" })).toBeVisible();

  await page.getByRole("tab", { name: /Prebuilt DataGrid/ }).click();
  await expect(page.getByRole("grid", GRID)).toBeVisible();
});

test("survives toggling every supported feature off and back on", async ({ page }) => {
  await page.goto("/");

  const toggles = [
    "editing",
    "rangeSelection",
    "copy",
    "cut",
    "paste",
    "history",
    "rowHeaders",
    "columnResize",
    "rowResize",
    "search",
    "filters",
    "sorting",
  ] as const;

  for (const toggle of toggles) {
    await page.getByTestId(`adg-toggle-${toggle}`).uncheck();
  }

  await expect(page.getByRole("grid", GRID)).toBeVisible();
  await expect(page.getByTestId("adg-status-total")).toHaveText("100");
  await expect(page.getByTestId("adg-status-visible")).toHaveText("100");
  await expect(cell(page, 1, "name")).toHaveText("Radia Turing");
  await expect(page.getByTestId("adg-rowhead-1")).toHaveCount(0);

  for (const toggle of toggles) {
    await page.getByTestId(`adg-toggle-${toggle}`).check();
  }

  await cell(page, 1, "name").click();
  await page.keyboard.press("F2");
  await expect(page.getByRole("textbox", { name: "Edit name (antd)" })).toBeVisible();
});
