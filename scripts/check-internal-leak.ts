import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib-dist.ts";

const PUBLIC_ADAPTERS = ["react", "vue", "svelte", "vanilla"];
const DTS_PACKAGES = ["core", ...PUBLIC_ADAPTERS];
const FORBIDDEN_LITERALS = ["/Users/", "_plans-finish", "_plans-init-monitor"];
const FORBIDDEN_DTS_LITERALS = ["@zealakit/ui-engine/internal", ...FORBIDDEN_LITERALS];

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) results.push(...walk(full));
    else results.push(full);
  }
  return results;
}

const errors: string[] = [];
for (const pkg of PUBLIC_ADAPTERS) {
  const pkgRoot = join(ROOT, "packages", pkg);
  for (const sub of ["src", "README.md"]) {
    const target = join(pkgRoot, sub);
    if (!existsSync(target)) continue;
    const files = statSync(target).isDirectory() ? walk(target) : [target];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const literal of FORBIDDEN_LITERALS) {
        if (text.includes(literal)) {
          errors.push(`${file.slice(ROOT.length + 1)}: leaks internal path (${literal})`);
        }
      }
    }
  }
}

for (const pkg of DTS_PACKAGES) {
  const distDir = join(ROOT, "packages", pkg, "dist");
  if (!existsSync(distDir)) continue;
  for (const file of walk(distDir)) {
    if (!file.endsWith(".d.ts")) continue;
    const text = readFileSync(file, "utf8");
    for (const literal of FORBIDDEN_DTS_LITERALS) {
      if (text.includes(literal)) {
        errors.push(`${file.slice(ROOT.length + 1)}: leaks internal import/path (${literal})`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`check:internal-leak failed:\n${errors.join("\n")}`);
  process.exit(1);
}
console.log("check:internal-leak passed.");
