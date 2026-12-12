# Technical Specification — Zealakit Data Grid (Zealagrid)

## 1. Layered Architecture & Dependency Rules

### 1.1 Package Topology

Zealakit Data Grid 强制执行严格的单向依赖流（`core → dom → adapters`）：

```text
@zealakit/datagrid (private, DOM-free, framework-agnostic)
          │
          ▼
@zealakit/datagrid-dom (private, framework-free DOM runtime, focus, TanStack interop, conformance)
          │
          ├──▶ @zealakit/datagrid-react (public v1.0.0-beta.1; peer: react, react-dom, @zealakit/ui-engine)
          ├──▶ @zealakit/datagrid-vue (Vue 3 adapter; conformance-tested)
          ├──▶ @zealakit/datagrid-svelte (Svelte 5 adapter; conformance-tested)
          └──▶ @zealakit/datagrid-vanilla (Vanilla DOM adapter; conformance-tested)
```

| 包名 | 路径 | 可见性 | 职责与构建 |
| --- | --- | --- | --- |
| `@zealakit/datagrid` | [`packages/core`](../../../packages/core/package.json) | `private: true` | 跨 18 个子路径导出域目录的纯 TypeScript 引擎（`tsc -p tsconfig.build.json`，`"sideEffects": false`）。 |
| `@zealakit/datagrid-dom` | [`packages/dom`](../../../packages/dom/package.json) | `private: true` | 无框架 DOM 运行时（`clipboard`、`diagnostics`、`fill`、`grid`、`interaction`、`keyboard`、`selection`、`server`、`shared`、`sizing`、`state`、`tanstack`、`types`）+ 共享适配器一致性测试套件（`packages/dom/tests/conformance`）。 |
| `@zealakit/datagrid-react` | [`packages/react`](../../../packages/react/package.json) | 公开（`1.0.0-beta.1`） | 主 React 适配器。`core` 和 `dom` 为 `devDependencies`，在打包时内联打包进 `dist/vendor/{core,dom}`。 |
| `@zealakit/datagrid-vue` / `-svelte` / `-vanilla` | `packages/{vue,svelte,vanilla}` | 见第 6 节 | 共享 `dom` 并通过 `packages/dom/tests/conformance` 的同级适配器。 |

### 1.2 Domain DAG (`scripts/check-domains.ts`)

`pnpm check:domains` 解析 `packages/core/src` 和 `packages/react/src` 中的静态与动态 `import`/`export` 边，一旦发现任何不允许的跨目录依赖即以非零状态码退出：

- **Core (`packages/core/src/*`)**：
  - `foundation` → `[]`
  - `view` → `["foundation"]`
  - `store`、`headers` → `["foundation", "view"]`
  - `sizing`、`selection` → `["foundation", "view", "store"]`
  - `editing`、`modules` → `["foundation", "view", "store", "selection"]`（注：`modules` 省略 `selection`，使用 `["foundation", "view", "store", "editing"]`）
  - `history` → `["foundation", "view", "store", "editing"]`
  - `clipboard` → `["foundation", "view", "store", "selection", "editing"]`
  - `keyboard` → `["foundation", "view", "selection", "editing"]`
  - `fill` → `["foundation", "view", "store", "editing", "clipboard"]`
  - `serialization` → `["foundation", "clipboard"]`
  - `row-model`、`columns`、`rows` → `["foundation", "view", "modules"]`
  - `data-source` → `["foundation", "row-model"]`
  - `grid` → `["foundation", "view", "store", "headers", "sizing", "selection", "editing", "history", "clipboard", "keyboard", "modules", "fill"]`
- **React (`packages/react/src/*`)**：
  - `types` → `[]`
  - `shared` → `["types"]`
  - `state` → `["types", "shared"]`
  - 域目录（`a11y`、`headers`、`sizing`、`selection`、`editing`、`history`、`announcements`）→ `["types", "shared", "state"]`
  - 复合目录（`keyboard`、`clipboard`、`frozen-layout`、`server`、`layout`、`data-export`）→ `lowerLayers` + `domainFolders`；`context-menu` 额外允许 `"clipboard"`、`"history"`。
  - `grid` → 以上所有目录；`components/base` → 以上所有目录 + `"grid"`；`components/prebuilt` → 以上所有目录 + `"grid"` + `"components/base"`。
  - 实现模块必须直接导入目标模块，**绝不**导入根桶文件（`packages/react/src/index.ts`）。

