import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, posix, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, walkFiles } from "./lib-dist.ts";
import { vendorIntoTarball } from "./vendor-private-packages.ts";

export const PACKAGES = [
  "@zealakit/datagrid",
  "@zealakit/datagrid-vanilla",
  "@zealakit/datagrid-react",
  "@zealakit/datagrid-vue",
  "@zealakit/datagrid-svelte",
] as const;

const toPosix = (filePath: string): string => filePath.split(sep).join(posix.sep);

function runTar(args: string[], cwd: string): void {
  const result = spawnSync("tar", args, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, COPYFILE_DISABLE: "1" },
  });
  if (result.status !== 0) throw new Error(`tar ${args.join(" ")} failed`);
}

export function repackTarballFromDir(scratch: string, pkgDir: string, tarball: string): void {
  const files = walkFiles(pkgDir)
    .filter((file) => statSync(file).isFile())
    .map((file) => toPosix(relative(scratch, file)))
    .sort();
  const listFile = join(scratch, ".tar-files");
  writeFileSync(listFile, `${files.join("\n")}\n`, "utf8");
  rmSync(tarball, { force: true });
  runTar(["-czf", tarball, "-C", scratch, "-T", listFile], ROOT);
}

function sanitizeTarball(tarball: string): void {
  const scratch = mkdtempSync(join(tmpdir(), "datagrid-pack-"));
  try {
    runTar(["-xzf", tarball, "-C", scratch], ROOT);
    const pkgDir = join(scratch, "package");
    if (existsSync(join(pkgDir, "dist", "vendor", "core"))) {
      throw new Error(`${tarball}: must not contain dist/vendor/core/`);
    }
    const manifestPath = join(pkgDir, "package.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
    delete manifest.devDependencies;
    const serialized = `${JSON.stringify(manifest, null, 2)}\n`;
    for (const protocol of ["workspace:", "link:", "file:"]) {
      if (serialized.includes(protocol)) {
        throw new Error(`${tarball}: packed manifest still contains "${protocol}"`);
      }
    }
    writeFileSync(manifestPath, serialized, "utf8");
    repackTarballFromDir(scratch, pkgDir, tarball);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** Packs a single workspace package into `output`, strips `devDependencies`, and returns the tarball path. */
export function packPackage(pkg: string, output: string): string {
  mkdirSync(output, { recursive: true });
  const existing = new Set(readdirSync(output).filter((file) => file.endsWith(".tgz")));
  const result = spawnSync("pnpm", ["--filter", pkg, "pack", "--pack-destination", output], {
    cwd: ROOT,
    stdio: "inherit",
  });
  if (result.status !== 0) throw new Error(`pnpm pack failed for ${pkg}`);
  const added = readdirSync(output).filter((file) => file.endsWith(".tgz") && !existing.has(file));
  if (added.length !== 1) {
    throw new Error(`Expected one new tarball for ${pkg} in ${output}, found ${added.length}`);
  }
  const tarball = join(output, added[0] as string);
  if (pkg !== "@zealakit/datagrid") {
    vendorIntoTarball(tarball);
  }
  sanitizeTarball(tarball);
  return tarball;
}

/** Packs all public packages in topological order and returns tarball paths. */
export function packAllTarballs(output: string): string[] {
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  return PACKAGES.map((pkg) => packPackage(pkg, output));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const flag = process.argv.indexOf("--output");
  const output = resolve(
    flag === -1 ? join(ROOT, "artifacts") : (process.argv[flag + 1] as string),
  );
  const tarballs = packAllTarballs(output);
  console.log(`Packed (${tarballs.length}):\n${tarballs.join("\n")}`);
}
