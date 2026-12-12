# Zealakit Data Grid (Zealagrid)

[English](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（**Zealagrid**）是一个**无头优先（headless-first）、支持电子表格级交互**的数据网格库，基于统一的框架无关核心引擎构建。它内置键盘导航、单元格与区域选择、支持异步校验的内联编辑、TSV/HTML 剪贴板、撤销/重做历史、填充柄（fill handle）、排序、过滤、搜索、分组、树形行、分页、虚拟滚动、列宽/行高调整以及 CSV/布局导出，同时数据、DOM 结构、编辑器和样式 100% 由应用自主掌控。

状态：**`1.0.0-beta.4` — Beta 预发布版本；在 `1.0.0` 之前 API 可能会调整。**

> **Note**
> `@zealakit/datagrid` 及其框架适配器（`react`、`vue`、`svelte`、`vanilla`）不附带任何必需的 CSS 主题，也绝不会直接修改你的 `rows`。请安装 `@zealakit/datagrid`、对应框架适配器以及 `@zealakit/ui-engine`。

## Packages (`v1.0.0-beta.4`)

安装 `@zealakit/datagrid` 用于无头核心用法，或安装对应技术栈的适配器，并同时安装 `@zealakit/datagrid` 和 `@zealakit/ui-engine`（仅用于无障碍实时播报 `announce` 和浮层/Escape 栈 `createLayer`，不包含任何样式或主题）：

| 包名 | 技术栈 | 安装命令 | 文档与 AI Skill |
| --- | --- | --- | --- |
| [`@zealakit/datagrid`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md) | Headless Core (TS/JS) | `pnpm add @zealakit/datagrid` | [Core 文档](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md) |
| [`@zealakit/datagrid-react`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) | React 18 & 19 | `pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine` | [React Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) |
| [`@zealakit/datagrid-vue`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.zh-CN.md) | Vue 3.5+ | `pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine` | [Vue Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) |
| [`@zealakit/datagrid-svelte`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md) | Svelte 5 | `pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine` | [Svelte Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) |
| [`@zealakit/datagrid-vanilla`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.zh-CN.md) | Vanilla DOM / TS | `pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine` | [Vanilla Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md) |

## Three Progressive API Levels

每个框架适配器都在同一个网格实例和引擎之上提供三层 API：

| API 层级 | 适用场景 |
| --- | --- |
| **1. Prebuilt `<DataGrid>`** | 60 秒快速上手，开箱即用的默认交互和功能开关。 |
| **2. Base `<Grid*>` Components** | 完全掌控标记结构、样式（Tailwind、shadcn/ui、CSS）与自定义编辑器。 |
| **3. Hooks / Composables / Runes / Imperative** | 直接订阅网格状态、构建自定义工具栏与无头集成。 |

## 60-Second Quick Start (React)

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

```tsx
import { useCallback, useMemo, useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const INITIAL_ROWS: Person[] = [
  { id: 1, name: "Ada Lovelace", role: "Engineer" },
  { id: 2, name: "Grace Hopper", role: "Admiral" },
];

const COLUMNS = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text", editable: true },
] satisfies DataGridColumns<Person>;

export function PeopleGrid() {
  const [rows, setRows] = useState(INITIAL_ROWS);
  const getRowId = useCallback((row: Person) => row.id, []);
  const features = useMemo(() => ({ editing: true, sorting: true, history: true }), []);

  const handleCellChange = useCallback((change: DataGridCellChange<Person, number, unknown>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId
          ? { ...row, [change.cell.columnId]: String(change.value ?? "") }
          : row,
      ),
    );
  }, []);

  return (
    <DataGrid
      rows={rows}
      columns={COLUMNS}
      getRowId={getRowId}
      onCellChange={handleCellChange}
      features={features}
      aria-label="People"
    />
  );
}
```

使用 Vue、Svelte 或 Vanilla DOM？请直接查看 [`docs/packages/vue/overview.zh-CN.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.zh-CN.md)、[`docs/packages/svelte/overview.zh-CN.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md) 或 [`docs/packages/vanilla/overview.zh-CN.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.zh-CN.md)。

## Key Concepts

- **稳定的单元格标识：** 每个单元格通过 `{ rowId, columnId }`（来自 `getRowId` 与列 ID）唯一标识，绝不依赖数组下标。
- **单一网格实例：** 每个实例最多只有一个激活单元格、一个选区和一个编辑会话。预构建、基础组件与 Hook/Composable 共享同一实例。
- **草稿与数据隔离：** 编辑会话独立保存 `initialValue` 和 `draftValue`，仅在 `onCellChange` 或 `onCellsChange` 提交成功后更新应用数据。
- **显式编辑生命周期：** 提交前运行同步/异步校验（支持 `AbortSignal` 取消），绝不会在失焦、卸载或滚动时静默提交。
- **应用掌控数据与样式：** 网格绝不直接修改你的 `rows`，且不强制附带任何 CSS 主题。
- **内置模块化管线：** 按需启用 `sorting`、`filtering`、`search`、`grouping`、`tree`、`pagination`、`columnLayout`、`rows`、服务端块缓存 `dataSource`、Fenwick 虚拟滚动 `virtualization`、`clipboard`、`history`、`fillHandle` 与 CSV/布局导出。

## Runnable Examples

每个示例均为完整的三标签页演示（预构建、基础组件 + 自定义校验、1,000+ 行性能基准）：

```bash
pnpm install
pnpm dev:react    # examples/react   (React + React Hook Form + Zod)
pnpm dev:nextjs   # examples/nextjs  (Next.js App Router)
pnpm dev:vue      # examples/vue     (Vue 3 + VeeValidate)
pnpm dev:svelte   # examples/svelte  (Svelte 5 Runes)
pnpm dev:vanilla  # examples/vanilla (Framework-free DOM + Zod)
```

## Documentation & Specifications

### User & Framework Guides

- [React 中文指南](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) · [Prebuilt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md)
- [Vue 中文指南](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.zh-CN.md)
- [Svelte 中文指南](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.zh-CN.md)
- [Vanilla 中文指南](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.zh-CN.md)

### AI Skills & Technical Specs

- 框架 AI Skills：[`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) · [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) · [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) · [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)
- 架构与产品规范：[`docs/specs/brd/brd.zh-CN.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/brd/brd.zh-CN.md) · [`docs/specs/spec/spec.zh-CN.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/spec/spec.zh-CN.md) · [`docs/specs/a11y-matrix/a11y-matrix.zh-CN.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/a11y-matrix/a11y-matrix.zh-CN.md) · [`docs/packages/core/overview.zh-CN.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md)
- 贡献与基准测试：[`CONTRIBUTING.md`](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md) · [`AGENTS.md`](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) · [`benchmarks/README.md`](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)

## Scope and Limitations

- **已包含：** 4 个公开适配器（`react`、`vue`、`svelte`、`vanilla`）、模块化行/列管线（`sorting`、`filtering`、`search`、`grouping`、`tree`、`pagination`、`columnLayout`、`rows`）、服务端块缓存（`dataSource`）、内置 Fenwick 虚拟滚动（`useDataGridVirtualizer` 及预构建超过 1,000 行自动开启）、带公式防护（`formulaGuard`）的 TSV & HTML `<table>` 剪贴板、基于操作的撤销/重做、填充柄、列宽/行高调整、TanStack Table 互操作以及 CSV/布局序列化。
- **超出 `v1.0.0-beta.4` 范围：** 内置 XLSX 二进制写入器（应用可通过 `getDataGridExportMatrix` 自行生成 XLSX）、多选区（multi-range）、协同编辑或持久化历史（仅内存撤销/重做），以及同时启用 `grouping` + `tree`（`DG0011`）。

## License

MIT
