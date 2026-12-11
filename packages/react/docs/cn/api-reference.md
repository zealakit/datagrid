# API Reference

[English](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/api-reference.md) · **中文**

[介绍](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) · [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md) · [示例](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/examples.md) · **API Reference**

本页是 Zealakit Data Grid（Zealagrid）React adapter 的 API reference。所有 symbol 都从
`@zealakit/datagrid-react` 导出。Package root 是唯一公开 entry point。

## `createDataGrid` 选项

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId,
});
```

| Option               | 说明                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------- |
| `rows`               | 应用拥有的行数据。                                                                      |
| `columns`            | Adapter 列定义，包含 `id` 和 `getValue`（以及可选 component、sizing、clipboard 配置）。 |
| `getRowId`           | 稳定唯一行 identity。                                                                   |
| `validateEdit`       | 校验一次编辑；同步或异步。                                                              |
| `commitEdit`         | 将一次已提交值写入应用数据；同步或异步。                                                |
| `validateCellChange` | 对 paste 做逐单元格校验。                                                               |
| `commitCellChanges`  | cut、paste、clear、undo、redo 的原子 batch writer。                                     |
| `history`            | `{ enabled?: boolean; limit?: number }`。                                               |
| `sizing`             | 尺寸、约束、resize callback 和可选 auto-fit measurement hook。                          |
| `headers`            | Header 可见性、宽度和 label。                                                           |
| `capabilities`       | `{ editable?, selectable?, rangeSelectable?, clipboard? }`。                            |
| `cellActivationMode` | `"single-click"`（默认）或 `"double-click"`。                                           |
| `isCellEditable`     | 单元格级 editability resolver。                                                         |
| `virtualization`     | `{ scrollToCell?, focusTimeoutMs? }`，用于应用自管 virtual window。                     |

## Instance 方法

### 状态与视图

| Member                            | 说明                                          |
| --------------------------------- | --------------------------------------------- |
| `getState()`                      | 当前 active/selected/range/editing snapshot。 |
| `subscribe(listener)`             | 广范围 state subscription。                   |
| `subscribeCell(cell, listener)`   | 单元格级 granular subscription。              |
| `getCapabilities()`               | 已解析 capability flags。                     |
| `getCellActivationMode()`         | 当前 activation mode。                        |
| `isCellEditable(cell)`            | 当前单元格 editability。                      |
| `getView()`                       | 当前 rows、columns、ID 和 version。           |
| `subscribeView(listener)`         | View subscription。                           |
| `updateView({ rows?, columns? })` | 原子更新 row/column view。                    |
| `rows` / `columns`                | 当前 view getter。                            |

### 选择与区域

`selectCell(cell | null)`、`getRange()`、`setRange(anchor, focus)`、`extendRange(cell)`、
`replaceRange(range)`、`collapseRange()`、`clearRange()`、`isCellInRange(cell)`、
`selectRow(rowId)`、`selectRows(anchorRowId, focusRowId)`、`selectColumn(columnId)`、
`selectColumns(anchorColumnId, focusColumnId)`、`selectAll()`、`isRowSelected(rowId)`、
`isColumnSelected(columnId)`、`isAllSelected()`、`subscribeRowSelection(rowId, listener)`、
`subscribeColumnSelection(columnId, listener)`。

Editing session 活动期间 range command 会 throw。Range 使用稳定 cell ID。

### 编辑

`beginEdit(cell, options?)`、`updateDraft(sessionId, value)`、`commitEdit(sessionId)`、
`cancelEdit(sessionId)`。

Editing 结果是 discriminated union。校验在 commit 前运行；异步结果由 session ID 和 draft revision
保护。No-op commit 会关闭 session 但不写入。

### 表头与尺寸

`getHeaderConfig()`、`getRowHeaderLabel(rowId)`、`getColumnHeaderLabel(columnId)`。

Sizing：`getSizingState()`、`getColumnWidth(columnId)`、`getRowHeight(rowId)`、
`getColumnSize(columnId)`、`getRowSize(rowId)`、`setColumnWidth(columnId, width)`、
`setRowHeight(rowId, height)`、`resetColumnWidth(columnId)`、`resetRowHeight(rowId)`、
`startColumnResize`、`updateColumnResize`、`commitColumnResize`、`cancelColumnResize`、
`startRowResize`、`updateRowResize`、`commitRowResize`、`cancelRowResize`、`subscribeSizing`、
`subscribeColumnSize`、`subscribeRowSize`。

### 剪贴板与历史

`copySelection()` 返回同步结果（`copied`、`no-selection` 或 `failed`）。`cutSelection()`、
`pasteText(text)`、`clearSelectedCells()` 在应用 batch callback 完成后 resolve。Clipboard 使用 TSV
文本；应用拥有行修改。

`undo()`、`redo()`、`clearHistory()` 使用现有 operation history。Undo/redo 通过
`commitCellChanges` 应用 inverse batch，只有成功后才移动 stack，并先检查 current value conflict。
不会重新校验。History 只保存受影响单元格的 previous/new value。

### Lifecycle

`dispose()` 清理 focus、subscription、history 和 internal registry。只有 instance 的 owner 应该
dispose。

## Editor contract

自定义 editor 接收 `DataGridEditorProps`：

| Field                    | 说明                                                     |
| ------------------------ | -------------------------------------------------------- |
| `value` / `initialValue` | 当前 draft 和初始值。                                    |
| `session`                | Editing session identity 和 state。                      |
| `row` / `column`         | 当前 application row 和 column definition。              |
| `error`                  | Validation/commit 错误（如有）。                         |
| `a11y`                   | `editorProps` 和 `errorProps`，用于无障碍编辑器 markup。 |
| `setValue`               | 更新 draft。                                             |
| `commit` / `cancel`      | 显式完成。                                               |
| `registerFocusTarget`    | 注册应获得 focus 的 element；支持 portal/popover。       |

Editor 必须显式调用 `commit` 或 `cancel`。不要在 blur、unmount 或 scroll 时 commit。Tab 保留给
网格导航；只对 editor 自己处理的按键 stop propagation。`a11y.editorProps` 提供
invalid/busy/describedby 关系；label 和错误文本由应用负责。

`useDataGridEditorFocusTarget(ref, registerFocusTarget)` 注册 editor/portal element。
`useDataGridEditorKeyboard({ commit, cancel, onKeyDown? })` 返回 IME-safe handler：Tab 交给 grid，
Enter commit，Escape cancel。

## Prebuilt 交互选项

`DataGrid` 支持两个 opt-in 配置：

- `editingBehavior`：`startOnDoubleClick`，以及 `dismiss.outsideClick` / `dismiss.cellClick` 的
  `"none" | "commit" | "cancel"`。`cellClick: "commit"` 仅在 commit 成功后切换 selection。带
  `data-datagrid-editor` 的 element 默认不触发 dismiss；`isExempt` 可扩展自定义 portal。页面级表单
  控件（例如工具栏搜索框）不会被豁免。scroll/unmount 不会 commit。
- `contextMenu`：label、actions、shouldOpen、callback 和必填 `render`。Adapter 负责鼠标/键盘打开
  （Shift+F10 / ContextMenu）、positioning、focus、outside dismissal、capability、built-in actions
  和执行；应用渲染菜单内容，并为每个 item 展开 `getItemProps(action)`。

## Frozen layout helpers

`useDataGridFrozenLayout(grid, options)` 供自定义 markup 使用；Prebuilt `frozenLayout` 复用同一
helper。Options 包含 `frozenRows`、`frozenColumns`（id/索引）、`rowHeaderWidth`、`columnHeaderHeight`。可固定首列、末列或两端。Result
提供 `getCellLayout`、`getHeaderCellLayout`、`getRowHeaderLayout`、`getRowLayout` 以及原有 style
helpers。Layout 返回 `region`、`top`/`left`、`zIndex`、`style`；offset 基于当前 visible view、
column width 和 row height，因此 resize、reorder、隐藏列会自动反映。Helper 只负责 position 和
metadata；应用拥有 scroll container、background、border、shadow 和视觉状态。Prebuilt 会输出
`data-frozen-column`、`data-frozen-row`、`data-frozen-region`、`data-frozen-gutter`。

## 键盘映射

| 按键                                       | 行为                                 |
| ------------------------------------------ | ------------------------------------ |
| Arrow keys                                 | 移动 active cell；到边界时 clamp。   |
| `Tab` / `Shift+Tab`                        | Commit 后向右/左移动；clamp。        |
| `Enter` / `Shift+Enter`                    | 开始编辑，或 commit 后向下/上移动。  |
| `F2`                                       | 开始编辑。                           |
| 可打印字符                                 | 以该字符为 draft 开始编辑。          |
| `Escape`                                   | 取消编辑。                           |
| `Shift` + arrows                           | 扩展 range。                         |
| `Home` / `End`                             | 当前行第一/最后一列。                |
| `Ctrl/Cmd+Home` / `End`                    | 第一个/最后一个可导航单元格。        |
| `PageUp` / `PageDown`                      | 按 page size 移动（默认 10 行）。    |
| `Shift+Home` / `End`                       | 扩展 range 到行边界。                |
| `Shift+PageUp` / `PageDown`                | 按一页扩展 range。                   |
| `Ctrl/Cmd+Shift+Home` / `End`              | 扩展 range 到网格边界。              |
| `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z`、`Ctrl+Y` | 启用 history 时 undo/redo。          |
| `Shift+F10` / `ContextMenu`                | 打开已配置的 Prebuilt context menu。 |

Focused header：arrow 在 header 间移动，`Enter`/`Space` 选择，`Shift+Arrow` resize。按设计 `Tab`
保留在网格内部。

## 公开类型

Package 从 root 导出 46 个 runtime value 和 190 个 type。`dist/index.d.ts` 是权威列表。主要分组：

| 区域            | 代表类型                                                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Instance 与选项 | `DataGridOptions`、`DataGrid`、`DataGridState`、`DataGridView`、`DataGridCapabilities`                                                       |
| 列与单元格      | `DataGridColumn`、`DataGridCellAddress`、`DataGridCellState`、`DataGridCellProps`、`DataGridCellValue`                                       |
| 编辑            | `DataGridEditContext`、`DataGridEditChange`、`DataGridEditingSession`、`DataGridCommitResult`、`DataGridCancelResult`、`DataGridEditorProps` |
| 选择/区域       | `DataGridSelectionState`、`DataGridRange`、`DataGridResolvedRange`、`DataGridRangeSelectionResult`                                           |
| 剪贴板/历史     | `DataGridClipboardCodec`、`DataGridClipboardOperationResult`、`DataGridHistoryState`、`DataGridHistoryResult`                                |
| 尺寸            | `DataGridSizingState`、`DataGridColumnSize`、`DataGridRowSize`、`DataGridResizeSession`                                                      |
| 表头/无障碍     | `DataGridHeaderConfig`、`DataGridHeaderProps`、`DataGridRowProps`、`DataGridColumnHeaderProps`                                               |
| Prebuilt        | `DataGridProps`、`DataGridExternalProps`、`DataGridColumns`、`DataGridFeatures`、`DataGridColumnType`                                        |
| Base Components | `GridProps`、`GridCellProps`、`GridCellRenderState`、`GridEditorProps`                                                                       |

`DataGrid` 既是 Prebuilt component value，也是 adapter 的 instance type。

## Tree shaking

Package 使用 ESM、`sideEffects: false`，React 和 React DOM external，Core bundled。导入 package 不会创建 grid
instance、全局 listener、timer 或 DOM resource。未使用的层级可在支持的生产 bundler 中移除；请用
自己的 bundler 和 production build 验证。

## 无障碍

- 使用真实 DOM focus 和 roving `tabIndex`；不使用 `aria-activedescendant`。
- Active cell 是 tab stop；其他单元格为 `tabIndex=-1`。Grid container 是 fallback 和初始入口。
- 每个轴只有第一个 header 是 page tab stop；arrow 在 header 间移动。
- Tab/Shift+Tab 作为导航键保留在网格内并在边界 clamp。这是有意的 tradeoff；如用户需要，请提供
  显式退出控件。
- 网格输出 role、selection/readonly ARIA、index 和 resize ARIA。Label、count、description 和
  editor error text 由应用负责。
- 只读 cell/grid 输出 `aria-readonly`；不会凭空生成 disabled ARIA。
- `a11y.editorProps` 和 `a11y.errorProps` 提供 invalid/busy/describedby。
- `useDataGridAnnouncements` 通过 `@zealakit/ui-engine` 的页面级 live region 向屏幕阅读器播报表格操作。无需渲染任何元素；
  它返回 `announce` 用于应用自己的消息，label 和 message 仍由应用负责。

## 限制

- 没有内置 sorting、filtering、pagination、data fetching、aggregation 或 formula engine。
- 没有内置 virtualizer；应用管理 virtual window 和 scroll container。
- Clipboard 仅支持 TSV 文本；不支持 HTML/rich/Excel。
- 没有 fill handle、multi-range selection、resize history、collaborative editing 或 persistent
  history。
- Context-menu UI、announcement presentation、frozen-layout CSS 和 toolbar 由应用负责。库只提供
  state 和交互 primitive。
- External Prebuilt `DataGrid` 使用 instance 的 core columns、humanize header 和 instance editor；
  自定义 external cell/header 需要 Base Components 或 managed `DataGrid`。
- 尚未完成 screen reader 和 hydration 的人工测试矩阵。
- Vue 和 Svelte adapter 尚未实现。
- Tree shaking 已用 Vite/Rolldown production consumer 验证；其他 bundler 可能不同。
