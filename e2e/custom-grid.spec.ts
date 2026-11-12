import { expect, test, type Page } from "@playwright/test";

function customCell(page: Page, rowId: number, columnId: string) {
  return page.locator(
    `[data-testid="custom-grid"] [data-row-id="${rowId}"][data-column-id="${columnId}"]`,
  );
}

test("renders the Custom Grid with application-owned markup and selection", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("tab", { name: "Custom Grid" }).click();

  await expect(page.getByRole("heading", { name: "Custom Grid" })).toBeVisible();
  await expect(page.getByRole("grid", { name: "Custom launch schedule" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Mission" })).toBeVisible();
  await expect(page.getByTestId("custom-grid").locator("tbody tr")).toHaveCount(6);
  await expect(page.getByTestId("custom-grid-selection")).toHaveText("1 / mission");
  await expect(customCell(page, 1, "mission")).toHaveAttribute("aria-selected", "true");
  await expect(customCell(page, 1, "mission")).toHaveAttribute("tabindex", "0");
  await expect(customCell(page, 1, "mission")).toHaveClass(/is-active/);
});

test("navigates with the keyboard and keeps selection and detail in sync", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Custom Grid" }).click();

  await customCell(page, 2, "vehicle").click();
  await expect(page.getByTestId("custom-grid-selection")).toHaveText("2 / vehicle");

  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("custom-grid-selection")).toHaveText("2 / window");
  await expect(customCell(page, 2, "window")).toBeFocused();

  await page.keyboard.press("End");
  await expect(page.getByTestId("custom-grid-selection")).toHaveText("2 / crew");

  await page.keyboard.press("Control+End");
  await expect(page.getByTestId("custom-grid-selection")).toHaveText("6 / crew");
  await expect(customCell(page, 6, "crew")).toBeFocused();

  await page.keyboard.press("Home");
  await expect(page.getByTestId("custom-grid-selection")).toHaveText("6 / mission");
});

test("uses public commands for custom selection controls", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Custom Grid" }).click();

  await page.getByRole("button", { name: "Select last row" }).click();
  await expect(page.getByTestId("custom-grid-selection")).toHaveText("6 / mission");
  await expect(customCell(page, 6, "mission")).toHaveAttribute("aria-selected", "true");

  await page.getByRole("button", { name: "Select first cell" }).click();
  await expect(page.getByTestId("custom-grid-selection")).toHaveText("1 / mission");
  await expect(customCell(page, 1, "mission")).toHaveAttribute("tabindex", "0");
});

test("stays read-only and does not install editing, clipboard, or resizing UI", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Custom Grid" }).click();

  const grid = page.getByTestId("custom-grid");
  await expect(grid).toHaveAttribute("aria-readonly", "true");

  await customCell(page, 1, "mission").click();
  await page.keyboard.press("F2");
  await expect(grid.getByRole("textbox")).toHaveCount(0);

  // The custom grid deliberately omits resize handles and row headers.
  await expect(grid.getByRole("separator")).toHaveCount(0);
  await expect(grid.locator("[data-data-grid-row-header]")).toHaveCount(0);
  await expect(page.locator(".custom-grid__detail")).toContainText(
    "No editing, clipboard, history",
  );
});

test("keeps the Prebuilt example as the default tab across switches", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Custom Grid" }).click();
  await expect(page.getByRole("tab", { name: "Custom Grid" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await page.getByRole("tab", { name: /Prebuilt DataGrid/ }).click();

  await expect(page.getByRole("tab", { name: /Prebuilt DataGrid/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("grid", { name: "Prebuilt employee grid" })).toBeVisible();
});
