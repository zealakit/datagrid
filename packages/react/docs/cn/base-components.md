# 基础组件（Base Components）

[English](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/base-components.md) · **中文**

[介绍](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) · [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/prebuilt-components.md) · **Base Components** · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md) · [示例](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md)

本页介绍 Zealakit Data Grid（Zealagrid）的 Base Components 层级。

## Base Components 提供什么

Base Components 是连接 grid instance 与 DOM 的小型 headless React primitive。它们提供结构、
ARIA、focus、keyboard、pointer、clipboard 和 resize 集成，但不强加表格布局或视觉设计。

- 应用拥有 markup、CSS 和外围 UI。
- 可与 [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md) 组合。
- 与 Prebuilt Components 使用同一个 `DataGrid` instance 和 Core engine。
- 不创建第二套 state store 或 interaction implementation。

## 组件参考

| 组件                         | 说明                                                                         | 常见用途                |
| ---------------------------- | ---------------------------------------------------------------------------- | ----------------------- |
| `Grid`                       | Root container；安装 keyboard、pointer range、clipboard，提供 grid context。 | 网格根节点。            |
| `GridHeader`                 | Header row group。                                                           | 列表头。                |
| `GridHeaderRow`              | 带 row ARIA props 的 header row。                                            | 表头布局。              |
| `GridBody`                   | Body row group。                                                             | 数据行。                |
| `GridRow`                    | 带 row lookup、size state 和 render state 的数据行。                         | 行组合。                |
| `GridCell`                   | 带 identity、selection、editing、focus 和 ARIA state 的单元格。              | 单元格渲染。            |
| `GridColumnHeader`           | 带 column lookup 和 size state 的列表头。                                    | 表头单元格。            |
| `GridSelectableColumnHeader` | 带列选择交互的列表头。                                                       | 电子表格表头。          |
| `GridRowHeader`              | 带行选择和可选 resize affordance 的行表头。                                  | 行 gutter。             |
| `GridCornerHeader`           | 角落/全选表头。                                                              | 行表头 gutter 的角落。  |
| `GridColumnResizeHandle`     | 无头列宽调整 handle。                                                        | 自定义列宽调整。        |
| `GridRowResizeHandle`        | 无头行高调整 handle。                                                        | 自定义行高调整。        |
| `GridEditor`                 | 为最近的 cell 或指定 cell 挂载当前 editor。                                  | Editor slot。           |
| `DataGridEditor`             | 针对特定 cell 的独立 editor slot。                                           | 自定义 editor overlay。 |

所有 Base Components 都是公开的，并从 package root 导出。内部 context 和 helper 不属于公开 API。

## 组合示例

```tsx
import {
  createDataGrid,
  Grid,
  GridHeader,
  GridHeaderRow,
  GridColumnHeader,
  GridBody,
  GridRow,
  GridCell,
  GridEditor,
} from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const rows: readonly Person[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const grid = createDataGrid<Person, number, string>({
  rows,
  columns: [
    { id: "name", getValue: (row) => row.name },
    { id: "role", getValue: (row) => row.role },
  ],
  getRowId: (row) => row.id,
});

export function BaseGrid() {
  return (
    <Grid
      instance={grid}
      as="table"
      rowCount={rows.length + 1}
      columnCount={grid.columns.length}
      aria-label="People"
    >
      <GridHeader as="thead">
        <GridHeaderRow as="tr" rowIndex={1}>
          {grid.columns.map((column, index) => (
            <GridColumnHeader
              key={column.id}
              as="th"
              columnId={column.id}
              columnIndex={index + 1}
              scope="col"
            >
              {String(column.id)}
            </GridColumnHeader>
          ))}
        </GridHeaderRow>
      </GridHeader>
      <GridBody as="tbody">
        {rows.map((row, rowIndex) => (
          <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={rowIndex + 2}>
            {grid.columns.map((column, columnIndex) => (
              <GridCell key={column.id} as="td" columnId={column.id} columnIndex={columnIndex + 1}>
                {({ value, editing }) => (editing ? <GridEditor /> : String(value))}
              </GridCell>
            ))}
          </GridRow>
        ))}
      </GridBody>
    </Grid>
  );
}
```

`Grid` 注册 container 并安装 interaction bridge。子组件从内部 component context 读取同一个
instance；不需要 provider 或 global singleton。

## 自定义 UI

- 使用 `as` 选择 table element（`table`、`tr`、`td`、`th` 等）或带正确 ARIA 结构的 `div`。
- 在 `GridRow`、`GridColumnHeader`、`GridCell`、`GridRowHeader` 上使用 render-function children
  根据 state 渲染内容。
- 在 `GridCell` 上使用 `customProps` 传入 state-aware 属性。网格管理的 identity、role、tab stop、
  selection/readonly ARIA、`id` 和 cell marker 不能被覆盖。
- 使用 `className` 和 `style` 做展示。网格不附带强制 CSS 或 design system。
- 组件在 React 18 和 React 19 上 forward ref。`Grid` 和 `GridCell` 会把用户 ref 与内部
  container/cell ref 组合。

```tsx
<GridCell columnId="status">
  {({ value, active, editing }) =>
    editing ? <GridEditor /> : <StatusBadge value={value} active={active} />
  }
</GridCell>;
```

### Prop 优先级

1. Managed behavior 优先：identity、role、tab stop、selection/readonly ARIA、index、cell marker、
   resize ARIA 和 managed handler。
2. 用户 event handler 先执行；除非调用 `preventDefault()`，否则 managed handler 随后执行。
3. `className` 和 `style` 合并；冲突时用户 style 优先。
4. 用户 ref 与内部 ref 组合。
5. 其他安全 DOM 属性（`aria-label`、`aria-describedby`、`data-*` 等）会被转发。
6. 组件专用 prop（`as`、`rowId`、`columnId`、`columnIndex`、`customProps`）不会转发到 DOM。

## 与 hooks 组合

在同一个 tree 或任何需要 instance 的地方使用 hooks：

```tsx
import { useDataGridSelection } from "@zealakit/datagrid-react";
import type { DataGrid } from "@zealakit/datagrid-react";

type Person = { id: number; name: string };

function SelectionSummary({ grid }: { grid: DataGrid<Person, number, string> }) {
  const { activeCell, selectedCell } = useDataGridSelection(grid);
  return (
    <p>
      Active: {activeCell ? `${activeCell.rowId}/${activeCell.columnId}` : "none"} · Selected:{" "}
      {selectedCell ? `${selectedCell.rowId}/${selectedCell.columnId}` : "none"}
    </p>
  );
}
```

完整 reference 见 [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/hooks-and-functions.md)，完整组合示例见
[示例](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/examples.md)。

## 从 Prebuilt 迁移

Prebuilt `DataGrid` 本身由这些组件组合而成。需要替换 table root、行结构、表头布局、单元格内容或
editor 位置时，转到 Base Components。Instance contract 不变；也可以通过 `onGridReady` 共享
instance，混用 Prebuilt 和 Base UI。
