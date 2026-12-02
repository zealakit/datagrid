import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type ExportsMap,
  PRIVATE_PACKAGES,
  resolveExport,
  rewriteSpecifiers,
} from "../vendor-private-packages.ts";

const dom = { "./*": { types: "./dist/*.d.ts", import: "./dist/*.js" } };
const maps = { "@zealakit/datagrid-dom": dom };
const root = "/tmp/package";
const domName = "@zealakit/datagrid-dom";

test("resolves a wildcard export", () => {
  assert.equal(resolveExport(domName, dom, "./types/index"), "types/index.js");
});

test("throws for an unknown export key", () => {
  assert.throws(
    () => resolveExport(domName, { ".": { import: "./dist/index.js" } }, "./nope"),
    /does not export/,
  );
});

test("throws when the export target is outside dist", () => {
  const outside: ExportsMap = { "./x": { import: "./src/x.ts" } };
  assert.throws(() => resolveExport(domName, outside, "./x"), /does not export/);
});

test("leaves external @zealakit/datagrid core specifiers untouched", () => {
  const source =
    'import { a } from "@zealakit/datagrid";\nimport { b } from "@zealakit/datagrid/foundation";';
  assert.equal(rewriteSpecifiers(source, "/tmp/package/dist/grid/x.js", root, maps), source);
});

test("rewrites declaration re-exports and dynamic imports for datagrid-dom", () => {
  const form = rewriteSpecifiers(
    "export * from '@zealakit/datagrid-dom/types/index';",
    "/tmp/package/dist/dom-types.d.ts",
    root,
    maps,
  );
  assert.equal(form, "export * from './vendor/dom/types/index.js';");
  const dynamic = rewriteSpecifiers(
    'const m = import("@zealakit/datagrid-dom/state/cell-state");',
    "/tmp/package/dist/dom-types.d.ts",
    root,
    maps,
  );
  assert.equal(dynamic, 'const m = import("./vendor/dom/state/cell-state.js");');
});

test("returns source with no private specifier unchanged", () => {
  const source = 'import { useState } from "react";';
  assert.equal(rewriteSpecifiers(source, "/tmp/package/dist/x.js", root, maps), source);
});

test("throws when a reference cannot be rewritten", () => {
  assert.throws(
    () =>
      rewriteSpecifiers(
        "const n = `@zealakit/datagrid-dom/types/index`;",
        "/tmp/package/dist/x.js",
        root,
        maps,
      ),
    /cannot rewrite/,
  );
});

test("vendors only @zealakit/datagrid-dom", () => {
  assert.deepEqual(
    PRIVATE_PACKAGES.map((pkg) => pkg.name),
    ["@zealakit/datagrid-dom"],
  );
});
