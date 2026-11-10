import { expect, test } from "@playwright/test";

test("renders a headless grid owned by the application", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("grid", { name: "People", exact: true })).toBeVisible();
  await expect(page.getByTestId("status-active")).toHaveText("1 / name");
  await expect(page.getByTestId("cell-1-name")).toHaveAttribute("aria-selected", "true");
});

test("navigates, edits, commits with Tab, and restores focus", async ({ page }) => {
  await page.goto("/");

  const nameCell = page.getByTestId("cell-1-name");
  const roleCell = page.getByTestId("cell-1-role");

  await nameCell.click();
  await expect(nameCell).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("ArrowRight");
  await expect(roleCell).toHaveAttribute("aria-selected", "true");
  await expect(roleCell).toBeFocused();

  await page.keyboard.press("ArrowLeft");
  await expect(nameCell).toBeFocused();

  await page.keyboard.press("F2");

  const editor = page.getByRole("textbox", { name: "Edit cell" });

  await expect(editor).toBeFocused();
  await editor.fill("Ada Lovelace");

  await page.keyboard.press("Tab");

  await expect(nameCell).toContainText("Ada Lovelace");
  await expect(roleCell).toBeFocused();
  await expect(page.getByTestId("status-editing")).toHaveText("none");
});

test("cancels editing without changing data", async ({ page }) => {
  await page.goto("/");

  const nameCell = page.getByTestId("cell-1-name");

  await nameCell.click();
  await page.keyboard.press("F2");

  const editor = page.getByRole("textbox", { name: "Edit cell" });

  await editor.fill("Changed");
  await page.keyboard.press("Escape");

  await expect(editor).toBeHidden();
  await expect(nameCell).toContainText("Ada");
  await expect(nameCell).toBeFocused();
});

test("shows validation failure and keeps the editor active", async ({ page }) => {
  await page.goto("/");

  const nameCell = page.getByTestId("cell-1-name");

  await nameCell.click();
  await page.keyboard.press("F2");

  const editor = page.getByRole("textbox", { name: "Edit cell" });

  await editor.fill("");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("alert")).toHaveText("name is required");
  await expect(editor).toBeVisible();
  await expect(page.getByTestId("status-editing")).toContainText("editing");

  await page.keyboard.press("Escape");

  await expect(editor).toBeHidden();
  await expect(nameCell).toContainText("Ada");
});

test("navigates into an off-window row and focuses it after mounting", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("virtual-cell-1-name").click();

  for (let index = 0; index < 7; index += 1) {
    await page.keyboard.press("ArrowDown");
  }

  await expect(page.getByTestId("virtual-status-active")).toHaveText("8 / name");

  await page.keyboard.press("ArrowDown");

  await expect(page.getByTestId("virtual-status-active")).toHaveText("9 / name");
  await expect(page.getByTestId("virtual-cell-9-name")).toBeVisible();
  await expect(page.getByTestId("virtual-cell-9-name")).toBeFocused();
});

test("rapid navigation focuses only the latest virtualized target", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("virtual-cell-1-name").click();

  await page.evaluate(() => {
    const grid = document.querySelector('[aria-label="Virtualized people"]');

    if (!(grid instanceof HTMLElement)) {
      throw new Error("Virtualized grid not found");
    }

    for (let index = 0; index < 20; index += 1) {
      grid.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        }),
      );
    }
  });

  await expect(page.getByTestId("virtual-status-active")).toHaveText("21 / name");
  await expect(page.getByTestId("virtual-cell-21-name")).toBeVisible();
  await expect(page.getByTestId("virtual-cell-21-name")).toBeFocused();
});