### 1.3 Package Isolation (`scripts/check-isolation.mjs`)

强制执行 **Rule X36**：在遵循符号链接的同时扫描所有仓库文件（排除 `node_modules`、`dist`、`build`、`coverage`、`artifacts`、`.next`、`.svelte-kit`、`README*`、`CHANGELOG*`、锁文件以及 `plans/docs/_plans` markdown）。若出现任何针对 `overlay`、`disclosure`、`omniselect`、`chrono`、`notice`、`pattern-input`、`treeview` 或 `quill` 的 `@zealakit/<other-component>` 或相对同级路径（`../<other-component>`）即失败。仅共享 `@zealakit/ui-engine`。

### 1.4 `@zealakit/ui-engine` Integration Points

`@zealakit/ui-engine`（`^1.0.0-beta.1`）严格用于页面级协调，绝不用于视觉样式：

| 原语 | React 调用点 | 同级适配器调用点 | 行为与契约 |
| --- | --- | --- | --- |
| `announce` | [`packages/react/src/announcements/announcements.ts`](../../../packages/react/src/announcements/announcements.ts)、[`packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx) | `vue/src/composables-extra.ts`、`svelte/src/readers-extra.ts`、`vanilla/src/attach.ts` | 将格式化的网格/分页消息（`active-cell`、`range`、`edit-start`、`edit-end`、`edit-validation-failed`、`clipboard`、`clear`、`history`）推送到引擎的页面级实时区域。`useDataGridAnnouncements` 仅返回 `{ announce }`（不渲染区域元素）。 |
| `createLayer` | [`packages/react/src/components/base/data-grid-editor.tsx`](../../../packages/react/src/components/base/data-grid-editor.tsx)、[`packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx) | `vue/src/components.ts`、`svelte/src/components/DataGridEditor.svelte`、`vanilla/src/attach.ts` | 在引擎的层栈中注册活动的 `DataGridEditor` 和 `PrebuiltContextMenu`，使 `Escape` 在取消编辑或关闭外层对话框前先关闭顶层浮层（例如下拉框）。自定义编辑器通过调用 `preventDefault()` 保留 `Escape`。 |

---

## 2. Public API Contract (`packages/react/src/index.ts` & Types)

- **单一入口点**：`package.json` 定义 `exports["."] = { types: "./dist/index.d.ts", import: "./dist/index.js", default: "./dist/index.js" }`（`scripts/validate-package.ts` 拒绝任何子路径导出或 `export * from` 通配符）。
- **三个渐进层次**：
  1. **Hooks 与函数**：`createDataGrid`、状态/订阅 hooks（`useDataGridState`、`useDataGridView`、`useDataGridSelection`、`useDataGridRange`、`useDataGridRangeSelection`、`useDataGridEditing`、`useDataGridCell`、`useDataGridRowIds`、`useDataGridColumnIds`、`useDataGridModule`）、交互 hooks（`useDataGridKeyboard`、`useDataGridClipboard`、`useDataGridHistory`、`useDataGridEditInteraction`、`useDataGridEditorFocusTarget`、`useDataGridEditorKeyboard`、`useDataGridContextMenu`、`useDataGridAnnouncements`）、尺寸/布局/虚拟化（`useDataGridSizing`、`useDataGridColumnResize`、`useDataGridRowResize`、`useDataGridFrozenLayout`、`useDataGridVirtualizer`、`useDataGridAutoScroll`、`DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`）、行/列模块（`sorting`、`filtering`、`search`、`grouping`、`tree`、`pagination`、`columnLayout`、`rows`，以及 hooks、属性辅助函数、谓词、`flattenSubRows`）、填充（`getDataGridFillHandleProps`、`useDataGridFillPreview`、`useDataGridCellError`）、服务端（`useDataGridLoading`、`useDataGridPendingWrites`）、持久化/导出（`getDataGridLayoutState`、`setDataGridLayoutState`、`useDataGridLayoutState`、`exportDataGridCsv`、`exportDataGridCsvChunks`、`importDataGridCsv`、`getDataGridExportMatrix`、`getDataGridPrintModel`、`printDataGrid`、`printModelToHtml`、`useDataGridExport`、`downloadText`）、`fromTanStackTable`、结果守卫（`isDataGridSuccess`、`isDataGridError`、`isDataGridNoop`）以及 Prebuilt 消息包（`dataGridMessagesEn`、`dataGridMessagesVi`、`dataGridMessagesZhCN`）。
  2. **基础组件**：`Grid`、`GridHeader`、`GridHeaderRow`、`GridColumnHeader`、`GridSelectableColumnHeader`、`GridCornerHeader`、`GridBody`、`GridRow`、`GridRowHeader`、`GridCell`、`GridColumnResizeHandle`、`GridRowResizeHandle`、`GridEditor`、`DataGridEditor`。
  3. **预置组件**：`DataGrid`（同时导出组件值与 `DataGrid<TRow, TRowId, TColumnId>` 实例类型）。

