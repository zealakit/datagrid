# `@zealakit/datagrid-react`

> [English](https://github.com/zealakit/datagrid/blob/main/packages/react/README.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/README_VI.md) · **中文**

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（Zealagrid）的 React 适配器。提供电子表格级交互体验——单元格与区域选择、内联编辑、键盘导航、TSV/HTML 剪贴板、撤销/重做、排序、过滤、虚拟滚动、列宽/行高调整——同时将数据、DOM 结构、编辑器和样式完全交由应用掌控。

核心引擎（`@zealakit/datagrid`）与 `@zealakit/ui-engine`（仅用于无障碍播报与浮层/Escape 栈）和 React、React DOM 均为 peer dependencies；共享 DOM 运行时（`@zealakit/datagrid-dom`）为私有运行时，已自动内置打包进本包。

## 安装

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

环境要求：

- React 与 React DOM `^18.0.0 || ^19.0.0`
- `@zealakit/ui-engine` `^1.0.0-beta.2`（无障碍播报与浮层管理）
- 支持 ESM 的构建工具或 Node 运行时
- `@zealakit/datagrid`、`@zealakit/ui-engine`、`react` 与 `react-dom` 为 peer dependencies；`@zealakit/datagrid-dom` 为私有运行时，已自动内置打包，请勿单独安装

## 三层 API

| API 层级 | 最适用场景 |
| --- | --- |
| **预构建组件（Prebuilt）** | 以最少配置快速获得可用数据网格。 |
| **基础组件（Base）** | 自由定制网格标记、样式（Tailwind、shadcn/ui）与行为。 |
| **Hooks & Functions** | 将网格状态与行为直接集成到自定义组件和业务逻辑中。 |

三层 API 共享同一个网格实例、核心引擎、状态与生命周期。从 `DataGrid` 切换到 `Grid` 或 Hooks 不会改变底层心智模型。

```tsx
import {
  DataGrid,
  Grid,
  GridRow,
  GridCell,
  createDataGrid,
  useDataGridState,
} from "@zealakit/datagrid-react";
```

不支持子路径导入（`/hooks`、`/components`、`/prebuilt`、`/utils`）。所有公开 API 与类型均从 `@zealakit/datagrid-react` 根入口导出。

## 文档

建议从预构建组件开始，按需再使用基础组件或 Hooks & Functions：

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — 推荐起点
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — 自由组合自定义网格界面
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — 状态订阅、命令与自定义交互
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — 各层级 API 实用示例
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — 实例方法、配置项、类型与快捷键映射

相关文档：

- [仓库总览（中文）](https://github.com/zealakit/datagrid/blob/main/README_CN.md)
- [核心引擎架构](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md)
- [贡献指南](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## 渲染不可信数据

所有单元格值与表头均被视为不可信输入。内置渲染器与编辑器仅以纯文本输出（React 默认转义），且所有网格组件均禁止 `dangerouslySetInnerHTML`。适配器绝不会根据单元格数据构造 `href`、`src`、`action` 或 `style`。

自定义渲染器（`cell`、`header`、编辑器）请以 React children 渲染文本，对动态 URL 做协议校验（仅允许 `https:`/`mailto:`，拒绝 `javascript:`），切勿拼接 HTML。

复制内容粘贴到电子表格时，以 `=`、`+`、`-`、`@` 开头的文本可能被当成公式执行。预构建 `DataGrid` 默认启用前缀引号防护（`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`）。校验器与提交回调都会收到 `AbortSignal`（`context.signal`），草稿被覆盖或取消时可自动中止网络请求。

## 新手与 AI Agent 快速提示

- **稳定引用：** 对传入 `<DataGrid>` 的 `columns`、`features` 和回调函数使用 `useMemo`/`useCallback`（或提取到组件外部），避免不必要的实例重建。
- **批量写入回调：** 启用 `clipboard`（剪切/粘贴）、`history`（撤销/重做）或 `fillHandle` 时必须传入 `onCellsChange`。
- **列宽调整 CSS：** 为网格 `<table>` 添加 `table-layout: fixed; width: 0; min-width: 100%;`，确保列宽与拖拽调整句柄精确生效。
- **自动虚拟滚动：** 当 `rows.length > 1000` 时自动启用；如需在更少行数下启用，请传入 `features.virtualization: { height: 480, overscan: 5 }`。
- **完整三标签页示例：** 查看 [`examples/react`](https://github.com/zealakit/datagrid/tree/main/examples/react)（`pnpm dev:react`），以及完整的 AI/专业契约 [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md)。

## 数据所有权

网格绝不直接修改你的 `rows`。通过 `onCellChange`/`onCellsChange` 提交变更并更新自身状态。内置模块已涵盖排序、过滤、搜索、分组、树形行、分页、Fenwick 虚拟滚动、列宽/行高调整、TSV/HTML 剪贴板、撤销/重做历史、填充柄以及 CSV/布局序列化。

## 许可证

MIT
