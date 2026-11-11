import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const reactDir = join(root, "packages/react");
const coreDir = join(root, "packages/core");
const vueDir = join(root, "packages/vue");
const svelteDir = join(root, "packages/svelte");

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
}

const corePackage = readJson(join(coreDir, "package.json"));
const vuePackage = readJson(join(vueDir, "package.json"));
const sveltePackage = readJson(join(svelteDir, "package.json"));
const reactPackage = readJson(join(reactDir, "package.json"));

assert.equal(corePackage.name, "@zealakit/datagrid-core");
assert.equal(vuePackage.name, "@zealakit/datagrid-vue");
assert.equal(sveltePackage.name, "@zealakit/datagrid-svelte");
assert.equal(reactPackage.name, "@zealakit/datagrid-react");
assert.equal(corePackage.private, true, "Core must remain private");
assert.equal(vuePackage.private, true, "Vue skeleton must remain private");
assert.equal(sveltePackage.private, true, "Svelte skeleton must remain private");
assert.notEqual(reactPackage.private, true, "React adapter must be publishable");
assert.equal(reactPackage.license, "MIT");
assert.deepEqual(reactPackage.files, ["dist"]);
assert.equal((reactPackage.publishConfig as Record<string, unknown> | undefined)?.access, "public");

const exportsField = reactPackage.exports as Record<string, Record<string, string>> | undefined;
assert.equal(exportsField?.["."]?.types, "./dist/index.d.ts");
assert.equal(exportsField?.["."]?.import, "./dist/index.js");
assert.equal(exportsField?.["."]?.default, "./dist/index.js");
assert.equal(reactPackage.types, "./dist/index.d.ts");
assert.equal(reactPackage.main, "./dist/index.js");
assert.equal(reactPackage.module, "./dist/index.js");
assert.deepEqual(reactPackage.dependencies ?? {}, {});
assert.equal((reactPackage.peerDependencies as Record<string, string>).react, "^18.0.0 || ^19.0.0");

const declarationPath = join(reactDir, "dist/index.d.ts");
const runtimePath = join(reactDir, "dist/index.js");
assert.ok(existsSync(declarationPath), "Build dist/index.d.ts first");
assert.ok(existsSync(runtimePath), "Build dist/index.js first");

const declaration = readFileSync(declarationPath, "utf8");
const runtime = readFileSync(runtimePath, "utf8");
assert.ok(
  !declaration.includes("@zealakit/datagrid-core") && !declaration.includes("packages/core"),
  "Public declarations must not reference private Core paths",
);
assert.ok(
  !runtime.includes("@zealakit/datagrid-core") && !runtime.includes("packages/core/src"),
  "Runtime bundle must not import private Core paths",
);
assert.ok(runtime.includes('from "react"'), "Runtime must keep React external");
assert.ok(
  runtime.includes("react/jsx-runtime"),
  "Runtime must use the external automatic JSX runtime",
);
assert.ok(
  !runtime.includes("React.createElement") || runtime.includes("import React"),
  "Generated JSX must have a React binding",
);

const packOutput = execFileSync("pnpm", ["pack", "--dry-run"], {
  cwd: reactDir,
  encoding: "utf8",
});

for (const required of [
  "dist/index.d.ts",
  "dist/index.js",
  "LICENSE",
  "README.md",
  "package.json",
]) {
  assert.ok(packOutput.includes(required), `Tarball missing ${required}`);
}

for (const forbidden of ["src/", ".test.", "test-utils", "vitest"]) {
  assert.ok(!packOutput.includes(forbidden), `Tarball unexpectedly contains ${forbidden}`);
}

console.log("Package validation passed.");
console.log("Published package: @zealakit/datagrid-react (Core bundled; React peer).");
