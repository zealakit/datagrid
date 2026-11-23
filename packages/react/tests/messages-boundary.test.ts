import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);

    return statSync(path).isDirectory()
      ? sourceFiles(path)
      : /\.(ts|tsx)$/.test(name)
        ? [path]
        : [];
  });
}

describe("message boundary", () => {
  it("only Prebuilt (and the public entry) imports the message packs", () => {
    const root = join(import.meta.dirname, "..", "src");
    const offenders = sourceFiles(root).filter((file) => {
      const relative = file.slice(root.length + 1);

      if (relative.startsWith(join("components", "prebuilt")) || relative === "index.ts") {
        return false;
      }

      return /messages\/(en|vi|zh-cn|resolve|index)\.js/.test(readFileSync(file, "utf8"));
    });

    expect(offenders).toEqual([]);
  });
});
