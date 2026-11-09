import { expect, test } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

test("copies and pastes one cell with the native platform shortcut", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  await page.getByTestId("cell-1-name").click();
  await page.keyboard.press(`${modifier}+C`);

  await expect(page.getByTestId("status-clipboard")).toHaveText("Copied 1×1");

  await page.getByTestId("cell-1-role").click();
  await page.keyboard.press(`${modifier}+V`);

  await expect(page.getByTestId("cell-1-role")).toHaveText("Ada");
  await expect(page.getByTestId("status-clipboard")).toHaveText("Pasted 1×1 (1 change)");
});
