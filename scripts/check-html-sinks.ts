import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./vendor-private-packages.ts";

const SCAN_ROOTS = ["packages", "examples"];
const EXTENSIONS = /\.(ts|tsx|js|jsx|vue|svelte)$/;
const FORBIDDEN_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: "innerHTML", pattern: /\.innerHTML\s*=/ },
  { label: "outerHTML", pattern: /\.outerHTML\s*=/ },
  { label: "insertAdjacentHTML", pattern: /\.insertAdjacentHTML\s*\(/ },
  { label: "document.write", pattern: /\bdocument\.write\s*\(/ },
  { label: "dangerouslySetInnerHTML", pattern: /\bdangerouslySetInnerHTML\s*[=:]/ },
  { label: "v-html", pattern: /\bv-html\b/ },
  { label: "{@html", pattern: /\{@html\b/ },
  { label: 'setAttribute("style")', pattern: /\.setAttribute\(\s*["']style["']/ },
  { label: "style.cssText", pattern: /\.style\.cssText\s*=/ },
];

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const name of readdirSync(dir)) {
    if (
      name === "node_modules" ||
      name === "dist" ||
      name === ".next" ||
      name === ".svelte-kit" ||
      name === "tests" ||
      name === ".api" ||
      name === "etc"
    ) {
      continue;
    }
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      results.push(...walk(full));
    } else if (EXTENSIONS.test(name)) {
      results.push(full);
    }
  }
  return results;
}

const errors: string[] = [];
for (const root of SCAN_ROOTS) {
  for (const file of walk(join(ROOT, root))) {
    const content = readFileSync(file, "utf8");
    for (const { label, pattern } of FORBIDDEN_PATTERNS) {
      if (pattern.test(content)) {
        errors.push(`${file.slice(ROOT.length + 1)}: forbidden HTML/CSS sink (${label})`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`check:html-sinks failed:\n${errors.join("\n")}`);
  process.exit(1);
}
console.log("check:html-sinks passed.");
