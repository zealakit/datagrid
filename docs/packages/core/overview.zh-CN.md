# @zealakit/datagrid

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)

框架无关的无头 Zealakit Data Grid (Zealagrid) 核心引擎。这里没有 DOM、React、Vue 或 Svelte——只有状态、命令和订阅机制。

## Installation

```bash
pnpm add @zealakit/datagrid
```

如果您使用框架适配器（`@zealakit/datagrid-react`、`@zealakit/datagrid-vue`、`@zealakit/datagrid-svelte` 或 `@zealakit/datagrid-vanilla`），请将 `@zealakit/datagrid` 与对应适配器及 `@zealakit/ui-engine` 一起安装。

## What it is

`createGridStore(options)` 为每个实例返回一个 store。适配器调用命令并读取快照；当交互状态发生变化时，store 会通知订阅者。

```ts
const store = createGridStore({
  rows,
  columns,
  getRowId,
  validateEdit,
  commitEdit,
  commitCellChanges,
});
store.selectCell({ rowId: 1, columnId: "name" });
store.getState(); // immutable snapshot
```

## Modules

核心引擎按领域文件夹组织；每个文件夹都有一个 `index.ts` 并作为子路径导出（`@zealakit/datagrid/<domain>`）。`pnpm check:domains` 用于强制执行导入方向约束。

| Folder | Responsibility |
| --- | --- |
| `foundation` | `CellAddress`、相等性判断、监听器保护、`GridError` / `GridRangeError` 错误码 |
| `view` | 列/范围/能力类型、导航顺序、单元格模型、范围几何与边界标志 |
| `store` | 共享内核：状态、通知过程、提交状态事务 |
| `headers` | A/B/C 列标签、表头配置规范化 |
| `sizing` | 基于稳定 ID 的尺寸、调整大小会话、最小/最大保护 |
| `selection` | 活动/选中单元格、范围、整行/整列/全选 |
| `editing` | 编辑会话、验证/提交编排、批量更改类型 |
| `history` | 基于操作的撤销/重做 |
| `clipboard` | 带标签的 TSV 编解码器、复制/剪切/粘贴/清除计划 |
| `keyboard` | 规范化 `KeyboardInput` → `KeyboardResult`、按键绑定、`getKeyboardIntent`（无 DOM） |
| `modules` | 功能模块契约、受限模块内核、行模型视图阶段管道 |
| `row-model` | 排序、过滤、搜索、分组、聚合、树形和分页模块 |
| `columns` | 列可见性、排序、固定、多级表头组和弹性宽度 |
| `rows` | 复选框行选择、详情面板、固定行和行 CRUD 计划器 |
| `fill` | 分组写入（`transaction`、`fill`、`replace`）、序列填充、单元格级错误 |
| `data-source` | 服务端块缓存、LRU 淘汰、占位符 ID 和乐观写入覆盖层 |
| `serialization` | RFC 4180 CSV 导出/导入和不受信任的布局状态清理 |
| `grid` | 组合根（`createGridStore`）、`updateView`、运行时能力变更 |

## Invariants

1. **标识是逻辑性的。** `{ rowId, columnId }` 来自您的 `getRowId` 和列 ID。构造时会拒绝重复的 ID。数组位置永远不是标识。
2. **每项最多一个。** 每个实例最多只有一个活动单元格、一个选中单元格、一个原始范围和一个编辑会话。
3. **编辑期间选择被冻结。** 在编辑过程中更改选择或范围将抛出错误。
4. **草稿绝不触及 `rows`。** 会话持有 `initialValue` / `draftValue`；只有 `commitEdit`（或批量回调）才能写入应用数据。
5. **先验证，再提交。** 验证在可选的提交回调之前执行；验证失败会使会话保持打开状态并保留草稿。
6. **异步结果受保护。** 如果会话 ID、草稿修订版或实例发生变化，迟到的验证/提交结果将被丢弃。
7. **无操作保持静默。** 设置相同的值不会通知订阅者或递增 `version`（成功的剪贴板批量操作除外，它会递增该版本号）。
8. **按单元格通知。** 仅当单元格的成员资格、编辑状态或数据版本发生变化时，单元格订阅者才会触发。
9. **核心不含 DOM。** 没有事件、焦点、传送门（portals）、IME 或剪贴板访问。适配器负责转换。
10. **单一写入者。** 行只能通过应用回调进行更改——包括剪切/粘贴/撤销。
11. **视图更新是原子性的。** `updateView` 在修改状态前会验证整个行/列模型；重复的 ID 或无效的约束会使先前的视图保持不变。
12. **监听器彼此隔离。** 抛出异常的监听器绝不会阻塞其他监听器，且延迟的选择命令总是在同一轮次中排空。如果没有 `onListenerError`，第一个错误（或 `AggregateError`）会在该轮次后重新抛出；如果提供了该回调，错误会报告给它且不会重新抛出。核心绝不记录日志。
13. **两个版本号。** 任何快照更改都会改变 `version`；`dataVersion` 仅在数据或视图更改时改变，仅更改选择时绝不会改变。
14. **能力控制变更。** 每项能力默认启用。在任何变更路径之前，store 都会检查网格级只读和单元格级可编辑性。

