import { existsSync, lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib-dist.ts";

const BASE_URL = "https://github.com/zealakit/datagrid/blob/main";
const LOCALES = ["en-US", "vi-VN", "zh-CN", "ru-RU", "es-ES", "ja-JP", "lo-LA", "fr-FR", "de-DE"];
const PACKAGES = ["core", "dom", "react", "svelte", "vanilla", "vue"];
const PUBLIC_PACKAGES = new Set(["core", "react", "vue", "svelte", "vanilla"]);
const SPEC_NAMES = ["a11y-matrix", "brd", "spec"];

const errors: string[] = [];
const fail = (message: string) => errors.push(message);

const stripCodeFences = (text: string): string =>
  text.replace(/```[\s\S]*?```/g, (block) => block.replace(/[^\n]/g, ""));

const headings = (text: string): string[] =>
  [...stripCodeFences(text).matchAll(/^(#{1,6}) (.+)$/gm)].map(
    (match) => `${match[1]} ${match[2]}`,
  );

const codeBlocks = (text: string): string[] =>
  [...text.matchAll(/```(\w*)\n([\s\S]*?)```/g)].map((match) => match[0]);

const tableShapes = (text: string): number[] =>
  stripCodeFences(text)
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .map((line) => (line.match(/(?<!\\)\|/g) ?? []).length);

const STATUS_LINE =
  /^(Status:|Trạng thái:|状态：|Статус:|Estado:|ステータス[：:]|ສະຖານະ:|Statut\s*:)/;
const FIXED_CELL = /^[\s\p{N}\p{P}]*$/u;
const codeSpans = (text: string): string[] =>
  [...text.matchAll(/`([^`]*)`/g)].map((match) => match[1] ?? "");

const tableCells = (text: string) =>
  stripCodeFences(text)
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .map((line) => {
      const cells = line
        .split(/(?<!\\)\|/)
        .slice(1, -1)
        .map((cell) => cell.trim());
      return cells.map((cell) => {
        const spans = codeSpans(cell);
        const rest = cell.replace(/`[^`]*`/g, "");
        return FIXED_CELL.test(rest) ? { fixed: cell } : { spans };
      });
    });

const statusCodeSpans = (text: string): string[] | null => {
  const lines = stripCodeFences(text).split("\n");
  const start = lines.findIndex((line) => STATUS_LINE.test(line));
  if (start === -1) return null;
  const paragraph: string[] = [];
  for (let index = start; index < lines.length; index += 1) {
    const line = lines[index];
    if (line === undefined || (index > start && line.trim() === "")) break;
    paragraph.push(line);
  }
  return codeSpans(paragraph.join("\n"));
};

