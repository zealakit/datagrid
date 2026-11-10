# Release readiness — @zealakit/data-grid-react v1.0.0-beta.1

- **Prepared:** 2026-11-09
- **Phase:** 13 — release candidate validation and v1.0.0-beta.1 preparation
- **Status:** v1.0.0-beta.1 release candidate validated locally; **not published**
- **Package under release:** `@zealakit/data-grid-react@1.0.0-beta.1`
- **Private packages:** `@zealakit/data-grid-core`, `@zealakit/data-grid-vue`,
  `@zealakit/data-grid-svelte` (not publishable)

## Pre-release assessment

Phase 12 had three open release blockers: version/changelog, GitHub CI execution, and
publish authorization. Phase 13 resolved the version/changelog gap and found one additional
critical packaging defect during external consumer testing: the Rslib output used
`React.createElement` without importing React. The build now emits the external automatic
`react/jsx-runtime`, and package validation guards against the regression. No product feature
was added.

## Verified release candidate

| Area                         | Result                            | Evidence                                                                                          |
| ---------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------- |
| Version/changelog            | Pass                              | `1.0.0-beta.1`; generated `packages/react/CHANGELOG.md`                                           |
| Changesets scope             | Pass                              | Only `@zealakit/data-grid-react`; private packages excluded                                       |
| Build                        | Pass                              | Rslib ESM, bundled declarations, external `react` + `react/jsx-runtime`                           |
| Public package               | Pass                              | 151.1 kB ESM, bundled d.ts, no private Core path                                                  |
| Tarball                      | Pass                              | `dist/`, LICENSE, README, package.json only                                                       |
| External consumer (React 19) | Pass                              | Client render, navigation, async validation, edit, range, copy/paste, undo, editor mount          |
| External consumer (React 18) | Pass                              | Client runtime + SSR render; same public API                                                      |
| External component consumer  | Pass                              | Packed tarball TypeScript + SSR Components API                                                    |
| TypeScript                   | Pass                              | TS 7.0.2 and TS 5.9.3; NodeNext resolution from tarball                                           |
| Unit/integration             | Pass                              | **347 tests / 23 files**                                                                          |
| E2E                          | Pass                              | **47 Chromium tests**, including spreadsheet headers, resizing, ecosystem examples, and clipboard |
| Lint                         | Pass                              | Biome lint, 185 files                                                                             |
| Formatting                   | Pass                              | `pnpm format:check` (Biome, double quotes)                                                        |
| Docs/examples                | Pass                              | Three API branches, spreadsheet headers, resizing, Components API guide, API reference            |
| Package validation           | Pass                              | `pnpm validate:package`                                                                           |
| Playground build             | Pass                              | Vite production build; headers and resizing demos                                                 |
| CI workflow                  | Added; **not executed on GitHub** | `.github/workflows/ci.yml`                                                                        |

## Blocking gates before publishing

No remaining code/package defect is known. These process gates remain:

1. **Run the CI workflow successfully in GitHub.**
   The workflow exists and its local command sequence passes, but GitHub Actions was not
   executed from this environment. A green run on the release commit is required.
2. **Use explicit release authorization and npm credentials.**
   Publishing was not performed. The maintainer must confirm the target version, registry,
   npm account, and access before running the commands below.

CI is validation-only. It contains no publish/release step; publishing is always manual.
The release must use the `beta` dist-tag, not `latest`.

## Compatibility decision

- React peer: `^18.0.0 || ^19.0.0`. Tested with React 19.3.1 (client/E2E) and React 18.3.1
  (client and SSR).
- TypeScript: tested with 7.0.2 and 5.9.3 (NodeNext). Public declarations use standard
  TypeScript constructs.
- Module format: ESM only. NodeNext and Bundler resolution verified from the packed consumer.
- Browsers: Chromium via Playwright 1.65. Firefox/WebKit and real OS/browser IME behavior are
  **not verified**; no support claim is made for them.
- Repository tooling: Node 22.12+ and pnpm 12.14.0. The local validation host used Node 26.5.1;
  CI pins Node 22.12.0.
- The package is client-oriented. SSR rendering works, but `useLayoutEffect` warnings occur and
  hydration is not a tested contract.

