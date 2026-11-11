# @zealakit/datagrid-react

> [English](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md) · [Tiếng Việt](https://github.com/zealakit/data-grid/blob/main/packages/react/README_VI.md) · **中文**

Zealakit Data Grid 的 React 无头数据网格适配器。你编写表格和编辑器；库负责状态、键盘导航、编辑、
选区、剪贴板和撤销/重做。

- **版本：** `1.0.0`
- **Peer 依赖：** React `^18.0.0 || ^19.0.0`
- **打包：** 仅 ESM，包含 TypeScript 类型声明，无运行时依赖

---

## 1. 什么是“无头”数据网格？

没有为你渲染表格的 `<DataGrid />` 组件。相反，你得到的是：

| 你负责                                   | 库负责                                  |
| ---------------------------------------- | --------------------------------------- |
| `<table>`、`<tr>`、`<td>`、CSS、滚动容器 | 哪个单元格处于激活、选中或正在被编辑    |
| 行数据及其存放位置                       | 键盘导航与焦点移动                      |
| 编辑器组件（input、select、date……）      | 编辑生命周期（开始 → 校验 → 提交/取消） |
| 保存已提交的值                           | 选区、区域、剪贴板计划、撤销/重做栈     |

这就是为什么同一个网格在一个应用里可以像电子表格，在另一个应用里像普通数据表格，
而行为却完全一致。

## 2. 安装

```bash
npm install @zealakit/datagrid-react
```

私有 core（`@zealakit/datagrid-core`）已打包在此包内，因此只安装适配器即可。
React 是 peer dependency（`^18 || ^19`）——你的应用里已经有了。

## 3. 快速开始（一个可用的网格）

```tsx
import {
  createDataGrid,
  getDataGridColumnHeaderProps,
  getDataGridRowProps,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/datagrid-react";
import type { DataGridColumn } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const rows: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns: DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name },
  { id: "role", getValue: (row) => row.role },
];

// Create ONE instance for the lifetime of the screen — not inside render.
const grid = createDataGrid<Person, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
});

function Cell({ row, column }: { row: Person; column: DataGridColumn<Person, number, string> }) {
  const { cellProps } = useDataGridCell(grid, { rowId: row.id, columnId: column.id });

  return <td {...cellProps}>{String(column.getValue(row))}</td>;
}

export function PeopleGrid() {
  const onKeyDown = useDataGridKeyboard(grid);
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: rows.length + 1, // + header row
    columnCount: columns.length,
  });

  return (
    <table {...gridProps} aria-label="People" onKeyDown={onKeyDown}>
      <thead>
        <tr {...getDataGridRowProps({ rowIndex: 1 })}>
          {columns.map((column, index) => (
            <th
              key={column.id}
              {...getDataGridColumnHeaderProps({ columnIndex: index + 1 })}
              scope="col"
            >
              {column.id}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.id} {...getDataGridRowProps({ rowIndex: index + 2 })}>
            {columns.map((column) => (
              <Cell key={column.id} row={row} column={column} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

点击一个单元格，然后使用方向键。活动单元格是网格中唯一的 tab stop。

## 4. 心智模型（读一次即可）

1. **一个实例。** `createDataGrid(...)` 返回一个 `DataGrid` 对象。只创建一次，放在 React
   渲染之外（模块作用域或长期存在的容器中），然后向下传递。没有 provider，也没有
   context。
2. **单元格有身份。** 单元格是 `{ rowId, columnId }`。`rowId` 来自 `getRowId`。绝不要用
   数组下标保存状态——行可能被过滤、排序或卸载。
3. **每种只有一个。** 一个网格最多有一个活动单元格、一个选中单元格、一个区域和一个
   编辑会话。编辑打开时更改选区会抛出错误：请先提交或取消。
4. **草稿不是数据。** 编辑把 `initialValue` 和 `draftValue` 保存在会话上。你的行只会在
   `commitEdit` / `commitCellChanges` 中改变。
5. **订阅，不要轮询。** `useDataGridCell` 订阅单个单元格，所以一次编辑只会重渲染该
   单元格。`useDataGridState` 用于工具栏和状态栏。

## 5. 编辑

### 5.1 接入回调

```ts
const grid = createDataGrid<Person, number, string>({
  rows,
  columns,
  getRowId: (row) => row.id,
  validateEdit: ({ column, value }) =>
    String(value ?? "").trim()
      ? { valid: true }
      : { valid: false, error: `${column.id} is required` },
  commitEdit: ({ row, column, value }) => {
    // Your data, your rules. Mutate the row or replace state — the grid does not care.
    (row as Record<string, unknown>)[String(column.id)] = value;
  },
});
```

`validateEdit` 可以返回 promise；在其 resolve 期间，会话显示 `validating` / `committing`。
`commitEdit` 也可以是 async。如果会话在此期间发生了变化（`superseded`）或被取消，
结果将被丢弃。

### 5.2 挂载编辑器

`DataGridEditor` 只为正在编辑的单元格渲染该列的编辑器：

```tsx
<td {...cellProps} onDoubleClick={() => grid.beginEdit({ rowId, columnId })}>
  {editing ? <DataGridEditor grid={grid} cell={{ rowId, columnId }} /> : value}
</td>;
```

或者，使用 Components API，在 `<GridCell>` 内放 `<GridEditor />`（无需 props）。

### 5.3 编写自定义编辑器

编辑器就是一个普通 React 组件，接收一份固定约定：

```tsx
import { useEffect, useRef } from "react";
import type { DataGridEditorProps } from "@zealakit/datagrid-react";

export function TextEditor({
  value,
  a11y,
  error,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
}: DataGridEditorProps<Person, number, string>) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Tell the adapter which element should get focus (works for portals too).
  useEffect(() => {
    registerFocusTarget(inputRef.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <>
      <input
        {...a11y.editorProps} // aria-invalid / aria-busy / aria-describedby
        ref={inputRef}
        value={String(value ?? "")}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") event.stopPropagation(); // Tab stays a grid key
          if (event.key === "Enter") {
            event.preventDefault();
            void commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? <span {...a11y.errorProps}>{String(error.cause)}</span> : null}
    </>
  );
}
```

让约定保持简单的规则：

- 用你主要的控件调用 `registerFocusTarget`；当焦点进入 popover 时再次调用，返回时再
  调用一次。
- **显式地**提交和取消。库绝不会因为 blur、卸载，或虚拟化单元格滚出视野而提交。
- 对你处理的按键阻止事件传播；**让 Tab 通过**，这样“提交并移动”仍然有效。
- 对于 IME，在输入法组合期间不要对 Enter 调用 `preventDefault()`
  （`event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229`）。

通过 `component` 按列挂载它：

```ts
const columns: DataGridColumn<Person, number, string>[] = [
  { id: "name", getValue: (row) => row.name, component: TextEditor },
];
```

## 6. 能力与只读模式

所有能力默认开启，现有应用行为不变。

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  capabilities: {
    editable: false,
    selectable: true,
    rangeSelectable: false,
    clipboard: { copy: true, cut: false, paste: false },
  },
  isCellEditable: ({ row, columnId }) => row.ownerId === currentUserId,
});
```

```ts
grid.getCapabilities(); // { editable, selectable, rangeSelectable, clipboard }
grid.isCellEditable({ rowId, columnId });
```

规则：

- `editable: false` 会阻止 beginEdit、键盘编辑、draft/commit、cut/paste/clear、undo/redo；
  导航、选择和复制仍然可用。
- `isCellEditable` 仅在 `editable` 为 true 时调用，接收当前 row/rowId/columnId；抛错视为
  不可编辑，不缓存结果。
- `selectable: false` 阻止 pointer/keyboard 选择、range 和表头选择。
- `rangeSelectable: false` 仍可单选，但阻止 Shift+Arrow、拖拽 range、Shift+Click range
  和表头全选。
- 剪贴板能力相互独立：copy 不要求编辑权限；只读网格仍可复制，但 cut/paste/clear 被阻止。
- 被阻止的操作返回明确结果（`not-editable`、`disabled`）。混合权限的 cut/paste/clear 会
  阻止整个批次，不会部分写入。
- 只读网格或目标单元格不可编辑时阻止 undo/redo，历史栈保持不变。
- 能力在实例创建后固定。每次按当前视图重新评估 per-cell editability；`updateView` 若使
  编辑单元格失去权限会取消会话。
- 只读单元格输出 `aria-readonly`，不使用 `aria-disabled`；`editable: false` 时容器同样输出。

## 7. 选区与区域

```ts
grid.selectCell({ rowId: 1, columnId: "name" }); // active + selected
grid.selectCell(null); // clear
grid.setRange(anchor, focus); // rectangular range
grid.extendRange(cell); // grow from the anchor
grid.clearRange();
```

- **键盘：** `Shift` + 方向键扩展区域；普通方向键和 `Tab` 会收起区域。
- **指针：** `useDataGridRangeSelection(grid)` 返回 `selectionProps.onPointerDown` —— 把它
  展开到与键盘 handler 相同的元素上即可启用拖拽选择。
- **读取：** `useDataGridRange(grid)` 返回已解析的区域
  （`rowStart`、`rowEnd`、`columnStart`、`columnEnd`、方向）或 `null`。
- 编辑打开时，区域命令会抛出错误。没有自动滚动，也没有 overlay：渲染区域高亮是你的
  工作（`cellProps["aria-selected"]` 已经是正确的）。

### 7.1 单元格激活：单击或双击

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  cellActivationMode: "double-click", // 默认："single-click"
});
```

- `single-click` 保持原行为：pointer-down 激活单元格并开始 range。
- `double-click`：普通单击不改变 active cell/selection/range/focus；原生 `dblclick`
  才激活单元格。
- 激活不是编辑；双击不会自动打开 editor。使用 `F2`、`Enter`、type-to-edit 或应用自己的
  editor 入口。
- 键盘导航始终可用，不受该模式影响。
- double-click 模式下点击已激活单元格是 state-neutral。
- `input`、`button`、`a`、contenteditable 等交互内容不会激活单元格。
- Shift+Click 仍立即扩展 range；只有指针移动到其他单元格才开始拖拽选择。
- 模式在创建 grid 时固定；需要改变时重新创建实例。使用原生双击，无 timer/global listener。

## 8. 动态数据视图（行与列）

网格实例是长期存在的。数据变化时更新视图，而不是重新创建网格：

```ts
const result = grid.updateView({ rows: visibleRows });
// {
//   status: "updated" | "unchanged",
//   selection: "preserved" | "clamped" | "cleared",
//   editing: "preserved" | "cancelled",
//   version: number
// }
```

可以只更新行、只更新列，或同时更新；未提供的维度保持不变。重复 ID 会在任何状态改变前
抛错，因此失败的更新不会留下部分变更。

渲染当前视图：

```tsx
const { rows, columns } = useDataGridView(grid);
```

`grid.rows` 和 `grid.columns` 是实时 getter。`useDataGridView` 只订阅视图变化，不订阅
selection 或 draft。

请在 React 渲染下一份行/列列表之前调用 `updateView`（事件处理、数据层回调，或直接使用
`useDataGridView` 渲染）。渲染尚未应用到实例的视图在设计上是不允许的，因为查找基于稳定 ID。

规则：

- ID 仍存在时保留 active/selected；被删除的单元格会夹取到最近的存活行/列，结果报告
  `clamped`；空视图报告 `cleared`。
- 只有两个端点都存在时 range 才保留，否则变为 `null` 并按新顺序重算 bounds。
- 有效 editing 在行替换/reorder 时保留 session 与 draft；删除正在编辑的行/列会取消。
  视图更新不会自动 commit。
- 值变化的单元格获得新 data version；未变化单元格不重渲染。删除的订阅被释放，新单元格可
  立即订阅。

过滤/排序仍由应用负责：

```ts
const visibleRows = rows.filter(matchesSearch).sort(compareRows);

