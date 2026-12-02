import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { distJsText } from "./lib-dist.ts";

/**
 * Shipped size budget (gzip of every `.js` file in the core, dom and react dists, which is what the
 * vendored tarball contains). Fails when growth exceeds `toleranceRatio` over the committed
 * baseline. `--update` records the current size as the new baseline.
 */
const root = process.cwd();
const budgetPath = join(root, "scripts/size-budget.json");

assert.ok(
  existsSync(join(root, "packages/react/dist")),
  "Run `pnpm build` before checking the size budget.",
);

const size = gzipSync(distJsText(root)).length;

if (process.argv.includes("--update") || !existsSync(budgetPath)) {
  writeFileSync(
    budgetPath,
    `${JSON.stringify({ gzipBytes: size, toleranceRatio: 0.02 }, null, 2)}\n`,
  );
  console.log(`Size baseline recorded: ${size} bytes gzip.`);
} else {
  const budget = JSON.parse(readFileSync(budgetPath, "utf8")) as {
    gzipBytes: number;
    toleranceRatio: number;
  };
  const limit = Math.floor(budget.gzipBytes * (1 + budget.toleranceRatio));

  assert.ok(
    size <= limit,
    `shipped dist (core+dom+react) is ${size} bytes gzip, over the ${limit} limit (${budget.gzipBytes} +${budget.toleranceRatio * 100}%). Reduce it or run \`pnpm size:update\`.`,
  );
  console.log(`Size OK: ${size} bytes gzip (limit ${limit}).`);
}
