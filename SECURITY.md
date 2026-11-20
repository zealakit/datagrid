# Security policy

## Supported versions

Only the latest published release of `@zealakit/datagrid-react` receives security fixes. While the
package is in its beta line (`1.0.0-beta.N`), fixes land on the newest beta.

## Reporting a vulnerability

Please do **not** open a public issue. Use GitHub's private vulnerability reporting
("Security" tab → "Report a vulnerability") on this repository. Include the affected version, a
minimal reproduction, and the impact you expect.

You can expect an acknowledgement within 3 working days and a first assessment within 10 working
days. Confirmed issues are fixed in a new release and credited in the advisory unless you prefer
otherwise.

## Scope and threat model

The grid is headless: it does not fetch, store, or render HTML. Realistic risks are:

- **Clipboard data crossing a trust boundary.** Copied text can be pasted into spreadsheets, where
  cells starting with `=`, `+`, `-` or `@` may be interpreted as formulas (CSV injection). The
  Prebuilt `DataGrid` guards copied text by default; Core and hooks leave it off. See
  `formulaGuard` in `packages/core/README.md`.
- **Unbounded work.** Copy/paste and TSV parsing are bounded by `maxCells` and text limits; reports
  of ways around those limits are in scope.
- **Rendering untrusted cell values.** Built-in renderers output values as text. Custom renderers
  are application code; see "Rendering untrusted data" in `packages/react/README.md`.
- **Supply chain.** CI actions are pinned to commit SHAs, dependency updates are automated, and
  releases are published manually with provenance.
