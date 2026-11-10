import { expect, test } from "@playwright/test";

test("switches between all ecosystem examples", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("tab", { name: "Advanced Data Grid" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("grid", { name: "Advanced employee grid" })).toBeVisible();

  await page.getByRole("tab", { name: "Basic" }).click();
  await expect(page.getByRole("tab", { name: "Basic" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("grid", { name: "Basic example people" })).toBeVisible();

  await page.getByRole("tab", { name: "shadcn/ui" }).click();
  await expect(page.getByRole("grid", { name: "shadcn example people" })).toBeVisible();

  await page.getByRole("tab", { name: "Ant Design" }).click();
  await expect(page.getByRole("grid", { name: "Ant Design orders" })).toBeVisible();

  await page.getByRole("tab", { name: "Material UI" }).click();
  await expect(page.getByRole("grid", { name: "MUI example people" })).toBeVisible();

  await page.getByRole("tab", { name: "RHF + Zod" }).click();
  await expect(page.getByRole("grid", { name: "React Hook Form people" })).toBeVisible();

  await page.getByRole("tab", { name: "Excel" }).click();
  await expect(page.getByRole("grid", { name: "Excel-style sheet" })).toBeVisible();

  await page.getByRole("tab", { name: "Resize" }).click();
  await expect(page.getByRole("grid", { name: "Resizable example" })).toBeVisible();

  await page.getByRole("tab", { name: "Headers" }).click();
  await expect(page.getByRole("grid", { name: "Excel-style header example" })).toBeVisible();
});

test("edits the basic example", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Basic" }).click();

  const cell = page.getByTestId("basic-eco-cell-1-name");
  await cell.click();
  await page.keyboard.press("F2");

  const input = page.getByRole("textbox", { name: "Edit basic cell" });
  await input.fill("Ada Basic");
  await input.press("Enter");

  await expect(cell).toHaveText("Ada Basic");
});

test("edits shadcn text, select, and popover editors", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "shadcn/ui" }).click();

  const nameCell = page.getByTestId("shadcn-cell-1-name");
  await nameCell.click();
  await page.keyboard.press("F2");
  const nameInput = page.getByRole("textbox", { name: "Edit shadcn name" });
  await nameInput.fill("Ada shadcn");
  await nameInput.press("Enter");
  await expect(nameCell).toHaveText("Ada shadcn");

  const roleCell = page.getByTestId("shadcn-cell-1-role");
  await roleCell.click();
  await page.keyboard.press("F2");
  await page.getByRole("combobox", { name: "Edit shadcn role" }).click();
  await page.getByRole("option", { name: "Designer" }).click();
  await expect(roleCell).toHaveText("Designer");

  const teamCell = page.getByTestId("shadcn-cell-1-team");
  await teamCell.click();
  await page.keyboard.press("F2");
  const teamInput = page.getByRole("textbox", { name: "Edit shadcn team" });
  await teamInput.fill("Growth");
  await teamInput.press("Enter");
  await expect(teamCell).toHaveText("Growth");
});

test("edits Ant Design text and select editors", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Ant Design" }).click();

  const productCell = page.getByTestId("antd-cell-1-product");
  await productCell.click();
  await page.keyboard.press("F2");
  const productInput = page.getByRole("textbox", { name: "Edit Ant Design product" });
  await productInput.fill("Notebook Pro");
  await productInput.press("Enter");
  await expect(productCell).toHaveText("Notebook Pro");

  const statusCell = page.getByTestId("antd-cell-1-status");
  await statusCell.click();
  await page.keyboard.press("F2");
  await page.getByRole("combobox", { name: "Edit Ant Design status" }).click();
  await page.getByTitle("Shipped").click();
  await expect(statusCell).toHaveText("Shipped");
});

test("edits MUI text and select editors", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Material UI" }).click();

  const nameCell = page.getByTestId("mui-cell-1-name");
  await nameCell.click();
  await page.keyboard.press("F2");
  const nameInput = page.getByRole("textbox", { name: "Edit MUI name" });
  await nameInput.fill("Ada MUI");
  await nameInput.press("Enter");
  await expect(nameCell).toHaveText("Ada MUI");

  const roleCell = page.getByTestId("mui-cell-1-role");
  await roleCell.click();
  await page.keyboard.press("F2");
  await page.getByRole("combobox", { name: "Edit MUI role" }).click();
  await page.getByRole("option", { name: "Designer" }).click();
  await expect(roleCell).toHaveText("Designer");
});

