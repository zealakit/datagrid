import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const root = process.cwd();
const reactDir = join(root, "packages/react");
const distPath = join(reactDir, "dist/index.js");
const distDeclaration = join(reactDir, "dist/index.d.ts");
const viteBin = join(root, "node_modules/vite/bin/vite.js");
const fixtureParent = join(root, "scripts");
const skipBuild = process.argv.includes("--skip-build");

type Scenario = {
  readonly name: string;
  readonly entry: string;
  readonly includeExports: readonly string[];
  readonly excludeExports: readonly string[];
  readonly markers: {
    readonly prebuilt: boolean;
    readonly baseComponents: boolean;
    readonly contextMenu: boolean;
    readonly announcements: boolean;
    readonly frozenLayout: boolean;
    readonly cellMarker: boolean;
  };
};

type ScenarioResult = {
  readonly scenario: Scenario;
  readonly renderedExports: readonly string[];
  readonly moduleIds: readonly string[];
  readonly packageModuleCount: number;
  readonly size: number;
  readonly gzipSize: number;
  readonly markers: Record<string, boolean>;
};

const scenarios: readonly Scenario[] = [
  {
    name: "A-minimal-base-components",
    entry: `import { createDataGrid, Grid, GridRow, GridCell } from "@zealakit/datagrid-react";
import { createRoot } from "react-dom/client";

const grid = createDataGrid<{ id: number; name: string }, number, string>({
  rows: [{ id: 1, name: "Ada" }],
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

function App() {
  return (
    <Grid instance={grid} aria-label="Base">
      <GridRow rowId={1}>
        <GridCell columnId="name">Ada</GridCell>
      </GridRow>
    </Grid>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
`,
    includeExports: ["createDataGrid", "Grid", "GridRow", "GridCell"],
    excludeExports: [
      "DataGrid",
      "useDataGridContextMenu",
      "useDataGridFrozenLayout",
      "useDataGridAnnouncements",
    ],
    markers: {
      prebuilt: false,
      baseComponents: true,
      contextMenu: false,
      announcements: false,
      frozenLayout: false,
      cellMarker: true,
    },
  },
  {
    name: "B-hooks-only",
    entry: `import { createDataGrid, useDataGridSelection, useDataGridState } from "@zealakit/datagrid-react";
import { createRoot } from "react-dom/client";

const grid = createDataGrid<{ id: number; name: string }, number, string>({
  rows: [{ id: 1, name: "Ada" }],
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

function App() {
  const state = useDataGridState(grid);
  useDataGridSelection(grid);
  return <span>{state.activeCell?.columnId ?? "none"}</span>;
}

createRoot(document.getElementById("root")!).render(<App />);
`,
    includeExports: ["createDataGrid", "useDataGridSelection", "useDataGridState"],
    excludeExports: [
      "DataGrid",
      "Grid",
      "GridRow",
      "GridCell",
      "DataGridEditor",
      "useDataGridContextMenu",
      "useDataGridFrozenLayout",
      "useDataGridAnnouncements",
      // Modules are opt-in: createDataGrid alone must not pull the module hook.
      "useDataGridModule",
      "sorting",
      "filtering",
      "search",
      "useDataGridSorting",
      "useDataGridFilters",
      "useDataGridSearch",
      "compareText",
      "pagination",
      "columnLayout",
      "grouping",
      "tree",
      "flattenSubRows",
    ],
    markers: {
      prebuilt: false,
      baseComponents: false,
      contextMenu: false,
      announcements: false,
      frozenLayout: false,
      cellMarker: false,
    },
  },
  {
    name: "C-prebuilt-data-grid",
    entry: `import { DataGrid } from "@zealakit/datagrid-react";
import { createRoot } from "react-dom/client";

const rows = [{ id: 1, name: "Ada" }];
const columns = [{ id: "name", accessorKey: "name" }] as const;

function App() {
  return <DataGrid rows={rows} columns={columns} getRowId={(row) => row.id} aria-label="Prebuilt" />;
}

createRoot(document.getElementById("root")!).render(<App />);
`,
    // Consumer only imports DataGrid. Do not require unused public hook export
    // names. When `frozenLayout` is never passed, Vite can DCE the sticky
    // branch (`frozenLayout` marker stays false).
    includeExports: ["DataGrid"],
    excludeExports: ["useDataGridAnnouncements"],
    markers: {
      prebuilt: true,
      baseComponents: true,
      contextMenu: true,
      announcements: false,
      frozenLayout: false,
      cellMarker: true,
    },
  },
  {
    name: "D-mixed-api",
    entry: `import { createDataGrid, DataGrid, Grid, GridCell, useDataGridState } from "@zealakit/datagrid-react";
import { createRoot } from "react-dom/client";

const rows = [{ id: 1, name: "Ada" }];
const columns = [{ id: "name", accessorKey: "name" }] as const;
const grid = createDataGrid<{ id: number; name: string }, number, string>({
  rows,
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

function Toolbar() {
  const state = useDataGridState(grid);
  return <span>{state.activeCell?.columnId ?? "none"}</span>;
}

function App() {
  return (
    <>
      <DataGrid rows={rows} columns={columns} getRowId={(row) => row.id} aria-label="Prebuilt" />
      <Toolbar />
      <Grid instance={grid} aria-label="Base">
        <GridCell rowId={1} columnId="name">Ada</GridCell>
      </Grid>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
`,
    includeExports: ["createDataGrid", "DataGrid", "Grid", "GridCell", "useDataGridState"],
    excludeExports: ["useDataGridAnnouncements"],
    markers: {
      prebuilt: true,
      baseComponents: true,
      contextMenu: true,
      announcements: false,
      frozenLayout: false,
      cellMarker: true,
    },
  },
];

