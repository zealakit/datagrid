# @zealakit/datagrid-react

> [English](https://github.com/zealakit/datagrid/blob/main/packages/react/README.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/README_VI.md) · **中文**

Zealakit Data Grid（Zealagrid）的 React adapter。它提供电子表格式交互行为 —— 单元格选择、区域选择、编辑、
键盘导航、剪贴板和撤销/重做 —— 数据、标记、编辑器和视觉样式仍由应用负责。

与框架无关的 engine 已打包在此 package 中。React 和 React DOM 是 peer dependency；只需安装
`@zealakit/datagrid-react`。

## 安装

```bash
npm install @zealakit/datagrid-react @zealakit/ui-engine
```

要求：

- React 和 React DOM `^18.0.0 || ^19.0.0`
- 支持 ESM 的 bundler 或 Node runtime
- 除 React 和 React DOM 外无运行时依赖（Prebuilt context menu portal 使用）
- Core 已打包，不要安装 `@zealakit/datagrid-core`

## 三层 API

| API 层级                | 适用场景                                 |
| ----------------------- | ---------------------------------------- |
| **Prebuilt Components** | 以最少配置获得可工作的网格。             |
| **Base Components**     | 构建自定义网格布局和行为。               |
| **Hooks & Functions**   | 将网格行为集成到自定义组件和应用逻辑中。 |

三层共享同一个 instance、Core engine、state、interaction handler 和 lifecycle。从 `DataGrid`
切换到 `Grid` 或 hooks 不会改变底层模型。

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

不支持 subpath import（`/hooks`、`/components`、`/prebuilt`、`/utils`）。所有公开 API 和类型
都从 `@zealakit/datagrid-react` 获取。

## 文档

建议从 Prebuilt Components 开始，只有在需要更多控制时才转到 Base Components 或
Hooks & Functions。

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/prebuilt-components.md) — 推荐起点
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md) — 组合自定义网格 UI
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md) — 状态、命令和自定义行为
4. [示例](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/examples.md) — 各 API 层级的实用示例
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md) — instance 方法、选项、类型和键盘映射

相关文档：

- [仓库概览](https://github.com/zealakit/datagrid/blob/main/README_CN.md)
- [Core engine internals](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md)
- [贡献指南](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## 数据所有权说明

网格不会修改你的 rows。传入 `rows` 和 `columns`，通过 `onCellChange`/`onCellsChange` 提交变更，
然后更新应用状态。需要高级 UI 时，用 `createDataGrid` 创建一个 instance，传给 Base Components
或通过 hooks 使用。

已知限制（包括没有内置 sorting、filtering、pagination 和 virtualization）记录在
[API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md) 和
[仓库 README](https://github.com/zealakit/datagrid/blob/main/README_CN.md) 中。

## 许可证

MIT
