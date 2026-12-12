# Hooks 与函数（Hooks & Functions）

[English](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/hooks-and-functions.md) · **中文**

[介绍](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) · [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md) · **Hooks & Functions** · [示例](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md)

本页介绍 Zealakit Data Grid（Zealagrid）的 Hooks & Functions 层级。

## 这一层提供什么

Hooks 暴露响应式网格状态和 subscription；Functions 创建 instance、生成可复用 ARIA props，并支持
imperative 操作。两者都可以脱离 Prebuilt Components 独立使用。

```tsx
import { createDataGrid, useDataGridState } from "@zealakit/datagrid-react";

const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
});

function Status() {
  const state = useDataGridState(grid);
  return <span>{state.activeCell ? String(state.activeCell.columnId) : "none"}</span>;
}
```

在 React render 外创建一个 instance。该 instance 可以同时供 hooks、Base Components 和 Prebuilt
Components 使用。

## Hooks 参考

### 状态、视图和单元格

| Hook                   | 返回                                                  | 典型用途                 |
| ---------------------- | ----------------------------------------------------- | ------------------------ |
| `useDataGridState`     | Active/selected cell、range、editing session、version | 状态栏和较宽范围 UI 状态 |
| `useDataGridSelection` | Active cell、selected cell、range                     | 自定义 selection UI      |
| `useDataGridEditing`   | 当前 editing session 或 `null`                        | 自定义 editing UI        |
| `useDataGridRange`     | 已解析 range 或 `null`                                | Range-aware UI           |
| `useDataGridView`      | 当前 rows、columns、ID 和 version                     | 渲染当前视图             |
| `useDataGridCell`      | active/selected/editing/editable 状态与 `cellProps`   | 自定义单元格 markup      |

`useDataGridCell` 是单元格级 granular subscription，不会订阅无关单元格。

### 交互

| Hook                           | 返回                                                         | 典型用途              |
| ------------------------------ | ------------------------------------------------------------ | --------------------- |
| `useDataGridKeyboard`          | `onKeyDown` handler                                          | 接入键盘导航/编辑     |
| `useDataGridRangeSelection`    | `selectionProps`（`onPointerDown`/`onDoubleClick`）          | 指针选择和拖拽 range  |
| `useDataGridClipboard`         | `clipboardProps`（`onCopy`/`onCut`/`onPaste`）               | 浏览器剪贴板集成      |
| `useDataGridHistory`           | `{ enabled, limit, canUndo, canRedo, undoDepth, redoDepth }` | 撤销/重做按钮         |
| `useDataGridContextMenu`       | 菜单状态、actions、execute、close、native props              | 应用自绘 context menu |
| `useDataGridEditInteraction`   | `{ onDoubleClick }` 与 dismiss 策略                          | 自定义 Grid 编辑组合  |
| `useDataGridEditorFocusTarget` | 无返回值；注册 focus target                                  | 编辑器/portal focus   |
| `useDataGridEditorKeyboard`    | IME-safe `onKeyDown` handler                                 | 共享编辑器键盘        |

### 尺寸与调整大小

| Hook                       | 返回                          | 典型用途         |
| -------------------------- | ----------------------------- | ---------------- |
| `useDataGridSizing`        | Sizing snapshot               | 尺寸状态或控制   |
| `useDataGridResizeSession` | 当前 resize session 或 `null` | 自定义 resize UI |
| `useDataGridColumnSize`    | 列宽/min/max/resizing         | 列布局           |
| `useDataGridRowSize`       | 行高/min/max/resizing         | 行布局           |
| `useDataGridColumnResize`  | 列 handle props 和 commands   | 自定义列 handle  |
| `useDataGridRowResize`     | 行 handle props 和 commands   | 自定义行 handle  |

### 表头、无障碍和布局

| Hook                       | 返回                                       | 典型用途           |
| -------------------------- | ------------------------------------------ | ------------------ |
| `useDataGridContainer`     | Container ARIA 和 focus registration props | Root container     |
| `useDataGridHeaderConfig`  | Header configuration                       | 自定义表头布局     |
| `useDataGridColumnHeader`  | 列表头 props、label、selection             | 列表头             |
| `useDataGridRowHeader`     | 行表头 props、label、selection             | 行表头             |
| `useDataGridCornerHeader`  | Corner header props                        | 全选角落           |
| `useDataGridAnnouncements` | 向页面级区域播报               | Screen reader 播报 |
| `useDataGridFrozenLayout`  | Sticky style + region/offset/z-index       | 冻结行/列          |

不存在 `aria-activedescendant` 模型。Base Components 和 hooks 使用真实 DOM focus 与 roving
`tabIndex`。

## Functions 参考

