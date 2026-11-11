# Zealakit Data Grid

> [English](https://github.com/zealakit/data-grid/blob/main/README.md) · [Tiếng Việt](https://github.com/zealakit/data-grid/blob/main/README_VI.md) · **中文**

Zealakit Data Grid 是一个 **headless** 数据表格：具备电子表格的行为——选择、编辑、键盘、剪贴板、撤销——
但不接管你的 markup、CSS 或编辑器 UI。一个与框架无关的引擎，外加每个框架的一层
轻量适配器。

| 你负责                                    | 库负责                                           |
| ----------------------------------------- | ------------------------------------------------ |
| 标记（`<table>`、`<div>`、CSS）和滚动容器 | 哪个单元格处于活动、选中或正在编辑状态           |
| 行数据、存储与保存                        | 键盘导航和焦点移动                               |
| 编辑器组件（input、select、日期选择器……） | 编辑生命周期：start → validate → commit / cancel |
| 视觉反馈（状态栏、toast、高亮）           | 选择、range、clipboard 计划、undo/redo 栈        |

## 概念

- **单元格有身份。** 单元格是 `{ rowId, columnId }`，来自你的 `getRowId` 和 column
  id —— 绝不是数组下标。行可以被筛选、排序或卸载，而不会丢失选择或已打开的编辑器。
- **一个状态机。** 每个网格实例最多只有一个活动单元格、一个选中单元格、一个 range 和
  一个编辑会话。
- **草稿不是数据。** 编辑时会保留一个初始值和一个 draft。只有应用接受 commit 时，你的
  行数据才会改变。
- **明确的完成时机。** 校验在 commit 之前运行；不会因为单元格滚出视野或编辑器失去焦点
  就发生 commit。
- **细粒度更新。** 订阅按单元格进行，所以一次编辑只重新渲染那个单元格——而不是整个网格。
- **Headless。** 没有表格组件，没有打包的 CSS，没有编辑器库，没有 virtualizer
  依赖。

## 包

| Package                     | 状态       | 是什么                                |
| --------------------------- | ---------- | ------------------------------------- |
| `@zealakit/datagrid-core`   | 私有       | 与框架无关的引擎，打包进适配器        |
| `@zealakit/datagrid-react`  | 公开测试版 | React 适配器 —— 在 React 应用里安装它 |
| `@zealakit/datagrid-vue`    | 计划中     | Vue 适配器                            |
| `@zealakit/datagrid-svelte` | 计划中     | Svelte 适配器                         |

一个应用只安装一个包：适配器，它已经打包了引擎。React 是 React 适配器的 peer
dependency。

## 安装与第一个网格

```bash
npm install @zealakit/datagrid-react
```

```tsx
import {
  createDataGrid,
  useDataGridCell,
  useDataGridContainer,
  useDataGridKeyboard,
} from "@zealakit/datagrid-react";

// One instance per screen, created outside render.
const grid = createDataGrid({ rows, columns, getRowId: (row) => row.id });

// Per cell: identity in, accessible props out.
const { cellProps } = useDataGridCell(grid, { rowId, columnId });

// On the grid container: keyboard navigation, editing and focus.
const onKeyDown = useDataGridKeyboard(grid);
const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount });
```

这段代码使用 React 适配器，因为它是第一个实现的适配器。每个适配器都暴露相同的形状：
创建一个实例，给每个单元格它的身份，展开适配器返回的 props，然后渲染你自己的 markup。

## 文档

每个包的 README 都是该框架的权威说明——安装、教程、编辑器契约和 API 速查表。

- **English** — [React guide and API](https://github.com/zealakit/data-grid/blob/main/packages/react/README.md)
- **Tiếng Việt** — [Hướng dẫn React và API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_VI.md)
- **中文** — [React 使用指南与 API](https://github.com/zealakit/data-grid/blob/main/packages/react/README_CN.md)
- **Contributors** — [Core internals](https://github.com/zealakit/data-grid/blob/main/packages/core/README.md), [contributing](https://github.com/zealakit/data-grid/blob/main/CONTRIBUTING.md), [benchmarks](https://github.com/zealakit/data-grid/blob/main/benchmarks/README.md)

## 状态

Zealakit Data Grid v1.0：React 适配器覆盖编辑、选择、range、dynamic data view、capability/read-only、
带列级 codec 的 clipboard、history、sizing、无障碍播报和 frozen layout。已在 React 19 和 18
以及 TypeScript 5.9 下验证；见
[发布就绪情况](https://github.com/zealakit/data-grid/blob/main/RELEASE_READINESS.md)。
填充柄、富文本/Excel clipboard、协作/持久 history、排序/筛选、内置 virtualizer 以及
Vue/Svelte 适配器尚未实现。

## 许可证

MIT
