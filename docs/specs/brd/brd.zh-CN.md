# Business Requirements Document (BRD) — Zealakit Data Grid (Zealagrid)

## 1. Document Metadata & Release Context

- **产品:** Zealakit Data Grid（`zealakit-datagrid` / Zealagrid）
- **主要公开包:** `@zealakit/datagrid-react`（`v1.0.0-beta.1`，MIT 许可证，ESM，`"sideEffects": false`）
- **内嵌私有包:** `@zealakit/datagrid`、`@zealakit/datagrid-dom`（打包时内嵌至 `dist/vendor/{core,dom}`；从不单独发布）
- **同级适配器包:** `@zealakit/datagrid-vue`、`@zealakit/datagrid-svelte`、`@zealakit/datagrid-vanilla`（发布状态见第 8 节）
- **必需的对等依赖:** `react`（`^18.0.0 || ^19.0.0`）、`react-dom`（`^18.0.0 || ^19.0.0`）、`@zealakit/ui-engine`（`^1.0.0-beta.1`）
- **运行时与工作区基线:** Node `>=22.12.0`、`pnpm@12.14.0`、纯 TypeScript 源码（`^7.0.2`）
- **发布生命周期阶段:** **Phase 13 — `v1.0.0-beta.1` 候选发布验证**（已在 [`.changeset/pre.json`](../../../.changeset/pre.json) 中启用预发布模式，`"tag": "beta"`）。

---

## 2. Product Vision & Positioning

Zealakit Data Grid 是一个**无头优先（headless-first）、具备电子表格能力的 React 数据网格**。网格接管所有电子表格交互机制——逻辑单元格标识、选择、选区几何、编辑会话、键盘导航、剪贴板、填充/替换、撤销/重做历史、模块化行/列流水线以及虚拟化索引——而应用代码则完全保留对数据获取/变更、DOM 标记、样式/主题以及自定义编辑器的控制权。

### Key Positioning Pillars

1. **单一入口点提供的渐进式三层 API（`@zealakit/datagrid-react`）**
   - **Prebuilt 组件（`<DataGrid>`）**：通过声明式 `features`（托管模式）或外部 `instance`（外部模式）提供开箱即用的标记与行为。
   - **Base 组件（`<Grid>`、`<GridHeader>`、`<GridBody>`、`<GridRow>`、`<GridCell>`、`<DataGridEditor>` 等）**：无样式、支持 `ref` 转发的可组合原语，在保护受管 ARIA 和标识属性的同时，将标记与样式完全交由调用方控制。
   - **Hooks 与函数（`createDataGrid`、`useDataGrid*`、prop 辅助函数）**：通过编程方式以及基于 `useSyncExternalStore` 的订阅直接访问网格状态、命令、尺寸、剪贴板、历史、行/列模块、导出和布局持久化。
   - 所有三层都运行在**同一个 `DataGrid` 实例**之上，可在同一页面或同一个网格中混合使用而不重复状态。

2. **精简、聚焦的 `@zealakit/ui-engine` 集成**
   - `@zealakit/ui-engine` 严格用于跨组件页面基础设施：页面级屏幕阅读器实时区域播报（`announce`）和 Escape/浮层栈协调（`createLayer`）。
   - `@zealakit/ui-engine` **不是**网格的样式系统、主题提供者或视觉组件库。

3. **面向人类开发者与 AI 编码代理的一流可用性**
   - **面向人类开发者：** 零必需子路径导入、跨列定义与写入器的 TypeScript 类型推断、内置 i18n 消息包（`dataGridMessagesEn`、`dataGridMessagesVi`、`dataGridMessagesZhCN`），以及运行时开发诊断（例如 `columns-identity-churn` 警告）。
   - **面向 AI 编码代理：** 确定性的状态不变量、显式错误码（`DG0001`–`DG0012`）、清晰的禁止调用模式，以及由自动化仓库脚本强制执行的无歧义边界规则（`check:domains`、`check:isolation`、`api:check`、`validate:package`、`validate:tree-shaking`）。

---

## 3. Target Personas & Core Use Cases

### 3.1 Target Personas