## Capabilities

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  capabilities: {
    editable: true, // default
    selectable: true, // default
    rangeSelectable: true, // default
    clipboard: { copy: true, cut: true, paste: true }, // defaults
  },
  isCellEditable: ({ row, rowId, columnId }) => row.locked !== true,
});
```

解析后的能力可通过 `getCapabilities()` 获取；可编辑性通过 `isCellEditable(cell)` 查询。优先级如下：

1. 无论 `isCellEditable` 返回什么，`editable: false` 都会阻止编辑。
2. 每次检查都会针对当前的行/列对象评估 `isCellEditable`；它绝不会被缓存，抛出异常的解析器将被视为不可编辑。
3. `selectable` 控制选择命令；`rangeSelectable` 额外控制范围/表头选择。当仅 `rangeSelectable` 为 `false` 时，单单元格选择仍然有效。
4. 剪贴板标志彼此独立。复制不需要可编辑性；剪切/粘贴/清除要求每个受影响的单元格都可编辑，并以原子方式应用。

被阻止的变更会返回明确的结果（带有受影响单元格的 `not-editable`、`disabled`）。剪切/粘贴/清除在调用批量回调之前会检查所有目标单元格，因此混合权限绝不会部分写入。当网格为只读或目标单元格不可编辑时，撤销/重做会被阻止；历史记录栈保持不变。能力可以在运行时更改，无需重新创建实例：

```ts
store.setCapabilities({ editable: false }); // { status: "updated" | "unchanged" }
store.setCellEditabilityResolver(({ row }) => !row.locked); // or null to remove
```

禁用 `editable` 会取消活动编辑；禁用 `rangeSelectable` 会折叠范围。只有可编辑性发生翻转的被观察单元格才会收到通知，状态订阅者会收到一个新的 `version`。在通知过程运行期间调用这两者都会抛出异常。单元格级权限也会跟随 `updateView`，如果正在编辑的单元格失去可编辑性，编辑会话将被取消。

## Cell range state

`getCellRangeInfo(cell)` 返回 `{ inRange, isAnchor, edges }`；`edges` 标记位于范围周界上的单元格边（在范围外时为 `null`）。当成员资格、锚点或边缘中的任意一项发生翻转时，单元格订阅者都会收到通知，因此扩展范围仅触及新成员和旧周界，绝不触及内部单元格。

## Keyboard

默认快捷键（已规范化，无 DOM）：方向键、Shift+方向键（扩展）、Ctrl/Cmd+方向键（跳转到网格边缘；Shift 扩展）、Home/End 和 Ctrl/Cmd+Home/End（行/网格起始和结束；Shift 扩展）、PageUp/PageDown（Shift 扩展）、Delete/Backspace（`clear-requested`；适配器运行 `clearSelectedCells`）、Shift+Space（选择行）、Ctrl/Cmd+Space（选择列）、Ctrl/Cmd+A（全选）。单独按 Space 仍会启动输入即编辑（type-to-edit）。Tab、Enter、Escape、F2 和输入即编辑是固定的。

`KeyboardOptions.bindings` 按意图覆盖快捷键（`DEFAULT_KEYBOARD_BINDINGS` 列出了名称）。列出的意图会精确绑定到给定的快捷键；`null` 表示禁用。基于数据的“跳转到下一个非空单元格”尚未实现；边缘移动会到达网格边界。

## Feature modules

`GridOptions.modules` 在创建时组合功能模块。模块会获得一个受限内核（读取快照、`notifyCells`、`touchDataCells` 以及在写锁下的 `commitCellChanges`；没有原始可变映射），并返回 `{ api, getState?, subscribe?, deriveView?, onViewChange?, onDispose? }`。使用 `store.getModule(name)` 查找模块。名称必须唯一（`DG0010`）。

行模型阶段（`deriveView`）具有类型：`filter | sort | group | paginate`。无论列出顺序如何，它们都按该规范顺序运行（`store.deriveRowOrder(rowIds)`）；同一类型的两个阶段会被拒绝（`DG0011`）。导航顺序会自动遵循派生出的显示视图。

## Row model: sorting, filtering, search, tree, pagination

行模型功能均为模块（`GridOptions.modules`）。管道拥有**源**行，并按固定顺序通过各个阶段派生出**显示**行：filter → sort → group (tree) → paginate。选择、范围、剪贴板、历史记录和虚拟化仅能看到显示行，因此不存在第二套选择模型；显示顺序通过与 `updateView` 相同的视图更新应用，从而钳制选择并折叠无效范围。

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  modules: [createSortingModule(), createFilteringModule(), createPaginationModule()],
});
```

