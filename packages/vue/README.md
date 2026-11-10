# @zealakit/data-grid-vue

**Planned — not implemented.** This package is a placeholder so the shape of the Vue adapter is
agreed before code exists.

## Goal

The same behaviour as `@zealakit/data-grid-react`, in idiomatic Vue: the core engine stays
private and is bundled in, while the adapter owns reactivity, DOM events, focus and rendering.

| Concern     | Vue adapter would own                                          |
| ----------- | -------------------------------------------------------------- |
| Reactivity  | `shallowRef` / `computed` snapshots over the core store        |
| Grid markup | Nothing — the app writes `<table>`/`<div>` and spreads props   |
| Editing     | A slot-based editor per column with the same explicit contract |
| Keyboard    | DOM normalization, composition guards, focus movement          |
| Clipboard   | Clipboard events and the typed cache                           |

## Planned API sketch

```ts
const grid = createDataGrid({ rows, columns, getRowId });
const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount });
const { cellProps } = useDataGridCell(grid, { rowId, columnId });
```

Component equivalents of `Grid`, `GridCell`, `GridEditor`, and the range/clipboard composables
would follow the React surface.

## Contributing

Read [`packages/core/README.md`](https://github.com/zealakit/data-grid/blob/main/packages/core/README.md) for the engine contract and
[`packages/react/README.md`](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md) for the reference adapter. Do not add public
Vue APIs before the core contract is stable.