| 角色 | 主要入口层 | 目标与核心关注点 | 常见陷阱与护栏 |
| --- | --- | --- | --- |
| **快速集成 / 初级 React 开发者** | Prebuilt `<DataGrid>`（托管模式） | 无需手动连接状态存储，快速交付支持排序、筛选、分页或剪贴板的可编辑或只读表格。 | 1）每次渲染内联定义 `columns` 会在 3 次渲染后触发 `columns-identity-churn` 警告——请对 `columns` 进行 memoize 或移至渲染外部定义。<br>2）更改能力/模块 `features`（`history`、`sorting`、`filtering` 等）或 `onCellsChange` 会重建托管实例。<br>3）期望内置 CSS 主题——标记/样式仍归应用所有。<br>4）启用 `cut`/`paste`/`history`/`fillHandle` 但未传入 `onCellsChange` 会静默禁用批量写入。 |
| **高级 / 自定义 UI 开发者** | Base 组件（`<Grid*>`）+ Hooks（`createDataGrid`、`useDataGrid*`） | 构建自定义表格布局、定制编辑器（包括 portal/popover）、外部工具栏、冻结/粘性窗格或共享同一存储的自定义虚拟器。 | 1）在渲染内部调用 `createDataGrid(...)`——请在渲染外部或稳定的初始化器中创建。<br>2）依赖失焦/卸载自动提交编辑——提交/取消必须显式调用。<br>3）在每个单元格内调用 `useDataGridState` 而非按单元格调用 `useDataGridCell`，会导致整表重渲染。 |
| **AI 编码代理** | 全部 3 层（遵守 `core → dom → react` 边界） | 生成正确、类型安全、无障碍的集成代码，且不违反 Core/Adapter 不变量或引入反模式。 | 遵循第 3.3 节中明确的不变量与禁止模式契约。 |

### 3.2 Primary Business Workflows

1. **管理后台与运营 CRUD 表格**
   - 类型化列（`"text" | "number" | "select" | "date" | "boolean" | "custom"`）、逐单元格可编辑性（`isCellEditable`）、同步/异步字段校验（`validate`）、显式提交/取消生命周期、行复选框选择（支持 O(1) 排除模式全选的 `rows` 模块），以及通过 `commitRowChanges` 进行行插入/删除/复制/重排规划。
2. **电子表格与批量数据录入**
   - 单单元格及矩形 `{ anchor, focus }` 选区选择（`Shift+Arrow`、`Shift+Click`、带可选 `useDataGridAutoScroll` 的指针拖拽、`Shift+Space` 选行、`Ctrl/Cmd+Space` 选列、`Ctrl/Cmd+A` 全选）。
   - 基于 TSV 与无 DOM HTML `<table>` 解析/序列化的浏览器剪贴板复制/剪切/粘贴、平铺粘贴（`fill: "tile"`）、公式注入防护（`formulaGuard`，Prebuilt 中默认为 `"prefix-quote"`）、拖拽填充柄（`"copy" | "series"`）、分组写入（`transaction`、`fill`、`replace`）、`Ctrl/Cmd+Enter` 提交至选区、带冲突检查的撤销/重做（默认上限 `100`），以及兼容 IME/Telex 的输入法组合处理（`isComposing` + `keyCode === 229`）。
3. **服务端分块缓存数据表格**
   - 带 LRU 淘汰的 `data-source` 块缓存（绝不淘汰活动行或正在编辑行所在的块）、排序/筛选变更时的 `AbortSignal` 取消、过期响应丢弃、可导航但不可编辑的占位行（`{ kind: "placeholder", index }`）、加载/待写入状态 hooks（`useDataGridLoading`、`useDataGridPendingWrites`），以及仅在服务端确认后才写入历史的可选 `"optimistic"` 写入叠加层。
4. **层级、分组与主从明细视图**
   - `tree` 模块（`getParentId`、`flattenSubRows`、`keep-ancestors`/`leaf-only` 筛选模式、`treegrid` ARIA 属性）。
   - `grouping` 模块（多列分组、内置聚合 `sum`/`avg`/`min`/`max`/`count`/`countDistinct` 或自定义聚合函数、可选分组页脚、合成 `GroupRowId`）。
   - `rowDetail` 可展开面板与顶部/底部粘性 `pinnedRows`。

