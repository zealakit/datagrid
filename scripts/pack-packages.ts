import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, vendorIntoTarball } from "./vendor-private-packages.ts";

const PACKAGE = "@zealakit/datagrid-react";

/** Packs the React adapter, vendors core + dom into it, returns the tarball path. */
export function packVendoredTarball(output: string): string {
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  const result = spawnSync("pnpm", ["--filter", PACKAGE, "pack", "--pack-destination", output], {
    cwd: ROOT,
    stdio: "inherit",
  });
  if (result.status !== 0) throw new Error(`pnpm pack failed for ${PACKAGE}`);
  const tarballs = readdirSync(output).filter((file) => file.endsWith(".tgz"));
  if (tarballs.length !== 1) {
    throw new Error(`Expected one tarball in ${output}, found ${tarballs.length}`);
  }
  const tarball = join(output, tarballs[0] as string);
  vendorIntoTarball(tarball);
  return tarball;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const flag = process.argv.indexOf("--output");
  const output = resolve(
    flag === -1 ? join(ROOT, "artifacts") : (process.argv[flag + 1] as string),
  );
  console.log(`Packed and vendored: ${packVendoredTarball(output)}`);
}