test("integrates React Hook Form and Zod errors and submission", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "RHF + Zod" }).click();

  const emailCell = page.getByTestId("rhf-cell-1-email");
  await emailCell.click();
  await page.keyboard.press("F2");
  const emailInput = page.getByRole("textbox", { name: "Edit form field" });
  await emailInput.fill("not-an-email");
  await emailInput.press("Enter");

  await expect(page.getByRole("alert")).toContainText("Enter a valid email");

  await page.getByRole("button", { name: "Submit form" }).click();
  await expect(page.getByRole("alert")).toContainText("Enter a valid email");

  await emailCell.click();
  await page.keyboard.press("F2");
  const retryInput = page.getByRole("textbox", { name: "Edit form field" });
  await retryInput.fill("ada@example.com");
  await retryInput.press("Enter");

  await page.getByRole("button", { name: "Submit form" }).click();
  await expect(page.getByText("Submitted")).toBeVisible();
});

test("edits Ant Design number, date, and autocomplete editors", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Ant Design" }).click();

  const quantityCell = page.getByTestId("antd-cell-1-quantity");
  await quantityCell.click();
  await page.keyboard.press("F2");
  const quantityInput = page.getByRole("spinbutton", { name: "Edit Ant Design quantity" });
  await quantityInput.fill("5");
  await quantityInput.press("Enter");
  await expect(quantityCell).toHaveText("5");

  const dateCell = page.getByTestId("antd-cell-1-dueDate");
  await dateCell.click();
  await page.keyboard.press("F2");
  const dateInput = page.getByRole("textbox", { name: "Edit Ant Design due date" });
  await dateInput.fill("2026-12-01");
  await dateInput.press("Enter");
  await expect(dateCell).toHaveText("2026-12-01");

  const supplierCell = page.getByTestId("antd-cell-1-supplier");
  await supplierCell.click();
  await page.keyboard.press("F2");
  const supplierInput = page.getByRole("combobox", { name: "Edit Ant Design supplier" });
  await supplierInput.fill("Globex");
  await page.getByTitle("Globex").last().click();
  await expect(supplierCell).toHaveText("Globex");
});

test("edits MUI autocomplete editor", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Material UI" }).click();

  const teamCell = page.getByTestId("mui-cell-1-team");
  await teamCell.click();
  await page.keyboard.press("F2");
  const teamInput = page.getByRole("combobox", { name: "Edit MUI team" });
  await teamInput.fill("Platform");
  await teamInput.press("ArrowDown");
  await teamInput.press("Enter");
  await expect(teamCell).toHaveText("Platform");
});

test("validates and cancels shadcn name, quantity, and date editors", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "shadcn/ui" }).click();

  const nameCell = page.getByTestId("shadcn-cell-1-name");
  await nameCell.click();
  await page.keyboard.press("F2");
  const nameInput = page.getByRole("textbox", { name: "Edit shadcn name" });
  await nameInput.fill("");
  await nameInput.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Required");
  await nameInput.press("Escape");
  await expect(nameCell).toHaveText("Ada");

  const quantityCell = page.getByTestId("shadcn-cell-1-quantity");
  await quantityCell.click();
  await page.keyboard.press("F2");
  const quantityInput = page.getByRole("spinbutton", { name: "Edit shadcn quantity" });
  await quantityInput.fill("0");
  await quantityInput.press("Enter");
  await expect(page.getByRole("alert")).toContainText("greater than zero");
  await quantityInput.press("Escape");
  await expect(quantityCell).toHaveText("4");

  await quantityCell.click();
  await page.keyboard.press("F2");
  const validQuantity = page.getByRole("spinbutton", { name: "Edit shadcn quantity" });
  await validQuantity.fill("3");
  await validQuantity.press("Enter");
  await expect(quantityCell).toHaveText("3");

  const dateCell = page.getByTestId("shadcn-cell-1-dueDate");
  await dateCell.click();
  await page.keyboard.press("F2");
  const dateInput = page.getByLabel("Edit shadcn due date");
  await dateInput.fill("2026-12-10");
  await expect(dateCell).toHaveText("2026-12-10");
});

test("validates and cancels Ant Design product and quantity editors", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Ant Design" }).click();

  const productCell = page.getByTestId("antd-cell-1-product");
  await productCell.click();
  await page.keyboard.press("F2");
  const productInput = page.getByRole("textbox", { name: "Edit Ant Design product" });
  await productInput.fill("");
  await productInput.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Required");
  await productInput.press("Escape");
  await expect(productCell).toHaveText("Notebook");

  const quantityCell = page.getByTestId("antd-cell-1-quantity");
  await quantityCell.click();
  await page.keyboard.press("F2");
  const quantityInput = page.getByRole("spinbutton", { name: "Edit Ant Design quantity" });
  await quantityInput.fill("2");
  await quantityInput.press("Enter");
  await expect(quantityCell).toHaveText("2");
});

