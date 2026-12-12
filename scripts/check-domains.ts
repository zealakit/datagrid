/**
 * Domain import-direction checker (plan 00 §4.4).
 *
 * Blocking by default: any violation exits 1. `--report` prints violations and exits 0.
 * `--verbose` prints every violation instead of the first few per rule.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

type Edge = {
  readonly from: string;
  readonly to: string | null;
  readonly specifier: string;
  readonly typeOnly: boolean;
};

type PackageRules = {
  readonly name: string;
  readonly srcRoot: string;
  /** Folder -> folders it may import (a folder may always import itself). */
  readonly allowed: Readonly<Record<string, readonly string[]>>;
};

const repoRoot = resolve(import.meta.dirname, "..");
const strict = !process.argv.includes("--report");
const verbose = process.argv.includes("--verbose");
const SAMPLE = 8;

const coreRules: PackageRules = {
  name: "core",
  srcRoot: join(repoRoot, "packages/core/src"),
  allowed: {
    foundation: [],
    "cell-alignment": ["foundation"],
    view: ["foundation", "cell-alignment"],
    store: ["foundation", "view"],
    headers: ["foundation", "view"],
    sizing: ["foundation", "view", "store"],
    selection: ["foundation", "view", "store"],
    editing: ["foundation", "view", "store", "selection"],
    history: ["foundation", "view", "store", "editing"],
    modules: ["foundation", "view", "store", "editing"],
    "row-model": ["foundation", "view", "modules"],
    columns: ["foundation", "view", "modules"],
    rows: ["foundation", "view", "modules"],
    fill: ["foundation", "view", "store", "editing", "clipboard"],
    "data-source": ["foundation", "row-model"],
    serialization: ["foundation", "clipboard", "cell-alignment"],
    clipboard: ["foundation", "view", "store", "selection", "editing", "cell-alignment"],
    keyboard: ["foundation", "view", "selection", "editing"],
    grid: [
      "foundation",
      "view",
      "store",
      "headers",
      "sizing",
      "selection",
      "editing",
      "history",
      "clipboard",
      "keyboard",
      "modules",
      "fill",
      "cell-alignment",
    ],
  },
};

// Composite domain rows (keyboard, clipboard, context-menu, frozen-layout) are provisional.
// Plan 00 step 7 fixes their final values from the real import graph.
const domainFolders = [
  "a11y",
  "headers",
  "sizing",
  "selection",
  "editing",
  "history",
  "announcements",
] as const;
const lowerLayers = ["types", "shared", "state"] as const;
const reactAllowed: Record<string, readonly string[]> = {
  types: [],
  shared: ["types"],
  state: ["types", "shared"],
  keyboard: [...lowerLayers, ...domainFolders],
  clipboard: [...lowerLayers, ...domainFolders],
  "context-menu": [...lowerLayers, ...domainFolders, "clipboard", "history"],
  "frozen-layout": [...lowerLayers, ...domainFolders],
  server: [...lowerLayers, ...domainFolders],
  layout: [...lowerLayers, ...domainFolders],
  "data-export": [...lowerLayers, ...domainFolders],
};

for (const folder of domainFolders) {
  reactAllowed[folder] = [...lowerLayers];
}

const everyFolder = Object.keys(reactAllowed);

reactAllowed.grid = everyFolder;
reactAllowed["components/base"] = [...everyFolder, "grid"];
reactAllowed["components/prebuilt"] = [...everyFolder, "grid", "components/base"];