## Docs

- Generated [changelog](https://github.com/zealakit/data-grid/blob/main/packages/react/CHANGELOG.md)
- [React guide and API cheatsheet](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md)
- [Core internals](https://github.com/zealakit/data-grid/blob/main/packages/core/README.md)
- Known limitations are listed below.

## Known limitations

- No read-only/disabled capability.
- Tab/Shift+Tab are grid-navigation keys and do not exit the grid.
- Clipboard is TSV/text-only; no HTML, Excel, formula, or rich formats.
- Undo/redo is operation-based, non-persistent, non-collaborative, and does not revalidate.
- History requires `commitCellChanges`.
- Undo/redo execution is keyboard-only; there is no public programmatic undo/redo action.
- Virtualization, measurement, and scroll containers are app-owned; Core owns stable-ID row heights and column widths.
- Pointer range drag does not auto-scroll or select unmounted cells.
- No screen-reader range/clipboard/history announcements; app-owned status is required.
- Firefox/WebKit and real IME behavior are not verified.
- No production-build timing or heap guarantee.
- Components require explicit generic parameters where React context cannot infer consumer row/column types.
- The playground statically imports Ant Design, MUI, and form tooling, producing a ~1.33 MB JS bundle; a real app should code-split examples.
- Spreadsheet header configuration is static after creation; there is no filtering/hidden-column model or dynamic header-configuration subscription.
- Sticky header layout, scroll containers, header labels, and visual styling are application-owned.
- Auto-fit column sizing is not implemented; Core does not measure text.
- Sizing constraints are configuration-time; rows/columns are static in this release, so there is no dynamic add/remove/reorder API.
- Resize operations are not part of undo/redo.
- No Vue/Svelte/TanStack adapter is public.
- `@zealakit/data-grid-core` remains private and bundled.

## Deterministic final validation

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm build:playground
pnpm validate:package
pnpm exec playwright install chromium
pnpm e2e
```

Then inspect the package and tarball:

```bash
grep -R "@zealakit/data-grid-core" packages/react/dist --include='*.d.ts' --include='*.js'
cd packages/react
pnpm pack --dry-run
```

## Manual publishing steps for v1.0.0-beta.1

The version and changelog are already applied. Do **not** rerun `changeset version`.

1. Confirm authorization, the npm account, and the registry:

   ```bash
   npm whoami
   pnpm config get registry
   git status
   ```
2. Re-run the full validation suite above on the release commit.
3. Inspect the final tarball:

   ```bash
   cd packages/react
   pnpm pack --dry-run
   ```
4. Commit the release changes if they are not already committed.
5. Publish only the React package through Changesets:

   ```bash
   pnpm changeset publish --tag beta
   ```

   This publishes with the `beta` dist-tag and the existing `publishConfig.access: public`.
   The root `pnpm release` script is also pinned to `--tag beta` for this beta phase.
   The `latest` tag remains untouched. If the registry requires an OTP, supply it through
   the normal npm authentication flow. Do not use `--force` or publish private packages.
6. Push the release commit and Changesets-created tags:

   ```bash
   git push --follow-tags
   ```
7. Verify the registry artifact:

   ```bash
   npm view @zealakit/data-grid-react@1.0.0-beta.1 version dist.tarball peerDependencies
   npm view @zealakit/data-grid-react dist-tags
   # Expect beta: 1.0.0-beta.1; latest must remain unchanged.
   ```
8. Verify a fresh external install:

   ```bash
   npm create vite@latest data-grid-release-check -- --template react-ts
   cd data-grid-release-check
   npm install @zealakit/data-grid-react@beta
   ```

   Confirm React remains a peer and no private Core package is installed.

### Provenance note

Provenance is not preconfigured because no trusted-publisher/OIDC release workflow or
credentials exist in this phase. If publishing from a supported GitHub Actions OIDC context,
use npm provenance for that workflow; do not claim provenance for a manual token publish.

## Release decision

**Ready to publish as beta with Known Limitations.** No critical code, package, declaration,
or consumer defect remains. Publishing is still gated on a green GitHub CI run and explicit maintainer
authorization; the known limitations above and the unverified browser/IME matrix must be
acknowledged before release.
