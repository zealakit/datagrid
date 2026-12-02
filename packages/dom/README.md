# @zealakit/datagrid-dom

Private internal DOM runtime shared across the framework adapters (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, and `@zealakit/datagrid-vanilla`).

This package is `private: true` and is **not** published to npm. When packing or publishing any framework adapter, `packages/dom/dist` is vendored automatically into that adapter's `dist/vendor/dom/` directory, while `@zealakit/datagrid` remains an external peer dependency.