- **Sorting**（`createSortingModule`）：多列 `SortingModel`，稳定排序，每次运行每行只计算一次键，比较器包括 `compareText`（`Intl.Collator`，numeric）、`compareNumber`、`compareDate`、`compareBy` 以及混合类型的 `autoCompare`。列选项位于 `GridColumn.sort`（`sortable`、`comparator`、`value`、`undefined`、`descFirst`）。`toggleSort` 在 asc → desc → none 之间循环。`manual: true` 仅存储模型。
- **Filtering**（`createFilteringModule`）：跨列 AND 组合加上快速过滤；内置 `includesText`（不区分大小写/变音符号）、`equals`、`notEquals`、`inSet`、`between`、`isEmpty`、`isNotEmpty`、`startsWith`、`regex`（限制长度，无效模式不匹配任何内容）和 `FilterExpression` 树（`filter.fn: "expression"`）。`getColumnFacets` 返回通过所有其他过滤器的行上的 Excel 风格值和计数。列选项：`GridColumn.filter`。
- **Search**（`createSearchModule`）：查找并高亮，而非过滤。匹配项是按导航顺序排列的单元格地址（上限为 `maxMatches`）；`next`/`previous` 移动活动单元格。
- **Tree**（`createTreeModule({ getParentId })`）：树形行是普通的数据行。同级行保持排序顺序；`filterMode` 为 `keep-ancestors`（默认）或 `leaf-only`。`flattenSubRows` 将嵌套数据转换为扁平列表。`getRowInfo(rowId)` 返回用于 ARIA 的深度、`canExpand`、`expanded`、`setSize` 和 `posInSet`。
- **Pagination**（`createPaginationModule`）：对扁平化后的顺序进行切片；`manual: true` + `rowCount` 用于服务端分页。端点离开当前页的范围会折叠到活动单元格。使用键盘跨越页面边界时会被钳制（不会自动翻页）。
- **Grouping**（`createGroupingModule`）：按一列或多列分组，支持聚合（`GridColumn.aggregate`：`sum`、`avg`、`min`、`max`、`count`、`countDistinct` 或函数）和可选页脚。分组表头和页脚是带有驻留（interned）`GroupRowId`（`{ kind, path }`，相等路径返回相同对象）的**合成行**。核心绝不将它们传递给应用回调，它们绝不可编辑，粘贴和剪切会跳过它们（`not-editable`），复制会写入其显示文本：分组列中的分组键，其他位置则是惰性计算并缓存的聚合值。`getRowKind`、`getRowInfo`（深度、ARIA 计数）、`getGroupChildren` 和 `getAggregate` 用于描述它们。编辑数据单元格仅使其祖先分组的聚合作废，并精确通知这些单元格；替换源行会在应用视图后刷新它们。该模块包装 Core 看到的列，以便合成行可以提供值（`store.getCellValue(cell)` 读取显示值）。它不能与树形模块组合（两者都是 `group` 阶段）。使用分组时，视图中的 `rowId` 可能是 `GroupRowId`。

