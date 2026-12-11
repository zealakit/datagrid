# Zealakit Data Grid (Zealagrid)

[English](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid (**Zealagrid**) — это **headless-first таблица с возможностями электронных таблиц**, построенная вокруг единого независимого от фреймворка ядра. Она предоставляет навигацию с клавиатуры, выделение ячеек и диапазонов, встроенное редактирование с асинхронной валидацией, буфер обмена TSV/HTML, историю undo/redo, маркер заполнения (fill handle), сортировку, фильтрацию, поиск, группировку, древовидные строки, пагинацию, виртуализацию, изменение размеров столбцов/строк и экспорт в CSV/layout — при этом данные, разметка, редакторы и стили на 100% принадлежат приложению.

Статус: **`1.0.0-beta.3` — бета-версия; API может измениться до `1.0.0`.**

> **Note**
> `@zealakit/datagrid` и его адаптеры для фреймворков (`react`, `vue`, `svelte`, `vanilla`) не содержат обязательных CSS-тем и никогда не изменяют ваш массив `rows`. Установите `@zealakit/datagrid`, нужный адаптер и `@zealakit/ui-engine`.

## Packages (`v1.0.0-beta.3`)

Установите `@zealakit/datagrid` для headless-использования или установите адаптер вашего фреймворка вместе с `@zealakit/datagrid` и `@zealakit/ui-engine` (используется исключительно для объявлений доступности live-region и стека оверлеев/Escape — без стилей):

| Пакет | Стек | Установка | Руководство и AI Skill |
| --- | --- | --- | --- |
| [`@zealakit/datagrid`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md) | Headless Core (TS/JS) | `pnpm add @zealakit/datagrid` | [Core Guide](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md) |
| [`@zealakit/datagrid-react`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) | React 18 & 19 | `pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine` | [React Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) |
| [`@zealakit/datagrid-vue`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ru-RU.md) | Vue 3.5+ | `pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine` | [Vue Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) |
| [`@zealakit/datagrid-svelte`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md) | Svelte 5 | `pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine` | [Svelte Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) |
| [`@zealakit/datagrid-vanilla`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ru-RU.md) | Vanilla DOM / TS | `pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine` | [Vanilla Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md) |

## Three Progressive API Levels

Каждый адаптер фреймворка предоставляет одинаковые три уровня поверх одного общего экземпляра движка:

| Уровень API | Для чего подходит |
| --- | --- |
| **1. Prebuilt `<DataGrid>`** | Готовая таблица за 60 секунд с разумными настройками по умолчанию и флагами функций. |
| **2. Base `<Grid*>` Components** | Полный контроль над разметкой, стилями (Tailwind, shadcn/ui, CSS) и пользовательскими редакторами. |
| **3. Hooks / Composables / Runes / Imperative** | Прямые реактивные подписки, пользовательские панели инструментов и headless-интеграция. |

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

Используете Vue, Svelte или Vanilla DOM? Переходите к [`docs/packages/vue/overview.ru-RU.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ru-RU.md), [`docs/packages/svelte/overview.ru-RU.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md) или [`docs/packages/vanilla/overview.ru-RU.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ru-RU.md).

## Key Concepts

- **Стабильная идентификация ячеек:** Каждая ячейка определяется как `{ rowId, columnId }` из `getRowId` и ID столбца — никогда по индексу массива.
- **Один экземпляр таблицы:** На один экземпляр приходится не более одной активной ячейки, одного диапазона выделения и одной сессии редактирования. Prebuilt, Base и hook/composable UI разделяют один и тот же экземпляр.
- **Черновики — не данные:** Редактирование хранит `initialValue` и `draftValue` внутри сессии. Ваши `rows` обновляются только при подтверждении через `onCellChange` или `onCellsChange`.
- **Явное редактирование:** Синхронная и асинхронная валидация выполняется перед коммитом (с отменой через `AbortSignal`). Таблица никогда не сохраняет данные неявно при потере фокуса, размонтировании или прокрутке.
- **Данные и стили принадлежат приложению:** Таблица никогда не мутирует ваши строки и не поставляет обязательных CSS-тем.
- **Встроенный модульный конвейер:** Подключайте по необходимости `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, серверный блочный кеш `dataSource`, виртуализацию Fenwick `virtualization`, `clipboard`, `history`, `fillHandle` и экспорт CSV/layout.

## Runnable Examples

Каждый пример — полноценное приложение с 3 вкладками (Prebuilt, Base + пользовательская валидация и бенчмарк на 1 000+ строк):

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

- [React Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) · [Prebuilt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)
- [Vue Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ru-RU.md)
- [Svelte Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ru-RU.md)
- [Vanilla Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ru-RU.md)

### AI Skills & Technical Specs

- AI Skills по фреймворкам: [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) · [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) · [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) · [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)
- Архитектура и спецификации: [`docs/specs/brd/brd.ru-RU.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/brd/brd.ru-RU.md) · [`docs/specs/spec/spec.ru-RU.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/spec/spec.ru-RU.md) · [`docs/specs/a11y-matrix/a11y-matrix.ru-RU.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/a11y-matrix/a11y-matrix.ru-RU.md) · [`docs/packages/core/overview.ru-RU.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md)
- Для контрибьюторов и бенчмарки: [`CONTRIBUTING.md`](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md) · [`AGENTS.md`](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) · [`benchmarks/README.md`](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)

## Scope and Limitations

- **Включено:** 4 публичных адаптера (`react`, `vue`, `svelte`, `vanilla`), модульный конвейер строк/столбцов (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`), серверный блочный кеш (`dataSource`), встроенная виртуализация Fenwick (`useDataGridVirtualizer` и автоматическая виртуализация в Prebuilt при более 1 000 строк), буфер обмена TSV & HTML `<table>` с защитой формул (`formulaGuard`), отмена/повтор на основе операций, маркер заполнения, изменение размеров столбцов/строк, совместимость с TanStack Table и сериализация CSV/layout.
- **Вне области `v1.0.0-beta.3`:** Встроенный бинарный генератор XLSX (приложения формируют XLSX через `getDataGridExportMatrix`), выбор нескольких несмежных диапазонов (multi-range), совместное редактирование или персистентная история (только undo/redo в памяти) и одновременное включение `grouping` + `tree` (`DG0011`).

## License

MIT
