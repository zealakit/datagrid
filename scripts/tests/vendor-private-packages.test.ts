import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type ExportsMap,
  PRIVATE_PACKAGES,
  resolveExport,
  rewriteSpecifiers,
} from "../vendor-private-packages.ts";

const core = {
  ".": { types: "./dist/index.d.ts", import: "./dist/index.js" },
  "./foundation": { types: "./dist/foundation/index.d.ts", import: "./dist/foundation/index.js" },
};
const dom = { "./*": { types: "./dist/*.d.ts", import: "./dist/*.js" } };
const maps = { "@zealakit/datagrid-core": core, "@zealakit/datagrid-dom": dom };
const root = "/tmp/package";
const coreName = "@zealakit/datagrid-core";
const domName = "@zealakit/datagrid-dom";

test("resolves the root export", () => {
  assert.equal(resolveExport(coreName, core, "."), "index.js");
});

test("resolves an exact subpath export", () => {
  assert.equal(resolveExport(coreName, core, "./foundation"), "foundation/index.js");
});

test("resolves a wildcard export", () => {
  assert.equal(resolveExport(domName, dom, "./types/index"), "types/index.js");
});

test("throws for an unknown export key", () => {
  assert.throws(() => resolveExport(coreName, core, "./nope"), /does not export/);
});

test("throws when the export target is outside dist", () => {
  const outside: ExportsMap = { "./x": { import: "./src/x.ts" } };
  assert.throws(() => resolveExport(coreName, outside, "./x"), /does not export/);
});

test("rewrites a root specifier to the vendored core entry", () => {
  const source = 'import { a } from "@zealakit/datagrid-core";';
  assert.equal(
    rewriteSpecifiers(source, "/tmp/package/dist/grid/x.js", root, maps),
    'import { a } from "../vendor/core/index.js";',
  );
});

test("rewrites a specifier inside vendored dom back to core", () => {
  const source = 'import { b } from "@zealakit/datagrid-core/foundation";';
  assert.equal(
    rewriteSpecifiers(source, "/tmp/package/dist/vendor/dom/grid/create-data-grid.js", root, maps),
    'import { b } from "../../core/foundation/index.js";',
  );
});

test("rewrites declaration re-exports and dynamic imports", () => {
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
        "const n = `@zealakit/datagrid-core`;",
        "/tmp/package/dist/x.js",
        root,
        maps,
      ),
    /cannot rewrite/,
  );
});

test("ships exactly the two private packages", () => {
  assert.deepEqual(
    PRIVATE_PACKAGES.map((pkg) => pkg.name),
    ["@zealakit/datagrid-core", "@zealakit/datagrid-dom"],
  );
});