### 2.1 Prebuilt `<DataGrid>` Modes & Customization

`DataGrid`（[`data-grid.tsx`](../../../packages/react/src/components/prebuilt/data-grid.tsx)、[`props-types.ts`](../../../packages/react/src/components/prebuilt/props-types.ts)）接受两种互斥的 props 形式：
- **托管模式（`DataGridProps`）**：必需 `rows`、`columns`、`getRowId`。接受 `features`、顶层便捷别名（`editable`、`clipboard`、`history`）、`onCellChange`、`onCellsChange`、`defaultActiveCell`、`editingBehavior`、`contextMenu`、`frozenLayout`、`rowProps`、`getRowHeader`、`onGridReady`、`emptyState`、`messages`。
- **外部实例模式（`DataGridExternalProps`）**：接受 `instance`（`DataGrid<TRow, TRowId, string>`）及仅用于展示的 `DataGridExternalFeatures`（`columnResizing`、`rowResizing`、`rowHeaders`、`filtering`、`grouping`、`columns`、`rowSelection`、`rowDetail`、`pinnedRows`、`rowOperations`、`fillHandle`、`virtualization`、`export`）。将 `instance` 与任何托管属性（`rows`、`columns`、`getRowId`、`onCellChange`、`onCellsChange`、`defaultActiveCell`、`editable`、`clipboard`、`history`）混用会在渲染时同步抛出异常。

**可定制面**：
- **列定义（[`column-types.ts`](../../../packages/react/src/components/prebuilt/columns/column-types.ts) 中的 `DataGridColumnDef`）**：`type`（`"text" | "number" | "select" | "date" | "boolean" | "custom"`）、`accessorKey` 或 `getValue`、`formatValue`、自定义单元格渲染器、`editable`（布尔值或谓词）、`validate`、`clipboardCodec`、`sort`、`filter`、`aggregate`、`fillSeries`、`hideable`、`reorderable`、`flex`。
- **编辑器**：`column.component` 接收 `DataGridColumnEditorProps`（`value`、`initialValue`、`setValue`、`commit`、`cancel`、`registerFocusTarget`、`a11y: { "aria-invalid", "aria-busy", "aria-describedby" }`）。
- **外框与菜单**：`rowProps`、`getRowHeader`、`emptyState`、`contextMenu.render`、`messages`（`Partial<DataGridMessages>`）。
- **模块**：在 Prebuilt 中通过 `features` 声明式配置，或在 Hooks/Base 模式下通过 `createDataGrid({ modules: [...] })` / `useDataGridModule` 命令式配置（`GridModule` 接收受限的 `ModuleKernel`）。

### 2.2 Error Codes (`packages/core/src/foundation/errors.ts`) & Result Vocabulary

Core 会抛出带有稳定错误码的 `GridError`（或针对数值/约束违规的 `GridRangeError`）；行/列 ID 位于 `error.details` 中，绝不会出现在 `error.message` 中：