规则：排序/过滤/展开命令在编辑期间绝不抛出错误；被编辑的行会**固定在原位**直到编辑结束（`rowModel.deferReorderWhileEditing`，默认 `true`），然后再移动。`rowModel.selectionOnHide` 为 `"clamp"`（默认）或 `"clear"`。数据更改仅重新运行读取了已更改列的阶段（编辑未排序的列绝不会重新排序）。隐藏的行被排除在复制/粘贴之外，并且在重新可见之前无法撤销。`getRowSourceIndex(rowId)` 和 `getSourceRowCount()` 公开源位置。未实现：`crossPageNavigation: "turn-page"`、按聚合值对分组排序，以及固定页脚（页脚是最后一页的最后一行）。

## Column layout

`createColumnsModule`（`@zealakit/datagrid/columns`）拥有列视图 `{ order, hidden, pinned: { left, right } }` 和可选的表头 `groups`。它是管道中的列阶段：宿主保留源列并仅将显示列应用到 Core（左侧固定、中间、右侧固定），因此导航、剪贴板和选择只看到一个列模型。命令（`setColumnHidden`、`toggleColumn`、`showAllColumns`、`moveColumn`、`setColumnOrder`、`pinColumn`）返回状态（`unchanged`、`unknown-column`、`not-hideable`、`not-reorderable`、`last-visible`）；移动被限制在列的固定组内。列接受 `hideable`、`reorderable` 和 `flex`；`setContainerWidth` 将剩余宽度分配给 `flex` 列，直到用户宽度将其固定。移动操作仅重新派生一次视图（`subscribeView`），且不通知任何单元格订阅者。

## Row features

`createRowsModule`（`@zealakit/datagrid/rows`，在 React 中安装为 `rows()`）增加了：

- **行选择**（复选记录，独立于单元格范围）：`{ mode: "include" | "exclude", ids }`。全选使用排除模式（O(1)，“除……之外的所有”）；`toggleRow`、`selectRows`、`selectRowRange`（按显示顺序）、`selectAllRows({ scope })`、`getRowSelectionSummary` 以及每行的 `subscribeRowChecked`。支持 `isRowSelectable` 和 `mode: "single"`；清除行选择绝不会触及单元格范围。
- **详情行**：展开状态、`getDetailPanelId`（用于 `aria-controls`）和 `setRowDetailHeight`。详情面板不是导航行。
- **固定行**：管道中最后的 `pin` 阶段，将顶部/底部行放置在导航顺序的两端。
- **行操作**：`insertRows`、`deleteRows`、`duplicateRows`、`moveRows` 是调用 `commitRowChanges(ops)` 的计划器；Core 绝不直接修改行。每次成功的操作都是模块自身带冲突检查的撤销栈中的一个条目（`undoRows`/`redoRows`；仅在成功后移动栈）。在排序激活时阻止重新排序（`reorder-blocked-by-sort`），除非设置了 `allowReorderWhileSorted`。

## Spreadsheet editing: grouped writes, fill, tiling, replace, HTML clipboard