| Function                       | 说明                                | 典型用途              |
| ------------------------------ | ----------------------------------- | --------------------- |
| `createDataGrid`               | 创建 adapter 拥有的 grid instance。 | 初始化任意 API 层级。 |
| `getDataGridRowProps`          | 返回可组合的 row ARIA props。       | 自定义行 markup。     |
| `getDataGridColumnHeaderProps` | 返回可组合的列表头 ARIA props。     | 自定义表头 markup。   |
| `getDataGridColumnLabel`       | 返回从 1 开始的列 label。           | 简单自动 label。      |

`createDataGrid` 接收 `rows`、`columns`、`getRowId`。其他 option 包括 editing callback、validation、
batch write、history、sizing、headers、capabilities、keyboard page size、virtualization focus 和
activation mode。见 [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md)。

## 示例：hooks 与 Base Components

```tsx
import {
  createDataGrid,
  Grid,
  GridBody,
  GridCell,
  GridRow,
  useDataGridSelection,
} from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type Person = { id: number; name: string };

const grid = createDataGrid<Person, number, string>({
  rows: [
    { id: 1, name: "Ada" },
    { id: 2, name: "Grace" },
  ],
  columns: [{ id: "name", getValue: (row) => row.name }],
  getRowId: (row) => row.id,
});

function SelectionStatus({ grid }: { grid: DataGrid<Person, number, string> }) {
  const { activeCell, selectedCell } = useDataGridSelection(grid);
  return (
    <p>
      Active: {activeCell ? `${activeCell.rowId}/${activeCell.columnId}` : "none"} · Selected:{" "}
      {selectedCell ? `${selectedCell.rowId}/${selectedCell.columnId}` : "none"}
    </p>
  );
}

export function App() {
  return (
    <>
      <SelectionStatus grid={grid} />
      <Grid instance={grid} aria-label="People">
        <GridBody>
          {grid.rows.map((row) => (
            <GridRow key={row.id} rowId={row.id}>
              <GridCell columnId="name">{row.name}</GridCell>
            </GridRow>
          ))}
        </GridBody>
      </Grid>
    </>
  );
}
```

## 示例：使用 functions 的自定义行为

```tsx
import { useDataGridHistory } from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type Person = { id: number; name: string };

function Toolbar({ grid }: { grid: DataGrid<Person, number, string> }) {
  const history = useDataGridHistory(grid);

  const copy = async () => {
    const result = grid.copySelection();
    if (result.status === "copied") {
      await navigator.clipboard.writeText(result.text);
    }
  };

  return (
    <>
      <button type="button" onClick={() => void grid.undo()} disabled={!history.canUndo}>
        Undo
      </button>
      <button type="button" onClick={() => void grid.redo()} disabled={!history.canRedo}>
        Redo
      </button>
      <button type="button" onClick={() => void copy()}>
        Copy
      </button>
    </>
  );
}
```

`copySelection` 是同步的。`cutSelection` 和 `pasteText` 会在应用 batch callback 完成后 resolve。

## 功能说明

### 编辑

`createDataGrid` 接收 `validateEdit` 和 `commitEdit`。`validateEdit` 可返回 promise；`commitEdit`
可为 async。结果由 session ID 和 draft revision 保护。Commit/cancel 是显式的；网格不会在 blur、
unmount 或 scroll 时 commit。自定义 editor 的 contract 见
[API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md)。

