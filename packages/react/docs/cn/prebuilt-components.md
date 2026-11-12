# 预构建组件（Prebuilt Components）

[English](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/prebuilt-components.md) · **中文**

[介绍](https://github.com/zealakit/datagrid/blob/main/packages/react/README_CN.md) · **Prebuilt Components** · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md) · [示例](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md)

本页介绍 Zealakit Data Grid（Zealagrid）的 Prebuilt Components 层级。

## 为什么从这里开始

`DataGrid` 是开箱即用的层级。它渲染完整网格、安装标准交互、提供默认编辑器，并在需要更深入控制时
暴露底层 grid instance。

它是组合层，不是独立 engine：

- 与 Base Components 和 hooks 使用同一个 `DataGrid` instance 与 Core engine。
- 组合 Base Components 实现 table、row、cell、header、editor 和 resize handle。
- 复用已有 editing、selection、keyboard、clipboard、history、sizing 和 focus 行为。
- 仍然支持 custom cell、header、editor、row props 和 empty state。

## 快速示例

```tsx
import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text" },
] satisfies DataGridColumns<Person>;

export function PeopleGrid() {
  const [rows, setRows] = useState<Person[]>([
    { id: 1, name: "Ada", role: "Engineer" },
    { id: 2, name: "Grace", role: "Admiral" },
  ]);

  const applyChange = (change: DataGridCellChange<Person, number, string>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId ? { ...row, name: String(change.value) } : row,
      ),
    );
  };

  return (
    <DataGrid
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
      onCellChange={applyChange}
      aria-label="People"
    />
  );
}
```

当存在 `editable` 列和 `onCellChange` 等 writer 时，编辑会自动启用。添加
`features={{ editing: false }}` 或 `editable={false}` 可保持只读。

## 配置

| Option                               | 说明                                                            |
| ------------------------------------ | --------------------------------------------------------------- |
| `rows`                               | 受控行数据；网格不会修改它。                                    |
| `columns`                            | 列定义（见下文）。                                              |
| `getRowId`                           | 返回稳定唯一行 ID；managed mode 必需。                          |
| `features`                           | 启用 selection、editing、clipboard、history 和展示功能。        |
| `editingBehavior`                    | 可选的双击编辑与外部/单元格点击 dismiss 策略。                  |
| `contextMenu`                        | 可选 Prebuilt context menu 组合；菜单内容由应用渲染。           |
| `editable`                           | `features.editing` 的便捷别名；两者同时存在时 `features` 优先。 |
| `clipboard`                          | `features.clipboard` 的便捷别名。                               |
| `history`                            | `features.history` 的便捷别名。                                 |
| `onCellChange`                       | 将一次已提交编辑写入应用数据。                                  |
| `onCellsChange`                      | 为 cut、paste、clear、undo、redo 写入原子批次。                 |
| `onGridReady`                        | 每个 instance 回调一次底层 grid instance。                      |
| `defaultActiveCell`                  | 初始 active cell，或 `"first"`；只应用一次。                    |
| `rowProps`                           | 每个数据行的安全属性。                                          |
| `getRowHeader`                       | 自定义可见 row header 内容；element 仍由网格管理。              |
| `emptyState`                         | 自定义空状态；默认 "No rows"/"No columns"。                     |
| `instance`                           | 渲染外部 instance；见外部实例。                                 |
| `className`/`style`/table attributes | 展示与无障碍属性；网格管理的 table ARIA 优先。                  |

Rows 和 columns 是受控的。请以 immutable 方式替换；网格会在 editing session 关闭后调用
`updateView`。

### 编辑行为

`editingBehavior` 为 opt-in：支持双击开始编辑，并在点击编辑器外部或另一个单元格时 dismiss。
scroll/unmount 不会 commit；commit 失败时保留 draft 和 selection。

```tsx
<DataGrid
  editingBehavior={{
    startOnDoubleClick: true,
    dismiss: { outsideClick: "commit", cellClick: "commit" },
  }}
/>;
```

策略为 `"none"`（默认）、`"commit"` 或 `"cancel"`。`cellClick: "commit"` 仅在 commit 成功后切换
selection。带 `data-datagrid-editor` 的编辑器根节点默认不触发 dismiss；自定义 portal 可用
`dismiss.isExempt(target)`。页面级表单控件（例如工具栏搜索框）不会被豁免。

### Context menu

`contextMenu` 为 opt-in，复用 `useDataGridContextMenu`。Adapter 负责鼠标/键盘打开（Shift+F10 /
ContextMenu）、positioning、focus、outside dismissal、capability、built-in actions 和执行；应用通过
`render` 渲染菜单内容，并对每个 item 展开 `getItemProps(action)`。`onResult` 用于应用通知。该配置
也支持 external instance。

### Frozen layout

`frozenLayout` 启用前导行/列的 sticky。Adapter 读取当前 visible view 和 sizing，因此 resize、
reorder、隐藏列后 offset 会自动更新。Adapter 只负责 header、data cell、row-header gutter 和 corner
的 sticky position/z-index；background、border、shadow 和 scroll container 由应用负责。

```tsx
<DataGrid frozenLayout={{ frozenColumns: 1 }} ... />
```

`frozenRows` 是前导数据行数；`frozenColumns` 是前导 visible 列数。自定义 markup 时可用
`rowHeaderWidth`、`columnHeaderHeight` 覆盖 header 尺寸。Frozen element 会输出
`data-frozen-column`、`data-frozen-row`、`data-frozen-region`、`data-frozen-gutter` 供应用 CSS 使用。

## 列定义

`DataGridColumns<TRow>` 接受 accessor column（`accessorKey`）或 computed column（`getValue`）。

| Type      | 值                      | 默认显示/编辑器               |
| --------- | ----------------------- | ----------------------------- |
| `text`    | `string`                | Text input                    |
| `number`  | `number`                | Numeric input                 |
| `select`  | 实际 option 值          | Native select；使用 `options` |
| `date`    | ISO `YYYY-MM-DD` 字符串 | Date input；不做时区转换      |
| `boolean` | `boolean`               | Checkbox                      |
| `custom`  | 任意                    | 编辑需要自定义 `editor`       |

支持的列选项：

- `header` — 字符串或 `{ column, columnIndex }` 的渲染函数。
- `cell` — 自定义单元格渲染。
- `formatValue` — 显示 formatter。
- `editor` — 自定义 editor component。
- `editable` — 列级 boolean 或 predicate。
- `validate` — 同步或异步 validator。
- `options` — select 的值或 `{ value, label, disabled? }` 对象。
- `cellProps` / `headerProps` — 安全属性或 render context 函数。
- `width`、`minWidth`、`maxWidth` — 初始 sizing 值。
- `clipboardCodec` — 可选 TSV serialize/parse 函数。
- `meta` — 应用自有 metadata；网格不会读取。

```tsx
type User = {
  id: string;
  name: string;
  age: number;
  status: "active" | "inactive";
  joined: string;
  active: boolean;
};

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "age", header: "Age", accessorKey: "age", type: "number", editable: true },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: ["active", "inactive"] as const,
    editable: true,
  },
  { id: "joined", header: "Joined", accessorKey: "joined", type: "date", editable: true },
  { id: "active", header: "Active", accessorKey: "active", type: "boolean", editable: true },
] satisfies DataGridColumns<User>;
```

## 自定义

本节代码片段是 fragment，假定已存在上文中的 `User` 类型和 `columns`，以及作用域内的 `rows`、
`saveCell`/`saveBatch` writer。

### 单元格与表头

```tsx
const columns = [
  {
    id: "status",
    header: ({ columnIndex }) => <span>Status ({columnIndex})</span>,
    accessorKey: "status",
    type: "select",
    options: ["active", "inactive"] as const,
    cell: ({ value }) => <span className={`status status-${String(value)}`}>{String(value)}</span>,
    headerProps: { className: "status-header" },
    cellProps: ({ selected }) => ({ className: selected ? "is-selected" : "" }),
  },
] satisfies DataGridColumns<User>;
```

网格拥有 cell/header element、identity、selection、focus 和 resize 行为。`cell`/`header` 只替换
可见内容。ARIA、role、tab stop 和 identity 不能通过 `cellProps`/`headerProps` 覆盖。

### 自定义编辑器

```tsx
import { useEffect, useRef } from "react";
import type { DataGridColumnEditorProps } from "@zealakit/datagrid-react";

function NameEditor({
  value,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
  a11y,
  error,
}: DataGridColumnEditorProps<User, string>) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        value={value ?? ""}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? <span {...a11y.errorProps}>{String(error.cause)}</span> : null}
    </>
  );
}

const columns = [
  { id: "name", accessorKey: "name", type: "text", editable: true, editor: NameEditor },
] satisfies DataGridColumns<User>;
```

编辑器显式 commit 和 cancel。库不会在 blur、unmount 或 scroll 时 commit。Tab 保留给网格导航；
只对编辑器自己处理的按键 stop propagation。

### 校验与 formatter

```tsx
const columns = [
  {
    id: "name",
    accessorKey: "name",
    type: "text",
    editable: true,
    formatValue: (value) => value.toUpperCase(),
    validate: ({ value }) => (String(value ?? "").trim() ? true : "Name is required"),
  },
] satisfies DataGridColumns<User>;
```

`validate` 在内置类型校验之后、commit 之前运行。可返回 boolean、错误字符串、
`{ valid, error }` 或 promise。

### 行与空状态

```tsx
<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  rowProps={({ rowIndex }) => ({ className: rowIndex % 2 ? "row-odd" : "row-even" })}
  getRowHeader={({ row }) => <strong>{row.name}</strong>}
  emptyState={<span>No people yet</span>}
  aria-label="People"
/>;
```

## 数据更新与回调

- 将数据保存在 React state 或其他 store 中，并把当前 rows 渲染到 `DataGrid`。
- `onCellChange(change)` 处理一次已提交编辑。
- `onCellsChange(changes)` 处理 cut、paste、clear、undo、redo 的原子批次。
- 以 immutable 方式更新 rows。Managed grid 在 session 关闭后调用 `updateView`。
- editing session 打开期间，row/column 更新会延迟，避免 immutable row 替换使 draft 失效。
- 影响 capability 的 feature 变更会在当前编辑结束后重建 managed instance；history 不会跨重建迁移。
- `onGridReady` 暴露与 `createDataGrid` 相同的 instance 类型。

## 功能

| Feature          | 默认                           | 要求                                                   |
| ---------------- | ------------------------------ | ------------------------------------------------------ |
| `selection`      | `"cell"`                       | —                                                      |
| `editing`        | 有 editable 列和 writer 时启用 | `onCellChange` 或 `onCellsChange`                      |
| `clipboard`      | 关闭                           | selection；cut/paste 还需要 editing 和 `onCellsChange` |
| `history`        | 关闭                           | `onCellsChange`；`limit: 0` 关闭                       |
| `columnResizing` | 关闭                           | 拖表头或任意单元格右边即可调列宽                       |
| `rowResizing`    | 关闭                           | 自动启用 row headers；拖单元格或行头底边即可调整高度     |
| `rowHeaders`     | 除 row resizing 外为 `false`   | —                                                      |

```tsx
<DataGrid
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  features={{ selection: "range", clipboard: true, history: true, columnResizing: true }}
  onCellChange={saveCell}
  onCellsChange={saveBatch}
/>;
```

`editable`、`clipboard`、`history` 是对应 `features` 字段的简写别名；两者同时存在时显式
`features` 优先。

影响 capability 的 feature（`selection`、`editing`、`clipboard`、`history`）在 instance 创建时固定。
展示型 feature（`columnResizing`、`rowResizing`、`rowHeaders`）更新时无需重建。

## 外部实例

此代码片段假定作用域内已有 `rows`、`columns` 和 `NameEditor`。

当应用拥有 lifecycle 时使用 `instance`：

```tsx
const grid = createDataGrid({
  rows,
  columns: [
    { id: "name", getValue: (row) => row.name, component: NameEditor },
    { id: "role", getValue: (row) => row.role },
  ],
  getRowId: (row) => row.id,
  history: { limit: 100 },
});

<DataGrid instance={grid} features={{ columnResizing: true }} aria-label="People" />;
```

External mode 规则：

- 应用负责创建和 dispose；`DataGrid` 不会 dispose 该 instance。
- Instance 拥有 rows、columns、capability、editing、history 和数据更新。
- `features` 只接受展示型 feature（`columnResizing`、`rowResizing`、`rowHeaders`）。
- `onCellChange`、`onCellsChange`、`getRowId`、`rows`、`columns`、`defaultActiveCell` 和 managed
  feature 别名在 external mode 中无效。
- External mode 使用 instance 的 core columns、humanize header 和 instance editor。需要自定义外部
  cell/header 时使用 [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md)。

## 何时转向更低层级

需要不同 DOM 结构，或替换 row、cell、header、table root 时，转到
[Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md)。当整个 UI 都是自定义的，或需要构建 toolbar、menu、
editor、integration 时，转到 [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md)。

不需要迁移数据或创建不同 instance：`DataGrid` 通过 `onGridReady` 暴露同一个 instance，external
mode 也使用相同的 `createDataGrid` contract。
