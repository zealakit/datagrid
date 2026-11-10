# Data Grid

> [English](https://github.com/zealakit/data-grid/blob/main/README.md) · [Tiếng Việt](https://github.com/zealakit/data-grid/blob/main/README_VI.md) · **中文**

一个面向 React 的小巧 headless 数据表格。**表格由你来渲染** —— 标记、样式、编辑器和滚动容器都归你。
库只负责行为：状态、键盘、编辑、选择、剪贴板和历史。

```tsx
import {
  createDataGrid,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/data-grid-react";

const grid = createDataGrid({ rows, columns, getRowId: (row) => row.id });

function Cell({ rowId, columnId }) {
  const { cellProps } = useDataGridCell(grid, { rowId, columnId });
  return <td {...cellProps}>{/* your content */}</td>;
}
```

## 为什么选择它

- **稳定的标识。** 单元格由 `{ rowId, columnId }` 标识，绝不使用数组下标，因此筛选、排序和虚拟化之后，
  选择和编辑仍然落在正确的单元格上。
- **单一状态机。** 每个网格只有一个活动单元格、一个选择、一个编辑会话。没有需要同步的重复状态。
- **显式的编辑。** 校验在提交之前运行；草稿绝不会写进你的行数据；失焦或卸载时不会提交任何内容。
- **细粒度更新。** 按单元格订阅：一次编辑只重新渲染该单元格，而不是整个网格。
- **默认可访问。** `role="grid"`、roving tab index、真实焦点，ARIA 属性由你提供的数据生成。
- **Headless。** 没有 CSS，没有表格组件，没有编辑器库，没有虚拟化依赖。

## Packages

| Package                      | 状态                        | 是什么                           |
| ---------------------------- | --------------------------- | -------------------------------- |
| `@zealakit/data-grid-react`  | 公开测试版 (`1.0.0-beta.1`) | React 适配器 —— 你安装的那个包   |
| `@zealakit/data-grid-core`   | 私有                        | 与框架无关的引擎，会打包进适配器 |
| `@zealakit/data-grid-vue`    | 计划中                      | Vue 适配器骨架                   |
| `@zealakit/data-grid-svelte` | 计划中                      | Svelte 适配器骨架                |

## 安装

```bash
pnpm add @zealakit/data-grid-react@beta react
```

React 是 peer dependency (`^18 || ^19`)。core 已经打包进来 —— 不要单独安装。

## 文档

| 指南                                                                                                                                                           | 语言     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| [React guide & API](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md)                                                                  | 英文     |
| [Hướng dẫn React & API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_VI.md)                                                           | 越南语   |
| [React 使用指南与 API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_CN.md)                                                            | 简体中文 |
| [Core 内部实现（面向贡献者）](https://github.com/zealakit/data-grid/blob/main/packages/core/README.md)                                                         | 英文     |
| [参与贡献](https://github.com/zealakit/data-grid/blob/main/CONTRIBUTING.md) · [基准测试](https://github.com/zealakit/data-grid/blob/main/benchmarks/README.md) | 英文     |

先看 React 指南按步骤上手，再把它的 API 速查表当作参考。Core 指南解释底层发生了什么以及为什么。

## 状态

Beta：React API 在编辑、选择、剪贴板和历史上功能完整，并已在 React 19 和 18、TypeScript 7 和 5.9
下验证。尚未发布到 `latest`；见[发布就绪情况](https://github.com/zealakit/data-grid/blob/main/RELEASE_READINESS.md)。
填充柄、富文本/Excel 剪贴板格式、协作历史以及 Vue/Svelte 适配器尚未实现。

## License

MIT
