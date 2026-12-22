import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { distJsText } from "./lib-dist.ts";
import { packAllTarballs } from "./pack-packages.ts";

const root = process.cwd();
const reactDir = join(root, "packages/react");
const coreDir = join(root, "packages/core");
const domDir = join(root, "packages/dom");
const vueDir = join(root, "packages/vue");
const svelteDir = join(root, "packages/svelte");

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
}

const expectedRuntimeExports = [
  "createDataGrid",
  "getDataGridColumnHeaderProps",
  "getDataGridColumnLabel",
  "getDataGridRowProps",
  "isDataGridError",
  "isDataGridNoop",
  "isDataGridSuccess",
  "useDataGridAnnouncements",
  "useDataGridCell",
  "useDataGridClipboard",
  "useDataGridColumnHeader",
  "useDataGridColumnResize",
  "useDataGridColumnSize",
  "useDataGridContainer",
  "useDataGridContextMenu",
  "useDataGridCornerHeader",
  "useDataGridEditInteraction",
  "useDataGridEditing",
  "useDataGridEditorFocusTarget",
  "useDataGridEditorKeyboard",
  "useDataGridFrozenLayout",
  "useDataGridHeaderConfig",
  "useDataGridHistory",
  "useDataGridKeyboard",
  "columnLayout",
  "getDataGridFillHandleProps",
  "useDataGridCellError",
  "useDataGridFillPreview",
  "getDataGridRowCheckboxProps",
  "getDataGridRowDragHandleProps",
  "rows",
  "useDataGridPinnedRowOffsets",
  "useDataGridRowCheckbox",
  "useDataGridRowChecked",
  "useDataGridRowDetail",
  "useDataGridRowDragState",
  "useDataGridRows",
  "useDataGridSelectAllCheckbox",
  "getDataGridColumnDragProps",
  "useDataGridColumnDragState",
  "useDataGridColumnLayout",
  "useDataGridColumnVisibility",
  "useDataGridContainerWidth",
  "useDataGridHeaderRows",
  "useDataGridPinnedOffsets",
  "getDataGridGroupRowProps",
  "grouping",
  "useDataGridAggregate",
  "useDataGridGrouping",
  "flattenSubRows",
  "getDataGridTreeRowProps",
  "computePaginationSnapshot",
  "getPaginationRange",
  "pagination",
  "toPaginationController",
  "tree",
  "useDataGridPagination",
  "usePagination",
  "useDataGridTree",
  "between",
  "compareBy",
  "compareDate",
  "compareNumber",
  "compareText",
  "equals",
  "filtering",
  "getDataGridFilterInputProps",
  "getDataGridSortHeaderProps",
  "inSet",
  "includesText",
  "isEmpty",
  "isNotEmpty",
  "notEquals",
  "regex",
  "search",
  "sorting",
  "startsWith",
  "useDataGridColumnFilter",
  "useDataGridFilters",
  "useDataGridSearch",
  "useDataGridSorting",
  "useDataGridColumnIds",
  "useDataGridModule",
  "useDataGridRowIds",
  "useDataGridRange",
  "useDataGridRangeSelection",
  "useDataGridAutoScroll",
  "fromTanStackTable",
  "downloadText",
  "exportDataGridCsv",
  "exportDataGridCsvChunks",
  "getDataGridExportMatrix",
  "getDataGridLayoutState",
  "getDataGridPrintModel",
  "importDataGridCsv",
  "printDataGrid",
  "printModelToHtml",
  "setDataGridLayoutState",
  "useDataGridExport",
  "useDataGridLayoutState",
  "useDataGridLoading",
  "useDataGridPendingWrites",
  "dataGridMessagesEn",
  "dataGridMessagesVi",
  "dataGridMessagesZhCN",
  "useDataGridVirtualizer",
  "DATA_GRID_DEFAULT_MAX_SCROLL_SIZE",
  "useDataGridResizeSession",
  "useDataGridRowHeader",
  "useDataGridRowResize",
  "useDataGridRowSize",
  "useDataGridSelection",
  "useDataGridSizing",
  "useDataGridState",
  "useDataGridView",
  "DataGridEditor",
  "Grid",
  "GridBody",
  "GridCell",
  "GridColumnHeader",
  "GridColumnResizeHandle",
  "GridCornerHeader",
  "GridEditor",
  "GridHeader",
  "GridHeaderRow",
  "GridRow",
  "GridRowHeader",
  "GridRowResizeHandle",
  "GridSelectableColumnHeader",
  "Pagination",
  "PaginationEllipsis",
  "PaginationFirst",
  "PaginationItem",
  "PaginationLast",
  "PaginationList",
  "PaginationNext",
  "PaginationPageSize",
  "PaginationPrev",
  "PaginationRoot",
  "PaginationSummary",
  "DataGrid",
] as const;

