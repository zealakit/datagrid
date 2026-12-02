# @zealakit/datagrid

框架无关的无头 Zealakit Data Grid (Zealagrid) 核心引擎。不包含 DOM、React、Vue 或 Svelte 依赖 — 仅包含状态、命令和订阅机制。

> 阅读 [English](./README.md) | [Tiếng Việt](./README_VI.md)

## 安装

```bash
pnpm add @zealakit/datagrid
```

如果您使用框架适配器（`@zealakit/datagrid-react`、`@zealakit/datagrid-vue`、`@zealakit/datagrid-svelte` 或 `@zealakit/datagrid-vanilla`），请将 `@zealakit/datagrid` 与对应适配器及 `@zealakit/ui-engine` 一起安装。

## 简介

`createGridStore(options)` 为每个实例返回一个 store。适配器调用命令并读取快照；当交互状态发生变化时，store 会通知订阅者。

```ts
const store = createGridStore({
  rows,
  columns,
  getRowId,
  validateEdit,
  commitEdit,
  commitCellChanges,
});
store.selectCell({ rowId: 1, columnId: "name" });
store.getState(); // 不可变快照
```

## 模块

核心引擎按领域文件夹组织；每个文件夹都有一个 `index.ts` 并作为子路径导出（`@zealakit/datagrid/<domain>`）：

- `foundation`：`CellAddress`、相等性判断、监听器保护、`GridError` / `GridRangeError` 错误码
- `view`：列/范围/能力类型、导航顺序、单元格模型、范围几何与边界标志
- `store`：共享内核：状态、通知过程、提交状态事务
- `headers`：A/B/C 列标签、表头配置规范化
- `sizing`：基于稳定 ID 的尺寸、调整大小会话、最小/最大保护
- `selection`：活动/选中单元格、范围、整行/整列/全选
- `editing`：编辑会话、验证/提交编排、批量更改类型
- `history`：基于操作的撤销/重做
- `clipboard`：带标签的 TSV 编解码器、复制/剪切/粘贴/清除计划
- `keyboard`：规范化 `KeyboardInput` → `KeyboardResult`、按键绑定（无 DOM）
- `modules`：功能模块契约、受限模块内核、行模型视图阶段管道
- `row-model`：排序、过滤、搜索、分组、聚合、树形和分页模块
- `columns`：列可见性、排序、固定、多级表头组和弹性宽度
- `rows`：复选框行选择、详情面板、固定行和行 CRUD 计划器
- `fill`：分组写入（`transaction`、`fill`、`replace`）、序列填充、单元格级错误
- `data-source`：服务端块缓存、LRU 淘汰、占位符 ID 和乐观写入覆盖层
- `serialization`：RFC 4180 CSV 导出/导入和不受信任的布局状态清理
- `grid`：组合根（`createGridStore`）、`updateView`、运行时能力变更

## 测试

```bash
pnpm test        # 核心单元测试在 Node 中运行，无需 DOM
pnpm bench:core  # 10k 行 store/选择/范围/剪贴板基准测试
pnpm typecheck
```