test("editing survives a virtual window change and restores editor focus", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("virtual-cell-1-name").click();
  await page.keyboard.press("F2");

  const editor = page.getByRole("textbox", { name: "Edit cell" });

  await expect(editor).toBeFocused();
  await editor.fill("Ada Virtual");

  await page.getByTestId("virtual-next").click();

  await expect(editor).toBeHidden();
  await expect(page.getByTestId("virtual-status-editing")).toContainText("1 / name");

  await page.getByTestId("virtual-prev").click();

  const remountedEditor = page.getByRole("textbox", { name: "Edit cell" });

  await expect(remountedEditor).toBeVisible();
  await expect(remountedEditor).toBeFocused();
  await expect(remountedEditor).toHaveValue("Ada Virtual");

  await page.keyboard.press("Enter");

  await expect(page.getByTestId("virtual-cell-1-name")).toContainText("Ada Virtual");
  await expect(page.getByTestId("virtual-status-editing")).toHaveText("none");
});

test("exposes grid semantics and editor validation relationships", async ({ page }) => {
  await page.goto("/");

  const grid = page.getByRole("grid", { name: "People", exact: true });

  await expect(grid).toBeVisible();
  await expect(grid).toHaveAttribute("aria-rowcount", "4");
  await expect(grid).toHaveAttribute("aria-colcount", "2");
  await expect(grid).toHaveAttribute("tabindex", "-1");
  await expect(grid).toHaveAttribute("aria-multiselectable", "true");
  await expect(grid).not.toHaveAttribute("aria-activedescendant");
  await expect(grid.getByRole("columnheader", { name: "Name" })).toBeVisible();

  const cell = page.getByTestId("cell-1-name");

  await expect(cell).toHaveAttribute("role", "gridcell");
  await expect(cell).toHaveAttribute("aria-colindex", "1");
  await expect(cell).toHaveAttribute("aria-selected", "true");
  await expect(cell).toHaveAttribute("tabindex", "0");

  await cell.click();
  await page.keyboard.press("F2");

  const editor = page.getByRole("textbox", { name: "Edit cell" });

  await expect(editor).toBeFocused();
  await expect(editor).toHaveAttribute("aria-invalid", "false");

  await editor.fill("");
  await page.keyboard.press("Enter");

  const error = page.getByRole("alert");

  await expect(error).toHaveText("name is required");
  await expect(editor).toHaveAttribute("aria-invalid", "true");
  await expect(error).toHaveAttribute("id", /.+/);

  const describedBy = await editor.getAttribute("aria-describedby");

  expect(describedBy).toBeTruthy();
  await expect(error).toHaveAttribute("id", describedBy ?? "");

  const invalidReferences = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[aria-describedby]")).flatMap((element) =>
      (element.getAttribute("aria-describedby") ?? "")
        .split(/\s+/)
        .filter(Boolean)
        .filter((id) => document.getElementById(id) === null),
    ),
  );

  expect(invalidReferences).toEqual([]);
});

test("supports Home, End, and Ctrl+End navigation", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("cell-1-name").click();

  await page.keyboard.press("End");
  await expect(page.getByTestId("cell-1-role")).toBeFocused();

  await page.keyboard.press("Home");
  await expect(page.getByTestId("cell-1-name")).toBeFocused();

  await page.keyboard.press("Control+End");
  await expect(page.getByTestId("cell-3-role")).toBeFocused();

  await page.keyboard.press("Control+Home");
  await expect(page.getByTestId("cell-1-name")).toBeFocused();
});

test("defers cell activation to double-click when configured", async ({ page }) => {
  await page.goto("/?activation=double-click");

  await expect(page.getByTestId("status-active")).toHaveText("1 / name");

  await page.getByTestId("cell-1-role").click();

  await expect(page.getByTestId("status-active")).toHaveText("1 / name");
  await expect(page.getByTestId("status-range")).toHaveText("none");

  await page.getByTestId("cell-1-role").dblclick();

  await expect(page.getByTestId("status-active")).toHaveText("1 / role");
  await expect(page.getByTestId("cell-1-role")).toBeFocused();

  await page.keyboard.press("ArrowDown");

  await expect(page.getByTestId("status-active")).toHaveText("2 / role");
  await expect(page.getByTestId("cell-2-role")).toBeFocused();
});

