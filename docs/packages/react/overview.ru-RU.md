# @zealakit/datagrid-react

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Адаптер React для Zealakit Data Grid (Zealagrid). Обеспечивает поведение уровня табличного редактора — выделение, диапазоны, редактирование, клавиатурную навигацию, буфер обмена и отмену/повтор — оставляя данные, разметку, редакторы и визуальные стили под контролем приложения.

Базовый движок (`@zealakit/datagrid`) и `@zealakit/ui-engine` (используется исключительно для объявлений доступности live-region и стека наложений/Escape) объявлены как peer dependencies наряду с React и React DOM. Общая среда DOM (`@zealakit/datagrid-dom`) является приватной и автоматически включена в сборку этого адаптера.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

Требования:

- React и React DOM `^18.0.0 || ^19.0.0`
- `@zealakit/ui-engine` `^1.0.0-beta.3` (объявления доступности и слой наложений)
- Сборщик или среда выполнения Node с поддержкой ESM
- `@zealakit/datagrid`, `@zealakit/ui-engine`, `react` и `react-dom` объявлены как peer dependencies

## Three API levels

| Уровень API | Оптимален для |
| --- | --- |
| **Prebuilt Components** | Быстрого запуска рабочей таблицы с минимальной настройкой. |
| **Base Components** | Построения собственной разметки и поведения таблицы. |
| **Hooks & Functions** | Интеграции поведения таблицы в собственные компоненты и логику приложения. |

Все три уровня используют один и тот же экземпляр таблицы, базовый движок, состояние, обработчики взаимодействия и жизненный цикл. Переход от `DataGrid` к `Grid` или хукам не меняет базовую модель.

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

Импорты из подпутей (`/hooks`, `/components`, `/prebuilt`, `/utils`) не поддерживаются. Все публичные API и типы доступны из `@zealakit/datagrid-react`.

## Documentation

Начните с Prebuilt Components. Переходите к Base Components или Hooks & Functions только тогда, когда требуется больше контроля.

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — рекомендуемая отправная точка
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — композиция собственного UI таблицы
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — состояние, команды и пользовательское поведение
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — практические примеры для каждого уровня API
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — методы экземпляра, опции, типы и карта клавиш

Связанные материалы:

- [Обзор репозитория](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md)
- [Внутреннее устройство Core](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md)
- [Руководство по участию](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Rendering untrusted data

Значения ячеек и заголовки считаются недоверенными данными. Встроенные рендереры и редакторы выводят их как текст (React экранирует текст по умолчанию), и ни один компонент таблицы не принимает `dangerouslySetInnerHTML` (он исключен из каждого пользовательского типа пропсов). Адаптер никогда не формирует значения `href`, `src`, `action` или `style` из данных ячеек.

Пользовательские рендереры (`cell`, `header`, редакторы) — это ваш код, поэтому придерживайтесь того же правила: рендерьте значения как React children, проверяйте любые URL, сформированные из данных (разрешайте `https:`/`mailto:` и отклоняйте `javascript:`), и никогда не вставляйте HTML из значений ячеек.

Скопированный текст может быть вставлен в электронные таблицы, которые могут выполнять ячейки, начинающиеся с `=`, `+`, `-` или `@`, как формулы. Готовый `DataGrid` по умолчанию экранирует такой текст префиксной кавычкой (`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`); хуки и Base Components по умолчанию используют `off` (`createDataGrid({ formulaGuard })`). Числа никогда не изменяются, а типизированное значение сохраняется при внутреннем копировании и вставке. Валидаторы и обработчики фиксации получают `AbortSignal` (`context.signal`), который прерывается при замене черновика, завершении сеанса или уничтожении таблицы, позволяя отменять сетевые запросы. Копирование, вырезание и вставка ограничены (по умолчанию 100 000 ячеек) и возвращают `too-large`.

## Quick tips for beginners & AI agents

- **Мемоизируйте `columns`, `features` и колбэки**, передаваемые в `<DataGrid>` (или выносите константы за пределы компонента), чтобы избежать лишнего пересоздания экземпляра.
- **Передавайте `onCellsChange`** при включении `clipboard` (вырезание/вставка), `history` (отмена/повтор) или `fillHandle`.
- **Фиксированная разметка таблицы для изменения размера:** Добавьте `table-layout: fixed; width: 0; min-width: 100%;` для `<table>` вашей таблицы, чтобы ширина столбцов и маркеры изменения размера работали точно.
- **Автовиртуализация** включается автоматически при `rows.length > 1000`; передайте `features.virtualization: { height: 480, overscan: 5 }` для включения виртуализации на меньших наборах данных.
- **Изучите запускаемый пример с 3 вкладками** в [`examples/react`](https://github.com/zealakit/datagrid/tree/main/examples/react) (`pnpm dev:react`) и полный контракт для AI/профессионалов в [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md).

## A note on data ownership

Таблица никогда не мутирует ваши `rows`. Передавайте `rows` и `columns`, фиксируйте изменения через `onCellChange`/`onCellsChange` и обновляйте собственное состояние. Для сложного UI создайте один экземпляр через `createDataGrid` и передайте его в Base Components или используйте через хуки.

Встроенные модули охватывают сортировку, фильтрацию, поиск, группировку, древовидные строки, пагинацию, виртуализацию Fenwick, изменение размера столбцов/строк, буфер обмена TSV/HTML, историю отмены/повтора, маркер заполнения и сериализацию CSV/макета. Полный объем возможностей и ограничения смотрите в [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) и [обзоре репозитория](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md#scope-and-limitations).

## License

MIT
