import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const reactDocs = join(root, "packages/react/docs");
const outDocs = join(root, "apps/docs/src/content/docs");

type Page = {
  readonly source: string;
  readonly target: string;
  readonly title: string;
  readonly description: string;
};

const pages: readonly Page[] = [
  {
    source: "api-reference.md",
    target: "reference/api-reference.md",
    title: "API Reference",
    description: "Public types, components, hooks, and functions.",
  },
];

function stripPackageNav(markdown: string): string {
  const lines = markdown.split("\n");
  let index = 0;

  if (lines[index]?.startsWith("# ")) {
    index += 1;
  }

  while (index < lines.length && lines[index]?.trim() === "") {
    index += 1;
  }

  // Language switcher line
  if (lines[index]?.includes("**English**")) {
    index += 1;
  }

  while (index < lines.length && lines[index]?.trim() === "") {
    index += 1;
  }

  // Cross-page nav line in the package docs
  if (
    lines[index]?.includes("[Introduction]") ||
    lines[index]?.includes("**Prebuilt Components**") ||
    lines[index]?.includes("**Base Components**") ||
    lines[index]?.includes("**Hooks & Functions**") ||
    lines[index]?.includes("**Examples**") ||
    lines[index]?.includes("**API Reference**")
  ) {
    index += 1;
  }

  while (index < lines.length && lines[index]?.trim() === "") {
    index += 1;
  }

  return lines.slice(index).join("\n").trimStart();
}

function rewritePlaygroundLinks(markdown: string): string {
  return markdown
    .replaceAll(
      "https://github.com/zealakit/datagrid/blob/main/apps/playground-react/",
      "https://github.com/zealakit/datagrid/blob/main/apps/docs/src/examples/react/",
    )
    .replaceAll(
      "https://github.com/zealakit/datagrid/blob/main/examples/playground-react/",
      "https://github.com/zealakit/datagrid/blob/main/apps/docs/src/examples/react/",
    );
}

for (const page of pages) {
  const sourcePath = join(reactDocs, page.source);
  const targetPath = join(outDocs, page.target);
  const body = rewritePlaygroundLinks(stripPackageNav(readFileSync(sourcePath, "utf8"))).trimEnd();
  const content = `---

title: ${JSON.stringify(page.title)}
description: ${JSON.stringify(page.description)}
---

${body}
`;

  mkdirSync(dirname(targetPath), { recursive: true });
  writeFileSync(targetPath, content);
  console.log(`synced ${page.source} -> ${page.target}`);
}
