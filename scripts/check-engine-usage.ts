import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./vendor-private-packages.ts";

const REQUIRED_PACKAGES = ["dom", "react", "vue", "svelte", "vanilla"];

function hasEngineImport(dir: string): boolean {
  if (!existsSync(dir)) return false;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (hasEngineImport(full)) return true;
    } else if (/\.(ts|tsx|svelte)$/.test(name)) {
      if (readFileSync(full, "utf8").includes("@zealakit/ui-engine")) return true;
    }
  }
  return false;
}

const missing = REQUIRED_PACKAGES.filter(
  (pkg) => !hasEngineImport(join(ROOT, "packages", pkg, "src")),
);
if (missing.length > 0) {
  console.error(
    `check:engine-usage failed: missing @zealakit/ui-engine usage in ${missing.join(", ")}`,
  );
  process.exit(1);
}
console.log("check:engine-usage passed.");
