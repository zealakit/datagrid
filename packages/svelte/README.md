# @zealakit/datagrid-svelte

**Planned — not implemented.** Placeholder for the planned Zealakit Data Grid (Zealagrid) Svelte adapter built on the
same private core.

## Goal

Parity with `@zealakit/datagrid-react`: headless markup, explicit editing, selection, range,
clipboard and history, with Svelte idioms instead of React hooks.

| Concern    | Svelte adapter would own                                 |
| ---------- | -------------------------------------------------------- |
| Reactivity | A store/`$state` bridge over immutable core snapshots    |
| Editable   | Column editor components with the same explicit contract |
| Keyboard   | DOM normalization, composition guards, focus movement    |
| Clipboard  | Clipboard events and the typed cache                     |
| A11y       | The same composable props, adapted to Svelte actions     |

## Status

Nothing is published, and the public API is not frozen. The React adapter is the reference
implementation.

## Contributing

Start with [`packages/core/README.md`](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md) (engine contract) and
[`packages/react/README.md`](https://github.com/zealakit/datagrid/blob/main/packages/react/README.md) (reference adapter).