| 错误码 | 含义 | 主要抛出位置 |
| --- | --- | --- |
| `DG0001` | 重复的行 ID | `store/kernel.ts`、`grid/update-view.ts`、`modules/row-pipeline.ts` |
| `DG0002` | 重复的列 ID | `store/kernel.ts`、`grid/update-view.ts` |
| `DG0003` | Store 已销毁 | `store/kernel.ts` |
| `DG0004` | 在通知传递期间发出命令 | `editing/create-editing.ts`、`selection/create-selection.ts`、`grid/runtime-config.ts`、`grid/update-view.ts`、`modules/row-pipeline.ts` |
| `DG0005` | 在编辑会话处于活动状态时更改选区 | `selection/create-selection.ts` |
| `DG0006` | 单元格地址不存在 | `view/cell-model.ts` |
| `DG0007` | 未知的行/列/表头 ID | `sizing/create-sizing.ts`、`selection/create-selection.ts` |
| `DG0008` | 无效的尺寸或尺寸约束 | `sizing/constraints.ts`、`sizing/context.ts` |
| `DG0009` | 无效的表头配置 | `headers/header-config.ts` |
| `DG0010` | 重复的模块名称 | `modules/create-modules.ts` |
| `DG0011` | 存在两个同类型的视图阶段（`filter \| sort \| group \| paginate`） | `modules/view-pipeline.ts` |
| `DG0012` | 无效的行补丁顺序 | `view/row-patch.ts` |

对于可预期的拒绝，命令结果返回可辨识的状态对象而非抛出异常：`committed`、`unchanged`、`validation-failed`、`commit-failed`、`invalid-session`、`superseded`、`commit-in-progress`、`disabled`、`not-configured`、`invalid-*`、`in-progress`、`stale`、`not-editable`、`too-large`、`reorder-blocked-by-sort`。

---

## 3. Core & Adapter Mechanics & Invariants

### 3.1 Store, Identity & Notifications

- **逻辑标识**：单元格以 `{ rowId, columnId }` 为键。`getRowId` 必须对每个行对象保持确定性，以便 `updateView({ rows })` 和 `patchRows` 在长度、ID 和顺序匹配时走 `O(replaced rows)` 快速路径。
- **两个版本计数器**：`GridState.version` 在任意状态快照变化时递增；`GridState.dataVersion` 仅在视图/数据变更时递增（纯选区变化从不递增），防止选区变化使剪贴板/填充计划失效。
- **按单元格订阅与范围差异**：`useDataGridCell` 通过 `subscribeCell` 订阅；范围更新使用线性保序去重在 `O(min(observed, changed region))` 内计算位标志差异（`inRange`、`isAnchor`、`edges`）。
- **监听器隔离与重入**：监听器在隔离环境中运行（`onListenerError`，若多个抛出则封装为 `AggregateError`）。重入的选区命令会在同一次通知传递中清空；若在通知中途调用范围、编辑、视图和能力命令则会抛出 `DG0004`。

### 3.2 Editing Lifecycle & Focus Restoration

- **状态机**：`editing → validating → committing → closed`（`commit-failed` 会保持会话和草稿处于打开状态）。草稿使用 `Object.is` 判等，绝不直接修改源行对象。
- **异步安全**：校验器与提交处理器会收到 `{ signal: AbortSignal }`，在销毁、草稿被取代、会话结束或粘贴期间数据变化时中止。通过检查会话 ID 和草稿修订号丢弃过时的异步结果。
- **焦点管理**：`DataGridEditor` 仅针对当前活动的编辑单元格挂载。编辑器通过 `registerFocusTarget` 注册其输入元素；虚拟化导致的卸载/重挂载会保留 Core 会话并在重挂载时同步重新聚焦，而真正的卸载仅在焦点跌落到 `document.body` 时通过微任务回退到网格容器。不存在失焦提交（commit-on-blur）或卸载提交（commit-on-unmount）。

### 3.3 Row-Model, Column & Row Pipelines

- **阶段顺序**：模块注册的 `ViewStage` 钩子按规范顺序执行：`filter → sort → group → paginate`，随后是 `rows` 模块的 `pin` 阶段。阶段记忆化会追踪输入标识、模型版本及读取的列（编辑未排序的列不会触发重新排序）。
- **编辑固定**：启用 `rowModel.deferReorderWhileEditing`（默认 `true`）时，正在编辑的行会固定在其当前视觉位置直到编辑关闭。`rowModel.selectionOnHide` 默认为 `"clamp"`（或 `"clear"`）。
- **分组与树形的互斥**：`grouping` 与 `tree` 均注册 `group` 阶段；同时安装两者会抛出 `DG0011`。`grouping` 生成驻留的 `GroupRowId`（`{ kind, path }`），此类行永远不可编辑，剪切/粘贴时跳过，且绝不会传给应用层的行回调。
- **列布局（`columns` 模块）**：管理 `{ order, hidden, pinned: { left, right } }`、表头 `groups` 以及通过 `setContainerWidth` 进行的 `flex` 宽度分配。重排列顺序仅重新派生一次视图（`subscribeView`），不触发单元格订阅者。
- **行特性（`rows` 模块）**：勾选行选择使用 `{ mode: "include" | "exclude", ids }`（O(1) 全选），与单元格范围分离；`detail` 面板不参与导航顺序；`insertRows`/`deleteRows`/`duplicateRows`/`moveRows` 为 `commitRowChanges` 规划操作，并维护独立的带冲突检查的 `undoRows`/`redoRows` 栈（除非启用 `allowReorderWhileSorted`，否则排序状态下禁止重排）。