test("extends and collapses a range with Shift+Arrow", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("cell-1-name").click();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");

  await expect(page.getByTestId("status-range")).toHaveText("1/name → 2/role");

  for (const testId of ["cell-1-name", "cell-1-role", "cell-2-name", "cell-2-role"]) {
    await expect(page.getByTestId(testId)).toHaveAttribute("aria-selected", "true");
  }

  await expect(page.getByTestId("cell-2-role")).toHaveAttribute("tabindex", "0");
  await expect(page.getByTestId("cell-1-name")).toHaveAttribute("tabindex", "-1");

  await page.keyboard.press("ArrowLeft");

  await expect(page.getByTestId("status-range")).toHaveText("none");
  await expect(page.getByTestId("cell-2-name")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("cell-2-role")).toHaveAttribute("aria-selected", "false");
});

test("selects a rectangular range with pointer drag", async ({ page }) => {
  await page.goto("/");

  const first = page.getByTestId("cell-1-name");
  const last = page.getByTestId("cell-2-role");
  await first.scrollIntoViewIfNeeded();
  await last.scrollIntoViewIfNeeded();
  const firstBox = await first.boundingBox();
  const lastBox = await last.boundingBox();

  if (!firstBox || !lastBox) {
    throw new Error("Expected grid cells to have bounding boxes");
  }

  await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(lastBox.x + lastBox.width / 2, lastBox.y + lastBox.height / 2);
  await page.mouse.up();

  await expect(page.getByTestId("status-range")).toHaveText("1/name → 2/role");
  await expect(page.getByTestId("cell-2-role")).toBeFocused();

  for (const testId of ["cell-1-name", "cell-1-role", "cell-2-name", "cell-2-role"]) {
    await expect(page.getByTestId(testId)).toHaveAttribute("aria-selected", "true");
  }

  await page.getByTestId("cell-1-name").click();

  await expect(page.getByTestId("status-range")).toHaveText("1/name → 1/name");
  await expect(page.getByTestId("cell-2-role")).toHaveAttribute("aria-selected", "false");
});

test("extends a range with Shift+Click from the existing anchor", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("cell-1-name").click();
  await page.getByTestId("cell-2-role").click({ modifiers: ["Shift"] });

  await expect(page.getByTestId("status-range")).toHaveText("1/name → 2/role");
  await expect(page.getByTestId("cell-2-role")).toBeFocused();

  await page.getByTestId("cell-1-role").click({ modifiers: ["Shift"] });

  await expect(page.getByTestId("status-range")).toHaveText("1/name → 1/role");
  await expect(page.getByTestId("cell-1-role")).toBeFocused();

  await page.getByTestId("cell-1-role").click();

  await expect(page.getByTestId("status-range")).toHaveText("1/role → 1/role");
});

test("copies a range as TSV and pastes external tabular data", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("cell-1-name").click();
  await page.keyboard.press("Shift+ArrowRight");

  const copied = await page.evaluate(() => {
    const target = document.querySelector('[data-testid="cell-1-role"]');

    if (!(target instanceof HTMLElement)) {
      throw new Error("Expected copy target cell");
    }

    const clipboardData = new DataTransfer();
    const event = new ClipboardEvent("copy", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);

    return {
      text: clipboardData.getData("text/plain"),
      prevented: event.defaultPrevented,
    };
  });

  expect(copied.prevented).toBe(true);
  expect(copied.text).toBe("Ada\tEngineer");
  await expect(page.getByTestId("status-clipboard")).toHaveText("Copied 1×2");

  await page.getByTestId("cell-2-name").click();

  await page.evaluate(() => {
    const target = document.querySelector('[data-testid="cell-2-name"]');

    if (!(target instanceof HTMLElement)) {
      throw new Error("Expected paste target cell");
    }

    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "Pasted\tRole");
    const event = new ClipboardEvent("paste", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
  });

  await expect(page.getByTestId("status-clipboard")).toHaveText("Pasted 1×2 (2 changes)");
  await expect(page.getByTestId("cell-2-name")).toHaveText("Pasted");
  await expect(page.getByTestId("cell-2-role")).toHaveText("Role");
});

