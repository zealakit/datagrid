import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packVendoredTarball } from "./pack-packages.ts";
import { PRIVATE_PACKAGES, ROOT } from "./vendor-private-packages.ts";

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

const manifest = JSON.parse(
  readFileSync(join(ROOT, "packages/react/package.json"), "utf8"),
) as Record<string, unknown>;
if (manifest.name !== "@zealakit/datagrid-react" || manifest.private === true) {
  fail("packages/react must be the publishable @zealakit/datagrid-react");
}
const version = String(manifest.version);
const prerelease = version.includes("-");
const prePath = join(ROOT, ".changeset/pre.json");
const pre = existsSync(prePath)
  ? (JSON.parse(readFileSync(prePath, "utf8")) as { tag: string })
  : undefined;
if (pre && !version.includes(`-${pre.tag}.`)) {
  fail(`pre mode "${pre.tag}" requires a -${pre.tag}.N version`);
}
// A prerelease in Changesets pre mode is published under the pre tag by default.
const tag = requestedTag ?? (pre && version.includes(`-${pre.tag}.`) ? pre.tag : undefined);
if (prerelease && tag === undefined) fail(`version ${version} is a prerelease; pass --tag <tag>`);
if (!prerelease && tag !== undefined) fail(`version ${version} is stable; do not pass --tag`);

run("pnpm", ["build"], true);
const tarball = packVendoredTarball(join(ROOT, "artifacts"));

// Inspect the tarball that would be uploaded.
const listing = run("tar", ["-tzf", tarball]).split("\n");
for (const required of [
  "package/dist/index.js",
  "package/dist/index.d.ts",
  "package/dist/vendor/core/index.js",
  "package/dist/vendor/dom/types/index.js",
  "package/package.json",
]) {
  if (!listing.includes(required)) fail(`tarball is missing ${required}`);
}
for (const forbidden of ["/src/", ".test.", "/tests/", ".env", ".npmrc", "node_modules/"]) {
  if (listing.some((entry) => entry.includes(forbidden))) fail(`tarball contains ${forbidden}`);
}
const packed = JSON.parse(run("tar", ["-xOzf", tarball, "package/package.json"])) as Record<
  string,
  unknown
>;
const manifestText = JSON.stringify(packed);
if (manifestText.includes("workspace:")) fail("packed manifest still contains a workspace: range");
if (manifestText.includes("link:"))
  fail("packed manifest still links a local package (engine D23)");
for (const pkg of PRIVATE_PACKAGES) {
  if (manifestText.includes(pkg.name)) fail(`packed manifest still references ${pkg.name}`);
}

const scratch = mkdtempSync(join(tmpdir(), "datagrid-publish-"));
try {
  run("tar", ["-xzf", tarball, "-C", scratch]);
  for (const file of walk(join(scratch, "package/dist"))) {
    if (!/\.(js|d\.ts)$/.test(file)) continue;
    if (/["']@zealakit\/datagrid-(core|dom)/.test(readFileSync(file, "utf8"))) {
      fail(`unrewritten private specifier in ${file.slice(scratch.length)}`);
    }
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

if (!publish) {
  console.log(`Dry run OK for ${manifest.name}@${version}. Pass --publish to upload ${tarball}.`);
  process.exit(0);
}
const existing = spawnSync("npm", ["view", `${manifest.name}@${version}`, "version"], {
  encoding: "utf8",
});
if (existing.status === 0 && existing.stdout.trim() === version)
  fail(`${version} is already on npm`);
run("npm", ["publish", tarball, "--access", "public", ...(tag ? ["--tag", tag] : [])], true);
console.log(`Published ${manifest.name}@${version}${tag ? ` (tag ${tag})` : ""}.`);