- **分组写入**（`fill` 领域）：事务、填充和替换共享同一路径（写锁、类似粘贴的验证、可编辑性重新检查、一次 `commitCellChanges`、一次历史记录操作、数据通知）。`transaction(fn, { label })` 将 `tx.set(cell, value)` 排入队列；历史操作类型为 `"transaction"`、`"fill"`、`"replace"`（带有可选 `label`）。验证期间的数据更改会使写入失败。失败写入的最后一次验证错误按单元格保留（`getCellError`，由该单元格的下一次写入清除）。
- **填充**：`planFill(source, target, { mode })` → `applyFill(plan)`（计划与粘贴一样携带版本/ID）。目标是整个结果范围，且必须沿一侧的单个轴扩展源范围。`"series"` 会延续线性数字、等步长日期（天/月）和带尾随数字的文本，并支持 `column.fillSeries` 作为自定义钩子；否则执行复制。`fillSelection("down" | "right")` 对应 Ctrl+D / Ctrl+R（`fill-down` / `fill-right` 为可选启用的按键绑定）。
- **平铺粘贴**：`planPaste(data, undefined, { fill: "tile" })` 将数据块重复填充到为其整数倍的选中范围内。
- **替换**：`search.replaceCurrent/replaceAll(text)` 通过一次分组写入完成；不可编辑的匹配项会在 `skipped` 中报告，带类型的列通过 `clipboardCodec.parse` 转换。无默认快捷键。
- **编辑人体工程学**：`enterDirection`（`"down"`、`"right"`、`"none"`），以及 `commitEditToRange(sessionId)`（编辑器中的 Ctrl/Cmd+Enter）将草稿写入编辑开始时的范围。
- **HTML 剪贴板**：`parseClipboardHtml` / `serializeClipboardHtml` 在没有 DOM 的情况下读写 `<table>` 子集（分词器；仅纯文本；跳过 script/style；合并单元格跨度扩展为空单元格；Excel `x:num`/`x:bool` 和 Sheets `data-sheets-value` 提示转换为带类型的值；与 TSV 相同的大小限制）。

## Dynamic data view

`updateView({ rows?, columns? })` 在不重新创建 store 的情况下替换行和/或列模型。省略的维度将保留。

- **原子性。** 重复的 ID 和无效的尺寸约束会在任何状态更改之前抛出异常。
- **标识优先。** 重新排序会保留 `{ rowId, columnId }`；新 ID 变为可导航，移除的 ID 停止可导航。
- **`unchanged`** 表示没有以不同引用提供任何维度数组。具有相同元素的新数组仍是一次更新，但仅当单元格的有效 `getValue` 结果发生更改（`Object.is`）时才会通知单元格。
- **选择。** 有效的活动/选中单元格会被保留。被移除的单元格会被钳制到其先前位置最近的幸存行/列；结果报告 `clamped`。如果没有剩余的有效单元格，选择会报告为 `cleared`。仅当两个端点都存在时才会保留范围；否则范围会折叠（原始范围变为 `null`），并使用新顺序重新计算边界。
- **编辑。** 在行/列替换和重新排序期间，有效的编辑单元格会保留其会话和草稿。移除正在编辑的单元格会取消会话。如果异步验证/提交正在进行且其行或列对象被替换，则会取消会话，以防止应用陈旧的结果。核心在视图更新期间绝不会自动提交。
- **历史记录。** 历史记录不会被重写或丢弃。针对已移除单元格的操作会返回 `invalid-cell`；重新引入相同的 ID 会使该操作再次符合条件，但仍受正常当前值冲突检查的约束。
- **尺寸。** 显式宽度/高度按 ID 保留，按新约束钳制，并为已移除的 ID 清除。新 ID 使用配置的默认值。表头标签和范围边界根据新顺序重新计算。
- **通知。** 更改的单元格获得一个新的数据版本；未更改的单元格不会通知。当标签/索引更改时，表头订阅会触发。在重新排序、插入和移除过程中会重新计算范围成员资格。

排序、过滤和分页仍由应用程序所有：计算所需的行数组并调用 `updateView`。

## Editing lifecycle

```
editing ──validateEdit──▶ validating ──ok──▶ committing ──ok──▶ (closed, change returned)
   ▲                          │                   │
   └──────── error ◀──────────┘                   └──▶ commit-failed (draft kept, retryable)
```

提交结果是可区分的：`committed`、`unchanged`、`validation-failed`、`commit-failed`、`invalid-session`、`superseded`、`commit-in-progress`。没有事件总线——成功的结果携带 `EditChange`。

`Tab`/`Enter` 在核心中解析：先提交，仅当结果为 `committed` 或 `unchanged` 时才导航。导航会在边缘处钳制。可打印按键通过 `beginEdit` 选项播种草稿（仅一次）。

