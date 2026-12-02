import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

export function walkFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walkFiles(full) : [full];
  });
}

/** All `.js` files under each dist directory, sorted for stable output. */
export function distJsFiles(root: string, packages = ["core", "dom", "react"]): string[] {
  return packages
    .flatMap((name) => walkFiles(join(root, "packages", name, "dist")))
    .filter((file) => file.endsWith(".js"))
    .sort();
}

/** Concatenated text of every shipped `.js` file (core + dom + react dist). */
export function distJsText(root: string, packages?: string[]): string {
  return distJsFiles(root, packages)
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
}
