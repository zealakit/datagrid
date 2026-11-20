import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

type BrowserName = "chromium" | "firefox" | "webkit";

const browser = (process.env.BROWSER ?? "chromium") as BrowserName;

export default defineConfig({
  test: {
    include: ["packages/react/tests/browser/**/*.browser.test.tsx"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser }],
    },
  },
});