### 3.4 Clipboard, Fill & History

- **剪贴板**：内部载荷为单元格标记 `{ kind: "value" | "empty" }`；支持 TSV（`strict` / `lenient`）和无 DOM 的 HTML `<table>`（`parseClipboardHtml` / `serializeClipboardHtml`，支持 Excel `x:num`/`x:bool` 和 Sheets `data-sheets-value`）。`formulaGuard`（`"off" | "prefix-quote" | "strip"`，Prebuilt 默认 `"prefix-quote"`）用于保护复制的字符串文本。超过 `maxCells`（默认 `100,000`）的操作会提前以 `too-large` 失败；粘贴逐单元格校验默认 `pasteValidationConcurrency = 16`。
- **分组写入（`fill` 域）**：`transaction`、`fill` 和 `replace` 共享同一个写锁、校验管道和单次历史操作。失败的写入会存储逐单元格错误，可通过 `getCellError` / `useDataGridCellError` 读取。
- **历史记录**：存储受影响单元格的旧/新增量（默认上限 `100`），在应用反向 `commitCellChanges` 批次前对当前值进行冲突检查，撤销/重做时不重新校验，且仅在提交结算后移动栈指针。Prebuilt 启用 `recordCommittedValues: true`。

### 3.5 Prebuilt Managed Instance Lifecycle ([`managed-data-grid.tsx`](../../../packages/react/src/components/prebuilt/managed-data-grid.tsx) & [`features.ts`](../../../packages/react/src/components/prebuilt/features.ts))

- **运行时可更新（无需重建）**：`selection`、`editing`、`clipboard.{copy,cut,paste}` 通过 `grid.setCapabilities(...)` 更新；`columnResizing`、`rowResizing`、`rowHeaders`、`virtualization`、`export` 仅作用于展示层。
- **重建触发器（`resolvedFeatures.signature`）**：更改 `history`（启用/上限）、`onCellsChange` 是否存在、`formulaGuard`、`sorting`、`filtering`、`grouping`、`columns`、`rows`、`fillHandle`、`tree` 或 `pagination` 会触发实例重建。
- **活动编辑期间延迟更新/重建**：若 `grid.getState().editing !== null`，视图更新（`pendingViewRef`）和重建（`pendingRecreateRef`）将被推迟，并在编辑关闭后通过 `queueMicrotask` 刷新。重建时若 `activeCell` 和 `range` 仍然有效则会予以保留。
- **诊断**：连续 ≥3 次渲染更改 `columns` 数组引用且定义浅相等时，通过 `warnOnce` 发出 `columns-identity-churn` 警告。

### 3.6 Virtualization

- `useDataGridVirtualizer` 在 Core 的行/列尺寸上维护 Fenwick 树，向焦点管理器注册 `scrollToCell` 以支持离屏焦点恢复，并通过 `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE` 限制滚动高度。
- Prebuilt（`PrebuiltGridView`）在 `rows.length > 1000` 时自动启用行虚拟化（`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`，`overscan = 5`，视口 `height = 480`），除非通过 `features.virtualization: false | { overscan, height }` 显式覆盖。

### 3.7 Server Data-Source (`data-source` domain & `grid.server`)

- **块缓存与并发**：按块加载行范围并采用 LRU 淘汰（固定活动/编辑行所在块以防止被淘汰）。排序/筛选模型变化会中止在途请求（`AbortSignal`）、清空缓存并丢弃过期响应。
- **占位行**：未加载索引解析为驻留的 `{ kind: "placeholder", index }` ID（`grid.server.isPlaceholder(id)`）。占位行可导航、永远不可编辑、复制为空、暴露 `loading`/`data-loading`，并在该索引对应的行加载解析后将活动单元格选区转移到已加载行。
- **写入与硬性约束**：支持按单元格 `"optimistic"` 覆层（仅在服务端 Promise 结算后才记录历史）。**约束**：`search` 仅查询已加载行；复制未加载区域产生空单元格；向占位行粘贴会失败；`selectAll` 使用排除模式；**禁止在服务端模式下调用 `updateView({ columns })`**，因为这会覆盖包装后的服务端访问器。