grid.updateView({ rows: visibleRows });
```

列隐藏/排序只是新的列列表：

```ts
grid.updateView({
  columns: allColumns.filter((column) => column.visible).map(toDataGridColumn),
});
```

## 9. 剪贴板（复制 / 剪切 / 粘贴）

```tsx
const { clipboardProps } = useDataGridClipboard(grid, {
  onResult: (result) => setStatus(result.status), // "copied" | "cut" | "pasted" | "failed"
});

<table {...gridProps} {...clipboardProps} onKeyDown={onKeyDown} />;
```

粘贴还需要一个额外的回调，因为只有你能写入行：

```ts
const grid = createDataGrid({
  /* ... */
  validateCellChange: (change) => ({ valid: true }), // optional, per pasted cell
  commitCellChanges: (changes) => {
    // All changes in one batch — keep it atomic in your store.
    for (const change of changes) apply(change.row, change.column.id, change.value);
  },
});
```

说明：格式是 TSV 文本（`text/plain`）；剪切先捕获 payload，再在一个批次中清空来源；
粘贴的空单元格以 `null` 到达；编辑器内部的复制/剪切/粘贴交给浏览器处理。

### 9.2 类型化剪贴板 codec

```ts
const columns = [
  {
    id: "salary",
    getValue: (row) => row.salary,
    clipboardCodec: {
      serialize: (value) => String(value),
      parse: (text) => Number(text),
    },
  },
];
```

`serialize` 只影响 copy/cut 文本；内部缓存保留原值。`parse` 在 validation/commit 前处理粘贴
文本；空单元格仍为 clear（`null`），不会 parse。serializer 抛错 → copy/cut `codec-failed`；
parser 抛错 → 整个 paste 失败，不会部分写入。外部格式仍是 TSV。

## 10. 撤销 / 重做

```ts
const grid = createDataGrid({ /* ... */ history: { enabled: true, limit: 100 } });
```

`useDataGridKeyboard` 已经映射了 `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z` 和 `Ctrl+Y`。用以下
方式展示状态：

```ts
const { canUndo, canRedo, undoDepth, redoDepth } = useDataGridHistory(grid);
```

一次成功的编辑、剪切、粘贴或清空 = 一条历史记录。失败、被取消和 no-op 的操作不会被记录。
撤销/重做走 `commitCellChanges`，且**不会重新校验**；如果值在网格之外被修改，操作会被
拒绝而不是覆盖它。

```ts
const undone = await grid.undo();
if (undone.status === "conflict") {
  // undone.conflicts 列出当前值已不匹配的单元格。
}
await grid.redo();
grid.clearHistory();
```

历史只存在内存中。`useDataGridHistory` 只返回状态；执行入口在 `DataGrid` 上，让键盘快捷键
和工具栏共用同一条路径。

## 11. 键盘参考

| 按键                                | 操作                                |
| ----------------------------------- | ----------------------------------- |
| 方向键                              | 移动活动单元格（在边界处夹紧）      |
| `Tab` / `Shift+Tab`                 | 提交，然后向右/向左移动（夹紧）     |
| `Enter` / `Shift+Enter`             | 开始编辑，或提交并向下/向上移动     |
| `F2`                                | 开始编辑                            |
| 可打印字符                          | 以该字符作为草稿开始编辑            |
| `Escape`                            | 取消编辑                            |
| `Shift` + 方向键                    | 扩展区域                            |
| `Home` / `End`                      | 当前行第一列 / 最后一列             |
| `Ctrl/Cmd+Home` / `End`             | 网格第一个 / 最后一个单元格         |
| `PageUp` / `PageDown`               | 按 `pageRowCount` 行移动（默认 10） |
| `Shift+Home` / `End`                | 扩展到行边界                        |
| `Ctrl/Cmd+Shift+Home` / `End`       | 扩展到网格边界                      |
| `Ctrl/Cmd+Z` / `Shift+Z` / `Ctrl+Y` | 撤销 / 重做                         |

```ts
const onKeyDown = useDataGridKeyboard(grid, { pageRowCount: visibleRowCount });
```

翻页大小由 adapter 提供；省略或无效时默认 **10 行**。`Ctrl` 与 `Meta` 行为一致，其他带修饰键
的组合仍交给浏览器。

当表头获得焦点时：方向键在同一轴的表头之间移动焦点，`Enter`/`Space` 选择，`Shift` + 方向键
以 8px 调整列宽/行高。调整手柄可由 pointer 聚焦并可用键盘操作，但不是 tab stop。

`Tab` 有意留在网格内。这是一个无障碍方面的取舍 —— 请记录下来，或者如果你的用户需要，
提供一个明确的“退出网格”控件。

## 12. 无障碍

这些 hook 负责输出 ARIA 属性；你负责提供名称和结构：

```tsx
const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount }); // role="grid", tabIndex=-1
<tr {...getDataGridRowProps({ rowIndex })} />                                // role="row"
<th {...getDataGridColumnHeaderProps({ columnIndex })} />                    // role="columnheader"
<td {...cellProps} />                                                        // role="gridcell", aria-selected, tabIndex
```

- 焦点是**真实的 DOM focus 加 roving tab index** —— 不是 `aria-activedescendant`。
- 还没有活动单元格时，容器是唯一的 tab stop。方向键、`Enter` 或 `F2` 会进入并聚焦第一个
  单元格；`Tab` 继续移动到表头。之后容器为 `tabIndex=-1`，活动单元格拥有 tab stop。
- 每个轴只有第一个表头是 tab stop；方向键在表头之间移动焦点。调整手柄不是 tab stop。
- 当获得焦点的单元格被卸载时，容器仍是编程式回退。
- 给网格一个 `aria-label`；只有在你确切知道时才传 `rowCount`/`columnCount`（它们包含
  表头行/列）。
- 编辑器获得 `a11y.editorProps`（invalid/busy/describedby）和用于错误消息的
  `a11y.errorProps`。标签和消息仍然由你负责。
- 不会输出 `aria-disabled` / `aria-readonly`：目前还没有 capability model。
- 当获得焦点的单元格被卸载（虚拟化）时，adapter 会把焦点恢复到副本或网格容器上。

## 13. 屏幕阅读器播报（可选）

```tsx
const { regionProps, message } = useDataGridAnnouncements(grid, {
  politeness: "polite",
  clearDelayMs: 1000,
  rangeDelayMs: 150,
  format: (event) => (event.type === "active-cell" ? "已选择单元格" : undefined),
});

