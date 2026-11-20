import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Supply-chain guard: lists installed packages that declare lifecycle install scripts
 * (`preinstall` / `install` / `postinstall`) and fails when one is not in the reviewed allow-list
 * `scripts/install-script-allowlist.json`. pnpm already refuses to run dependency build scripts by
 * default; this makes adding a new script-running dependency a reviewed change.
 *
 * `--update` rewrites the allow-list from the current install (review the diff before committing).
 */
const root = process.cwd();
const store = join(root, "node_modules/.pnpm");
const allowlistPath = join(root, "scripts/install-script-allowlist.json");

assert.ok(existsSync(store), "Run `pnpm install` first.");

const found = new Set<string>();

for (const entry of readdirSync(store)) {
  const modules = join(store, entry, "node_modules");

  if (!existsSync(modules)) {
    continue;
  }

  const candidates: string[] = [];

  for (const name of readdirSync(modules)) {
    if (name.startsWith("@")) {
      for (const scoped of readdirSync(join(modules, name))) {
        candidates.push(join(modules, name, scoped));
      }
    } else if (name !== ".bin") {
      candidates.push(join(modules, name));
    }
  }

  for (const dir of candidates) {
    const manifest = join(dir, "package.json");

    if (!existsSync(manifest)) {
      continue;
    }

    const pkg = JSON.parse(readFileSync(manifest, "utf8")) as {
      name?: string;
      version?: string;
      scripts?: Record<string, string>;
    };
    const scripts = pkg.scripts ?? {};

    if (scripts.preinstall || scripts.install || scripts.postinstall) {
      found.add(String(pkg.name));
    }
  }
}

const current = [...found].sort();

if (process.argv.includes("--update")) {
  const { writeFileSync } = await import("node:fs");

  writeFileSync(allowlistPath, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`Allow-list updated: ${current.length} package(s).`);
} else {
  const allowed = new Set(JSON.parse(readFileSync(allowlistPath, "utf8")) as string[]);
  const unexpected = current.filter((name) => !allowed.has(name));

  assert.deepEqual(
    unexpected,
    [],
    `New packages with install scripts need review: ${unexpected.join(", ")}. ` +
      "Add them with `pnpm check:install-scripts --update` after reviewing.",
  );
  console.log(`Install scripts: ${current.length} reviewed package(s), none unexpected.`);
}
