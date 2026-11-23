import { rmSync } from "node:fs";
import { resolve } from "node:path";

const targets: readonly string[] = [
  "packages/core/dist",
  "packages/dom/dist",
  "packages/react/dist",
  "packages/vue/dist",
  "packages/svelte/dist",
  "apps/docs/dist",
  "apps/docs/.astro",
  "coverage",
  "playwright-report",
  "test-results",
  "packages/react/.api",
  "artifacts",
];

for (const target of targets) {
  rmSync(resolve(target), { recursive: true, force: true });
}

console.log(`Cleaned ${targets.length} generated paths.`);
