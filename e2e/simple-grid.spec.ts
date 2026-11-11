import { expect, test } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

test("renders the Simple API grid and keeps one instance across rerenders", async ({ page }) => {
  await page.goto("/");

  const grid = page.getByTestId("simple-grid");
  const instanceCount = page.getByTestId("simple-instance-count");
  const firstName = grid.locator('[data-row-id="1"][data-column-id="name"]');
  const firstEmail = grid.locator('[data-row-id="1"][data-column-id="email"]');

  await expect(grid).toBeVisible();
  await expect(grid).toHaveAttribute("role", "grid");
  await expect(grid.getByRole("columnheader", { name: "Teammate" })).toBeVisible();
  await expect(firstName).toContainText("Ada Lovelace");
  await expect(grid.locator('[data-row-id="1"][data-column-id="joined"]')).toContainText(
    "Jan 15, 2024",
  );
  await expect(instanceCount).toHaveText("1");

  await firstName.click();
  await expect(firstName).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("ArrowRight");
  await expect(firstEmail).toHaveAttribute("aria-selected", "true");
  await expect(firstEmail).toBeFocused();

  await page.getByRole("button", { name: "Rerender parent" }).click();
  await expect(instanceCount).toHaveText("1");
  await expect(firstEmail).toHaveAttribute("aria-selected", "true");

  await page.getByRole("button", { name: "Reorder rows" }).click();
  await expect(grid.locator("tbody tr[data-row-id]").first()).toHaveAttribute("data-row-id", "2");
  await expect(instanceCount).toHaveText("1");
  await expect(firstEmail).toHaveAttribute("aria-selected", "true");
});

test("edits Simple API columns through default and custom editors", async ({ page }) => {
  await page.goto("/");

  const grid = page.getByTestId("simple-editors-grid");
  const cell = (rowId: number, columnId: string) =>
    grid.locator(`[data-row-id="${rowId}"][data-column-id="${columnId}"]`);

  await cell(1, "name").click();
  await page.keyboard.press("F2");
  const nameEditor = page.getByRole("textbox", { name: "Edit Teammate" });
  await expect(nameEditor).toBeFocused();
  await nameEditor.fill("Ada L.");
  await page.keyboard.press("Enter");
  await expect(cell(1, "name")).toContainText("Ada L.");

  await cell(1, "email").click();
  await page.keyboard.press("F2");
  const emailEditor = page.getByRole("textbox", { name: "Edit email with custom editor" });
  await expect(emailEditor).toBeFocused();
  await emailEditor.fill("ada@lovelace.example");
  await page.keyboard.press("Enter");
  await expect(cell(1, "email")).toContainText("ada@lovelace.example");

  await cell(1, "age").click();
  await page.keyboard.press("F2");
  const ageEditor = page.getByRole("spinbutton", { name: "Edit Age" });
  await ageEditor.fill("40");
  await page.keyboard.press("Enter");
  await expect(cell(1, "age")).toContainText("40");

  await cell(1, "team").click();
  await page.keyboard.press("F2");
  await page.getByRole("combobox", { name: "Edit Team" }).selectOption({ label: "Design" });
  await expect(cell(1, "team")).toContainText("Design");

  await cell(1, "joined").click();
  await page.keyboard.press("F2");
  const dateEditor = page.getByLabel("Edit Joined");
  await dateEditor.fill("2025-02-03");
  await page.keyboard.press("Enter");
  await expect(cell(1, "joined")).toContainText("2025-02-03");

  await cell(1, "active").click();
  await page.keyboard.press("F2");
  await page.getByRole("checkbox", { name: "Edit Active" }).click();
  await expect(cell(1, "active")).toContainText("No");

  await cell(1, "id").click();
  await page.keyboard.press("F2");
  await expect(page.getByRole("spinbutton", { name: "Edit Id" })).toHaveCount(0);
});

test("configures Simple API features and recreates only for capability changes", async ({
  page,
}) => {
  await page.goto("/");

  const grid = page.getByTestId("simple-feature-grid");
  const instances = page.getByTestId("simple-feature-instances");

  await expect(grid).toBeVisible();
  await expect(instances).toHaveText("1");
  await expect(page.getByRole("separator", { name: "Resize Task column" })).toBeVisible();

  await page.getByLabel("Column resize").uncheck();
  await expect(page.getByRole("separator", { name: "Resize Task column" })).toHaveCount(0);
  await expect(instances).toHaveText("1");

  await page.getByLabel("History").uncheck();
  await expect(instances).toHaveText("2");
  await expect(page.getByText("History off")).toBeVisible();
});

test("composes Simple API cells, headers, rows, and custom editors", async ({ page }) => {
  await page.goto("/");

  const grid = page.getByTestId("simple-customization-grid");

  await expect(grid).toBeVisible();
  await expect(page.getByRole("columnheader", { name: /Customer/ })).toBeVisible();
  await expect(page.getByRole("separator", { name: "Resize Customer column" })).toBeVisible();
  await expect(grid.locator(".simple-custom-header-cell")).toHaveAttribute(
    "data-column",
    "customer",
  );
  await expect(grid.locator(".shipment-status").first()).toHaveText("Ready");
  await expect(grid.locator(".simple-custom-row-heading").first()).toContainText("01");

  const statusCell = grid.locator('[data-row-id="2"][data-column-id="status"]');
  await statusCell.click();
  await expect(page.getByTestId("simple-customization-selection")).toContainText("2/status");

  const notesCell = grid.locator('[data-row-id="1"][data-column-id="notes"]');
  await notesCell.click();
  await notesCell.press("F2");

  const editor = page.getByRole("textbox", { name: "Custom notes editor" });
  await expect(editor).toBeVisible();
  await editor.fill("Dock B");
  await editor.press("Enter");

  await expect(notesCell).toContainText("Dock B");
});

test("copies, pastes, and undoes through Simple feature composition", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  const grid = page.getByTestId("simple-feature-grid");
  const title = (rowId: number) => grid.locator(`[data-row-id="${rowId}"][data-column-id="title"]`);

  await title(1).click();
  await page.keyboard.press(`${modifier}+C`);
  await title(2).click();
  await page.keyboard.press(`${modifier}+V`);

  await expect(title(2)).toContainText("Draft the release notes");
  await expect(page.getByTestId("simple-feature-undo")).toBeEnabled();

  await page.getByTestId("simple-feature-undo").click();
  await expect(title(2)).toContainText("Review accessibility tree");
  await expect(page.getByTestId("simple-feature-redo")).toBeEnabled();
});