### 3.3 AI Coding Agent Golden Rules & Forbidden Patterns

- **绝不要**在消费端/应用代码中直接导入 `@zealakit/datagrid` 或 `@zealakit/datagrid-dom`；必须仅从 `@zealakit/datagrid-react` 导入。
- **绝不要**在编辑器草稿中直接修改源行数据；草稿仅存在于 Core 编辑会话中，直到 `commitEdit` / `commitCellChanges` 成功为止。
- **绝不要**同时向 `<DataGrid>` 传入 `instance` 和托管属性（`rows`、`columns`、`getRowId`、`onCellChange`、`onCellsChange`、`defaultActiveCell`、`editable`、`clipboard`、`history`）（会在 `packages/react/src/components/prebuilt/data-grid.tsx` 中同步抛出错误）。
- **绝不要**在同一个网格上同时组合 `grouping` 和 `tree` 模块（两者都会注册 `group` 视图阶段并抛出 `DG0011`）。
- **绝不要**在使用服务端 `dataSource` 时调用 `updateView({ columns })`（会丢弃包装后的服务端访问器）。
- **绝不要**在同步存储通知过程中发出选择/选区/编辑/视图/能力命令（`DG0004`，延迟的重入选择命令除外）。
- **绝不要**在编辑会话处于活动状态时更改选择或选区（`DG0005`）。

---

## 4. Functional Requirements

| 领域 | 需求摘要 | 落地实现 / API |
| --- | --- | --- |
| **逻辑标识** | 每个单元格均由基于 `getRowId` 和列 ID 派生的 `{ rowId, columnId }` 寻址，绝不使用数组索引。重复的行/列 ID 必须原子性失败（`DG0001`、`DG0002`）。 | `packages/core/src/foundation/`、`packages/core/src/store/kernel.ts` |
| **选择与选区** | 单一活动单元格、单一选中单元格和单一 `{ anchor, focus }` 选区；受能力门控（`selectable`、`rangeSelectable`）；支持 `Shift+Arrow`、`Shift+Click`、指针拖拽、`Home`/`End`、`PageUp`/`PageDown`、`Ctrl/Cmd+Arrows`。 | `packages/core/src/selection/`、`useDataGridSelection`、`useDataGridRange`、`useDataGridRangeSelection` |
| **编辑生命周期** | 草稿隔离未提交输入（`Object.is` 相等性）；校验先于提交；失焦/卸载/滚动时不自动提交；异步校验/提交结果受会话 ID、草稿修订号和 `AbortSignal` 保护。虚拟化卸载/重新挂载时保留会话并恢复编辑器焦点。 | `packages/core/src/editing/`、`DataGridEditor`、`useDataGridEditing`、`useDataGridEditorFocusTarget` |
| **能力与权限** | 网格级（`editable`、`selectable`、`rangeSelectable`、`clipboard.{copy,cut,paste}`）与单元格级（`isCellEditable`）门控。通过 `setCapabilities` / `setCellEditabilityResolver` 运行时更新；禁用 `editable` 会取消活动编辑；只读目标输出 `aria-readonly`。 | `packages/core/src/grid/runtime-config.ts`、`packages/core/src/view/` |
| **行模型与列流水线** | 标准阶段顺序：`filter → sort → group → paginate`（外加 `rows` 中的最终 `pin` 阶段）。正在编辑的行固定在原位直到编辑结束（`deferReorderWhileEditing`，默认 `true`）。列模块管理可见性、顺序、左/右固定、多级表头分组和 `flex` 宽度（`setContainerWidth`）。 | `packages/core/src/modules/`、`packages/core/src/row-model/`、`packages/core/src/columns/`、`packages/core/src/rows/` |
| **剪贴板、填充与历史** | TSV + HTML `<table>` 剪贴板、平铺粘贴、逐列 `clipboardCodec`、`formulaGuard`（`"off" \| "prefix-quote" \| "strip"`）、填充柄（`"copy" \| "series"`）、分组写入（`transaction`/`fill`/`replace`），以及带冲突检查的内存撤销/重做（默认上限 `100`）。 | `packages/core/src/clipboard/`、`packages/core/src/fill/`、`packages/core/src/history/` |
| **虚拟化** | 基于 Core 尺寸的 Fenwick 树尺寸索引（`useDataGridVirtualizer`）+ `useDataGridAutoScroll`。当 `rows.length > 1000`（`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`）时 Prebuilt 自动启用行虚拟化，默认视口高度 `480px`、过扫描 `5` 行。 | `packages/react/src/virtualization/`、`packages/react/src/components/prebuilt/features.ts` |
| **序列化与互操作** | RFC 4180 CSV 导出、分块 CSV 导出（基于服务端块的 async-generator/分块）、通过 `pasteText` 导入 CSV、导出矩阵（`getDataGridExportMatrix`）、打印模型/HTML（`printDataGrid`）、经净化的布局持久化（`sanitizeLayoutState` + `useDataGridLayoutState`），以及 TanStack Table 互操作（`fromTanStackTable`）。 | `packages/core/src/serialization/`、`packages/react/src/data-export/`、`packages/react/src/layout/`、`packages/react/src/tanstack/` |
| **无障碍与国际化** | 真实 DOM 焦点 + 流动 `tabIndex`（不使用 `aria-activedescendant`）、容器 `tabIndex=-1` 回退、RTL 水平方向键镜像（`direction: "auto"`）、`tabBehavior`（默认 `"navigate"` 与 `"exit"`）、`@zealakit/ui-engine` 实时区域播报与浮层栈，以及 EN/VI/zh-CN Prebuilt 消息包。 | `packages/react/src/a11y/`、`packages/react/src/announcements/`、`packages/react/src/components/prebuilt/messages/` |

