import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./vendor-private-packages.ts";

const PACKAGES_DIR = join(ROOT, "packages");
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
  if (manifest.peerDependencies?.["@zealakit/ui-engine"]) {
    errors.push(
      `packages/${name}/package.json must not put @zealakit/ui-engine in peerDependencies (D23)`,
    );
  }
  const devSpec = manifest.devDependencies?.["@zealakit/ui-engine"];
  if (devSpec && devSpec !== "link:../../../ui-engine") {
    errors.push(
      `packages/${name}/package.json devDependencies[@zealakit/ui-engine] must be "link:../../../ui-engine" (got "${devSpec}")`,
    );
  }
}

if (errors.length > 0) {
  console.error(`check:local-engine failed:\n${errors.join("\n")}`);
  process.exit(1);
}
console.log("check:local-engine passed.");