const isStructuralLine = (line: string): boolean => {
  const trimmed = line.trim();
  return (
    trimmed === "" ||
    /^#{1,6}\s/.test(trimmed) ||
    /^>/.test(trimmed) ||
    /^\|/.test(trimmed) ||
    /^([-*_])\1{2,}$/.test(trimmed) ||
    /^[-*+]\s/.test(trimmed) ||
    /^\d+\.\s/.test(trimmed) ||
    /^!\[/.test(trimmed) ||
    /^<[a-zA-Z!/]/.test(trimmed)
  );
};

function checkNoWrappedParagraphs(file: string, text: string): void {
  const lines = stripCodeFences(text).split("\n");
  for (let i = 1; i < lines.length; i += 1) {
    const prev = lines[i - 1] ?? "";
    const curr = lines[i] ?? "";
    if (prev.trim() === "" || curr.trim() === "") continue;
    if (!isStructuralLine(prev) && !isStructuralLine(curr)) {
      fail(`${file}:${i + 1}: hard-wrapped paragraph line detected`);
      return;
    }
  }
}

function checkCommon(
  file: string,
  text: string,
  expectedH1Prefix: string,
  { requireNote = false, allowRelative = false } = {},
): void {
  const prose = stripCodeFences(text);
  if (!text.startsWith(`# ${expectedH1Prefix}`)) {
    fail(`${file}: H1 must start with "# ${expectedH1Prefix}"`);
  }
  if (!allowRelative && /\]\((?!https?:\/\/|#|mailto:)/.test(prose)) {
    fail(`${file}: relative link found`);
  }
  if (!allowRelative && /!\[[^\]]*\]\((?!https?:\/\/)/.test(prose)) {
    fail(`${file}: image must use an absolute URL`);
  }
  if (
    /\]\(https:\/\/github\.com\/zealakit\/datagrid\/blob\/main[^)]*\.(png|jpe?g|gif|svg)(?!\?raw=true)/.test(
      prose,
    )
  ) {
    fail(`${file}: image URL must end with ?raw=true`);
  }
  if (requireNote && !prose.includes("> **Note**")) {
    fail(`${file}: missing > **Note**`);
  }
  if (/\bTODO\b/.test(prose)) {
    fail(`${file}: contains TODO`);
  }
  checkNoWrappedParagraphs(file, text);
}

function checkTranslatedGroup(
  files: string[],
  sourceFile: string,
  expectedH1Prefix: string,
  { checkStatus = false } = {},
): void {
  const texts: Record<string, string> = {};
  for (const file of files) {
    const abs = join(ROOT, file);
    if (!existsSync(abs)) {
      fail(`${file}: missing`);
      continue;
    }
    texts[file] = readFileSync(abs, "utf8");
  }

  const source = texts[sourceFile];
  if (!source) return;

  for (const file of files) {
    const text = texts[file];
    if (!text) continue;
    checkCommon(file, text, expectedH1Prefix, { requireNote: checkStatus });

    for (const target of files) {
      if (!text.includes(`](${BASE_URL}/${target})`)) {
        fail(`${file}: language switcher misses ${target}`);
      }
    }

    if (file === sourceFile) continue;

    const same = (label: string, left: unknown, right: unknown) => {
      if (JSON.stringify(left) !== JSON.stringify(right)) {
        fail(`${file}: ${label} differ from ${sourceFile}`);
      }
    };
    same("headings", headings(source), headings(text));
    same("code blocks", codeBlocks(source), codeBlocks(text));
    same("table shapes", tableShapes(source), tableShapes(text));

    const sourceRows = tableCells(source);
    const rows = tableCells(text);
    for (const [index, sourceRow] of sourceRows.entries()) {
      const row = rows[index];
      if (!row) continue;
      for (const [cellIndex, sourceCell] of sourceRow.entries()) {
        const cell = row[cellIndex];
        if (!cell) continue;
        if (JSON.stringify(sourceCell) !== JSON.stringify(cell)) {
          fail(`${file}: table row ${index + 1} cell ${cellIndex + 1} differs from ${sourceFile}`);
        }
      }
    }

    if (checkStatus) {
      const sourceStatus = statusCodeSpans(source);
      const status = statusCodeSpans(text);
      if (JSON.stringify(sourceStatus) !== JSON.stringify(status)) {
        fail(`${file}: status line inline code differs from ${sourceFile}`);
      }
    }
  }
}

// 1. Legacy README_VI.md / README_CN.md must not exist
for (const legacy of ["README_VI.md", "README_CN.md"]) {
  if (existsSync(join(ROOT, legacy))) {
    fail(`${legacy}: legacy file must be removed`);
  }
}

// 2. Root README.md (regular file; docs/README.md must not exist)
const rootReadmePath = join(ROOT, "README.md");
const rootOverviewFiles = LOCALES.map((locale) => `docs/overview/overview.${locale}.md`);
if (existsSync(join(ROOT, "docs/README.md"))) {
  fail("docs/README.md must not exist (keep README.md at root only)");
}
if (!existsSync(rootReadmePath)) {
  fail("README.md is missing");
} else {
  const stat = lstatSync(rootReadmePath);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    fail("README.md must be a regular file at root (not a symlink)");
  }
  const readmeText = readFileSync(rootReadmePath, "utf8");
  checkCommon("README.md", readmeText, "Zealakit Data Grid", { requireNote: true });
  for (const file of rootOverviewFiles) {
    if (!readmeText.includes(`](${BASE_URL}/${file})`)) {
      fail(`README.md: missing link to ${file}`);
    }
  }
  for (const pkg of PACKAGES) {
    const enOverview = `docs/packages/${pkg}/overview.en-US.md`;
    if (!readmeText.includes(`](${BASE_URL}/${enOverview})`)) {
      fail(`README.md: missing link to ${enOverview}`);
    }
  }
  if (!readmeText.includes(`](${BASE_URL}/docs/specs/README.md)`)) {
    fail("README.md: missing link to docs/specs/README.md");
  }
}