const corePackage = readJson(join(coreDir, "package.json"));
const domPackage = readJson(join(domDir, "package.json"));
const vuePackage = readJson(join(vueDir, "package.json"));
const sveltePackage = readJson(join(svelteDir, "package.json"));
const reactPackage = readJson(join(reactDir, "package.json"));

assert.equal(corePackage.name, "@zealakit/datagrid");
assert.equal(domPackage.name, "@zealakit/datagrid-dom");
assert.equal(vuePackage.name, "@zealakit/datagrid-vue");
assert.equal(sveltePackage.name, "@zealakit/datagrid-svelte");
assert.equal(reactPackage.name, "@zealakit/datagrid-react");
assert.equal(corePackage.private, false, "Core must be publishable");
assert.equal(domPackage.private, true, "DOM must remain private and vendored into adapters");
assert.notEqual(vuePackage.private, true, "Vue adapter must be publishable");
assert.notEqual(sveltePackage.private, true, "Svelte adapter must be publishable");
assert.notEqual(reactPackage.private, true, "React adapter must be publishable");
assert.equal(reactPackage.license, "MIT");

const prePath = join(root, ".changeset/pre.json");

if (existsSync(prePath)) {
  const pre = readJson(prePath);
  const tag = String(pre.tag);

  assert.ok(
    String(reactPackage.version).includes(`-${tag}.`),
    `Pre mode "${tag}" requires a -${tag}.N version, got ${String(reactPackage.version)}`,
  );

  const releaseScript = String(
    (readJson(join(root, "package.json")).scripts as Record<string, string>)[`release:${tag}`],
  );

  assert.ok(
    releaseScript.includes(`--tag ${tag}`),
    `release:${tag} must publish with --tag ${tag}`,
  );
}
assert.deepEqual(reactPackage.files, ["dist", "README.md", "LICENSE"]);
assert.equal((reactPackage.publishConfig as Record<string, unknown> | undefined)?.access, "public");

const exportsField = reactPackage.exports as Record<string, Record<string, string>> | undefined;
assert.deepEqual(
  Object.keys(exportsField ?? {}),
  ["."],
  "The package must expose one public entry point; no required subpaths",
);
assert.equal(exportsField?.["."]?.types, "./dist/index.d.ts");
assert.equal(exportsField?.["."]?.import, "./dist/index.js");
assert.equal(exportsField?.["."]?.default, "./dist/index.js");
assert.equal(reactPackage.types, "./dist/index.d.ts");
assert.equal(reactPackage.main, "./dist/index.js");
assert.equal(reactPackage.module, "./dist/index.js");
assert.deepEqual(reactPackage.dependencies ?? {}, {});
assert.equal(
  reactPackage.sideEffects,
  false,
  "The package must remain side-effect free for tree shaking",
);
assert.equal((reactPackage.peerDependencies as Record<string, string>).react, "^18.0.0 || ^19.0.0");
// The engine is shared with every other component on the page: a peer, never a bundled dependency.
assert.equal(
  (reactPackage.peerDependencies as Record<string, string>)["@zealakit/ui-engine"],
  "^1.0.0",
);
assert.equal(
  (reactPackage.peerDependencies as Record<string, string>)["@zealakit/datagrid"],
  `^${String(reactPackage.version)}`,
);

const declarationPath = join(reactDir, ".api/index.d.ts");
const runtimePath = join(reactDir, "dist/index.js");
execFileSync("pnpm", ["--filter", "@zealakit/datagrid-react", "api:rollup"], {
  cwd: root,
  stdio: "inherit",
});
assert.ok(
  existsSync(declarationPath),
  "Run `pnpm --filter @zealakit/datagrid-react api:rollup` first",
);
assert.ok(existsSync(runtimePath), "Build dist/index.js first");

