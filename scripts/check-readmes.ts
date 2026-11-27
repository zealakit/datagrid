import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./vendor-private-packages.ts";

const PACKAGES_DIR = join(ROOT, "packages");
const PUBLIC_ADAPTERS = new Set(["react", "vue", "svelte", "vanilla"]);
const errors: string[] = [];

for (const name of readdirSync(PACKAGES_DIR)) {
  const pkgDir = join(PACKAGES_DIR, name);
  const pkgJsonPath = join(pkgDir, "package.json");
  if (!existsSync(pkgJsonPath)) continue;
  const pkgJson = JSON.parse(readFileSync(pkgJsonPath, "utf8")) as { name?: string };
  const readmePath = join(pkgDir, "README.md");
  if (!existsSync(readmePath)) {
    errors.push(`packages/${name}: missing README.md`);
    continue;
  }
  const readme = readFileSync(readmePath, "utf8");
  if (readme.trim().length < 50) {
    errors.push(`packages/${name}/README.md is unexpectedly short`);
  }
  if (/\bTODO\b/.test(readme)) {
    errors.push(`packages/${name}/README.md contains TODO`);
  }
  if (PUBLIC_ADAPTERS.has(name)) {
    if (!existsSync(join(pkgDir, "LICENSE"))) {
      errors.push(`packages/${name}: missing LICENSE`);
    }
    if (pkgJson.name && !readme.includes(pkgJson.name)) {
      errors.push(`packages/${name}/README.md does not mention ${pkgJson.name}`);
    }
    for (const alt of ["README_VI.md", "README_CN.md"]) {
      const altPath = join(pkgDir, alt);
      if (!existsSync(altPath)) {
        errors.push(`packages/${name}: missing ${alt}`);
      } else if (pkgJson.name && !readFileSync(altPath, "utf8").includes(pkgJson.name)) {
        errors.push(`packages/${name}/${alt} does not mention ${pkgJson.name}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`readme:check failed:\n${errors.join("\n")}`);
  process.exit(1);
}
console.log("readme:check passed.");