test("cuts and pastes application data, then refuses invalid pasted values", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("cell-1-name").click();
  await page.keyboard.press("Shift+ArrowRight");

  const cut = await page.evaluate(() => {
    const target = document.querySelector('[data-testid="cell-1-role"]');

    if (!(target instanceof HTMLElement)) {
      throw new Error("Expected cut target cell");
    }

    const clipboardData = new DataTransfer();
    const event = new ClipboardEvent("cut", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);

    return {
      text: clipboardData.getData("text/plain"),
      prevented: event.defaultPrevented,
    };
  });

  expect(cut.prevented).toBe(true);
  expect(cut.text).toBe("Ada\tEngineer");
  await expect(page.getByTestId("status-clipboard")).toHaveText("Cut 1×2 (2 changes)");
  await expect(page.getByTestId("cell-1-name")).toHaveText("");
  await expect(page.getByTestId("cell-1-role")).toHaveText("");

  await page.getByTestId("cell-3-name").click();

  await page.evaluate((text) => {
    const target = document.querySelector('[data-testid="cell-3-name"]');

    if (!(target instanceof HTMLElement)) {
      throw new Error("Expected paste target cell");
    }

    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", text);
    const event = new ClipboardEvent("paste", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
  }, cut.text);

  await expect(page.getByTestId("status-clipboard")).toHaveText("Pasted 1×2 (2 changes)");
  await expect(page.getByTestId("cell-3-name")).toHaveText("Ada");
  await expect(page.getByTestId("cell-3-role")).toHaveText("Engineer");

  await page.getByTestId("cell-1-name").click();

  await page.evaluate(() => {
    const target = document.querySelector('[data-testid="cell-1-name"]');

    if (!(target instanceof HTMLElement)) {
      throw new Error("Expected validation target cell");
    }

    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "\tRole");
    const event = new ClipboardEvent("paste", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
  });

  await expect(page.getByTestId("status-clipboard")).toContainText("validation failed");
  await expect(page.getByTestId("cell-1-name")).toHaveText("");
});

test("undoes and redoes edits and clears redo after a new edit", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("cell-1-name").click();
  await expect(page.getByTestId("cell-1-name")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("cell-1-role")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("cell-1-name")).toBeFocused();
  await page.keyboard.press("F2");

  const input = page.getByRole("textbox", { name: "Edit cell" });
  await input.fill("Undo Me");
  await page.keyboard.press("Tab");

  await expect(page.getByTestId("cell-1-name")).toHaveText("Undo Me");
  await expect(page.getByTestId("status-history")).toHaveText("Undo 1 / Redo 0");

  await page.keyboard.press("Control+z");

  await expect(page.getByTestId("cell-1-name")).toHaveText("Ada");
  await expect(page.getByTestId("status-history")).toHaveText("Undo 0 / Redo 1");

  await page.keyboard.press("Control+Shift+z");

  await expect(page.getByTestId("cell-1-name")).toHaveText("Undo Me");
  await expect(page.getByTestId("status-history")).toHaveText("Undo 1 / Redo 0");

  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("cell-1-name")).toHaveText("Ada");

  await page.getByTestId("cell-1-name").click();
  await expect(page.getByTestId("cell-1-name")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("cell-1-role")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("cell-1-name")).toBeFocused();
  await page.keyboard.press("F2");
  await page.getByRole("textbox", { name: "Edit cell" }).fill("New Edit");
  await page.keyboard.press("Tab");

  await expect(page.getByTestId("cell-1-name")).toHaveText("New Edit");
  await expect(page.getByTestId("status-history")).toHaveText("Undo 1 / Redo 0");
});