const declaration = readFileSync(declarationPath, "utf8");
const runtime = distJsText(root);
assert.ok(
  !declaration.includes("@zealakit/datagrid-core") &&
    !declaration.includes("packages/core") &&
    !declaration.includes("packages/dom"),
  "Public declarations must not reference private workspace paths",
);
assert.ok(runtime.includes('from "react"'), "Runtime must keep React external");
assert.ok(
  runtime.includes('from "@zealakit/ui-engine"'),
  "Runtime must import the engine, not carry a copy of it",
);
assert.ok(
  runtime.includes("react/jsx-runtime"),
  "Runtime must use the external automatic JSX runtime",
);
for (const exported of [
  "createDataGrid",
  "useDataGridState",
  "useDataGridCell",
  "useDataGridHistory",
  "Grid",
  "GridBody",
  "GridRow",
  "GridCell",
  "GridHeader",
  "DataGrid",
]) {
  assert.ok(
    declaration.includes(`export declare function ${exported}`) ||
      declaration.includes(`export declare const ${exported}`) ||
      declaration.includes(`export { ${exported}`),
    `Root declaration is missing ${exported}`,
  );
}
assert.ok(
  !declaration.includes("export * from"),
  "Root declarations must use explicit exports, not wildcard re-exports",
);
assert.ok(
  !runtime.includes("React.createElement") || runtime.includes("import React"),
  "Generated JSX must have a React binding",
);
for (const exportedType of [
  "DataGrid",
  "DataGridOptions",
  "DataGridColumn",
  "DataGridState",
  "DataGridView",
  "DataGridProps",
  "DataGridExternalProps",
  "DataGridColumns",
  "GridProps",
  "GridCellProps",
  "DataGridEditorProps",
  "DataGridFeatures",
  "DataGridCellAddress",
]) {
  assert.ok(
    new RegExp(`export\\s+(?:declare\\s+type\\s+|\\{[^}]*\\b)${exportedType}\\b`).test(declaration),
    `Root declaration is missing public type ${exportedType}`,
  );
}

const runtimeModule = (await import(pathToFileURL(runtimePath).href)) as Record<string, unknown>;

assert.deepEqual(
  Object.keys(runtimeModule).sort(),
  [...expectedRuntimeExports].sort(),
  "Runtime exports must exactly match the intended public surface",
);
for (const exported of expectedRuntimeExports) {
  assert.notEqual(runtimeModule[exported], undefined, `${exported} must be exported`);
}
for (const internal of [
  "getInternal",
  "registerInternal",
  "unregisterInternal",
  "createGridStore",
  "createFocusManager",
  "SimpleEditorSlot",
  "resolveSimpleColumns",
  "resolveSimpleFeatures",
  "autoFitColumn",
  "autoFitRow",
  "isEditorTarget",
]) {
  assert.equal(internal in runtimeModule, false, `Internal export leaked: ${internal}`);
}

function validateConsumerDeclarations(): void {
  const consumerDir = mkdtempSync(join(tmpdir(), "datagrid-react-consumer-"));
  const nodeModulesLink = join(consumerDir, "node_modules");
  const tscPath = join(reactDir, "node_modules/typescript/bin/tsc");

  try {
    symlinkSync(
      join(reactDir, "node_modules"),
      nodeModulesLink,
      process.platform === "win32" ? "junction" : "dir",
    );

    writeFileSync(
      join(consumerDir, "consumer.tsx"),
      `import {
  createDataGrid,
  useDataGridState,
  Grid,
  GridBody,
  GridRow,
  GridCell,
  DataGrid,
} from "@zealakit/datagrid-react";
import type {
  DataGridOptions,
  DataGridColumn,
  DataGridProps,
  DataGridExternalProps,
  DataGridColumns,
  GridProps,
  GridCellProps,
} from "@zealakit/datagrid-react";

type Row = { id: number; name: string };
const rows: readonly Row[] = [{ id: 1, name: "Ada" }];
const columns: DataGridColumns<Row> = [{ id: "name", accessorKey: "name" }];
const grid = createDataGrid<Row, number, string>({
  rows,
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

const options: DataGridOptions<Row, number, string> = {
  rows,
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
};
const instanceColumns: DataGridColumn<Row, number, string>[] = [
  { id: "name", getValue: (row) => row.name },
];
const managed: DataGridProps<Row, number> = { rows, columns, getRowId: (row) => row.id };
const external: DataGridExternalProps<Row, number> = { instance: grid };
const base: GridProps<Row, number, string> = { instance: grid };
const cellProps: GridCellProps<Row, number, string> = { columnId: "name" };

export function App() {
  useDataGridState(grid);
  void options;
  void instanceColumns;
  void cellProps;
  return (
    <>
      <Grid {...base}>
        <GridBody>
          <GridRow rowId={1}>
            <GridCell columnId="name">Ada</GridCell>
          </GridRow>
        </GridBody>
      </Grid>
      <DataGrid {...managed} />
      <DataGrid {...external} />
    </>
  );
}
`,
    );
    writeFileSync(
      join(consumerDir, "tsconfig.json"),
      JSON.stringify(
        {
          compilerOptions: {
            strict: true,
            noEmit: true,
            target: "ES2022",
            module: "ESNext",
            moduleResolution: "Bundler",
            jsx: "react-jsx",
            skipLibCheck: true,
            types: [],
            paths: {
              "@zealakit/datagrid-react": [declarationPath],
            },
          },
          include: ["consumer.tsx"],
        },
        null,
        2,
      ),
    );

    assert.ok(existsSync(tscPath), "TypeScript compiler is required for consumer validation");
    execFileSync(process.execPath, [tscPath, "-p", join(consumerDir, "tsconfig.json")], {
      cwd: consumerDir,
      encoding: "utf8",
    });
  } finally {
    rmSync(consumerDir, { recursive: true, force: true });
  }
}