const markerSources = {
  prebuilt: "data-grid-simple",
  baseComponents: "Data grid components must be rendered inside <Grid>.",
  contextMenu: "data-context-menu-ignore",
  announcements: "aria-live",
  frozenLayout: '"sticky"',
  cellMarker: "data-data-grid-cell",
} as const;

function buildPackage(): void {
  execFileSync("pnpm", ["--filter", "@zealakit/datagrid-react", "build"], {
    cwd: root,
    stdio: "inherit",
  });
}

function writeFixture(directory: string, scenario: Scenario): void {
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, "index.tsx"), scenario.entry);
  writeFileSync(
    join(directory, "index.html"),
    '<!doctype html><html lang="en"><body><div id="root"></div><script type="module" src="./index.tsx"></script></body></html>',
  );
  writeFileSync(
    join(directory, "vite.config.ts"),
    `import { mkdirSync, writeFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const packageModule = ${JSON.stringify(distPath)};

export default defineConfig({
  plugins: [
    react(),
    {
      name: "datagrid-tree-shaking-inspector",
      generateBundle(_options, bundle) {
        const chunk = Object.values(bundle).find((item) => item.type === "chunk");
        if (!chunk) return;
        const modules = Object.entries(chunk.modules).map(([id, info]) => ({
          id,
          renderedExports: info.renderedExports ?? [],
          renderedLength: info.renderedLength ?? 0,
        }));
        const packageEntry =
          modules.find((module) => module.id === packageModule) ??
          modules.find((module) => module.id.endsWith("/packages/react/dist/index.js"));
        mkdirSync("dist", { recursive: true });
        writeFileSync(
          "dist/module-info.json",
          JSON.stringify({ modules, packageEntry }, null, 2),
        );
      },
    },
  ],
  resolve: {
    alias: {
      "@zealakit/datagrid-react": packageModule,
    },
  },
  build: {
    outDir: "dist",
    minify: true,
    sourcemap: false,
    rollupOptions: {
      external: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
      ],
      output: {
        entryFileNames: "app.js",
      },
    },
  },
});
`,
  );
}

