import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./vendor-private-packages.ts";

const KEBAB_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.(ts|tsx|js|mjs|css)$/;
const PASCAL_SVELTE = /^[A-Z][A-Za-z0-9]*\.svelte$/;

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) results.push(...walk(full));
    else results.push(full);
  }
  return results;
}

const errors: string[] = [];
for (const pkg of readdirSync(join(ROOT, "packages"))) {
  const srcDir = join(ROOT, "packages", pkg, "src");
  for (const file of walk(srcDir)) {
    const base = file.split("/").at(-1) ?? "";
    if (base.endsWith(".d.ts")) continue;
    if (base.endsWith(".svelte")) {
      if (!PASCAL_SVELTE.test(base)) {
        errors.push(`${file.slice(ROOT.length + 1)}: expected PascalCase.svelte filename`);
      }
      continue;
    }
    if (!KEBAB_FILE.test(base)) {
      errors.push(`${file.slice(ROOT.length + 1)}: expected kebab-case filename`);
    }
  }
}

if (errors.length > 0) {
  console.error(`check:file-names failed:\n${errors.join("\n")}`);
  process.exit(1);
}
console.log("check:file-names passed.");