return <div {...regionProps} className="sr-only">{message}</div>;
```

Hook 播报 active cell、range（去抖）、编辑开始/结束、validation 失败、clipboard/clear 和
undo/redo。默认消息只使用 ID/位置，不虚构标签；可用 `format` 或 `announce("...")` 自定义。

## 14. 冻结行/列（可选布局）

```tsx
const layout = useDataGridFrozenLayout(grid, { frozenRows: 1, frozenColumns: 2 });

<tr style={layout.getRowStyle(row.id)}>
  {grid.columns.map((column) => (
    <td key={String(column.id)} style={layout.getCellStyle({ rowId: row.id, columnId: column.id })}>
      {String(column.getValue(row))}
    </td>
  ))}
</tr>;
```

Helper 返回 row、cell、header row、冻结表头单元格和 corner 的 sticky 样式。滚动容器、
背景、stacking context 和 virtualization 由应用负责；不改变 Core。

## 15. 虚拟化

库没有内置 virtualizer。它只与你的 virtualizer 协调：

```ts
const grid = createDataGrid({
  /* ... */
  virtualization: {
    scrollToCell: ({ cell, reason }) => window.scrollTo(...), // called only for unmounted cells
    focusTimeoutMs: 1000,
  },
});
```

渲染一个行窗口，用 `{ rowId, columnId }` 作为单元格的 key，并让 `scrollToCell` 在
adapter 聚焦目标之前把它带入视野。如果被编辑的单元格被卸载，会话和草稿会保留；重新
挂载编辑器会恢复焦点。

## 16. Components API（可选）

更喜欢自己写标记？继续这样做。为了减少样板代码，本包在同一实例上提供了无头组件：

```tsx
<Grid grid={grid} as="table" rowCount={rows.length + 1} columnCount={2} aria-label="People">
  <GridHeader as="thead">
    <GridHeaderRow as="tr" rowIndex={1}>
      <GridColumnHeader as="th" columnId="name" columnIndex={1}>
        Name
      </GridColumnHeader>
    </GridHeaderRow>
  </GridHeader>
  <GridBody as="tbody">
    {rows.map((row, index) => (
      <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={index + 2}>
        <GridCell as="td" columnId="name" columnIndex={1}>
          {({ value, editing }) => (editing ? <GridEditor /> : String(value))}
        </GridCell>
      </GridRow>
    ))}
  </GridBody>