Home/End 在当前行内移动；Ctrl/Cmd+Home/End 移动到网格边界；PageUp/PageDown 按 `pageRowCount`（默认 10）移动并钳制。Shift 变体扩展范围。`Ctrl` 和 `Meta` 等效；其他修饰键由浏览器控制。页面大小由适配器通过 `handleKeyboardInput(store, input, { pageRowCount })` 提供，因此核心无需了解视口/DOM。

## Clipboard and history

- 剪贴板数据为 `{ kind: "value" | "empty" }` 单元格；TSV 是唯一的外部格式。
- 列可以提供 `clipboardCodec.serialize` / `clipboardCodec.parse`。对于剪切/复制文本，序列化文本与原始值一起携带；对于外部文本，解析在验证/提交之前运行。空单元格是清除操作，绝不会被解析。编解码器异常会明确导致复制/剪切/粘贴失败；粘贴仍保持原子性。
- 复制/剪切/粘贴计划携带一个 id + `dataVersion`，因此因数据更改而过时的计划以及重复或正在进行的计划将被拒绝，而不是应用两次。仅更改选择不会使计划失效。计划仅在成功提交后才标记为已应用，因此失败的批次可以重试；这假设 `commitCellChanges` 在抛出异常时不写入任何内容（应用负责原子性）。
- `planPaste(data, target?, { overflow })` 会拒绝放不下的数据（`"reject"`，默认）或粘贴能放下的部分并在 `plan.clipped` 中报告其余部分（`"clip"`）。`parseClipboardText(text, { mode: "lenient" })` 读取来自 Excel/Sheets 等的外部文本（游离引号按字面处理）；默认的 `"strict"` 模式与 `serializeClipboardData` 往返一致。重复缓存是有界的；保留的 ID 涵盖受支持的应用生命周期。
- 剪切首先捕获负载，然后用**一个** `commitCellChanges` 批次清除源单元格。
- `clearSelectedCells()` 使用与剪切相同的批量写锁和历史记录通道，但没有剪贴板负载或验证。它记录一个 `clear` 操作。
- 历史记录存储受影响单元格的先前值/新值（绝不存储网格快照）。一次成功的操作 = 一个条目；失败、无操作和取消不会被记录。撤销/重做重用 `commitCellChanges`，仅在成功后移动栈，并拒绝覆盖在网格外部更改的值。它们不会重新验证。
- `history.recordCommittedValues` 在应用程序尚未将提交的目标值反映到 store 中时记录该值（例如不可变的 React 状态更新）。它默认为 `false`；Simple React API 默认启用它。

## Security notes

- `formulaGuard`（默认 `off`，可选 `prefix-quote`、`strip`）会重写以 `=`、`+`、`-`、`@`、制表符或 CR 开头的复制/剪切**文本**（防止电子表格公式注入）。数字绝不会被保护，且带类型的值保留在负载中，因此内部复制→粘贴可完整往返。按列覆盖：`clipboardCodec.formulaGuard`；按次调用：`copySelection({ formulaGuard })`。
- `copySelection`、`createCutPlan` 和 `planPaste` 在执行工作之前，如果单元格数量超过 `maxCells`（默认 100 000），都会以 `too-large` 拒绝。拒绝 100 万个单元格的复制/剪切/粘贴耗时远低于 50 ms。
- 验证器和提交处理程序接收第二个参数 `{ signal }`（编辑验证器接收 `context.signal`）。信号在销毁时中止；当草稿被取代或会话结束时，编辑信号也会中止；当数据更改时，粘贴验证也会中止（随后粘贴返回 `stale`）。
- 错误消息绝不嵌入行/列 ID（请参阅错误代码表）。

## Complexity notes

- 范围更改仅通知标志发生变化的被观察单元格。当旧矩形和新矩形的对称差加上它们的周界小于被观察单元格的数量时，差异算法会遍历该区域；否则使用整数边界扫描被观察单元格：O(min(observed, changed region))。
- 当长度、ID 和顺序未更改时，`updateView({ rows })` 和 `patchRows` 采用 O(replaced rows) 路径（对象标识未更改的行不会通过 `getRowId` 重新读取）。其他任何情况都会重建映射。因此，每个行对象的 `getRowId` 必须是稳定的。
- `copySelection({ maxCells })` 默认拒绝超过 100 000 个单元格的选择（`too-large`）。
- 粘贴验证通过一个小池（`pasteValidationConcurrency`，默认 16）运行单单元格验证器，或运行一次 `validateCellChanges` 批量调用，如果数据更改则以 `stale` 停止。
- TSV 解析器对普通文本段直接切片，而不是逐字符追加。