test("validates and cancels MUI name, quantity, and date editors", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Material UI" }).click();

  const nameCell = page.getByTestId("mui-cell-1-name");
  await nameCell.click();
  await page.keyboard.press("F2");
  const nameInput = page.getByRole("textbox", { name: "Edit MUI name" });
  await nameInput.fill("");
  await nameInput.press("Enter");
  await expect(page.getByText("Required")).toBeVisible();
  await nameInput.press("Escape");
  await expect(nameCell).toHaveText("Ada");

  const quantityCell = page.getByTestId("mui-cell-1-quantity");
  await quantityCell.click();
  await page.keyboard.press("F2");
  const quantityInput = page.getByRole("spinbutton", { name: "Edit MUI quantity" });
  await quantityInput.fill("0");
  await quantityInput.press("Enter");
  await expect(page.getByText("Quantity must be greater than zero")).toBeVisible();
  await quantityInput.press("Escape");
  await expect(quantityCell).toHaveText("4");

  await quantityCell.click();
  await page.keyboard.press("F2");
  const validQuantity = page.getByRole("spinbutton", { name: "Edit MUI quantity" });
  await validQuantity.fill("3");
  await validQuantity.press("Enter");
  await expect(quantityCell).toHaveText("3");

  const dateCell = page.getByTestId("mui-cell-1-dueDate");
  await dateCell.click();
  await page.keyboard.press("F2");
  const dateInput = page.getByLabel("Edit MUI due date");
  await dateInput.fill("2026-12-12");
  await expect(dateCell).toHaveText("2026-12-12");
});

test("Tab from a MUI editor commits and moves without grid key interception", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Material UI" }).click();

  const nameCell = page.getByTestId("mui-cell-1-name");
  await nameCell.click();
  await page.keyboard.press("F2");

  const input = page.getByRole("textbox", { name: "Edit MUI name" });
  await input.fill("Ada Tab");
  await input.press("Tab");

  await expect(nameCell).toHaveText("Ada Tab");
  await expect(page.getByTestId("mui-cell-1-role")).toBeFocused();
});

test("double-click makes every ecosystem example editable", async ({ page }) => {
  await page.goto("/");

  const cases = [
    { tab: "Basic", cell: "basic-eco-cell-1-name", editor: "Edit basic cell" },
    { tab: "shadcn/ui", cell: "shadcn-cell-1-name", editor: "Edit shadcn name" },
    { tab: "Ant Design", cell: "antd-cell-1-product", editor: "Edit Ant Design product" },
    { tab: "Material UI", cell: "mui-cell-1-name", editor: "Edit MUI name" },
    { tab: "RHF + Zod", cell: "rhf-cell-1-name", editor: "Edit form field" },
  ];

  for (const item of cases) {
    await page.getByRole("tab", { name: item.tab }).click();
    await page.getByTestId(item.cell).dblclick();
    const editor = page.getByRole("textbox", { name: item.editor });
    await expect(editor).toBeVisible();
    await editor.press("Escape");
  }
});

test("keeps shadcn row height and commits when moving to another cell or outside", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "shadcn/ui" }).click();

  const nameCell = page.getByTestId("shadcn-cell-1-name");
  const roleCell = page.getByTestId("shadcn-cell-1-role");
  const beforeHeight = (await nameCell.boundingBox())?.height ?? 0;

  await nameCell.dblclick();

  const input = page.getByRole("textbox", { name: "Edit shadcn name" });
  await input.fill("Ada Focus");
  const duringHeight = (await nameCell.boundingBox())?.height ?? 0;

  expect(duringHeight).toBeCloseTo(beforeHeight, 0);

  await roleCell.click();

  await expect(nameCell).toHaveText("Ada Focus");
  await expect(roleCell).toBeFocused();

  await roleCell.dblclick();
  await expect(page.getByRole("combobox", { name: "Edit shadcn role" })).toBeVisible();

  await page.getByRole("heading", { name: "shadcn/ui" }).click();

  await expect(roleCell).not.toBeFocused();
  await expect(roleCell).toHaveAttribute("aria-selected", "false");
});

