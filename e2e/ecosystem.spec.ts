import { expect, test } from "@playwright/test";

test("shows the Prebuilt DataGrid and Excel examples", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("tab", { name: /Prebuilt DataGrid/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("grid", { name: "Prebuilt employee grid" })).toBeVisible();

  await page.getByRole("tab", { name: "Excel" }).click();
  await expect(page.getByRole("tab", { name: "Excel" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("grid", { name: "Excel-style sheet" })).toBeVisible();
});

test("edits the Excel-style sheet with a blue spreadsheet selection", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Excel" }).click();

  const grid = page.getByRole("grid", { name: "Excel-style sheet" });
  await expect(grid).toBeVisible();
  await expect(grid).toHaveCSS("background-color", "rgb(255, 255, 255)");

  const itemCell = page.getByTestId("excel-sheet-cell-1-item");
  await itemCell.dblclick();
  const itemInput = page.getByRole("textbox", { name: "Edit Excel item" });
  await expect(itemInput).toBeVisible();
  await expect(page.locator(".excel-sheet-editor")).toHaveCSS(
    "box-shadow",
    "rgb(49, 87, 213) 0px 0px 0px 2px inset",
  );
  await itemInput.fill("Notebook Pro");
  await itemInput.press("Enter");
  await expect(itemCell).toHaveText("Notebook Pro");

  const quantityCell = page.getByTestId("excel-sheet-cell-1-quantity");
  await quantityCell.dblclick();
  const quantityInput = page.getByRole("spinbutton", { name: "Edit Excel quantity" });
  await quantityInput.fill("8");
  await quantityInput.press("Enter");
  await expect(quantityCell).toHaveText("8");

  const statusCell = page.getByTestId("excel-sheet-cell-1-status");
  await statusCell.dblclick();
  await page.getByRole("combobox", { name: "Edit Excel status" }).selectOption("Done");
  await expect(statusCell).toHaveText("Done");
});

test("Excel-style sheet follows the playground dark theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.getByRole("tab", { name: "Excel" }).click();

  const grid = page.getByRole("grid", { name: "Excel-style sheet" });
  await expect(grid).toHaveCSS("background-color", "rgb(22, 26, 33)");

  await page.getByTestId("excel-sheet-cell-1-item").dblclick();
  const input = page.getByRole("textbox", { name: "Edit Excel item" });
  await expect(input).toHaveCSS("color", "rgb(242, 244, 247)");
  await expect(page.locator(".excel-sheet-editor")).toHaveCSS(
    "box-shadow",
    "rgb(145, 167, 255) 0px 0px 0px 2px inset",
  );
});

test("keeps Excel sheet text aligned between view and edit mode", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Excel" }).click();

  const cell = page.getByTestId("excel-sheet-cell-2-status");
  const contentLeft = () =>
    cell.evaluate((td) => {
      const child = td.querySelector("span, select");

      if (!child) {
        return 0;
      }

      const rect = child.getBoundingClientRect();
      return rect.left + Number.parseFloat(getComputedStyle(child).paddingLeft);
    });

  const viewLeft = await contentLeft();
  await cell.dblclick();
  const editLeft = await contentLeft();

  expect(Math.abs(editLeft - viewLeft)).toBeLessThan(1.5);
});

test("edits the Excel multi-select tags column", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Excel" }).click();

  const tagsCell = page.getByTestId("excel-sheet-cell-1-tags");
  await tagsCell.dblclick();

  const menu = page.getByRole("listbox", { name: "Excel tags" });
  await expect(menu).toBeVisible();

  await page.getByRole("checkbox", { name: "Review" }).check();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(tagsCell).toHaveText("Urgent, QA, Review");

  await tagsCell.dblclick();
  await page.getByRole("checkbox", { name: "Urgent" }).uncheck();
  await page.keyboard.press("Escape");
  await expect(tagsCell).toHaveText("Urgent, QA, Review");
});
