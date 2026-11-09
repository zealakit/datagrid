# Agent workspace

`.agent/` is the canonical location for this repository's AI instructions. It is the
single source of truth; do not treat `.cursor/` as a separate directory.

```text
.agent/
├── README.md                         # This file
├── SKILL.md                          # Root project skill (structure + boundaries)
├── rules/
│   └── project-structure.mdc         # Cursor rule wrapper (always applied)
└── skills/
    ├── core-development/
    │   └── SKILL.md                  # Implementing the framework-agnostic core
    ├── react-adapter/
    │   └── SKILL.md                  # React boundary, hooks, editors, focus, IME
    └── testing/
        └── SKILL.md                  # Unit, virtualization, keyboard, focus, IME tests
```

## How it connects

- `.cursor` is a symlink to `.agent`, so Cursor sees `.cursor/rules/*.mdc` and
  `.cursor/skills/*`.
- `AGENTS.md` is the root entry point for coding agents.
- `CLAUDE.md` imports/points to `AGENTS.md` for Claude-based tools.
- `.agent/SKILL.md` covers repository structure, naming, package boundaries, and
  verification.
- `.agent/skills/core-development/SKILL.md` contains implementation rules for
  `packages/core`.
- `.agent/skills/react-adapter/SKILL.md` contains React boundary, subscription, editor/focus,
  keyboard/IME, accessibility, and testing rules.
- `.agent/skills/testing/SKILL.md` contains the required test coverage and placement rules.

Architecture design lives in `docs/architecture/`, starting with
`docs/architecture/overview.md`. Read the relevant document before implementing core or
adapter behavior.

Phase 13 validates the v1.0.0-beta.1 release candidate: external packed-consumer checks, compatibility
verification, package/changelog validation, and a release decision. No product feature is
added. Fill/HTML-rich clipboard, collaborative/persistent history, Vue/Svelte adapters, a
built-in virtualizer, a disabled/read-only system, and a floating editor layer are not
implemented. Nothing is published in this phase.

## Editing

Always edit files under `.agent/` (or the root `AGENTS.md` / `CLAUDE.md`). Editing through
`.cursor/` writes to the same files but obscures the canonical path.

The symlink is tracked by git. If it is ever missing, recreate it from the repository root:

```bash
ln -s .agent .cursor
```

## Adding a skill

Create a focused `kebab-case` folder under `.agent/skills/<name>/` with a `SKILL.md`
containing `name` and `description` frontmatter, following the existing skills. Do not
duplicate the root skill; link to it when the concern is already covered.