## Errors and result vocabulary

状态/用法违规会抛出带有稳定 `code` 和 `details` 的 `GridError`（或针对无效数字的 `GridRangeError`，即 `RangeError`）。消息绝不嵌入行/列 ID；值位于 `details` 中。

| Code | Meaning |
| --- | --- |
| `DG0001` | 重复的行 ID（`details.index`, `details.rowId`） |
| `DG0002` | 重复的列 ID |
| `DG0003` | Store 已销毁 |
| `DG0004` | 在通知过程期间发出了命令 |
| `DG0005` | 在编辑会话处于活动状态时更改选择 |
| `DG0006` | 单元格地址不存在 |
| `DG0007` | 未知的行/列/表头 ID |
| `DG0008` | 无效的尺寸或尺寸约束 |
| `DG0009` | 无效的表头配置 |
| `DG0010` | 重复的模块名称 |
| `DG0011` | 两个相同类型的视图阶段 |
| `DG0012` | 无效的行补丁顺序 |

命令结果使用统一的状态词汇：`disabled`（某项能力已关闭）、`not-configured`（缺少处理程序）、`invalid-*`（未知的 ID/会话/计划）、`in-progress`（持有写锁）、`stale`（数据已更改）和 `unchanged`（无操作）。

## What core does not do

DOM、焦点、键盘事件、IME、剪贴板访问、渲染、虚拟化/测量、排序/过滤/分页算法、数据持久化。能力_策略_位于应用程序中；核心拥有状态变更的能力_执行_。`updateView` 接受应用程序计算的视图，但绝不计算视图。

## Design decisions

提炼自原始 ADR；“open”表示该决策尚未最终确定。

| # | Decision | Status |
| --- | --- | --- |
| 0001 | 稳定的单元格标识 `{ rowId, columnId }`，绝不使用索引 | Final |
| 0002 | 具有不可变快照的每实例事务性 store | Final |
| 0003 | 编辑会话拥有草稿状态；显式提交/取消 | Final |
| 0004 | Core 拥有逻辑，适配器拥有 DOM/焦点/渲染 | Final |
| 0005 | Core 和 DOM 是公共包；适配器将其声明为 peer dependencies | Final |
| 0006 | 编辑器层：当前为单元格插槽，日后为浮动层 | **Open** |
| 0007 | TanStack Table 适配器 | **Deferred** |
| 0008 | 在 core 中实现规范化键盘输入和命令解析 | Final |
| 0009 | React 适配器边界：单一外部 store，无 provider | Final |
| 0010 | 虚拟化由应用拥有；适配器仅请求滚动 + 焦点 | Final |
| 0011 | 真实焦点 + 流动 tabindex（roving tab index），不使用 `aria-activedescendant` | Final |
| 0012 | 范围作为 `{ anchor, focus }` 存在于选择快照中 | Final |
| 0013 | 剪贴板计划在 core 中，浏览器事件在适配器中，批量写入由应用执行 | Final |
| 0014 | 基于操作的历史记录，带冲突检查，仅保存在内存中 | Final |
| 0015 | 按单元格数据版本，而非全量记忆化（memoization） | Final |
| 0016 | 原子性动态数据视图；保留标识，适配器拥有排序/过滤 | Final |
| 0017 | 能力门控的变更；按当前视图解析单元格级可编辑性 | Final |
| 0018 | 列剪贴板编解码器；TSV 仍是唯一的外部格式 | Final |

同样处于开放状态：`Tab` 仍是网格导航键（已记录的权衡）；可编辑性/只读能力（`aria-readonly`）已实现，而单独的禁用状态 ARIA 模型被推迟。

## Testing and benchmarks

```bash
pnpm test        # core unit tests run in Node, without a DOM
pnpm bench:core  # 10k-row store/selection/range/clipboard scenarios
pnpm typecheck
```

对通知路径的更改需要提供前后对比的基准测试，以及证明无关单元格不会重新渲染的测试。
