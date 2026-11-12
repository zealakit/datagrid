import { rmSync } from "node:fs";
import { resolve } from "node:path";

const targets: readonly string[] = [
  "packages/core/dist",
  "packages/react/dist",
  "packages/vue/dist",
  "packages/svelte/dist",
  "examples/playground-react/dist",
  "apps/docs/dist",
  "apps/docs/.astro",
  "coverage",
  "playwright-report",
  "test-results",
  ".rstack",
];

for (const target of targets) {
  rmSync(resolve(target), { recursive: true, force: true });
}

console.log(`Cleaned ${targets.length} generated paths.`);