const reactRules: PackageRules = {
  name: "react",
  srcRoot: join(repoRoot, "packages/react/src"),
  allowed: reactAllowed,
};

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);

    if (statSync(path).isDirectory()) {
      return listSourceFiles(path);
    }

    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function resolveRelative(from: string, specifier: string): string | null {
  const base = resolve(dirname(from), specifier.replace(/\.js$/, ""));

  for (const candidate of [
    `${base}.ts`,
    `${base}.tsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ]) {
    if (isFile(candidate)) {
      return candidate;
    }
  }

  return null;
}

const importRe = /\b(import|export)\s+(type\s+)?(?:[^;"']*?\bfrom\s+)?["']([^"']+)["']/g;
const dynamicRe = /\bimport\(\s*["']([^"']+)["']\s*\)/g;

function readEdges(file: string): Edge[] {
  const source = readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  const edges: Edge[] = [];

  for (const match of source.matchAll(importRe)) {
    const specifier = match[3] as string;

    // A bare `export const x = "foo"` has no `from`; require a module-like specifier shape.
    if (match[1] === "export" && !/\bfrom\s+["']/.test(match[0])) {
      continue;
    }

    edges.push({
      from: file,
      specifier,
      typeOnly: match[2] !== undefined,
      to: specifier.startsWith(".") ? resolveRelative(file, specifier) : null,
    });
  }

  for (const match of source.matchAll(dynamicRe)) {
    const specifier = match[1] as string;

    edges.push({
      from: file,
      specifier,
      typeOnly: false,
      to: specifier.startsWith(".") ? resolveRelative(file, specifier) : null,
    });
  }

  return edges;
}

function folderOf(rules: PackageRules, file: string): string {
  const path = relative(rules.srcRoot, file).replaceAll("\\", "/");

  if (path === "index.ts") {
    return "root";
  }

  const segments = path.split("/");

  if (segments.length === 1) {
    return "unassigned";
  }

  if (segments[0] === "components" && segments[1]) {
    return `components/${segments[1]}`;
  }

  return segments[0] as string;
}

/** Strongly connected components with more than one node (runtime import cycles). */
function findCycles(graph: ReadonlyMap<string, readonly string[]>): string[][] {
  let counter = 0;
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const cycles: string[][] = [];

  const visit = (node: string): void => {
    index.set(node, counter);
    low.set(node, counter);
    counter += 1;
    stack.push(node);
    onStack.add(node);

    for (const next of graph.get(node) ?? []) {
      if (!index.has(next)) {
        visit(next);
        low.set(node, Math.min(low.get(node) as number, low.get(next) as number));
      } else if (onStack.has(next)) {
        low.set(node, Math.min(low.get(node) as number, index.get(next) as number));
      }
    }

    if (low.get(node) === index.get(node)) {
      const component: string[] = [];
      let member: string | undefined;

      do {
        member = stack.pop();

        if (member !== undefined) {
          onStack.delete(member);
          component.push(member);
        }
      } while (member !== undefined && member !== node);

      if (component.length > 1) {
        cycles.push(component);
      }
    }
  };

  for (const node of graph.keys()) {
    if (!index.has(node)) {
      visit(node);
    }
  }

  return cycles;
}

const violations = new Map<string, string[]>();

function report(rule: string, message: string): void {
  const list = violations.get(rule) ?? [];

  list.push(message);
  violations.set(rule, list);
}

for (const rules of [coreRules, reactRules]) {
  const files = listSourceFiles(rules.srcRoot);
  const rootFile = join(rules.srcRoot, "index.ts");
  const rel = (file: string): string => relative(repoRoot, file);
  const edges = files.flatMap(readEdges);
  const runtimeGraph = new Map<string, string[]>(files.map((file) => [file, []]));
  let unassigned = 0;

  for (const file of files) {
    if (folderOf(rules, file) === "unassigned" && file !== rootFile) {
      unassigned += 1;
    }
  }

  for (const edge of edges) {
    if (edge.to && !edge.typeOnly) {
      runtimeGraph.get(edge.from)?.push(edge.to);
    }

    // Rule 2: nothing imports the package root entry.
    if (edge.to === rootFile) {
      report(`${rules.name}: root entry imported`, `${rel(edge.from)} -> ${edge.specifier}`);
    }

    // Rule 1: folder import direction (only between folders that the table knows about).
    if (edge.to && edge.to !== rootFile) {
      const fromFolder = folderOf(rules, edge.from);
      const toFolder = folderOf(rules, edge.to);
      const allowed = rules.allowed[fromFolder];

      if (
        allowed &&
        rules.allowed[toFolder] &&
        fromFolder !== toFolder &&
        !allowed.includes(toFolder)
      ) {
        report(
          `${rules.name}: folder direction`,
          `${rel(edge.from)} (${fromFolder}) -> ${toFolder}`,
        );
      }
    }

    // Rule 4: React reaches core only through domain subpaths (or type-only imports).
    if (rules.name === "react" && edge.specifier === "@zealakit/datagrid" && !edge.typeOnly) {
      report("react: core via root entry", `${rel(edge.from)}`);
    }

    if (rules.name === "react" && edge.to?.startsWith(join(repoRoot, "packages/core"))) {
      report("react: core via relative path", `${rel(edge.from)} -> ${edge.specifier}`);
    }

    // Rule 5: no adapter imports another adapter.
    const adapter = /^@zealakit\/datagrid-(react|vue|svelte|vanilla)\b/.exec(edge.specifier);

    if (adapter && adapter[1] !== rules.name) {
      report("adapters: cross import", `${rel(edge.from)} -> ${edge.specifier}`);
    }

    // Rule 6: Core stays below the DOM layer and the adapters.
    if (
      rules.name === "core" &&
      /^@zealakit\/datagrid-(dom|react|vue|svelte|vanilla)\b/.test(edge.specifier)
    ) {
      report("core: imports a higher layer", `${rel(edge.from)} -> ${edge.specifier}`);
    }
  }

  // Rule 2: the root entry only re-exports.
  const rootSource = readFileSync(rootFile, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\bexport\s+(type\s+)?(\*|\{[^}]*\})(\s+as\s+\w+)?\s+from\s+["'][^"']+["']\s*;?/g, "")
    .trim();

  if (rootSource.length > 0) {
    report(`${rules.name}: root entry not re-export only`, rel(rootFile));
  }

  // Rule 3: no runtime cycles.
  for (const cycle of findCycles(runtimeGraph)) {
    report(`${rules.name}: import cycle`, cycle.map(rel).join(" <-> "));
  }

  console.log(
    `${rules.name}: ${files.length} files, ${edges.length} imports, ${unassigned} files not in a domain folder yet`,
  );
}

// Rules 5 and 6 for the packages without folder tables: dom sits between core and the adapters,
// and no adapter imports another adapter.
for (const name of ["dom", "vue", "svelte", "vanilla"] as const) {
  const srcRoot = join(repoRoot, "packages", name, "src");
  const files = listSourceFiles(srcRoot);
  const edges = files.flatMap(readEdges);

  for (const edge of edges) {
    const adapter = /^@zealakit\/datagrid-(react|vue|svelte|vanilla)\b/.exec(edge.specifier);

    if (adapter && (name === "dom" || adapter[1] !== name)) {
      report(
        name === "dom" ? "dom: imports an adapter" : "adapters: cross import",
        `${relative(repoRoot, edge.from)} -> ${edge.specifier}`,
      );
    }
  }

  console.log(`${name}: ${files.length} files, ${edges.length} imports`);
}

console.log("");

if (violations.size === 0) {
  console.log("Domain rules: no violations.");
} else {
  for (const [rule, list] of [...violations].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`${rule}: ${list.length}`);

    for (const message of verbose ? list : list.slice(0, SAMPLE)) {
      console.log(`  ${message}`);
    }

    if (!verbose && list.length > SAMPLE) {
      console.log(`  ... ${list.length - SAMPLE} more (use --verbose)`);
    }
  }

  const total = [...violations.values()].reduce((sum, list) => sum + list.length, 0);

  console.log("");
  console.log(
    `${total} violation(s) in ${violations.size} rule(s). ${strict ? "Failing." : "Report mode: exit 0."}`,
  );
}

if (strict && violations.size > 0) {
  process.exit(1);
}
