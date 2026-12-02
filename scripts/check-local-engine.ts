import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./vendor-private-packages.ts";

const PACKAGES_DIR = join(ROOT, "packages");
const PUBLIC_ADAPTERS = new Set(["react", "vue", "svelte", "vanilla"]);
const errors: string[] = [];

for (const name of readdirSync(PACKAGES_DIR)) {
  const pkgJsonPath = join(PACKAGES_DIR, name, "package.json");
  if (!existsSync(pkgJsonPath)) continue;
  const manifest = JSON.parse(readFileSync(pkgJsonPath, "utf8")) as {
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };

  if (manifest.dependencies?.["@zealakit/ui-engine"]) {
    errors.push(
      `packages/${name}/package.json must not put @zealakit/ui-engine in dependencies (D23)`,
    );
  }
  const peerSpec = manifest.peerDependencies?.["@zealakit/ui-engine"];
  if (PUBLIC_ADAPTERS.has(name) && !peerSpec) {
    errors.push(
      `packages/${name}/package.json must declare @zealakit/ui-engine in peerDependencies`,
    );
  }
  if (peerSpec && /^(?:link:|file:)/.test(peerSpec)) {
    errors.push(
      `packages/${name}/package.json peerDependencies[@zealakit/ui-engine] must use a published range, not "${peerSpec}"`,
    );
  }
  const devSpec = manifest.devDependencies?.["@zealakit/ui-engine"];
  if (devSpec && /^(?:link:|file:)/.test(devSpec)) {
    errors.push(
      `packages/${name}/package.json devDependencies[@zealakit/ui-engine] must use a published range, not "${devSpec}"`,
    );
  }
}

if (errors.length > 0) {
  console.error(`check:local-engine failed:\n${errors.join("\n")}`);
  process.exit(1);
}
console.log("check:local-engine passed.");
