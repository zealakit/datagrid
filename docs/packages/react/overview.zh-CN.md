# @zealakit/datagrid-react

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（Zealagrid）的 React 适配器。提供电子表格级交互体验——选择、区域、编辑、键盘导航、剪贴板与撤销/重做——同时将数据、DOM 结构、编辑器和视觉样式完全交由应用掌控。

核心引擎（`@zealakit/datagrid`）与 `@zealakit/ui-engine`（仅用于无障碍实时区域播报与浮层/Escape 栈）和 React、React DOM 均为 peer dependencies；共享 DOM 运行时（`@zealakit/datagrid-dom`）为私有运行时，已自动内置打包进本包。

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

环境要求：

- React 与 React DOM `^18.0.0 || ^19.0.0`
- `@zealakit/ui-engine` `^1.0.0-beta.2`（无障碍播报与浮层管理）
- 支持 ESM 的构建工具或 Node 运行时
- `@zealakit/datagrid`、`@zealakit/ui-engine`、`react` 与 `react-dom` 声明为 peer dependencies

## Three API levels

| API 层级 | 最适用场景 |
| --- | --- |
| **Prebuilt Components** | 以最少配置快速获得可用数据网格。 |
| **Base Components** | 构建自定义网格布局与交互行为。 |
| **Hooks & Functions** | 将网格行为集成到自定义组件和业务逻辑中。 |

三层 API 共享同一个网格实例、核心引擎、状态、交互处理器与生命周期。从 `DataGrid` 切换到 `Grid` 或 Hooks 不会改变底层模型。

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

不支持子路径导入（`/hooks`、`/components`、`/prebuilt`、`/utils`）。所有公开 API 与公开类型均从 `@zealakit/datagrid-react` 根入口导出。

## Documentation

建议从 Prebuilt Components 开始。仅在需要更精细控制时再使用 Base Components 或 Hooks & Functions。

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — 推荐起点
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — 自由组合自定义网格界面
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — 状态、命令与自定义交互
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — 各层级 API 实用示例
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — 实例方法、配置项、类型与快捷键映射

相关文档：

- [仓库总览](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md)
- [核心引擎架构](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md)
- [贡献指南](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Rendering untrusted data

所有单元格值与表头均被视为不可信输入。内置渲染器与编辑器仅以纯文本输出（React 默认转义），且所有网格组件均不接受 `dangerouslySetInnerHTML`（已从所有自定义 prop 类型中省略）。适配器绝不会根据单元格数据构造 `href`、`src`、`action` 或 `style` 值。

自定义渲染器（`cell`、`header`、编辑器）由你的代码实现，请保持同样原则：以 React children 渲染文本，对基于数据构造的 URL 做协议校验（仅允许 `https:`/`mailto:`，拒绝 `javascript:`），切勿从单元格数据注入 HTML。

复制文本粘贴到电子表格时，以 `=`、`+`、`-` 或 `@` 开头的单元格可能被当作公式执行。预构建 `DataGrid` 默认启用前缀引号防护（`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`）；Hooks 与 Base Components 默认为 `off`（`createDataGrid({ formulaGuard })`）。数字不会被修改，且内部复制粘贴会保留原始类型值。校验器与提交回调都会收到 `AbortSignal`（`context.signal`），当草稿被覆盖、会话结束或网格销毁时自动中止，便于取消网络请求。复制、剪切与粘贴均受数量限制（默认 100 000 个单元格）并报告 `too-large`。

## Quick tips for beginners & AI agents

- **记忆化 `columns`、`features` 和回调函数：** 对传入 `<DataGrid>` 的这些引用使用记忆化（或提取为组件外部常量），避免不必要的实例重建。
- **传入 `onCellsChange`：** 启用 `clipboard`（剪切/粘贴）、`history`（撤销/重做）或 `fillHandle` 时务必传入 `onCellsChange`。
- **列宽调整使用固定表格布局：** 为网格 `<table>` 添加 `table-layout: fixed; width: 0; min-width: 100%;`，确保列宽与调整句柄精确生效。
- **自动虚拟滚动：** 当 `rows.length > 1000` 时自动启用；如需在更少行数下启用，请传入 `features.virtualization: { height: 480, overscan: 5 }`。
- **查看可运行三标签页示例：** 参见 [`examples/react`](https://github.com/zealakit/datagrid/tree/main/examples/react)（`pnpm dev:react`），以及完整的 AI/专业契约 [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md)。

## A note on data ownership

网格绝不会直接修改你的 `rows`。请提供 `rows` 和 `columns`，通过 `onCellChange`/`onCellsChange` 提交变更，并更新你自己的状态。对于高级 UI，可通过 `createDataGrid` 创建一个实例并传入 Base Components 或通过 Hooks 使用。

内置模块涵盖排序、过滤、搜索、分组、树形行、分页、Fenwick 虚拟滚动、列宽/行高调整、TSV/HTML 剪贴板、撤销/重做历史、填充柄以及 CSV/布局序列化。完整范围与限制请参阅 [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) 与[仓库总览](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md#scope-and-limitations)。

## License

MIT
