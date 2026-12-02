import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, vendorIntoTarball } from "./vendor-private-packages.ts";

export const PACKAGES = [
  "@zealakit/datagrid-react",
  "@zealakit/datagrid-vue",
  "@zealakit/datagrid-svelte",
  "@zealakit/datagrid-vanilla",
] as const;

/** Packs all public adapter packages, vendors core + dom into each, and returns tarball paths. */
export function packAllVendoredTarballs(output: string): string[] {
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  const results: string[] = [];

  for (const pkg of PACKAGES) {
    const existing = new Set(readdirSync(output).filter((file) => file.endsWith(".tgz")));
    const result = spawnSync("pnpm", ["--filter", pkg, "pack", "--pack-destination", output], {
      cwd: ROOT,
      stdio: "inherit",
    });
    if (result.status !== 0) throw new Error(`pnpm pack failed for ${pkg}`);
    const added = readdirSync(output).filter(
      (file) => file.endsWith(".tgz") && !existing.has(file),
    );
    if (added.length !== 1) {
      throw new Error(`Expected one new tarball for ${pkg} in ${output}, found ${added.length}`);
    }
    const tarball = join(output, added[0] as string);
    vendorIntoTarball(tarball);
    results.push(tarball);
  }

  return results;
}

/** Back-compat helper returning the React adapter vendored tarball. */
export function packVendoredTarball(output: string): string {
  const all = packAllVendoredTarballs(output);
  return all[0] as string;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const flag = process.argv.indexOf("--output");
  const output = resolve(
    flag === -1 ? join(ROOT, "artifacts") : (process.argv[flag + 1] as string),
  );
  const tarballs = packAllVendoredTarballs(output);
  console.log(`Packed and vendored (${tarballs.length}):\n${tarballs.join("\n")}`);
}
