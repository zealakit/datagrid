import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const srcRoot = fileURLToPath(new URL("../src/", import.meta.url));
const rootEntry = resolve(srcRoot, "index.ts");

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = resolve(directory, name);

    if (statSync(path).isDirectory()) {
      return listSourceFiles(path);
    }

    if (!/\.(ts|tsx)$/.test(name) || /\.test\.(ts|tsx)$/.test(name)) {
      return [];
    }

    return [path];
  });
}

function resolveRelative(from: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) {
    return null;
  }

  const base = resolve(dirname(from), specifier.replace(/\.js$/, ""));

  for (const candidate of [
    `${base}.ts`,
    `${base}.tsx`,
    resolve(base, "index.ts"),
    resolve(base, "index.tsx"),
  ]) {
    try {
      if (statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // Try the next candidate.
    }
  }

  return null;
}

function importedModules(file: string): string[] {
  const source = readFileSync(file, "utf8");
  const imports: string[] = [];

  for (const match of source.matchAll(/from\s+["']([^"']+)["']/g)) {
    const resolved = resolveRelative(file, match[1] ?? "");

    if (resolved) {
      imports.push(resolved);
    }
  }

  return imports;
}

function layerOf(file: string): "root" | "hooks" | "base" | "prebuilt" | "shared" {
  const path = relative(srcRoot, file).replaceAll("\\", "/");

  if (path === "index.ts") {
    return "root";
  }

  if (path.startsWith("components/prebuilt/")) {
    return "prebuilt";
  }

  if (path.startsWith("components/base/")) {
    return "base";
  }

  if (
    path.startsWith("hooks/") ||
    path.startsWith("functions/") ||
    [
      "a11y.ts",
      "announcements.ts",
      "clipboard.ts",
      "context-menu.ts",
      "frozen-layout.ts",
      "headers.ts",
      "history.ts",
      "keyboard.ts",
      "range-selection.ts",
      "sizing.ts",
    ].includes(path)
  ) {
    return "hooks";
  }

  return "shared";
}

const files = listSourceFiles(srcRoot);
const graph = new Map(files.map((file) => [file, importedModules(file)]));

describe("source import graph", () => {
  it("keeps the dependency direction one-way", () => {
    for (const [file, imports] of graph) {
      const sourceLayer = layerOf(file);

      for (const imported of imports) {
        const targetLayer = layerOf(imported);

        if (sourceLayer === "hooks") {
          expect(targetLayer, `${relative(srcRoot, file)} must not import ${targetLayer}`).not.toBe(
            "base",
          );
          expect(targetLayer, `${relative(srcRoot, file)} must not import ${targetLayer}`).not.toBe(
            "prebuilt",
          );
          expect(
            targetLayer,
            `${relative(srcRoot, file)} must not import the root barrel`,
          ).not.toBe("root");
        }

        if (sourceLayer === "base") {
          expect(targetLayer, `${relative(srcRoot, file)} must not import ${targetLayer}`).not.toBe(
            "prebuilt",
          );
          expect(
            targetLayer,
            `${relative(srcRoot, file)} must not import the root barrel`,
          ).not.toBe("root");
        }

        if (sourceLayer === "prebuilt") {
          expect(
            targetLayer,
            `${relative(srcRoot, file)} must not import the root barrel`,
          ).not.toBe("root");
        }
      }
    }
  });

  it("has no circular relative imports", () => {
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const cycles: string[][] = [];

    function visit(file: string, path: string[]): void {
      if (visiting.has(file)) {
        cycles.push([...path, file].map((item) => relative(srcRoot, item)));
        return;
      }

      if (visited.has(file)) {
        return;
      }

      visiting.add(file);

      for (const imported of graph.get(file) ?? []) {
        visit(imported, [...path, file]);
      }

      visiting.delete(file);
      visited.add(file);
    }

    for (const file of files) {
      if (file !== rootEntry) {
        visit(file, []);
      }
    }

    expect(cycles).toEqual([]);
  });

  it("only the root entry and tests import the public barrel", () => {
    for (const [file, imports] of graph) {
      if (file === rootEntry) {
        continue;
      }

      expect(
        imports.includes(rootEntry),
        `${relative(srcRoot, file)} imports the root barrel`,
      ).toBe(false);
    }
  });
});