test("uses MUI dark palette text color for editors", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.getByRole("tab", { name: "Material UI" }).click();

  await page.getByTestId("mui-cell-1-name").dblclick();
  const input = page.getByRole("textbox", { name: "Edit MUI name" });
  await expect(input).toBeVisible();

  const color = await input.evaluate((element) => getComputedStyle(element).color);

  expect(color).not.toBe("rgb(0, 0, 0)");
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

test("resizes playground columns and rows and resets dimensions", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Resize" }).click();

  await expect(page.getByRole("rowheader", { name: "Row 1" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Row headers" })).toBeVisible();

  const columnHandle = page.getByRole("separator", { name: "Resize name column" });
  const rowHandle = page.getByRole("separator", { name: "Resize row 1" });

  await expect(columnHandle).toHaveAttribute("aria-valuenow", "160");
  await expect(rowHandle).toHaveAttribute("aria-valuenow", "42");

  const columnBox = await columnHandle.boundingBox();

  if (!columnBox) {
    throw new Error("Expected column resize handle to have a bounding box");
  }

  await page.mouse.move(columnBox.x + columnBox.width / 2, columnBox.y + columnBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(columnBox.x + columnBox.width / 2 + 70, columnBox.y + columnBox.height / 2);
  await page.mouse.up();

  await expect(columnHandle).toHaveAttribute("aria-valuenow", "220");

  await rowHandle.scrollIntoViewIfNeeded();
  const rowBox = await rowHandle.boundingBox();

  if (!rowBox) {
    throw new Error("Expected row resize handle to have a bounding box");
  }

  await page.mouse.move(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2 + 20);
  await page.mouse.up();

  await expect(rowHandle).toHaveAttribute("aria-valuenow", "62");

  await page.getByRole("button", { name: "Reset sizes" }).click();
  await expect(columnHandle).toHaveAttribute("aria-valuenow", "160");
  await expect(rowHandle).toHaveAttribute("aria-valuenow", "42");

  const nameCell = page.getByTestId("resize-cell-1-name");
  await nameCell.dblclick();
  const editor = page.getByRole("textbox", { name: "Edit resize name" });
  await editor.fill("Ada Resized");
  await editor.press("Enter");
  await expect(nameCell).toHaveText("Ada Resized");
});

test("resizes from cell column borders and row bottom borders", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Resize" }).click();

  const columnHandle = page.getByRole("separator", { name: "Resize name column" });
  const cellColumnHandle = page.getByTestId("resize-cell-column-1-name");
  await cellColumnHandle.scrollIntoViewIfNeeded();
  const cellColumnBox = await cellColumnHandle.boundingBox();

  if (!cellColumnBox) {
    throw new Error("Expected the cell-edge column handle");
  }

  await page.mouse.move(
    cellColumnBox.x + cellColumnBox.width / 2,
    cellColumnBox.y + cellColumnBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    cellColumnBox.x + cellColumnBox.width / 2 + 40,
    cellColumnBox.y + cellColumnBox.height / 2,
  );
  await page.mouse.up();
  await expect(columnHandle).toHaveAttribute("aria-valuenow", "200");

  const rowEdgeHandle = page.getByTestId("resize-cell-row-1");
  await rowEdgeHandle.scrollIntoViewIfNeeded();
  const rowEdgeBox = await rowEdgeHandle.boundingBox();

  if (!rowEdgeBox) {
    throw new Error("Expected the cell-edge row handle");
  }

  await page.mouse.move(rowEdgeBox.x + rowEdgeBox.width / 2, rowEdgeBox.y + rowEdgeBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    rowEdgeBox.x + rowEdgeBox.width / 2,
    rowEdgeBox.y + rowEdgeBox.height / 2 + 10,
  );
  await page.mouse.up();
  await expect(page.getByRole("separator", { name: "Resize row 1" })).toHaveAttribute(
    "aria-valuenow",
    "52",
  );
});

test("selects rows, columns, and all cells from Excel-style headers", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Headers" }).click();
  const grid = page.getByRole("grid", { name: "Excel-style header example" });

  await expect(grid.getByRole("columnheader", { name: "A", exact: true })).toBeVisible();
  await expect(grid.getByRole("columnheader", { name: "B", exact: true })).toBeVisible();
  await expect(grid.getByRole("columnheader", { name: "C", exact: true })).toBeVisible();
  await expect(grid.getByRole("rowheader", { name: "1", exact: true })).toBeVisible();
  await expect(grid.getByRole("rowheader", { name: "2", exact: true })).toBeVisible();
  await expect(grid.getByRole("columnheader", { name: "Select entire grid" })).toBeVisible();

  await grid.getByRole("rowheader", { name: "2", exact: true }).click();
  await expect(page.getByTestId("headers-cell-2-task")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("headers-cell-2-owner")).toHaveAttribute("aria-selected", "true");
  await expect(grid.getByRole("rowheader", { name: "2", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await grid.getByRole("columnheader", { name: "B", exact: true }).click();
  await expect(page.getByTestId("headers-cell-1-owner")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("headers-cell-2-owner")).toHaveAttribute("aria-selected", "true");
  await expect(grid.getByRole("columnheader", { name: "B", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await grid.getByRole("columnheader", { name: "Select entire grid" }).click();
  await expect(grid.getByRole("rowheader", { name: "1", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(grid.getByRole("columnheader", { name: "C", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(grid.getByRole("columnheader", { name: "Select entire grid" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("drags across headers and toggles sticky spreadsheet header modes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Headers" }).click();
  const grid = page.getByRole("grid", { name: "Excel-style header example" });

  const row1 = grid.getByRole("rowheader", { name: "1", exact: true });
  const row2 = grid.getByRole("rowheader", { name: "2", exact: true });
  await row2.scrollIntoViewIfNeeded();
  const row1Box = await row1.boundingBox();
  const row2Box = await row2.boundingBox();

  if (!row1Box || !row2Box) {
    throw new Error("Expected header bounds");
  }

  await page.mouse.move(row1Box.x + row1Box.width / 2, row1Box.y + row1Box.height / 2);
  await page.mouse.down();
  await page.mouse.move(row2Box.x + row2Box.width / 2, row2Box.y + row2Box.height / 2);
  await page.mouse.up();

  await expect(row1).toHaveAttribute("aria-selected", "true");
  await expect(row2).toHaveAttribute("aria-selected", "true");

  const columnA = grid.getByRole("columnheader", { name: "A", exact: true });
  const columnB = grid.getByRole("columnheader", { name: "B", exact: true });
  await columnA.scrollIntoViewIfNeeded();
  const columnABox = await columnA.boundingBox();
  const columnBBox = await columnB.boundingBox();

  if (!columnABox || !columnBBox) {
    throw new Error("Expected column header bounds");
  }

  await page.mouse.move(columnABox.x + columnABox.width / 2, columnABox.y + columnABox.height / 2);
  await page.mouse.down();
  await page.mouse.move(columnBBox.x + columnBBox.width / 2, columnBBox.y + columnBBox.height / 2);
  await page.mouse.up();

  await expect(columnA).toHaveAttribute("aria-selected", "true");
  await expect(columnB).toHaveAttribute("aria-selected", "true");

  await expect(grid.getByRole("columnheader", { name: "A", exact: true })).toHaveCSS(
    "position",
    "sticky",
  );
  await expect(grid.getByRole("rowheader", { name: "1", exact: true })).toHaveCSS(
    "position",
    "sticky",
  );
  await expect(grid.getByRole("columnheader", { name: "Select entire grid" })).toHaveCSS(
    "position",
    "sticky",
  );

  const scroll = page.locator(".headers-scroll");
  const scrollBox = await scroll.boundingBox();

  await scroll.evaluate((element) => {
    element.scrollTop = 40;
    element.scrollLeft = 120;
  });
  await page.waitForTimeout(100);

  const columnAAfter = await columnA.boundingBox();
  const rowHeaderAfter = await row1.boundingBox();
  const cornerAfter = await grid
    .getByRole("columnheader", { name: "Select entire grid" })
    .boundingBox();

  if (!scrollBox || !columnAAfter || !rowHeaderAfter || !cornerAfter) {
    throw new Error("Expected header measurements");
  }

  expect(Math.abs(columnAAfter.y - scrollBox.y)).toBeLessThan(4);
  expect(Math.abs(rowHeaderAfter.x - scrollBox.x)).toBeLessThan(4);
  expect(Math.abs(cornerAfter.x - scrollBox.x)).toBeLessThan(4);
  expect(Math.abs(cornerAfter.y - scrollBox.y)).toBeLessThan(4);

  await page.getByLabel("Row headers").uncheck();
  await expect(grid.getByRole("rowheader", { name: "1", exact: true })).toHaveCount(0);
  await expect(grid.getByRole("columnheader", { name: "A", exact: true })).toBeVisible();
  await expect(grid.getByRole("columnheader", { name: "Select entire grid" })).toHaveCount(0);

  await page.getByLabel("Column headers").uncheck();
  await expect(grid.getByRole("columnheader", { name: "A", exact: true })).toHaveCount(0);
  await expect(grid.getByRole("rowheader", { name: "1", exact: true })).toHaveCount(0);

  await page.getByLabel("Row headers").check();
  await page.getByLabel("Column headers").check();
  await expect(grid.getByRole("columnheader", { name: "A", exact: true })).toBeVisible();
  await expect(grid.getByRole("rowheader", { name: "1", exact: true })).toBeVisible();
  await expect(grid.getByRole("columnheader", { name: "Select entire grid" })).toBeVisible();
});