### Capability 与只读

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
  isCellEditable: ({ columnId }) => columnId !== "id",
});
```

Capability 在 instance 创建时固定。只读单元格输出 `aria-readonly`；没有 disabled capability model。

### 剪贴板

使用 `useDataGridClipboard` 处理 copy/cut/paste event，或从 toolbar 调用 `grid.copySelection()`、
`grid.cutSelection()`、`grid.pasteText(text)`、`grid.clearSelectedCells()`。外部格式为 TSV。Paste
使用 `validateCellChange` 和 `commitCellChanges`；网格不会修改 rows。列可提供 `clipboardCodec` 做
类型化 serialize/parse。

### 历史

配置 `history: { enabled: true, limit?: number }`。`useDataGridHistory` 暴露可用状态；
`grid.undo()` / `grid.redo()` 通过 `commitCellChanges` 写入。History 只保存受影响单元格的
previous/new value，不保存 full-grid snapshot。

### 尺寸与 auto-fit

通过 `sizing` 配置；使用 `setColumnWidth`、`setRowHeight`、reset 方法和 resize hooks 控制。
Auto-fit 由用户触发；虚拟化网格可通过 `sizing.autoFit.measureColumn`/`measureRow` 测量窗口外内容。
没有 resize history。

### Context menu

`useDataGridContextMenu` 返回 state、built-in/custom actions、execute、close 和 native context-menu
props（`onContextMenu` 与 `onKeyDown`）。键盘 prop 支持 Shift+F10 / ContextMenu 为当前 cell 打开菜单。
直接使用 hook 时，菜单 DOM、CSS、positioning、icon、keyboard roving、Escape 和 outside-click 由应用
负责；Prebuilt `contextMenu` 已组合这些机制。内置 clipboard action 需要 `navigator.clipboard`；
permission 失败作为 failed result 返回。

### Editing interaction

`useDataGridEditInteraction(grid, behavior)` 返回 `{ onDoubleClick }` 并安装 dismiss listener。将
handler 挂到 grid root。Policy 不会在 scroll/unmount 时 commit；`cellClick: "commit"` 在 validation
失败时不会切换 selection。

### Editor utilities

`useDataGridEditorFocusTarget(ref, registerFocusTarget)` 在 mount 时注册 element，unmount 时清除。
`useDataGridEditorKeyboard({ commit, cancel, onKeyDown? })` 返回 IME-safe handler：Tab 交给 grid，
Enter commit，Escape cancel；自定义 `onKeyDown` 可用 `preventDefault` opt out。不会在 blur/unmount
自动 commit。

### 播报与冻结布局

`useDataGridAnnouncements` 通过 `@zealakit/ui-engine` 的页面级 live region 向屏幕阅读器播报表格操作。无需渲染任何元素；
它返回 `announce` 用于应用自己的消息，label 和 message 仍由应用负责。

`useDataGridFrozenLayout(grid, { frozenRows, frozenColumns: idOrIndex[], … })` — 在自定义 markup 中固定表头与关键列
返回 sticky style helpers 和 metadata：`getCellLayout`、`getHeaderCellLayout`、
`getRowHeaderLayout`、`getRowLayout`。Layout 包含 region、`top`/`left` offset、z-index 和 style。
支持多个前导列、resize、reorder、隐藏列以及 header/row-header 交叉区域。应用拥有 scroll
container、background、border、shadow 和视觉状态。

### 运行时能力、单元格状态与模块

- `grid.setCapabilities(next)` 与 `grid.setCellEditabilityResolver(fn | null)` 无需重建实例即可改变行为；
  选择、历史与尺寸都会保留。预置 `DataGrid` 以这种方式应用 `features`。
- `useDataGridCell` 还返回 `isSelectedCell`、`inRange`、`isRangeAnchor`、`rangeEdges`；`cellProps`
  增加 `data-range-edge="top right"` / `data-range-anchor`，可仅用 CSS 设置选区样式。
- `createDataGrid({ modules })` 组合功能模块；通过 `grid.getModule(name)` 或 `useDataGridModule(grid, name)` 读取。
- `useDataGridKeyboard(grid, { bindings })` 可重新绑定或禁用按键。默认启用 Delete/Backspace、
  Ctrl/Cmd+方向键、Shift+Space、Ctrl/Cmd+Space、Ctrl/Cmd+A。
- `isDataGridSuccess`、`isDataGridNoop`、`isDataGridError` 用于分类命令结果与 `DG####` 错误。
  开发模式下，适配器会（仅一次）警告：`getRowId` 不稳定、`columns` 数组每次渲染都变更身份、
  history/粘贴缺少 `commitCellChanges`、聚焦未挂载单元格却没有 `scrollToCell`。

### 排序、过滤、搜索、树形数据与分页

只需安装一次模块：`createDataGrid({ modules: [sorting(), filtering(), search(), tree({ getParentId }), pagination()] })`。
Hook：`useDataGridSorting`、`useDataGridFilters`、`useDataGridColumnFilter`、`useDataGridSearch`、
`useDataGridTree`、`useDataGridPagination`；属性函数：`getDataGridSortHeaderProps`（`aria-sort`）、
`getDataGridFilterInputProps`、`getDataGridTreeRowProps`（`aria-level`、`aria-expanded` 等）。
预置 `DataGrid` 使用 `features={{ sorting, filtering, tree, pagination }}`。
`rows` 永远不会被修改；正在编辑的行会保持原位直到编辑结束。

### 分组与聚合

`createDataGrid({ modules: [grouping({ initial: ['region'], footer: true })] })`（不可与 `tree` 同用）。
列通过 `aggregate`（`"sum"`、`"avg"`、`"min"`、`"max"`、`"count"`、`"countDistinct"` 或函数）启用聚合。
分组标题行和合计行是合成行：不可编辑，粘贴/剪切会跳过它们，你的回调只会收到数据行。
Hook：`useDataGridGrouping`、`getDataGridGroupRowProps`、`useDataGridAggregate`；预置 `DataGrid` 使用 `features.grouping`。

### 虚拟化

库没有内置 virtualizer。渲染一个 rows/cells window，并对未挂载的 focus target 使用
`virtualization.scrollToCell` 加 `focusTimeoutMs`。Cell registration 使用稳定
`{ rowId, columnId }` identity，因此 cell/editor remount 会恢复 session 和 focus。

## 何时使用这一层

在以下情况使用 Hooks & Functions：

- 网格 markup 完全由应用拥有；
- 正在构建 toolbar、status bar、context menu 或自定义 editor；
- 需要与应用自有 virtual window 或 data source 集成；
- 希望与 Prebuilt 或 Base UI 共享同一个 instance。

结构使用 [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md)，完整默认 UI 使用
[Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/prebuilt-components.md)。
