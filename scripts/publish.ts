import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packAllVendoredTarballs } from "./pack-packages.ts";
import { PRIVATE_PACKAGES, ROOT } from "./vendor-private-packages.ts";

const ADAPTER_DIRS = [
  "packages/react",
  "packages/vue",
  "packages/svelte",
  "packages/vanilla",
] as const;

const args = process.argv.slice(2);
const publish = args.includes("--publish");
const tagFlag = args.indexOf("--tag");
const requestedTag = tagFlag === -1 ? undefined : args[tagFlag + 1];

function fail(message: string): never {
  console.error(`publish: ${message}`);
  process.exit(1);
}
function run(command: string, commandArgs: string[], inherit = false): string {
  const result = spawnSync(command, commandArgs, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: inherit ? "inherit" : ["ignore", "pipe", "inherit"],
  });
  if (result.status !== 0) fail(`${command} ${commandArgs.join(" ")} failed`);
  return result.stdout ?? "";
}
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

if (tagFlag !== -1 && (requestedTag === undefined || requestedTag.startsWith("--"))) {
  fail("--tag needs a value");
}

const manifests = ADAPTER_DIRS.map((dir) => {
  const manifest = JSON.parse(readFileSync(join(ROOT, dir, "package.json"), "utf8")) as Record<
    string,
    unknown
  >;
  if (manifest.private === true || typeof manifest.name !== "string") {
    fail(`${dir} must be a publishable adapter package`);
  }
  const version = String(manifest.version);
  const prerelease = version.includes("-");
  const prePath = join(ROOT, ".changeset/pre.json");
  const pre = existsSync(prePath)
    ? (JSON.parse(readFileSync(prePath, "utf8")) as { tag: string })
    : undefined;
  if (pre && !version.includes(`-${pre.tag}.`)) {
    fail(`${manifest.name}: pre mode "${pre.tag}" requires a -${pre.tag}.N version`);
  }
  const tag = requestedTag ?? (pre && version.includes(`-${pre.tag}.`) ? pre.tag : undefined);
  if (prerelease && tag === undefined) {
    fail(`${manifest.name}: version ${version} is a prerelease; pass --tag <tag>`);
  }
  if (!prerelease && tag !== undefined) {
    fail(`${manifest.name}: version ${version} is stable; do not pass --tag`);
  }
  return { name: manifest.name, version, tag };
});

run("pnpm", ["build"], true);
const tarballs = packAllVendoredTarballs(join(ROOT, "artifacts"));

for (const tarball of tarballs) {
  const listing = run("tar", ["-tzf", tarball]).split("\n");
  for (const required of [
    "package/dist/index.js",
    "package/dist/index.d.ts",
    "package/dist/vendor/core/index.js",
    "package/dist/vendor/dom/types/index.js",
    "package/package.json",
  ]) {
    if (!listing.includes(required)) fail(`${tarball} is missing ${required}`);
  }
  for (const forbidden of ["/src/", ".test.", "/tests/", ".env", ".npmrc", "node_modules/"]) {
    if (listing.some((entry) => entry.includes(forbidden))) {
      fail(`${tarball} contains ${forbidden}`);
    }
  }
  const packed = JSON.parse(run("tar", ["-xOzf", tarball, "package/package.json"])) as Record<
    string,
    unknown
  >;
  const manifestText = JSON.stringify(packed);
  if (manifestText.includes("workspace:")) {
    fail(`${tarball}: packed manifest still contains a workspace: range`);
  }
  if (manifestText.includes("link:")) {
    fail(`${tarball}: packed manifest still links a local package (engine D23)`);
  }
  for (const pkg of PRIVATE_PACKAGES) {
    if (manifestText.includes(pkg.name)) {
      fail(`${tarball}: packed manifest still references ${pkg.name}`);
    }
  }

  const scratch = mkdtempSync(join(tmpdir(), "datagrid-publish-"));
  try {
    run("tar", ["-xzf", tarball, "-C", scratch]);
    for (const file of walk(join(scratch, "package/dist"))) {
      if (!/\.(js|d\.ts|svelte)$/.test(file)) continue;
      if (/["']@zealakit\/datagrid-(core|dom)/.test(readFileSync(file, "utf8"))) {
        fail(`${tarball}: unrewritten private specifier in ${file.slice(scratch.length)}`);
      }
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (!publish) {
  const summary = manifests.map((m) => `${m.name}@${m.version}`).join(", ");
  console.log(`Dry run OK for ${summary}. Pass --publish to upload ${tarballs.length} tarballs.`);
  process.exit(0);
}

for (let i = 0; i < manifests.length; i++) {
  const manifest = manifests[i];
  const tarball = tarballs[i];
  if (!manifest || !tarball) continue;
  const existing = spawnSync("npm", ["view", `${manifest.name}@${manifest.version}`, "version"], {
    encoding: "utf8",
  });
  if (existing.status === 0 && existing.stdout.trim() === manifest.version) {
    fail(`${manifest.name}@${manifest.version} is already on npm`);
  }
  run(
    "npm",
    ["publish", tarball, "--access", "public", ...(manifest.tag ? ["--tag", manifest.tag] : [])],
    true,
  );
  console.log(
    `Published ${manifest.name}@${manifest.version}${manifest.tag ? ` (tag ${manifest.tag})` : ""}.`,
  );
}
