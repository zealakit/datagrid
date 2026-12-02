import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib-dist.ts";
import { packAllTarballs } from "./pack-packages.ts";

const PACKAGE_DIRS = [
  "packages/core",
  "packages/vanilla",
  "packages/react",
  "packages/vue",
  "packages/svelte",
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

if (tagFlag !== -1 && (requestedTag === undefined || requestedTag.startsWith("--"))) {
  fail("--tag needs a value");
}

const manifests = PACKAGE_DIRS.map((dir) => {
  const manifest = JSON.parse(readFileSync(join(ROOT, dir, "package.json"), "utf8")) as Record<
    string,
    unknown
  >;
  if (manifest.private === true || typeof manifest.name !== "string") {
    fail(`${dir} must be a publishable package`);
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
  return { dir, name: manifest.name, version, tag };
});

run("pnpm", ["build"], true);
const tarballs = packAllTarballs(join(ROOT, "artifacts"));

for (let i = 0; i < tarballs.length; i++) {
  const tarball = tarballs[i] as string;
  const meta = manifests[i];
  if (!meta) {
    throw new Error(`Missing manifest for tarball ${tarball}`);
  }
  const listing = run("tar", ["-tzf", tarball]).split("\n");
  const requiredFiles =
    meta.dir === "packages/core"
      ? [
          "package/dist/index.js",
          "package/dist/index.d.ts",
          "package/package.json",
          "package/README.md",
          "package/LICENSE",
        ]
      : [
          "package/dist/index.js",
          "package/dist/index.d.ts",
          "package/dist/vendor/dom/types/index.js",
          "package/package.json",
          "package/README.md",
          "package/LICENSE",
        ];
  for (const required of requiredFiles) {
    if (!listing.includes(required)) fail(`${tarball} is missing ${required}`);
  }
  for (const forbidden of [
    "dist/vendor/core/",
    "/src/",
    ".test.",
    "/tests/",
    ".env",
    ".npmrc",
    "node_modules/",
  ]) {
    if (listing.some((entry) => entry.includes(forbidden))) {
      fail(`${tarball} contains ${forbidden}`);
    }
  }
  const packed = JSON.parse(run("tar", ["-xOzf", tarball, "package/package.json"])) as Record<
    string,
    unknown
  >;
  const manifestText = JSON.stringify(packed);
  for (const protocol of ["workspace:", "link:", "file:"]) {
    if (manifestText.includes(protocol)) {
      fail(`${tarball}: packed manifest still contains "${protocol}"`);
    }
  }
  if (packed.devDependencies !== undefined) {
    fail(`${tarball}: packed manifest must strip devDependencies`);
  }
  const deps = (packed.dependencies ?? {}) as Record<string, string>;
  if (Object.keys(deps).length > 0) {
    fail(`${tarball}: packed manifest must have zero runtime dependencies`);
  }
  const peers = (packed.peerDependencies ?? {}) as Record<string, string>;
  if (meta.dir !== "packages/core") {
    for (const peer of ["@zealakit/datagrid", "@zealakit/ui-engine"]) {
      if (!peers[peer]) {
        fail(`${tarball}: ${meta.name} must declare ${peer} as peerDependency`);
      }
    }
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