validateConsumerDeclarations();

const tarballs = packAllTarballs(join(root, "artifacts"));
for (const tarball of tarballs) {
  const tarballListing = execFileSync("tar", ["-tzf", tarball], { encoding: "utf8" });
  assert.ok(
    !tarballListing.includes("dist/vendor/core"),
    `Tarball must not contain dist/vendor/core: ${tarball}`,
  );
  assert.ok(
    !tarballListing.includes("packages/core/src"),
    `Tarball must not contain core src: ${tarball}`,
  );
  assert.ok(
    !tarballListing.includes("packages/dom/src"),
    `Tarball must not contain dom src: ${tarball}`,
  );
  const packedManifestText = execFileSync("tar", ["-xOzf", tarball, "package/package.json"], {
    encoding: "utf8",
  });
  const packedManifest = JSON.parse(packedManifestText) as Record<string, unknown>;
  assert.equal(
    packedManifest.devDependencies,
    undefined,
    `Tarball must strip devDependencies: ${tarball}`,
  );
  for (const protocol of ["workspace:", "link:", "file:"]) {
    assert.ok(
      !packedManifestText.includes(protocol),
      `Tarball manifest must not contain ${protocol}: ${tarball}`,
    );
  }
}

const rawPackOutput = execFileSync("pnpm", ["pack", "--dry-run"], {
  cwd: reactDir,
  encoding: "utf8",
});
const packContentsStart = rawPackOutput.indexOf("Tarball Contents");
const packDetailsStart =
  packContentsStart !== -1 ? rawPackOutput.indexOf("Tarball Details", packContentsStart) : -1;
const scopedPackOutput =
  packContentsStart !== -1 && packDetailsStart !== -1
    ? rawPackOutput.slice(packContentsStart, packDetailsStart)
    : rawPackOutput;
const packOutput = scopedPackOutput
  .split("\n")
  .filter((line) => !line.includes("[WARN]"))
  .join("\n");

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

for (const forbidden of [".env", ".npmrc", ".git/", "node_modules/", "tests/", ".tsbuildinfo"]) {
  assert.ok(!packOutput.includes(forbidden), `Tarball unexpectedly contains ${forbidden}`);
}

// Source maps must not leak absolute paths from the build machine.
const sourceMapPath = join(reactDir, "dist/index.js.map");

if (existsSync(sourceMapPath)) {
  const sourceMap = JSON.parse(readFileSync(sourceMapPath, "utf8")) as {
    sources?: string[];
    sourceRoot?: string;
  };
  const absolute = [sourceMap.sourceRoot ?? "", ...(sourceMap.sources ?? [])].filter((source) =>
    /^(\/|[A-Za-z]:[\\/]|file:)/.test(source),
  );

  assert.deepEqual(absolute, [], "Source map contains absolute paths");
}

console.log("Package validation passed.");
console.log(
  "Published package: @zealakit/datagrid-react (Dom vendored; Core, ui-engine, and React peers).",
);
