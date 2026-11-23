/**
 * Built-in feature modules (sorting, filtering, search) carry their Core implementation under this
 * key. `createDataGrid` registers it directly instead of going through the public module kernel.
 * The symbol is registered globally so duplicated copies of the package still agree on it.
 */
export const CORE_MODULE: unique symbol = Symbol.for(
  "@zealakit/datagrid-react/core-module",
) as never;
