import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Public API guard. The committed report is the api-extractor rollup of the declaration files, so
 * any change to the published type surface shows up as a reviewable diff. `--update` rewrites it.
 */
const root = process.cwd();
const declaration = join(root, "packages/react/.api/index.d.ts");
const report = join(root, "packages/react/etc/public-api.d.ts");

assert.ok(
  existsSync(declaration),
  "Run `pnpm --filter @zealakit/datagrid-react api:rollup` first.",
);

const current = readFileSync(declaration, "utf8").replace(/\r\n/g, "\n");

if (process.argv.includes("--update")) {
  mkdirSync(dirname(report), { recursive: true });
  writeFileSync(report, current);
  console.log("API report updated:", report);
} else {
  assert.ok(existsSync(report), "API report missing. Run `pnpm api:update` and commit it.");
  assert.equal(
    current,
    readFileSync(report, "utf8"),
    "Public API changed. Review the diff, then run `pnpm api:update` and commit the report.",
  );
  console.log("API report matches.");
}
