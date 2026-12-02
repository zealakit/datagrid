import { fileURLToPath } from "node:url";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

type BrowserName = "chromium" | "firefox" | "webkit";

const browser = (process.env.BROWSER ?? "chromium") as BrowserName;
const src = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@zealakit\/datagrid-core$/, replacement: src("./packages/core/src/index.ts") },
      {
        find: /^@zealakit\/datagrid-core\/(.+)$/,
        replacement: `${src("./packages/core/src")}/$1/index.ts`,
      },
      {
        find: /^@zealakit\/datagrid-dom\/(.+)$/,
        replacement: `${src("./packages/dom/src")}/$1.ts`,
      },
    ],
  },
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
