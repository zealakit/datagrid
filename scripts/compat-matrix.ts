import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Installs the packed React adapter into a clean consumer with a specific React and TypeScript
 * version, then type-checks a small program and server-renders a grid.
 *
 * Usage: node --experimental-strip-types scripts/compat-matrix.ts --react 18 --typescript 5.9
 */
function arg(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);

  return index >= 0 && process.argv[index + 1] ? (process.argv[index + 1] as string) : fallback;
}

const react = arg("react", "19");
const typescript = arg("typescript", "5.9");
const root = process.cwd();
const reactDir = join(root, "packages/react");
const run = (command: string, args: string[], cwd: string): string =>
  execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

const packDir = mkdtempSync(join(tmpdir(), "datagrid-pack-"));
const consumer = mkdtempSync(join(tmpdir(), "datagrid-compat-"));

try {
  run("pnpm", ["pack", "--pack-destination", packDir], reactDir);

  const tarball = readdirSync(packDir).find((file) => file.endsWith(".tgz"));

  assert.ok(tarball, "pnpm pack produced no tarball");

  writeFileSync(
    join(consumer, "package.json"),
    JSON.stringify({ name: "compat-consumer", private: true, type: "module" }),
  );
  run(
    "npm",
    [
      "install",
      "--no-audit",
      "--no-fund",
      join(packDir, tarball),
      `react@${react}`,
      `react-dom@${react}`,
      `@types/react@${react}`,
      `@types/react-dom@${react}`,
      `typescript@${typescript}`,
      "tsx",
    ],
    consumer,
  );

  writeFileSync(
    join(consumer, "consumer.tsx"),
    `import { renderToString } from "react-dom/server";
import { DataGrid } from "@zealakit/datagrid-react";

type Row = { id: number; name: string };
const rows: Row[] = [{ id: 1, name: "Ada" }];

const html = renderToString(
  <DataGrid
    rows={rows}
    getRowId={(row) => row.id}
    columns={[{ id: "name", header: "Name", accessorKey: "name" }]}
  />,
);

if (!html.includes("Ada")) {
  throw new Error("Grid did not render row data");
}

console.log("render ok");
`,
  );
  writeFileSync(
    join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        module: "ESNext",
        moduleResolution: "Bundler",
        jsx: "react-jsx",
        strict: true,
        noEmit: true,
        skipLibCheck: false,
      },
      include: ["consumer.tsx"],
    }),
  );

  run("npx", ["tsc", "-p", "tsconfig.json"], consumer);
  const output = run("npx", ["tsx", "consumer.tsx"], consumer);

  assert.ok(output.includes("render ok"), "render smoke test failed");
  console.log(`Compat OK: react ${react}, typescript ${typescript}`);
} finally {
  rmSync(packDir, { recursive: true, force: true });
  rmSync(consumer, { recursive: true, force: true });
}