---

## 4. Build, Vendoring, Verification & Release Pipeline

### 4.1 Build & Pack-Time Vendoring

1. **非捆绑 TypeScript 构建**：每个包均使用 `tsc -p tsconfig.build.json` 构建（根据 [`.changeset/tsc-build.md`](../../../.changeset/tsc-build.md) 替换了 Rslib），向 `dist/` 输出 ESM `.js` 和 `.d.ts`。
2. **打包时内联依赖（[`scripts/vendor-private-packages.ts`](../../../scripts/vendor-private-packages.ts)）**：
   - 将适配器的 `pnpm pack` tarball 解压至临时暂存目录。
   - 将 `packages/core/dist` 复制到 `package/dist/vendor/core`，将 `packages/dom/dist` 复制到 `package/dist/vendor/dom`。
   - 将 `.js`、`.d.ts` 和 `.svelte` 文件中所有带引号的 `@zealakit/datagrid` 和 `@zealakit/datagrid-dom` 说明符重写为指向 `dist/vendor/{core,dom}` 的相对路径（若重写了 0 个说明符或仍存在非字面量模板说明符则抛出异常）。
   - 从已打包的 `package.json` 中剥离 `@zealakit/datagrid`、`@zealakit/datagrid-dom` 及所有 `devDependencies`，合并来自 `core`/`dom` 的任何运行时 `dependencies`，并通过 `npm pack --ignore-scripts` 重新打包。

### 4.2 Quality, Budget & API Verification Gates