---

## 5. Non-Functional Requirements

1. **渲染与算法性能**
   - 通过 `useSyncExternalStore` + `subscribeCell` 实现细粒度单元格订阅：单单元格数据编辑、粘贴、剪切和撤销仅重渲染受影响的单元格；仅草稿更新不会重渲染非编辑单元格。
   - 位标志选区差分（`inRange`、`isAnchor`、`edges`）在 `O(min(observed, changed region))` 内运行。
   - 当长度、ID 和顺序匹配时，`updateView({ rows })` 和 `patchRows` 采用 `O(replaced rows)` 快速路径。
   - 剪贴板复制/剪切/粘贴在前置阶段强制执行 `maxCells`（默认 `100,000`）；粘贴逐单元格校验使用有界并发（`pasteValidationConcurrency`，默认 `16`）。
2. **包体积与 Tree-Shaking**
   - `packages/{core,dom,react}/dist` 下所有 `.js` 文件的 gzip 压缩总大小必须保持在 **`170,890` 字节 gzip ± 2%** 以内（依据 `scripts/size-budget.json` 和 `scripts/check-size.ts`，上限 **`174,307` 字节**）。
   - 包必须保持 `"sideEffects": false`，并通过覆盖 Hooks-only、Base-only、Prebuilt-only 和 Mixed-API 产物的 Vite 生产构建 tree-shaking 验证（`scripts/validate-tree-shaking.ts`）。
