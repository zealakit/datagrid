import { expect, test, type Page } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

const GRID = { name: "Advanced employee grid" } as const;

function cell(page: Page, rowId: number, columnId: string) {
  return page.getByTestId(`adg-cell-${rowId}-${columnId}`);
}

async function computedStyle(page: Page, testId: string, property: "top" | "left" | "position") {
  return page
    .getByTestId(testId)
    .evaluate((element, name) => getComputedStyle(element)[name as "top"], property);
}

test("is the featured default example with the full dataset", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("tab", { name: "Advanced Data Grid" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("heading", { name: "Advanced Data Grid" })).toBeVisible();
  await expect(page.getByRole("grid", GRID)).toBeVisible();
  await expect(page.getByTestId("adg-status-total")).toHaveText("100");
  await expect(page.getByTestId("adg-status-visible")).toHaveText("100");
  await expect(page.getByTestId("adg-status-selected")).toHaveText("Row 1 · Name");
  await expect(page.getByTestId("adg-status-editing")).toHaveText("none");
});

test("edits text, number, and date cells through the real editing lifecycle", async ({ page }) => {
  await page.goto("/");

  const nameCell = cell(page, 1, "name");
  await nameCell.click();
  await page.keyboard.press("F2");

  const nameInput = page.getByRole("textbox", { name: "Edit name" });
  await expect(nameInput).toBeFocused();
  await nameInput.fill("Radia Turing Updated");
  await nameInput.press("Enter");

  await expect(nameCell).toHaveText("Radia Turing Updated");
  await expect(page.getByTestId("adg-status-editing")).toHaveText("none");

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

test("filters by enum, number, and boolean, then removes the filters", async ({ page }) => {
  await page.goto("/");

  await page.getByLabel("Filter column").selectOption("role");
  await page.getByLabel("Filter values").selectOption(["Designer"]);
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
  await expect(page.getByTestId("adg-header-salary")).toHaveAttribute("aria-sort", "descending");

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

test("freezes rows and columns with computed sticky offsets", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("combobox", { name: "Frozen rows" }).selectOption("2");
  await page.getByRole("combobox", { name: "Frozen columns" }).selectOption("2");

  expect(await computedStyle(page, "adg-cell-1-name", "position")).toBe("sticky");
  expect(await computedStyle(page, "adg-cell-1-name", "top")).toBe("38px");
  expect(await computedStyle(page, "adg-cell-2-name", "top")).toBe("78px");
  // Row 3 and the email column are outside both frozen panes (cells keep a
  // relative positioning context for their edge resize handles).
  expect(await computedStyle(page, "adg-cell-3-email", "position")).not.toBe("sticky");

  expect(await computedStyle(page, "adg-cell-1-name", "left")).toBe("54px");
  expect(await computedStyle(page, "adg-cell-1-age", "left")).toBe("234px");
  expect(await computedStyle(page, "adg-cell-1-email", "left")).toBe("auto");

  // Frozen cells still edit.
  await cell(page, 2, "name").click();
  await page.keyboard.press("F2");
  await page.getByRole("textbox", { name: "Edit name" }).fill("Frozen Edit");
  await page.keyboard.press("Enter");

  await expect(cell(page, 2, "name")).toHaveText("Frozen Edit");

  await page.getByRole("combobox", { name: "Frozen rows" }).selectOption("0");
  await page.getByRole("combobox", { name: "Frozen columns" }).selectOption("0");

  expect(await computedStyle(page, "adg-cell-1-name", "position")).not.toBe("sticky");
});

test("toggles headers, resizing, and layout without losing data", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("adg-toggle-rowHeaders").uncheck();
  await expect(page.getByTestId("adg-rowhead-1")).toHaveCount(0);

  await page.getByTestId("adg-toggle-columnHeaders").uncheck();
  await expect(page.getByTestId("adg-header-name")).toHaveCount(0);

  await page.getByTestId("adg-toggle-rowHeaders").check();
  await page.getByTestId("adg-toggle-columnHeaders").check();
  await page.getByTestId("adg-toggle-cornerHeader").uncheck();
  await expect(page.getByTestId("adg-corner-select-all")).toHaveCount(0);

  await page.getByTestId("adg-toggle-columnResize").uncheck();
  await expect(page.locator(".adg-col-resize")).toHaveCount(0);
  await expect(page.locator(".adg-cell-col-resize")).toHaveCount(0);

  await page.getByTestId("adg-toggle-rowResize").uncheck();
  await expect(page.locator(".adg-row-resize")).toHaveCount(0);
  await expect(page.locator(".adg-cell-row-resize")).toHaveCount(0);

  await expect(page.getByTestId("adg-status-total")).toHaveText("100");
  await expect(cell(page, 1, "name")).toHaveText("Radia Turing");
});

test("resizes columns and rows from the cell edges", async ({ page }) => {
  await page.goto("/");

  const header = page.getByTestId("adg-header-name");
  await header.scrollIntoViewIfNeeded();
  const beforeColumn = (await header.boundingBox())?.width ?? 0;
  await cell(page, 2, "name").scrollIntoViewIfNeeded();
  const cellBox = await cell(page, 2, "name").boundingBox();

  if (!cellBox) {
    throw new Error("Expected the name cell to have a box");
  }

  await page.mouse.move(cellBox.x + cellBox.width - 3, cellBox.y + cellBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(cellBox.x + cellBox.width + 40, cellBox.y + cellBox.height / 2);
  await page.mouse.up();

  const afterColumn = (await header.boundingBox())?.width ?? 0;
  expect(afterColumn).toBeGreaterThan(beforeColumn + 20);

  const row = page.getByTestId("adg-row-3");
  await row.scrollIntoViewIfNeeded();
  const beforeRow = (await row.boundingBox())?.height ?? 0;
  await cell(page, 3, "email").scrollIntoViewIfNeeded();
  const rowCellBox = await cell(page, 3, "email").boundingBox();

  if (!rowCellBox) {
    throw new Error("Expected the email cell to have a box");
  }

  await page.mouse.move(rowCellBox.x + rowCellBox.width / 2, rowCellBox.y + rowCellBox.height - 2);
  await page.mouse.down();
  await page.mouse.move(rowCellBox.x + rowCellBox.width / 2, rowCellBox.y + rowCellBox.height + 26);
  await page.mouse.up();

  const afterRow = (await row.boundingBox())?.height ?? 0;
  expect(afterRow).toBeGreaterThan(beforeRow + 15);

  // The header handles still exist and stay keyboard operable.
  await page.getByRole("separator", { name: "Resize Name column" }).focus();
  await page.keyboard.press("ArrowRight");
  expect((await header.boundingBox())?.width ?? 0).toBeGreaterThan(afterColumn);
});

test("keeps a resized column width across a sorted view change", async ({ page }) => {
  await page.goto("/");

  const header = page.getByTestId("adg-header-name");
  const before = (await header.boundingBox())?.width ?? 0;
  const handle = page.getByRole("separator", { name: "Resize Name column" });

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

test("pins and unpins the header row and the row-header gutter", async ({ page }) => {
  await page.goto("/");

  expect(await computedStyle(page, "adg-header-name", "position")).toBe("sticky");
  expect(await computedStyle(page, "adg-rowhead-1", "position")).toBe("sticky");

  await page.getByTestId("adg-toggle-fixedColumnHeaders").uncheck();
  await page.getByTestId("adg-toggle-fixedRowHeaders").uncheck();

  // Unpinned headers keep a positioning context for their resize handles but
  // are no longer sticky.
  expect(await computedStyle(page, "adg-header-name", "position")).not.toBe("sticky");
  expect(await computedStyle(page, "adg-rowhead-1", "position")).not.toBe("sticky");

  // A frozen pane ignores a header that scrolls away with the rows.
  await page.getByRole("combobox", { name: "Frozen rows" }).selectOption("1");
  await page.getByRole("combobox", { name: "Frozen columns" }).selectOption("1");
  expect(await computedStyle(page, "adg-cell-1-name", "top")).toBe("0px");
  expect(await computedStyle(page, "adg-cell-1-name", "left")).toBe("0px");

  await page.getByTestId("adg-toggle-fixedColumnHeaders").check();
  await page.getByTestId("adg-toggle-fixedRowHeaders").check();
  expect(await computedStyle(page, "adg-cell-1-name", "top")).toBe("38px");
  expect(await computedStyle(page, "adg-cell-1-name", "left")).toBe("54px");

  // The fixed toggles are unavailable while their header is hidden.
  await page.getByTestId("adg-toggle-rowHeaders").uncheck();
  await expect(page.getByTestId("adg-toggle-fixedRowHeaders")).toBeDisabled();
  await page.getByTestId("adg-toggle-rowHeaders").check();
  await expect(page.getByTestId("adg-toggle-fixedRowHeaders")).toBeEnabled();
});

test("disables editing and range selection without leaving broken keys", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("adg-toggle-editing").uncheck();

  await cell(page, 1, "name").click();
  await page.keyboard.press("F2");
  await expect(page.getByRole("textbox", { name: "Edit name" })).toHaveCount(0);

  await cell(page, 1, "name").dblclick();
  await expect(page.getByRole("textbox", { name: "Edit name" })).toHaveCount(0);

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

test("disables copy and undo shortcuts", async ({ page, context }) => {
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
  const input = page.getByRole("textbox", { name: "Edit name" });
  await input.fill("Undo Toggle");
  await input.press("Enter");
  await expect(cell(page, 1, "name")).toHaveText("Undo Toggle");

  await page.getByTestId("adg-toggle-undo").uncheck();
  await cell(page, 1, "name").click();
  await page.keyboard.press(`${modifier}+Z`);
  await expect(cell(page, 1, "name")).toHaveText("Undo Toggle");

  await page.getByTestId("adg-toggle-undo").check();
  await cell(page, 1, "name").click();
  await page.keyboard.press(`${modifier}+Z`);
  await expect(cell(page, 1, "name")).toHaveText("Radia Turing");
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

  await page.getByTestId("adg-corner-select-all").click();
  await expect(page.getByTestId("adg-status-range")).toHaveText("100 × 10");

  await page.getByTestId("adg-toggle-rowSelection").uncheck();
  await expect(page.getByTestId("adg-rowhead-2")).toHaveClass(/is-static/);

  await page.getByTestId("adg-toggle-rowSelection").check();
  await page.getByTestId("adg-rowhead-2").click();
  await expect(page.getByTestId("adg-status-range")).toHaveText("1 × 10");
});

test("keeps every existing example available", async ({ page }) => {
  await page.goto("/");

  for (const [tab, grid] of [
    ["Basic", "Basic example people"],
    ["shadcn/ui", "shadcn example people"],
    ["Excel", "Excel-style sheet"],
    ["Headers", "Excel-style header example"],
  ] as const) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByRole("grid", { name: grid })).toBeVisible();
  }

  await page.getByRole("tab", { name: "Advanced Data Grid" }).click();
  await expect(page.getByRole("grid", GRID)).toBeVisible();
});

test("survives toggling every feature off and back on", async ({ page }) => {
  await page.goto("/");

  const toggles = [
    "editing",
    "rangeSelection",
    "rowSelection",
    "columnSelection",
    "copy",
    "cut",
    "paste",
    "undo",
    "redo",
    "rowHeaders",
    "columnHeaders",
    "cornerHeader",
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
  await expect(page.getByTestId("adg-header-name")).toHaveCount(0);

  for (const toggle of toggles) {
    await page.getByTestId(`adg-toggle-${toggle}`).check();
  }

  await cell(page, 1, "name").click();
  await page.keyboard.press("F2");
  await expect(page.getByRole("textbox", { name: "Edit name" })).toBeVisible();
});