// 3. Root overview 9-locale parity
checkTranslatedGroup(rootOverviewFiles, "docs/overview/overview.en-US.md", "Zealakit Data Grid", {
  checkStatus: true,
});

// 4. Subpackages: 54 overviews + 6 real non-symlink npm cards + LICENSE on public packages
for (const pkg of PACKAGES) {
  const pkgDir = join(ROOT, "packages", pkg);
  const pkgJsonPath = join(pkgDir, "package.json");
  if (!existsSync(pkgJsonPath)) {
    fail(`packages/${pkg}/package.json is missing`);
    continue;
  }
  const pkgJson = JSON.parse(readFileSync(pkgJsonPath, "utf8")) as { name?: string };
  const pkgName = pkgJson.name ?? `@zealakit/datagrid-${pkg}`;

  for (const legacy of ["README_VI.md", "README_CN.md"]) {
    if (existsSync(join(pkgDir, legacy))) {
      fail(`packages/${pkg}/${legacy}: legacy file must be removed`);
    }
  }

  if (PUBLIC_PACKAGES.has(pkg) && !existsSync(join(pkgDir, "LICENSE"))) {
    fail(`packages/${pkg}: missing LICENSE`);
  }

  const pkgOverviewFiles = LOCALES.map((locale) => `docs/packages/${pkg}/overview.${locale}.md`);
  checkTranslatedGroup(pkgOverviewFiles, `docs/packages/${pkg}/overview.en-US.md`, pkgName, {
    checkStatus: false,
  });

  const cardPath = join(pkgDir, "README.md");
  if (!existsSync(cardPath)) {
    fail(`packages/${pkg}/README.md is missing`);
  } else {
    if (lstatSync(cardPath).isSymbolicLink()) {
      fail(`packages/${pkg}/README.md must be a real file, not a symlink`);
    }
    const cardText = readFileSync(cardPath, "utf8");
    if (cardText.trim().length < 50) {
      fail(`packages/${pkg}/README.md is unexpectedly short`);
    }
    if (!cardText.includes(pkgName)) {
      fail(`packages/${pkg}/README.md does not mention ${pkgName}`);
    }
    checkCommon(`packages/${pkg}/README.md`, cardText, pkgName);
    for (const file of pkgOverviewFiles) {
      if (!cardText.includes(`](${BASE_URL}/${file})`)) {
        fail(`packages/${pkg}/README.md: missing link to ${file}`);
      }
    }
  }
}

// 5. Specs 9-locale presence & index parity
const specReadmePath = join(ROOT, "docs/specs/README.md");
if (!existsSync(specReadmePath)) {
  fail("docs/specs/README.md is missing");
} else {
  const specReadme = readFileSync(specReadmePath, "utf8");
  checkNoWrappedParagraphs("docs/specs/README.md", specReadme);
  for (const spec of SPEC_NAMES) {
    for (const locale of LOCALES) {
      const rel = `docs/specs/${spec}/${spec}.${locale}.md`;
      const abs = join(ROOT, rel);
      if (!existsSync(abs)) {
        fail(`${rel}: missing`);
        continue;
      }
      const content = readFileSync(abs, "utf8");
      if (content.trim().length === 0) {
        fail(`${rel}: empty`);
      }
      checkNoWrappedParagraphs(rel, content);
      if (!specReadme.includes(`(${spec}/${spec}.${locale}.md)`)) {
        fail(`docs/specs/README.md: missing link to ${spec}/${spec}.${locale}.md`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`readme:check failed (${errors.length} issues):\n${errors.join("\n")}`);
  process.exit(1);
}

console.log(
  `readme:check passed (${rootOverviewFiles.length} root overviews, ${PACKAGES.length * LOCALES.length} package overviews, ${PACKAGES.length} npm cards, ${SPEC_NAMES.length * LOCALES.length} specs, root README.md).`,
);