| 脚本 | 来源 | 强制规则 / 阈值 |
| --- | --- | --- |
| `pnpm api:check` | [`scripts/check-api.ts`](../../../scripts/check-api.ts) | 运行 `@microsoft/api-extractor`（`api:rollup` → `packages/react/.api/index.d.ts`）并要求与已提交的 [`packages/react/etc/public-api.d.ts`](../../../packages/react/etc/public-api.d.ts) 逐字节相等。 |
| `pnpm size:check` | [`scripts/check-size.ts`](../../../scripts/check-size.ts)、[`scripts/size-budget.json`](../../../scripts/size-budget.json) | 跨 `packages/{core,dom,react}/dist` 的 Gzipped JS：基线 **`170,890` 字节 gzip**，**`0.02`（2%）容差**，上限 **`174,307` 字节**。 |
| `pnpm validate:package` | [`scripts/validate-package.ts`](../../../scripts/validate-package.ts) | 打包内联依赖 tarball；验证 `dist/vendor/{core,dom}`、`.d.ts`/`.js` 中零私有说明符、外部化 `react`/`react-dom`/`react/jsx-runtime`/`@zealakit/ui-engine`、仅存在 `exports["."]`、`sideEffects: false`、预发布标签对齐以及消费端干净执行。 |
| `pnpm validate:tree-shaking` | [`scripts/validate-tree-shaking.ts`](../../../scripts/validate-tree-shaking.ts) | 为 `A-minimal-base-components`、`B-hooks-only`、`C-prebuilt-data-grid` 和 `D-mixed-api` 场景运行 Vite 生产构建；断言未使用的层/标记（`DataGrid`、`useDataGridContextMenu`、`useDataGridFrozenLayout`、`useDataGridAnnouncements`、`sorting` 等）均已通过死代码消除移除。 |
| `pnpm check:domains` | [`scripts/check-domains.ts`](../../../scripts/check-domains.ts) | 拦截 `packages/core/src` 或 `packages/react/src` 中的任何非法跨目录导入（第 1.2 节）。 |
| `pnpm check:isolation` | [`scripts/check-isolation.mjs`](../../../scripts/check-isolation.mjs) | Rule X36 跨组件隔离扫描（第 1.3 节）。 |
| `pnpm check:html-sinks` | [`scripts/check-html-sinks.ts`](../../../scripts/check-html-sinks.ts) | 在 `packages/` 和 `examples/` 中禁止 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write`、`dangerouslySetInnerHTML`、`v-html`、`{@html`、`setAttribute("style")`、`style.cssText`。 |
| `pnpm check:internal-leak` | [`scripts/check-internal-leak.ts`](../../../scripts/check-internal-leak.ts) | 拒绝公开适配器 `src/` 和 `README.md` 中出现 `/Users/`、`_plans-finish` 和 `_plans-init-monitor`。 |
| `pnpm check:file-names` | [`scripts/check-file-names.ts`](../../../scripts/check-file-names.ts) | 强制 `.ts`/`.tsx`/`.js`/`.mjs`/`.css` 文件采用 kebab-case（Svelte 采用 `PascalCase.svelte`）。 |
| `pnpm check:readmes` | [`scripts/check-readmes.ts`](../../../scripts/check-readmes.ts) | 验证公开适配器上的 `README.md`（>50 字符、无 `TODO`、提及包名）和 `LICENSE`。 |
| `pnpm check:local-engine` | [`scripts/check-local-engine.ts`](../../../scripts/check-local-engine.ts) | 检查 `@zealakit/ui-engine` 的放置位置并禁止 `link:`/`file:` 依赖说明符（冲突见第 6 节）。 |
| `pnpm check:engine-usage` | [`scripts/check-engine-usage.ts`](../../../scripts/check-engine-usage.ts) | 检查必需 `src/` 目录树中的 `@zealakit/ui-engine` 导入（`dom` 冲突见第 6 节）。 |
| `pnpm test` / `test:browser` / `test:scripts` | 根 [`package.json`](../../../package.json) | Vitest 单元/jsdom 测试套件、Vitest 浏览器 Playwright 测试套件、针对 `scripts/tests/*.test.ts` 的 Node 测试运行器。 |
| `pnpm compat` / `pnpm bench` | `scripts/compat-matrix.ts`、`benchmarks/` | React/TypeScript 兼容性矩阵 + Core/React 基准测试。 |

### 4.3 Changesets & Release Pipeline

- `.changeset/pre.json` 处于 `"mode": "pre"` 且 `"tag": "beta"`。
- `pnpm changeset` → `pnpm version-packages` → `pnpm release:check`（`scripts/publish.ts` 演练）→ `pnpm release:beta`（`scripts/publish.ts --publish --tag beta`）。
- `scripts/publish.ts` 在发布前验证预发布 `-beta.N` 版本是否与 `.changeset/pre.json` 匹配、构建所有包、将内联依赖 tarball 打包到 `artifacts/`、检查每个 tarball 是否包含必需的 `dist/vendor/{core,dom}` 文件，并禁止 `/src/`、`/tests/`、`node_modules/`、`workspace:`、`link:` 以及未重写的 `@zealakit/datagrid-{core,dom}` 字符串。

---

## 5. Known Limitations, Edge Cases & Open Decisions

- **开放的设计决策（`AGENTS.md`、`packages/core/README.md`）**：
  - **ADR 0006（开放）**：浮动编辑器层定位（`DataGridEditor` 当前作为与 `createLayer` 集成的层中性逐单元格插槽渲染）。
  - **ADR 0007（推迟）**：专用 TanStack Table 适配器（仅提供 `fromTanStackTable(table).sync()` 互操作）。
  - **键盘与 ARIA 权衡**：`Tab`/`Shift+Tab` 默认限制在网格内部（`keyboard.tabBehavior: "exit"` 为可选启用）；不存在禁用状态的 ARIA 能力模型。
- **未验证 / 受门控的测试覆盖**：
  - [`docs/a11y-matrix.md`](../a11y-matrix/a11y-matrix.zh-CN.md)：手动屏幕阅读器矩阵（NVDA、JAWS、VoiceOver macOS/iOS、TalkBack）和 IME 矩阵（Safari/Firefox 下的日语、简体中文、韩语、越南语 Telex）均为 `not run`。
  - 根 [`README.md`](../../../README.md)：`v1.0.0-beta.1` 的手动屏幕阅读器和水合（hydration）矩阵尚不完整。
  - [`packages/react/tests/browser/grid.browser.test.tsx:91`](../../../packages/react/tests/browser/grid.browser.test.tsx#L91)：浏览器测试在非 Chrome 用户代理上跳过（`it.skipIf(!navigator.userAgent.includes("Chrome"))`）。
- **架构瓶颈与边界情况**：
  - **视图重建**：在 `updateView({ rows })` 中添加/移除/重排行会重建内部映射（`O(replaced rows)` 快速路径仅在行长度、ID 和顺序未变时适用）。
  - **托管实例重建**：在 `<DataGrid>` 上切换基于模块的 `features` 或改变 `onCellsChange` 引用标识会销毁并重建 store（编辑期间会推迟）。
  - **服务端模式部分缓存**：搜索仅覆盖已加载行；复制未加载区域产生空单元格；粘贴到占位行被阻止；`updateView({ columns })` 会破坏服务端访问器。
  - **同步布局通知**：Core 同步发出布局/尺寸通知，因此像 `useDataGridLayoutState` 这样的持久化 hooks 应使用 `debounceMs`。

---

## 6. Discrepancies & Follow-ups

以下不一致之处在初次审计时被发现，且**已完成整改**（多适配器 `1.0.0-beta.1` 策略）：

1. **`scripts/check-local-engine.ts` 与 `packages/react/package.json` 及 `scripts/validate-package.ts`**：`scripts/check-local-engine.ts:22-26` 在任何包将 `@zealakit/ui-engine` 放入 `peerDependencies` 时即失败，这与要求在 `peerDependencies` 中声明 `"@zealakit/ui-engine": "^1.0.0-beta.1"` 的 `packages/react/package.json:54`、`.changeset/ui-engine-peer.md` 和 `scripts/validate-package.ts:206-210` 直接矛盾。此外，`packages/vue`、`packages/svelte` 和 `packages/vanilla` 在 `src/` 中导入了 `@zealakit/ui-engine`，却仅将其列在 `devDependencies` 中。
2. **`scripts/check-engine-usage.ts` 与 `packages/dom/src`**：`scripts/check-engine-usage.ts:5` 要求 `"dom"` 导入 `@zealakit/ui-engine`，但 `packages/dom/src` 中不包含任何 `@zealakit/ui-engine` 导入。
3. **Vue / Svelte / Vanilla 的可发布性**：`AGENTS.md`（第 24、31、61 行）与 `.changeset/README.md` 将 Vue/Svelte 描述为私有/未发布并称仅 React 可发布，而 `packages/{vue,svelte,vanilla}/package.json` 声明了 `"private": false`、`"version": "1.0.0-beta.1"` 及 `"publishConfig": { "access": "public" }`；`scripts/validate-package.ts:159-160` 断言 Vue 和 Svelte 可发布；`scripts/publish.ts:8-13` 发布全部四个适配器；且 `artifacts/` 中包含全部四个包的 `1.0.0-beta.1.tgz` tarball。
4. **根 `README.md` 中的过时限制说明**：`README.md:115-118` 声称没有内置排序、筛选、分页、虚拟化器、HTML 剪贴板或填充柄，这与 `packages/react/src/index.ts` 中已实现并导出的模块相矛盾。
5. **`packages/core/README.md` 中未记录 `DG0012`**：`packages/core/src/foundation/errors.ts:17` 定义了 `DG0012`（在 `packages/core/src/view/row-patch.ts:56,63` 中抛出），但 `packages/core/README.md:375-387` 遗漏了该错误码。
6. **`packages/core/README.md` 中模块表不完整**：`packages/core/README.md:32-45` 列出了 12 个域目录，遗漏了存在于 `packages/core/src/`、`packages/core/package.json` 和 `scripts/check-domains.ts` 中的 6 个活动目录（`row-model`、`columns`、`rows`、`fill`、`data-source`、`serialization`）。
7. **`AGENTS.md` 与 `packages/core/README.md` 中的能力模型表述**：`AGENTS.md:31-32,211` 和 `packages/core/README.md:425-426` 称不存在禁用/只读能力模型，而 `capabilities`、`isCellEditable`、`setCapabilities` 和 `aria-readonly` 已在 `packages/core/README.md:77-119` 和 `packages/react/CHANGELOG.md:38-45` 中实现并文档化（仅缺少独立的 `disabled` 状态/ARIA 模型）。
8. **`AGENTS.md` 中已弃用的 `grid` 别名**：`AGENTS.md:161-163` 提到了 Prebuilt `DataGrid` 上已弃用的 `grid` 别名，而 `packages/react/src/components/prebuilt/data-grid.tsx` 和 `props-types.ts` 仅接受 `instance`。