</Grid>;
```

`Grid` 还会为其子树安装键盘桥接、指针区域选择和剪贴板事件。其他组件：`GridRowHeader`、
`GridSelectableColumnHeader`、`GridCornerHeader`、`GridColumnResizeHandle`、
`GridRowResizeHandle`。

## 17. API 速查表

### `DataGrid`（由 `createDataGrid` 返回）

| 分组     | 成员                                                                                                                                |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 状态     | `getState()`, `subscribe()`, `subscribeCell()`                                                                                      |
| 能力     | `getCapabilities()`, `isCellEditable()`                                                                                             |
| 视图     | `updateView()`, `getView()`, `subscribeView()`, 实时 `rows`/`columns` getter                                                        |
| 选区     | `selectCell()`, `getRange()`, `setRange()`, `extendRange()`, `replaceRange()`, `collapseRange()`, `clearRange()`, `isCellInRange()` |
| 编辑     | `beginEdit()`, `updateDraft()`, `commitEdit()`, `cancelEdit()`                                                                      |
| 行/列    | `selectRow()`, `selectRows()`, `selectColumn()`, `selectColumns()`, `selectAll()`                                                   |
| 表头     | `getHeaderConfig()`, `getRowHeaderLabel()`, `getColumnHeaderLabel()`                                                                |
| 尺寸     | `getColumnSize()`, `getRowSize()`, `setColumnWidth()`, `setRowHeight()`, resize sessions                                            |
| 历史     | `undo()`, `redo()`, `clearHistory()`                                                                                                |
| 剪贴板   | `copySelection()`, `cutSelection()`, `pasteText()`, `clearSelectedCells()`                                                          |
| 生命周期 | `dispose()`                                                                                                                         |

### Hooks

| Hook                            | 返回                                                         |
| ------------------------------- | ------------------------------------------------------------ |
| `useDataGridView`               | 当前视图的 `{ rows, columns, version }`                      |
| `useDataGridState`              | `{ activeCell, selectedCell, range, editing, version }`      |
| `useDataGridSelection`          | `{ activeCell, selectedCell, range }`                        |
| `useDataGridEditing`            | 编辑会话或 `null`                                            |
| `useDataGridCell`               | `{ active, selected, editing, editable, cellProps }`         |
| `useDataGridRange`              | 已解析的区域或 `null`                                        |
| `useDataGridKeyboard`           | `onKeyDown`；可选 `{ onResult, onCommitBlocked }`            |
| `useDataGridRangeSelection`     | `{ selectionProps }`                                         |
| `useDataGridClipboard`          | `{ clipboardProps }`                                         |
| `useDataGridHistory`            | `{ enabled, limit, canUndo, canRedo, undoDepth, redoDepth }` |
| `useDataGridColumnSize/RowSize` | `{ width/height, minWidth, maxWidth, resizing }`             |
| `useDataGridHeaderConfig`       | `{ showRowHeaders, showColumnHeaders, rowHeaderWidth, … }`   |

### `createDataGrid` 的选项

| 选项                 | 必填 | 用途                                                 |
| -------------------- | ---- | ---------------------------------------------------- |
| `rows`               | 是   | 应用拥有的行                                         |
| `columns`            | 是   | `{ id, getValue, component?, minWidth?, maxWidth? }` |
| `getRowId`           | 是   | 稳定且唯一的行 id                                    |
| `validateEdit`       | 否   | 在提交前运行（同步或异步）                           |
| `commitEdit`         | 否   | 写入一个已提交的值                                   |
| `validateCellChange` | 否   | 对粘贴/剪切的数据逐单元格校验                        |
| `commitCellChanges`  | 否   | 为剪贴板和撤销/重做提供一次原子批量写入              |
| `history`            | 否   | `{ enabled, limit }`                                 |
| `virtualization`     | 否   | `{ scrollToCell, focusTimeoutMs }`                   |
| `sizing`             | 否   | 默认/初始尺寸、约束、变更回调                        |
| `headers`            | 否   | 行/列表头的标签和尺寸                                |

### 编辑器 props（`DataGridEditorProps`）

`value`、`initialValue`、`session`、`row`、`column`、`error`、`a11y`、`setValue`、`commit`、
`cancel`、`registerFocusTarget`。

## 18. 常见错误

| 现象                       | 原因                                                                  |
| -------------------------- | --------------------------------------------------------------------- |
| 过滤后选区丢失             | 行按下标重新 key —— 使用稳定的 `getRowId`                             |
| 每次按键网格都重渲染       | 在单元格里用了范围过大的 `useDataGridState` —— 使用 `useDataGridCell` |
| 编辑器关闭但没保存任何东西 | 缺少 `commitEdit` 回调，或它没有写入行                                |
| `Escape` 关闭了整个对话框  | 编辑器没有调用 `stopPropagation()`                                    |
| Tab 跳出网格布局           | 编辑器对 Tab 调用了 `preventDefault()` —— 让 Tab 通过                 |
| 粘贴没有任何反应           | 缺少 `commitCellChanges`（粘贴无法替你写入）                          |
| 两个网格争抢焦点           | 同一个实例渲染在两个地方 —— 每个屏幕创建一个                          |

## 19. 不包含的内容（按设计）

填充柄、rich/HTML/Excel 剪贴板、排序/过滤（数据始终由你负责）、公式引擎、内置
virtualizer、带样式的组件、只读/禁用 capability model、协作或持久化历史、Vue/Svelte
adapter（计划中）。

## 20. 开发

```bash
pnpm install
pnpm test        # Vitest, includes adapter behaviour
pnpm e2e         # Playwright 运行在开发应用上
pnpm build       # Rslib build + bundled declarations
```

本指南中的每项功能都由适配器测试和浏览器测试覆盖，包括自定义编辑器、区域选择、剪贴板、
历史记录、表头、调整大小以及应用自管的虚拟窗口。

## 许可证

MIT
