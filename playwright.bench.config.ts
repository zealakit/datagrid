import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const localBrowsersPath = resolve(process.cwd(), ".playwright-browsers");

if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(localBrowsersPath)) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = localBrowsersPath;
}

const host = "127.0.0.1";
const port = 4174;

export default defineConfig({
  testDir: "./benchmarks/react",
  outputDir: "./benchmark-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://${host}:${port}`,
    trace: "off",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `pnpm --filter @zealakit/data-grid-playground-react exec vite --host ${host} --port ${port} --strictPort`,
    url: `http://${host}:${port}/benchmark.html`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
