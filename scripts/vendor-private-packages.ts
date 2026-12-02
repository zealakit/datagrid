import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export type PrivatePackage = {
  readonly name: string;
  readonly dir: string;
  readonly vendorDir: string;
};
export type ExportsMap = Record<string, unknown>;

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const PRIVATE_PACKAGES: readonly PrivatePackage[] = [
  { name: "@zealakit/datagrid-dom", dir: "packages/dom", vendorDir: "dist/vendor/dom" },
];

const REWRITE_EXTENSIONS = [".js", ".d.ts", ".svelte"];
const specifierPattern = (): RegExp => /(["'])(@zealakit\/datagrid-dom)((?:\/[\w.-]+)*)\1/g;

function run(command: string, args: string[], cwd: string): void {
  const result = spawnSync(command, args, { cwd, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed (${result.status})`);
  }
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const toPosix = (path: string): string => path.split(sep).join(posix.sep);

function pickTarget(entry: unknown): string | undefined {
  if (typeof entry === "string") return entry;
  const object = entry as { import?: unknown; default?: unknown } | undefined;
  const target = object?.import ?? object?.default;
  return typeof target === "string" ? target : undefined;
}

/**
 * Map an export key (`"./types/index"`, etc.) of a private package to its file inside that
 * package's `dist`, e.g. `"./types/index"` -> `"types/index.js"`.
 */
export function resolveExport(
  name: string,
  exportsMap: ExportsMap | undefined,
  key: string,
): string {
  let target = pickTarget(exportsMap?.[key]);
  if (target === undefined) {
    for (const [pattern, entry] of Object.entries(exportsMap ?? {})) {
      const star = pattern.indexOf("*");
      if (star === -1) continue;
      const prefix = pattern.slice(0, star);
      const suffix = pattern.slice(star + 1);
      if (key.length < prefix.length + suffix.length) continue;
      if (!key.startsWith(prefix) || !key.endsWith(suffix)) continue;
      const matched = key.slice(prefix.length, key.length - suffix.length);
      const candidate = pickTarget(entry);
      if (candidate !== undefined) {
        target = candidate.replaceAll("*", matched);
        break;
      }
    }
  }
  if (target === undefined || !target.startsWith("./dist/")) {
    throw new Error(
      `${name} does not export "${key}" as a ./dist/ file; check its package.json "exports".`,
    );
  }
  return target.slice("./dist/".length);
}

/**
 * Rewrite every `@zealakit/datagrid-dom` specifier in `source` (the file `fromFile`) to a
 * relative path into `dist/vendor/dom`. Core `@zealakit/datagrid` remains an external peer.
 */
export function rewriteSpecifiers(
  source: string,
  fromFile: string,
  packageRoot: string,
  exportsByName: Record<string, ExportsMap | undefined>,
): string {
  if (!source.includes("@zealakit/datagrid-dom")) return source;
  const next = source.replace(
    specifierPattern(),
    (_match, quote: string, name: string, sub: string) => {
      const pkg = PRIVATE_PACKAGES.find((item) => item.name === name);
      if (!pkg) throw new Error(`Unknown private package ${name}`);
      const file = resolveExport(name, exportsByName[name], sub ? `.${sub}` : ".");
      let target = toPosix(relative(dirname(fromFile), join(packageRoot, pkg.vendorDir, file)));
      if (!target.startsWith(".")) target = `./${target}`;
      return `${quote}${target}${quote}`;
    },
  );
  if (/`@zealakit\/datagrid-dom/.test(next)) {
    throw new Error(`${fromFile} references a private package in a form this step cannot rewrite.`);
  }
  return next;
}

type PackageManifest = {
  exports?: ExportsMap;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  [key: string]: unknown;
};

function readManifest(path: string): PackageManifest {
  return JSON.parse(readFileSync(path, "utf8")) as PackageManifest;
}

/**
 * Replace an adapter `tarball` with a copy that vendors `@zealakit/datagrid-dom` under
 * `dist/vendor/dom` while keeping `@zealakit/datagrid` and `@zealakit/ui-engine` external.
 */
export function vendorIntoTarball(tarball: string): string {
  const manifests: Record<string, PackageManifest> = {};
  for (const pkg of PRIVATE_PACKAGES) {
    if (!existsSync(join(ROOT, pkg.dir, "dist"))) {
      throw new Error(`${pkg.name} is not built; run \`pnpm build\` first.`);
    }
    manifests[pkg.name] = readManifest(join(ROOT, pkg.dir, "package.json"));
  }
  const exportsByName = Object.fromEntries(
    Object.entries(manifests).map(([name, manifest]) => [name, manifest.exports]),
  );

  const outDir = dirname(tarball);
  const staging = mkdtempSync(join(outDir, ".vendor-"));
  try {
    run("tar", ["-xzf", tarball, "-C", staging], ROOT);
    const packageRoot = join(staging, "package");

    for (const pkg of PRIVATE_PACKAGES) {
      const vendorDir = join(packageRoot, pkg.vendorDir);
      if (existsSync(vendorDir)) {
        throw new Error(`${basename(tarball)} already contains ${pkg.vendorDir}.`);
      }
      cpSync(join(ROOT, pkg.dir, "dist"), vendorDir, { recursive: true });
    }

    let rewritten = 0;
    for (const file of walk(join(packageRoot, "dist"))) {
      if (!REWRITE_EXTENSIONS.some((extension) => file.endsWith(extension))) continue;
      const source = readFileSync(file, "utf8");
      const next = rewriteSpecifiers(source, file, packageRoot, exportsByName);
      if (next !== source) {
        writeFileSync(file, next);
        rewritten += 1;
      }
    }
    if (rewritten === 0) {
      throw new Error(
        "No @zealakit/datagrid-dom specifier was rewritten; the build output looks wrong.",
      );
    }

    const manifestPath = join(packageRoot, "package.json");
    const manifest = readManifest(manifestPath);
    for (const pkg of PRIVATE_PACKAGES) delete manifest.dependencies?.[pkg.name];
    if (manifest.dependencies && Object.keys(manifest.dependencies).length === 0) {
      delete manifest.dependencies;
    }
    delete manifest.devDependencies;
    for (const pkg of PRIVATE_PACKAGES) {
      for (const [dep, range] of Object.entries(manifests[pkg.name]?.dependencies ?? {})) {
        manifest.dependencies = { ...(manifest.dependencies ?? {}), [dep]: range };
      }
    }
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

    const files = walk(packageRoot)
      .filter((file) => statSync(file).isFile())
      .map((file) => toPosix(relative(staging, file)))
      .sort();
    const listFile = join(staging, ".tar-files");
    writeFileSync(listFile, `${files.join("\n")}\n`, "utf8");
    rmSync(tarball);
    const packResult = spawnSync("tar", ["-czf", tarball, "-C", staging, "-T", listFile], {
      cwd: ROOT,
      stdio: "inherit",
      env: { ...process.env, COPYFILE_DISABLE: "1" },
    });
    if (packResult.status !== 0) {
      throw new Error(`tar -czf failed (${packResult.status})`);
    }
    return tarball;
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}