test("undoes a multi-cell paste as one operation", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("cell-2-name").click();

  await page.evaluate(() => {
    const target = document.querySelector('[data-testid="cell-2-name"]');

    if (!(target instanceof HTMLElement)) {
      throw new Error("Expected paste target cell");
    }

    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "Pasted\tRole");
    const event = new ClipboardEvent("paste", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
  });

  await expect(page.getByTestId("cell-2-name")).toHaveText("Pasted");
  await expect(page.getByTestId("status-history")).toHaveText("Undo 1 / Redo 0");

  await page.keyboard.press("Control+z");

  await expect(page.getByTestId("cell-2-name")).toHaveText("Grace");
  await expect(page.getByTestId("cell-2-role")).toHaveText("Admiral");
  await expect(page.getByTestId("status-history")).toHaveText("Undo 0 / Redo 1");

  await page.keyboard.press("Control+y");

  await expect(page.getByTestId("cell-2-name")).toHaveText("Pasted");
  await expect(page.getByTestId("cell-2-role")).toHaveText("Role");
});

test("undoes a cut as one operation", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("cell-1-name").click();
  await page.getByTestId("cell-1-role").click();
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(page.getByTestId("cell-1-name")).toBeFocused();

  await page.evaluate(() => {
    const target = document.querySelector('[data-testid="cell-1-name"]');

    if (!(target instanceof HTMLElement)) {
      throw new Error("Expected cut target cell");
    }

    const clipboardData = new DataTransfer();
    const event = new ClipboardEvent("cut", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
  });

  await expect(page.getByTestId("status-history")).toHaveText("Undo 1 / Redo 0");
  await expect(page.getByTestId("cell-1-name")).toHaveText("");

  await page.keyboard.press("Control+z");

  await expect(page.getByTestId("cell-1-name")).toHaveText("Ada");
  await expect(page.getByTestId("cell-1-role")).toHaveText("Engineer");
  await expect(page.getByTestId("status-history")).toHaveText("Undo 0 / Redo 1");
});

test("uses a custom select editor for the role column", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("cell-1-role").click();
  await expect(page.getByTestId("cell-1-role")).toBeFocused();
  await page.keyboard.press("F2");

  const select = page.getByRole("combobox", { name: "Edit role" });
  await expect(select).toBeFocused();
  await select.selectOption("Admiral");

  await expect(page.getByTestId("cell-1-role")).toHaveText("Admiral");
  await expect(page.getByTestId("status-editing")).toHaveText("none");
  await expect(page.getByTestId("cell-1-role")).toBeFocused();
});

test("builds a complete grid with the Components API and custom markup", async ({ page }) => {
  await page.goto("/");

  const grid = page.getByRole("grid", { name: "Components API people" });

  await expect(grid).toHaveJSProperty("tagName", "TABLE");
  await expect(page.getByTestId("components-cell-1-name")).toHaveJSProperty("tagName", "TD");
  await expect(grid.getByRole("columnheader", { name: "name" })).toHaveJSProperty("tagName", "TH");

  await page.getByTestId("components-cell-1-name").click();
  await page.keyboard.press("F2");

  const editor = page.getByRole("textbox", { name: "Edit cell" });
  await expect(editor).toBeFocused();
  await editor.fill("Ada Component");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByTestId("components-cell-1-name")).toHaveText("Ada Component");
  await expect(page.getByTestId("components-cell-1-name")).toBeFocused();
});

test("uses app-owned input and select editors with Excel-style activation", async ({ page }) => {
  await page.goto("/");

  const product = page.getByTestId("excel-cell-1-product");
  await product.click();
  await page.keyboard.press("F2");

  const input = page.getByRole("textbox", { name: "Edit product" });
  await expect(input).toBeFocused();
  await input.fill("Notebook Pro");
  await input.press("Enter");

  await expect(product).toHaveText("Notebook Pro");
  await expect(product).toBeFocused();

  const status = page.getByTestId("excel-cell-1-status");
  await status.dblclick();

  const select = page.getByRole("combobox", { name: "Edit status" });
  await expect(select).toBeFocused();
  await select.selectOption("Shipped");

  await expect(status).toHaveText("Shipped");
  await expect(status).toBeFocused();
});

