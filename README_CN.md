# Zealakit Data Grid（Zealagrid）

> [English](https://github.com/zealakit/datagrid/blob/main/README.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/README_VI.md) · **中文**

Zealakit Data Grid 是一个 **headless-first** 数据网格库，提供电子表格式交互：单元格选择、区域选择、
编辑、键盘导航、剪贴板和撤销/重做。交互逻辑由库负责；数据、标记、编辑器和样式仍由应用掌控。

React adapter 通过单一入口 `@zealakit/datagrid-react` 提供三层 API：

| API 层级                | 说明                                       |
| ----------------------- | ------------------------------------------ |
| **Prebuilt Components** | 带合理默认值和便捷配置的预构建组件。       |
| **Base Components**     | 小而可组合的无头组件，用于构建自定义界面。 |
| **Hooks & Functions**   | 直接控制网格状态和行为底层 API。           |

三层共享同一个 instance 和 engine。所有公开 API 和类型都从 package root 导出；不需要也不支持
subpath import。

## 快速开始

```bash
npm install @zealakit/datagrid-react @zealakit/ui-engine
```

```tsx
import { useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const initialRows: Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text" },
] satisfies DataGridColumns<Person>;

export function PeopleGrid() {
  const [rows, setRows] = useState(initialRows);

  const handleCellChange = (change: DataGridCellChange<Person, number, string>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId ? { ...row, name: String(change.value) } : row,
      ),
    );
  };

  return (
    <DataGrid
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
      onCellChange={handleCellChange}
      aria-label="People"
    />
  );
}
```

当至少有一个 `editable` 列并提供 `onCellChange` 等 writer 时，编辑会自动启用。列类型、自定义
单元格、编辑器、feature 和 lifecycle 详见
[Prebuilt Components 指南](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/prebuilt-components.md)。

## 核心概念

- **单元格身份稳定。** 单元格是 `{ rowId, columnId }`，来自 `getRowId` 和列 ID，绝不使用数组
  index。
- **一个 grid instance。** 每个 instance 最多有一个 active cell、selected cell、range 和
  editing session。Prebuilt、Base 和 hooks UI 可以共享同一个 instance。
- **Draft 不是数据。** 编辑保存 initial value 和 draft；只有 commit callback 接受值后，应用数据
  才会改变。
- **编辑完成是显式的。** 校验在 commit 前运行。网格不会因 blur、unmount 或 scroll 自动 commit。
- **应用拥有数据。** Fetching、sorting、filtering、pagination、persistence 和 virtualization
  由应用负责。
- **渐进式使用。** 从 `DataGrid` 开始；需要更多控制时，用 Base Components 替换局部 UI，或通过
  Hooks & Functions 使用同一个 instance。

## 文档

文档网站位于 [`apps/docs`](https://github.com/zealakit/datagrid/blob/main/apps/docs)（Astro Starlight）：

```bash
pnpm sync:docs
pnpm dev:docs
```

React 文档源文件（也会同步到站点）：

- [介绍与安装](https://github.com/zealakit/datagrid/blob/main/packages/react/README_CN.md)
- [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/prebuilt-components.md)
- [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md)
- [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md)
- [示例](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/examples.md)
- [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md)

其他资源：

- [Core engine internals](https://github.com/zealakit/datagrid/blob/main/packages/core/README.md)
- [贡献指南](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)
- [Benchmarks](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)
- 其他语言：[English](https://github.com/zealakit/datagrid/blob/main/README.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/README_VI.md)

## 范围与限制

当前范围：

- 适配器：`@zealakit/datagrid-react`、`@zealakit/datagrid-vue`、`@zealakit/datagrid-svelte` 与 `@zealakit/datagrid-vanilla`，附带 `examples/{vanilla,react,vue,svelte,nextjs}` 示例。
- 没有内置 sorting、filtering、pagination、data fetching 或 formula engine。
- 没有内置 virtualizer；应用自行管理 virtual window 和 scroll container。
- Clipboard 使用 TSV 文本；不支持 HTML/rich/Excel clipboard。
- 没有 fill handle、collaborative editing、persistent history 或 time-travel history。
- Frozen layout 和 announcements 是可选 hooks，不是强制行为。
- 尚未完成 screen reader 和 hydration 的人工测试矩阵。

公开 API 见 [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md)，当前限制见上文章节。

## 许可证

MIT