3. **安全性与安全 DOM 边界**
   - 复制/剪切的电子表格文本支持 `formulaGuard`（Prebuilt 默认 `"prefix-quote"`），在保留数值类型的同时中和字符串值前导的 `=`、`+`、`-`、`@`、`\t`、`\r` 字符。
   - `packages/` 与 `examples/` 中零 HTML 注入汇点：`scripts/check-html-sinks.ts` 禁止 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write`、`dangerouslySetInnerHTML`、`v-html`、`{@html`、`setAttribute("style")` 和 `style.cssText`。
   - `GridError` / `GridRangeError` 消息绝不嵌入行或列 ID（由 `details` 携带结构化 ID）。
   - `sanitizeLayoutState` 对不可信 JSON 绝不抛出异常，丢弃原型污染键（`__proto__`），并限制布局载荷大小。
4. **架构、隔离与可移植性**
   - 由 `scripts/check-domains.ts` 强制执行严格的领域 DAG。
   - 由 `scripts/check-isolation.mjs` 强制执行跨组件隔离（Rule X36）（除 `@zealakit/ui-engine` 外不引用任何同级 `@zealakit/*` 组件）。
   - 由 `scripts/check-internal-leak.ts` 拦截内部工作区路径泄漏。
   - 由 `scripts/check-file-names.ts` 强制执行 kebab-case 源码文件名。
   - 外部对等依赖（`react`、`react-dom`、`@zealakit/ui-engine`）绝不得被打包进 `dist/`。

---

## 6. Release Scope (`v1.0.0-beta.1`) vs. Deferred Scope

| 本期范围（`v1.0.0-beta.1`） | 明确推迟 / 超出范围 |
| --- | --- |
| `@zealakit/datagrid-react` 三层公开 API + 内嵌 `core` 与 `dom` | 发布 `@zealakit/datagrid-vue` / `@zealakit/datagrid-svelte`（按 `AGENTS.md` / `.changeset/README.md`；见第 8 节） |
| TSV 剪贴板 + 无 DOM HTML `<table>` 子集（`parseClipboardHtml` / `serializeClipboardHtml`） | 富文本/Excel 专用二进制/XML 剪贴板格式；内置 XLSX 文件写入器（应用使用 `getDataGridExportMatrix`） |
| 单一矩形选区 `{ anchor, focus }` | 多选区 / 不连续选区 |
| 内存操作历史（上限 `100`），带冲突检查 | 协同、持久化或时间旅行历史 |
| 逐单元格 `DataGridEditor` 插槽 + `createLayer` 集成 | 最终浮动编辑器层放置决策（ADR 0006 仍为 Open） |
| 可编辑性与能力模型（`editable`、`selectable`、`rangeSelectable`、`isCellEditable`、`aria-readonly`） | 独立的 disabled 状态 ARIA 能力模型 |
| `fromTanStackTable` 互操作辅助函数 | 完整的专用 TanStack Table 适配器（ADR 0007 Deferred） |
| 模块化的 `sorting`、`filtering`、`search`、`grouping`、`tree`、`pagination`、`columns`、`rows`、`fill`、`data-source` | `crossPageNavigation: "turn-page"`、按聚合值排序分组、固定分组页脚、基于数据的跳转至非空单元格 |

---

## 7. Acceptance Criteria & Phase 13 Release Readiness

### 7.1 Automated Release Gates

发布前必须通过根目录 [`package.json`](../../../package.json) 中的所有检查：
1. **`pnpm check`**：依次执行 `pnpm build`、`pnpm typecheck`、`pnpm test`（Vitest 单元/jsdom 测试套件）、`pnpm check:isolation`、`pnpm test:scripts`、`pnpm lint`（`oxlint`）、`pnpm format:check`（`oxfmt`）、`pnpm check:domains`、`pnpm validate:package`、`pnpm api:check`（`@microsoft/api-extractor` 对比 `packages/react/etc/public-api.d.ts`）、`pnpm size:check`、`pnpm readme:check`、`pnpm check:local-engine`、`pnpm check:html-sinks`、`pnpm check:engine-usage`、`pnpm check:internal-leak` 和 `pnpm check:file-names`。
2. **额外 RC 门禁**：`pnpm validate:tree-shaking`（Vite DCE 验证）、`pnpm test:browser`（Vitest 浏览器 + Playwright）、`pnpm compat`（React/TypeScript 兼容性矩阵）、`pnpm bench`（core + React 基准测试）以及 `pnpm release:check`（`scripts/publish.ts` 中的 tarball 与 manifest 校验）。

### 7.2 Known Phase 13 Gaps & Trade-offs

- **手动屏幕阅读器与 IME 矩阵尚未运行：** [`docs/specs/a11y-matrix/a11y-matrix.zh-CN.md`](../a11y-matrix/a11y-matrix.zh-CN.md) 列出的 NVDA、JAWS、VoiceOver（macOS/iOS）、TalkBack 以及 Safari/Firefox CJK + 越南语 Telex IME 场景状态均为 `not run`。
- **Hydration 矩阵未完成：** 根目录 [`README.md`](../../../README.md) 记录 `v1.0.0-beta.1` 的手动屏幕阅读器与 SSR hydration 矩阵尚未完成。
- **仅限 Chrome 的浏览器测试：** `packages/react/tests/browser/grid.browser.test.tsx:91` 使用了 `it.skipIf(!navigator.userAgent.includes("Chrome"))`。
- **键盘与指针权衡：** `Tab`/`Shift+Tab` 默认限制在网格内部（`tabBehavior: "exit"` 为可选开启）；指针拖拽自动滚动需通过 `useDataGridAutoScroll` 显式启用。

---

## 8. Discrepancies & Follow-ups

以下不一致已在初始审计中发现并**完成修复**（多适配器 `1.0.0-beta.1` 策略）：

1. **`scripts/check-local-engine.ts` 与 `packages/react/package.json` 及 `scripts/validate-package.ts` 的冲突**：`scripts/check-local-engine.ts:22-26` 在任何包将 `@zealakit/ui-engine` 列入 `peerDependencies` 时都会失败，这与 `packages/react/package.json:54`、`.changeset/ui-engine-peer.md` 及 `scripts/validate-package.ts:206-210`（要求将 `@zealakit/ui-engine` 列入 `peerDependencies`）直接矛盾。此外，`packages/vue`、`packages/svelte` 和 `packages/vanilla` 在 `src/` 中导入了 `@zealakit/ui-engine`，但仅将其列在 `devDependencies` 而非 `peerDependencies` 中。
2. **`scripts/check-engine-usage.ts` 要求在 `packages/dom/src` 中使用 `@zealakit/ui-engine`**：`scripts/check-engine-usage.ts:5` 将 `"dom"` 包含在 `REQUIRED_PACKAGES` 中，但 `packages/dom/src` 不包含任何 `@zealakit/ui-engine` 导入。
3. **Vue / Svelte / Vanilla 适配器的可发布性**：`AGENTS.md`（第 24、31、61 行）与 `.changeset/README.md` 声称仅 `@zealakit/datagrid-react` 可发布而 Vue/Svelte 为私有/未发布；但 `packages/{vue,svelte,vanilla}/package.json` 设置了 `"private": false`、`"version": "1.0.0-beta.1"` 和 `"publishConfig": { "access": "public" }`；`scripts/validate-package.ts:159-160` 断言 Vue 和 Svelte 必须可发布；`scripts/publish.ts:8-13` 打包并发布全部四个适配器；且 `artifacts/` 包含全部四个适配器的 `1.0.0-beta.1.tgz` tarball。
4. **根 `README.md` 的 "Scope and limitations" 滞后于已实现功能**：`README.md:115-118` 称没有内置排序、筛选、分页、虚拟器、HTML 剪贴板或填充柄，而所有这些均已在 `packages/react/src/index.ts` 中实现并导出。
5. **`packages/core/README.md` 缺少错误码 `DG0012`**：`packages/core/src/foundation/errors.ts:17` 定义了 `DG0012`（无效的行补丁顺序，在 `packages/core/src/view/row-patch.ts:56,63` 中抛出），但 `packages/core/README.md:375-387` 在 `DG0011` 处终止。
6. **`packages/core/README.md` 中的模块表不完整**：`packages/core/README.md:32-45` 仅记录了 12 个领域目录，遗漏了 `packages/core/src/`、`packages/core/package.json` 和 `scripts/check-domains.ts` 中存在的 6 个活跃目录（`row-model`、`columns`、`rows`、`fill`、`data-source`、`serialization`）。
7. **`AGENTS.md` 与 `packages/core/README.md` 中的能力模型措辞**：`AGENTS.md:31-32,211` 与 `packages/core/README.md:425-426` 称不存在 disabled/read-only 能力模型，而 `capabilities`、`isCellEditable`、`setCapabilities` 和 `aria-readonly` 已在 `packages/core/README.md:77-119` 和 `packages/react/CHANGELOG.md:38-45` 中实现并记录（仅缺少独立的 `disabled` 状态/ARIA 模型）。
8. **Prebuilt `DataGrid` 上已弃用的 `grid` prop 别名**：`AGENTS.md:161-163` 提及 `DataGrid` 上已弃用的 `grid` 别名，但 `packages/react/src/components/prebuilt/data-grid.tsx` 与 `props-types.ts` 仅接受 `instance`。