test("keeps Excel column width and commits when clicking another cell", async ({ page }) => {
  await page.goto("/");

  const product = page.getByTestId("excel-cell-2-product");
  const status = page.getByTestId("excel-cell-2-status");

  const beforeProduct = await product.boundingBox();
  const beforeStatus = await status.boundingBox();

  await product.dblclick();

  const input = page.getByRole("textbox", { name: "Edit product" });
  await input.fill("Desk lamp edited");

  const duringProduct = await product.boundingBox();
  const duringStatus = await status.boundingBox();

  expect(beforeProduct).not.toBeNull();
  expect(beforeStatus).not.toBeNull();
  expect(duringProduct?.width).toBeCloseTo(beforeProduct?.width ?? 0, 0);
  expect(duringStatus?.width).toBeCloseTo(beforeStatus?.width ?? 0, 0);

  await status.click();

  await expect(product).toHaveText("Desk lamp edited");
  await expect(status).toBeFocused();
  await expect(page.getByRole("textbox", { name: "Edit product" })).toBeHidden();
});

test("keeps polished row height while editing and commits on click-away", async ({ page }) => {
  await page.goto("/");

  const product = page.getByTestId("polished-cell-2-product");
  const status = page.getByTestId("polished-cell-2-status");
  const beforeHeight = (await product.boundingBox())?.height ?? 0;

  await product.dblclick();

  const input = page.getByRole("textbox", { name: "Edit product" });
  await expect(input).toBeFocused();
  await input.fill("Desk lamp polished");

  const duringHeight = (await product.boundingBox())?.height ?? 0;

  expect(duringHeight).toBeCloseTo(beforeHeight, 0);

  await status.click();

  await expect(product).toHaveText("Desk lamp polished");
  await expect(status).toBeFocused();
  await expect(page.getByRole("textbox", { name: "Edit product" })).toBeHidden();
});

test("rejects pasted values that are not valid select options", async ({ page }) => {
  await page.goto("/");

  const product = page.getByTestId("polished-cell-3-product");
  const status = page.getByTestId("polished-cell-3-status");

  await product.click();

  const copied = await page.evaluate(() => {
    const target = document.querySelector('[data-testid="polished-cell-3-product"]');

    if (!(target instanceof HTMLElement)) {
      throw new Error("Expected product cell");
    }

    const clipboardData = new DataTransfer();
    const event = new ClipboardEvent("copy", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    });

    target.dispatchEvent(event);

    return clipboardData.getData("text/plain");
  });

  expect(copied).toBe("Travel mug");

  await status.click();

  await page.evaluate((text) => {
    const target = document.querySelector('[data-testid="polished-cell-3-status"]');

    if (!(target instanceof HTMLElement)) {
      throw new Error("Expected status cell");
    }

    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", text);
    const event = new ClipboardEvent("paste", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    });

    target.dispatchEvent(event);
  }, copied);

  await expect(status).toHaveText("Shipped");
  await expect(status).not.toHaveText("Travel mug");
  await expect(page.getByTestId("polished-status-clipboard")).toContainText("validation failed");
});

test("clears polished cell focus when clicking outside the table", async ({ page }) => {
  await page.goto("/");

  const cell = page.getByTestId("polished-cell-1-product");
  await cell.click();

  await expect(cell).toBeFocused();
  await expect(cell).toHaveAttribute("aria-selected", "true");

  await page.getByRole("heading", { name: "Fixed-height inline editing" }).click();

  await expect(cell).not.toBeFocused();
  await expect(cell).toHaveAttribute("aria-selected", "false");
});

test("highlights the virtualized range from cell ARIA state", async ({ page }) => {
  await page.goto("/");

  const first = page.getByTestId("virtual-cell-1-name");
  await first.click();
  await page.keyboard.press("Shift+ArrowDown");

  const selectedBackground = await page
    .getByTestId("virtual-cell-1-name")
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  const focusedBackground = await page
    .getByTestId("virtual-cell-2-name")
    .evaluate((element) => getComputedStyle(element).backgroundColor);

  expect(selectedBackground).not.toBe("rgba(0, 0, 0, 0)");
  expect(focusedBackground).not.toBe("rgba(0, 0, 0, 0)");
  await expect(page.getByTestId("virtual-cell-2-name")).toBeFocused();
});