function buildScenario(fixtureRoot: string, scenario: Scenario): ScenarioResult {
  const directory = join(fixtureRoot, scenario.name);
  writeFixture(directory, scenario);
  execFileSync(
    process.execPath,
    [viteBin, "build", "--config", join(directory, "vite.config.ts")],
    {
      cwd: directory,
      stdio: "inherit",
    },
  );

  const bundlePath = join(directory, "dist/app.js");
  const infoPath = join(directory, "dist/module-info.json");
  const bundle = readFileSync(bundlePath);
  const info = JSON.parse(readFileSync(infoPath, "utf8")) as {
    modules: Array<{ id: string; renderedExports: string[] }>;
    packageEntry?: { id: string; renderedExports: string[] };
  };
  const packageEntry = info.packageEntry;

  assert.ok(packageEntry, `${scenario.name} did not include the package module`);

  const packageModules = info.modules.filter((module) =>
    module.id.endsWith("/packages/react/dist/index.js"),
  );

  assert.equal(
    packageModules.length,
    1,
    `${scenario.name} included the package module more than once`,
  );
  assert.equal(
    new Set(info.modules.map((module) => module.id)).size,
    info.modules.length,
    `${scenario.name} included duplicate module ids`,
  );

  for (const exported of scenario.includeExports) {
    assert.ok(
      packageEntry.renderedExports.includes(exported),
      `${scenario.name} should retain ${exported}`,
    );
  }
  for (const exported of scenario.excludeExports) {
    assert.ok(
      !packageEntry.renderedExports.includes(exported),
      `${scenario.name} should eliminate ${exported}`,
    );
  }

  const bundleText = bundle.toString("utf8");
  const markers = Object.fromEntries(
    Object.entries(markerSources).map(([name, marker]) => [name, bundleText.includes(marker)]),
  ) as Record<string, boolean>;

  for (const [name, expected] of Object.entries(scenario.markers)) {
    assert.equal(
      markers[name],
      expected,
      `${scenario.name} marker ${name} should be ${expected ? "present" : "absent"}`,
    );
  }

  return {
    scenario,
    renderedExports: packageEntry.renderedExports,
    moduleIds: info.modules.map((module) => module.id),
    packageModuleCount: packageModules.length,
    size: statSync(bundlePath).size,
    gzipSize: gzipSync(bundle).length,
    markers,
  };
}

if (!existsSync(distPath) || !existsSync(distDeclaration)) {
  throw new Error("Build the React package first: pnpm build");
}
if (!existsSync(viteBin)) {
  throw new Error("Vite is required at the workspace root (pnpm install)");
}

if (!skipBuild) {
  buildPackage();
}

const packageBundleText = readFileSync(distPath, "utf8");
for (const [name, marker] of Object.entries(markerSources)) {
  assert.ok(
    packageBundleText.includes(marker),
    `The built package is missing marker "${name}" (${marker})`,
  );
}

const fixtureRoot = mkdtempSync(join(fixtureParent, ".tree-shake-"));
const results: ScenarioResult[] = [];

try {
  for (const scenario of scenarios) {
    results.push(buildScenario(fixtureRoot, scenario));
  }
} finally {
  rmSync(fixtureRoot, { recursive: true, force: true });
}

console.log("\nTree-shaking validation passed.\n");
console.log(
  "Scenario".padEnd(34),
  "Raw".padStart(10),
  "Gzip".padStart(10),
  "Package modules".padStart(16),
);
for (const result of results) {
  console.log(
    result.scenario.name.padEnd(34),
    `${result.size} B`.padStart(10),
    `${result.gzipSize} B`.padStart(10),
    String(result.packageModuleCount).padStart(16),
  );
}
console.log("\nRetained package exports:");
for (const result of results) {
  console.log(`- ${result.scenario.name}: ${[...result.renderedExports].sort().join(", ")}`);
}
console.log("\nMarker presence:");
for (const result of results) {
  console.log(
    `- ${result.scenario.name}: ${Object.entries(result.markers)
      .map(([name, present]) => `${name}=${present ? "yes" : "no"}`)
      .join(", ")}`,
  );
}

console.log("\nReact was externalized in the fixtures to measure package-only output.");
console.log("Bundle sizes are informational, not enforced budgets.");
