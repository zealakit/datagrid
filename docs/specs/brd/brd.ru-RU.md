# Business Requirements Document (BRD) — Zealakit Data Grid (Zealagrid)

## 1. Document Metadata & Release Context

- **Продукт:** Zealakit Data Grid (`zealakit-datagrid` / Zealagrid)
- **Основной публичный пакет:** `@zealakit/datagrid-react` (`v1.0.0-beta.1`, лицензия MIT, ESM, `"sideEffects": false`)
- **Встроенные приватные пакеты (vendored):** `@zealakit/datagrid`, `@zealakit/datagrid-dom` (упаковываются в `dist/vendor/{core,dom}` при сборке пакета; никогда не публикуются отдельно)
- **Соседние пакеты-адаптеры:** `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, `@zealakit/datagrid-vanilla` (статус публикации см. в разделе 8)
- **Обязательные peer-зависимости:** `react` (`^18.0.0 || ^19.0.0`), `react-dom` (`^18.0.0 || ^19.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.1`)
- **Базовый стек среды выполнения и рабочего пространства:** Node `>=22.12.0`, `pnpm@12.14.0`, исходный код только на TypeScript (`^7.0.2`)
- **Этап жизненного цикла релиза:** **Phase 13 — валидация релиз-кандидата `v1.0.0-beta.1`** (режим prerelease активен в [`.changeset/pre.json`](../../../.changeset/pre.json) с `"tag": "beta"`).

---

## 2. Product Vision & Positioning

Zealakit Data Grid — это **headless-first React-таблица данных с возможностями электронной таблицы**. Таблица берёт на себя всю механику взаимодействия электронной таблицы — логическую идентификацию ячеек, выделение, геометрию диапазонов, сессии редактирования, навигацию с клавиатуры, буфер обмена, заполнение/замену, историю undo/redo, модульные конвейеры строк/столбцов и индексацию виртуализации — тогда как код приложения сохраняет полный контроль над получением/изменением данных, DOM-разметкой, стилизацией/темизацией и пользовательскими редакторами.

### Key Positioning Pillars

1. **Прогрессивный трёхуровневый API из единой точки входа (`@zealakit/datagrid-react`)**
   - **Prebuilt-компоненты (`<DataGrid>`)**: готовые разметка и поведение поверх декларативных `features` (управляемый режим) или внешнего `instance` (внешний режим).
   - **Base-компоненты (`<Grid>`, `<GridHeader>`, `<GridBody>`, `<GridRow>`, `<GridCell>`, `<DataGridEditor>` и др.)**: нестилизованные, пробрасывающие `ref` компонуемые примитивы, которые защищают управляемые ARIA-атрибуты и атрибуты идентификации, оставляя разметку и стили потребителю.
   - **Хуки и функции (`createDataGrid`, `useDataGrid*`, вспомогательные функции для пропсов)**: прямой программный доступ и доступ на базе `useSyncExternalStore` к состоянию таблицы, командам, размерам, буферу обмена, истории, модулям строк/столбцов, экспорту и сохранению раскладки.
   - Все три уровня работают поверх **одного и того же экземпляра `DataGrid`** и могут сочетаться на одной странице или в одной таблице без дублирования состояния.

2. **Минимальная, сфокусированная интеграция `@zealakit/ui-engine`**
   - `@zealakit/ui-engine` используется строго для межкомпонентной инфраструктуры страницы: общестраничных объявлений live-region для программ чтения с экрана (`announce`) и координации стека Escape/оверлеев (`createLayer`).
   - `@zealakit/ui-engine` **не является** системой стилизации, провайдером тем или набором визуальных компонентов для таблицы.

3. **Первоклассное удобство для разработчиков и AI-агентов программирования**
   - **Для разработчиков:** отсутствие обязательных subpath-импортов, вывод типов TypeScript для определений столбцов и операций записи, встроенные пакеты сообщений i18n (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`) и диагностика времени выполнения в dev-режиме (например, предупреждение `columns-identity-churn`).
   - **Для AI-агентов программирования:** детерминированные инварианты состояния, явные коды ошибок (`DG0001`–`DG0012`), чёткие запрещённые паттерны вызовов и однозначные правила границ, контролируемые автоматическими скриптами репозитория (`check:domains`, `check:isolation`, `api:check`, `validate:package`, `validate:tree-shaking`).

---

## 3. Target Personas & Core Use Cases

### 3.1 Target Personas

| Персона | Основной уровень входа | Цели и ключевые задачи | Типичные ошибки и ограничения |
| --- | --- | --- | --- |
| **React-разработчик (быстрый старт / начальный уровень)** | Prebuilt `<DataGrid>` (управляемый режим) | Быстро выпустить редактируемую или доступную только для чтения таблицу с сортировкой, фильтрацией, пагинацией или буфером обмена без ручной настройки хранилищ состояния. | 1) Инлайн-определение `columns` при каждом рендере вызывает предупреждение `columns-identity-churn` после 3 рендеров — мемоизируйте `columns` или выносите их за пределы рендера.<br>2) Изменение `features` возможностей/модулей (`history`, `sorting`, `filtering` и т. д.) или `onCellsChange` пересоздаёт управляемый экземпляр.<br>3) Ожидание встроенных CSS-тем — разметка и стили остаются на стороне приложения.<br>4) Включение `cut`/`paste`/`history`/`fillHandle` без передачи `onCellsChange` тихо отключает пакетную запись. |
| **Продвинутый разработчик / создатель кастомного UI** | Base-компоненты (`<Grid*>`) + хуки (`createDataGrid`, `useDataGrid*`) | Создание нестандартных раскладок таблиц, кастомных редакторов (включая порталы/поповеры), внешних панелей инструментов, закреплённых/липких областей или собственных виртуализаторов, разделяющих одно хранилище. | 1) Вызов `createDataGrid(...)` внутри рендера — создавайте вне рендера или в стабильном инициализаторе.<br>2) Расчёт на авто-подтверждение правок при blur/unmount — commit/cancel должны быть явными.<br>3) Вызов `useDataGridState` внутри каждой ячейки вместо поячеечного `useDataGridCell` вызывает перерисовку всей таблицы. |
| **AI-агент программирования** | Все 3 уровня (с соблюдением границы `core → dom → react`) | Генерация корректных, типобезопасных и доступных интеграций без нарушения инвариантов Core/Adapter и без антипаттернов. | Следовать явному контракту инвариантов и запрещённых паттернов из раздела 3.3. |

### 3.2 Primary Business Workflows

1. **Административные и операционные CRUD-таблицы**
   - Типизированные столбцы (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), редактируемость на уровне ячейки (`isCellEditable`), синхронная/асинхронная валидация полей (`validate`), явный жизненный цикл commit/cancel, выбор строк чекбоксами (модуль `rows` с режимом исключения O(1) для «выбрать все») и планирование вставки/удаления/дублирования/переупорядочивания строк через `commitRowChanges`.
2. **Электронные таблицы и массовый ввод данных**
   - Выделение одной ячейки и прямоугольного диапазона `{ anchor, focus }` (`Shift+Arrow`, `Shift+Click`, перетаскивание указателем с опциональным `useDataGridAutoScroll`, `Shift+Space` для строки, `Ctrl/Cmd+Space` для столбца, `Ctrl/Cmd+A` для всей таблицы).
   - Копирование/вырезание/вставка через буфер обмена браузера в формате TSV и без-DOM парсинг/сериализация HTML `<table>`, мозаичная вставка (`fill: "tile"`), защита от инъекции формул (`formulaGuard`, по умолчанию `"prefix-quote"` в Prebuilt), маркер автозаполнения (`"copy" | "series"`), групповые записи (`transaction`, `fill`, `replace`), подтверждение в диапазон по `Ctrl/Cmd+Enter`, undo/redo с проверкой конфликтов (лимит по умолчанию `100`) и безопасная обработка композиции IME/Telex (`isComposing` + `keyCode === 229`).
3. **Серверные таблицы данных с блочным кэшем**
   - Блочный кэш `data-source` с вытеснением LRU (никогда не вытесняет блок активной или редактируемой строки), отмена через `AbortSignal` при изменении сортировки/фильтрации, отбрасывание устаревших ответов, навигационные нередактируемые строки-заполнители (`{ kind: "placeholder", index }`), хуки состояния загрузки и ожидающих записей (`useDataGridLoading`, `useDataGridPendingWrites`), а также опциональный `"optimistic"`-оверлей записи, фиксируемый в истории только после подтверждения сервером.
4. **Иерархические, сгруппированные и master-detail представления**
   - Модуль `tree` (`getParentId`, `flattenSubRows`, режимы фильтрации `keep-ancestors`/`leaf-only`, ARIA-атрибуты `treegrid`).
   - Модуль `grouping` (многоуровневая группировка по столбцам, встроенные агрегаты `sum`/`avg`/`min`/`max`/`count`/`countDistinct` или пользовательские функции агрегации, опциональный подвал группы, синтетические `GroupRowId`).
   - Раскрываемые панели `rowDetail` и закреплённые сверху/снизу `pinnedRows`.

### 3.3 AI Coding Agent Golden Rules & Forbidden Patterns

- **Никогда** не импортируйте `@zealakit/datagrid` или `@zealakit/datagrid-dom` напрямую в коде приложения/потребителя; импортируйте исключительно из `@zealakit/datagrid-react`.
- **Никогда** не мутируйте исходные строки внутри черновика редактора; черновики живут только в сессии редактирования Core до успешного завершения `commitEdit` / `commitCellChanges`.
- **Никогда** не передавайте одновременно `instance` и управляемые пропсы (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) в `<DataGrid>` (синхронно выбрасывает исключение в `packages/react/src/components/prebuilt/data-grid.tsx`).
- **Никогда** не комбинируйте модули `grouping` и `tree` в одной таблице (оба регистрируют этап представления `group` и выбрасывают `DG0011`).
- **Никогда** не вызывайте `updateView({ columns })` при использовании серверного `dataSource` (сбрасывает обёрнутые серверные аксессоры).
- **Никогда** не вызывайте команды выделения/диапазона/редактирования/представления/возможностей внутри синхронного прохода уведомлений хранилища (`DG0004`, за исключением отложенных реентерабельных команд выделения).
- **Никогда** не изменяйте выделение или диапазон во время активной сессии редактирования (`DG0005`).

---

## 4. Functional Requirements

| Область | Краткое описание требований | Реализация / API |
| --- | --- | --- |
| **Логическая идентификация** | Каждая ячейка адресуется парой `{ rowId, columnId }`, вычисляемой из `getRowId` и ID столбцов, а не индексами массивов. Дублирующиеся ID строк/столбцов должны завершаться атомарной ошибкой (`DG0001`, `DG0002`). | `packages/core/src/foundation/`, `packages/core/src/store/kernel.ts` |
| **Выделение и диапазоны** | Одна активная ячейка, одна выделенная ячейка и один диапазон `{ anchor, focus }`; управление возможностями (`selectable`, `rangeSelectable`); `Shift+Arrow`, `Shift+Click`, перетаскивание указателем, `Home`/`End`, `PageUp`/`PageDown`, `Ctrl/Cmd+Arrows`. | `packages/core/src/selection/`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection` |
| **Жизненный цикл редактирования** | Черновики изолируют неподтверждённый ввод (равенство `Object.is`); валидация предшествует подтверждению; нет авто-подтверждения при blur/unmount/scroll; результаты асинхронной валидации/подтверждения защищены session ID, ревизией черновика и `AbortSignal`. При размонтировании/повторном монтировании виртуализации сессия сохраняется, а фокус редактора восстанавливается. | `packages/core/src/editing/`, `DataGridEditor`, `useDataGridEditing`, `useDataGridEditorFocusTarget` |
| **Возможности и права доступа** | Ограничение на уровне таблицы (`editable`, `selectable`, `rangeSelectable`, `clipboard.{copy,cut,paste}`) и ячейки (`isCellEditable`). Обновление во время выполнения через `setCapabilities` / `setCellEditabilityResolver`; отключение `editable` отменяет активное редактирование; цели только для чтения выставляют `aria-readonly`. | `packages/core/src/grid/runtime-config.ts`, `packages/core/src/view/` |
| **Конвейер модели строк и столбцов** | Канонический порядок этапов: `filter → sort → group → paginate` (+ финальный этап `pin` в `rows`). Редактируемые строки закрепляются на месте до завершения редактирования (`deferReorderWhileEditing`, по умолчанию `true`). Модуль столбцов управляет видимостью, порядком, закреплением слева/справа, многоуровневыми группами заголовков и шириной `flex` (`setContainerWidth`). | `packages/core/src/modules/`, `packages/core/src/row-model/`, `packages/core/src/columns/`, `packages/core/src/rows/` |
| **Буфер обмена, заполнение и история** | Буфер обмена TSV + HTML `<table>`, мозаичная вставка, покалоночный `clipboardCodec`, `formulaGuard` (`"off" \| "prefix-quote" \| "strip"`), маркер заполнения (`"copy" \| "series"`), групповые записи (`transaction`/`fill`/`replace`) и undo/redo в памяти с проверкой конфликтов (лимит по умолчанию `100`). | `packages/core/src/clipboard/`, `packages/core/src/fill/`, `packages/core/src/history/` |
| **Виртуализация** | Индекс размеров на дереве Фенвика поверх Core sizing (`useDataGridVirtualizer`) + `useDataGridAutoScroll`. Prebuilt автоматически включает виртуализацию строк при `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`) с высотой области просмотра по умолчанию `480px` и запасом (overscan) `5` строк. | `packages/react/src/virtualization/`, `packages/react/src/components/prebuilt/features.ts` |
| **Сериализация и совместимость** | Экспорт CSV по RFC 4180, чанковый экспорт CSV (async-generator/chunked поверх серверных блоков), импорт CSV через `pasteText`, матрица экспорта (`getDataGridExportMatrix`), модель/HTML для печати (`printDataGrid`), очищенное сохранение раскладки (`sanitizeLayoutState` + `useDataGridLayoutState`) и совместимость с TanStack Table (`fromTanStackTable`). | `packages/core/src/serialization/`, `packages/react/src/data-export/`, `packages/react/src/layout/`, `packages/react/src/tanstack/` |
| **Доступность и i18n** | Реальный DOM-фокус + roving `tabIndex` (без `aria-activedescendant`), резервный `tabIndex=-1` контейнера, зеркалирование горизонтальных стрелок для RTL (`direction: "auto"`), `tabBehavior` (`"navigate"` по умолчанию против `"exit"`), объявления live-region и стек слоёв `@zealakit/ui-engine`, а также пакеты сообщений Prebuilt для EN/VI/zh-CN. | `packages/react/src/a11y/`, `packages/react/src/announcements/`, `packages/react/src/components/prebuilt/messages/` |

---

## 5. Non-Functional Requirements

1. **Производительность рендеринга и алгоритмов**
   - Гранулярные подписки ячеек через `useSyncExternalStore` + `subscribeCell`: редактирование, вставка, вырезание и отмена в одной ячейке перерисовывают только затронутые ячейки; обновления только черновика не перерисовывают нередактируемые ячейки.
   - Побитовое сравнение диапазонов (`inRange`, `isAnchor`, `edges`) выполняется за `O(min(observed, changed region))`.
   - `updateView({ rows })` и `patchRows` используют быстрый путь `O(replaced rows)`, если длина, ID и порядок совпадают.
   - Копирование/вырезание/вставка заранее проверяют `maxCells` (по умолчанию `100,000`); поячеечная валидация при вставке использует ограниченную конкурентность (`pasteValidationConcurrency`, по умолчанию `16`).
2. **Размер бандла и Tree-Shaking**
   - Суммарный размер в gzip всех `.js`-файлов в `packages/{core,dom,react}/dist` должен оставаться в пределах **`170,890` байт gzip ± 2%** (максимум **`174,307` байт** согласно `scripts/size-budget.json` и `scripts/check-size.ts`).
   - Пакет должен сохранять `"sideEffects": false` и проходить проверку tree-shaking в production-сборке Vite для бандлов Hooks-only, Base-only, Prebuilt-only и Mixed-API (`scripts/validate-tree-shaking.ts`).
3. **Безопасность и безопасные границы DOM**
   - Скопированный/вырезанный текст таблицы поддерживает `formulaGuard` (в Prebuilt по умолчанию `"prefix-quote"`) для нейтрализации начальных символов `=`, `+`, `-`, `@`, `\t`, `\r` в строковых значениях при сохранении числовых типов.
   - Нулевое количество приёмников HTML-инъекций в `packages/` и `examples/`: `scripts/check-html-sinks.ts` блокирует `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")` и `style.cssText`.
   - Сообщения `GridError` / `GridRangeError` никогда не содержат ID строк или столбцов (структурированные ID передаются в `details`).
   - `sanitizeLayoutState` никогда не выбрасывает исключение на недоверенном JSON, отбрасывает ключи загрязнения прототипа (`__proto__`) и ограничивает размер данных раскладки.
4. **Архитектура, изоляция и переносимость**
   - Строгий направленный ациклический граф доменов (DAG) проверяется `scripts/check-domains.ts`.
   - Межкомпонентная изоляция (Rule X36) проверяется `scripts/check-isolation.mjs` (отсутствие ссылок на соседние компоненты `@zealakit/*`, кроме `@zealakit/ui-engine`).
   - Утечки внутренних путей рабочего пространства блокируются `scripts/check-internal-leak.ts`.
   - Имена исходных файлов в стиле kebab-case проверяются `scripts/check-file-names.ts`.
   - Внешние peer-зависимости (`react`, `react-dom`, `@zealakit/ui-engine`) никогда не должны включаться в бандл `dist/`.

---

## 6. Release Scope (`v1.0.0-beta.1`) vs. Deferred Scope

| В объёме релиза (`v1.0.0-beta.1`) | Явно отложено / вне объёма |
| --- | --- |
| Трёхуровневый публичный API `@zealakit/datagrid-react` + встроенные `core` и `dom` | Публикация `@zealakit/datagrid-vue` / `@zealakit/datagrid-svelte` (согласно `AGENTS.md` / `.changeset/README.md`; см. раздел 8) |
| Буфер обмена TSV + без-DOM подмножество HTML `<table>` (`parseClipboardHtml` / `serializeClipboardHtml`) | Проприетарные бинарные/XML-форматы буфера обмена Rich/Excel; встроенный генератор XLSX-файлов (приложения используют `getDataGridExportMatrix`) |
| Один прямоугольный диапазон `{ anchor, focus }` | Множественные / несмежные диапазоны выделения |
| История операций в памяти (лимит `100`), с проверкой конфликтов | Совместная, персистентная или time-travel история |
| Слот `DataGridEditor` для ячейки + интеграция с `createLayer` | Окончательное решение по размещению плавающего слоя редактора (ADR 0006 остаётся в статусе Open) |
| Модель редактируемости и возможностей (`editable`, `selectable`, `rangeSelectable`, `isCellEditable`, `aria-readonly`) | Отдельная ARIA-модель возможностей для состояния `disabled` |
| Вспомогательная функция совместимости `fromTanStackTable` | Полноценный выделенный адаптер TanStack Table (ADR 0007 отложен) |
| Модули `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columns`, `rows`, `fill`, `data-source` | `crossPageNavigation: "turn-page"`, сортировка групп по агрегатам, закреплённый подвал группы, переход к непустой ячейке с учётом данных |

---

## 7. Acceptance Criteria & Phase 13 Release Readiness

### 7.1 Automated Release Gates

Все проверки в корневом [`package.json`](../../../package.json) должны пройти перед релизом:
1. **`pnpm check`**: запускает `pnpm build`, `pnpm typecheck`, `pnpm test` (набор модульных/jsdom-тестов Vitest), `pnpm check:isolation`, `pnpm test:scripts`, `pnpm lint` (`oxlint`), `pnpm format:check` (`oxfmt`), `pnpm check:domains`, `pnpm validate:package`, `pnpm api:check` (`@microsoft/api-extractor` против `packages/react/etc/public-api.d.ts`), `pnpm size:check`, `pnpm readme:check`, `pnpm check:local-engine`, `pnpm check:html-sinks`, `pnpm check:engine-usage`, `pnpm check:internal-leak` и `pnpm check:file-names`.
2. **Дополнительные RC-проверки**: `pnpm validate:tree-shaking` (проверка DCE в Vite), `pnpm test:browser` (Vitest browser + Playwright), `pnpm compat` (матрица совместимости React/TypeScript), `pnpm bench` (бенчмарки core + React) и `pnpm release:check` (валидация тарболов и манифестов в `scripts/publish.ts`).

### 7.2 Known Phase 13 Gaps & Trade-offs

- **Ручная матрица программ чтения с экрана и IME не пройдена:** [`docs/specs/a11y-matrix/a11y-matrix.ru-RU.md`](../a11y-matrix/a11y-matrix.ru-RU.md) перечисляет сценарии NVDA, JAWS, VoiceOver (macOS/iOS), TalkBack и IME CJK + вьетнамский Telex в Safari/Firefox со статусом `not run`.
- **Матрица гидратации не завершена:** корневой [`README.md`](../../../README.md) фиксирует, что ручные матрицы программ чтения с экрана и SSR-гидратации для `v1.0.0-beta.1` не завершены.
- **Браузерный тест, ограниченный Chrome:** `packages/react/tests/browser/grid.browser.test.tsx:91` использует `it.skipIf(!navigator.userAgent.includes("Chrome"))`.
- **Компромиссы клавиатуры и указателя:** `Tab`/`Shift+Tab` по умолчанию удерживаются внутри таблицы (`tabBehavior: "exit"` включается явно); автопрокрутка при перетаскивании указателем включается явно через `useDataGridAutoScroll`.

---

## 8. Discrepancies & Follow-ups

Следующие несоответствия были выявлены при первичном аудите и **были устранены** (политика мульти-адаптерного релиза `1.0.0-beta.1`):

1. **`scripts/check-local-engine.ts` против `packages/react/package.json` и `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` завершается с ошибкой, если какой-либо пакет указывает `@zealakit/ui-engine` в `peerDependencies`, что напрямую противоречит `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` и `scripts/validate-package.ts:206-210` (которые требуют `@zealakit/ui-engine` в `peerDependencies`). Кроме того, `packages/vue`, `packages/svelte` и `packages/vanilla` импортируют `@zealakit/ui-engine` в `src/`, но указывают его только в `devDependencies`, а не в `peerDependencies`.
2. **`scripts/check-engine-usage.ts` требует `@zealakit/ui-engine` в `packages/dom/src`**: `scripts/check-engine-usage.ts:5` включает `"dom"` в `REQUIRED_PACKAGES`, однако `packages/dom/src` не содержит ни одного импорта `@zealakit/ui-engine`.
3. **Публикуемость адаптеров Vue / Svelte / Vanilla**: `AGENTS.md` (строки 24, 31, 61) и `.changeset/README.md` утверждают, что публикуется только `@zealakit/datagrid-react`, тогда как Vue/Svelte приватны/не публикуются, в то время как `packages/{vue,svelte,vanilla}/package.json` задают `"private": false`, `"version": "1.0.0-beta.1"` и `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` требует публикуемости Vue и Svelte; `scripts/publish.ts:8-13` упаковывает/публикует все четыре адаптера; а в `artifacts/` лежат тарболы `1.0.0-beta.1.tgz` для всех четырёх пакетов.
4. **Раздел «Scope and limitations» в корневом `README.md` отстаёт от реализованных возможностей**: `README.md:115-118` утверждает, что встроенных сортировки, фильтрации, пагинации, виртуализатора, HTML-буфера обмена и маркера заполнения нет, хотя все они реализованы и экспортируются в `packages/react/src/index.ts`.
5. **Код ошибки `DG0012` отсутствует в `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` определяет `DG0012` (неверный порядок патча строк, выбрасывается в `packages/core/src/view/row-patch.ts:56,63`), но `packages/core/README.md:375-387` заканчивается на `DG0011`.
6. **Таблица модулей в `packages/core/README.md` неполная**: `packages/core/README.md:32-45` документирует 12 доменных папок и опускает 6 активных папок (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`), присутствующих в `packages/core/src/`, `packages/core/package.json` и `scripts/check-domains.ts`.
7. **Формулировка модели возможностей в `AGENTS.md` и `packages/core/README.md`**: `AGENTS.md:31-32,211` и `packages/core/README.md:425-426` утверждают, что модели возможностей disabled/read-only нет, хотя `capabilities`, `isCellEditable`, `setCapabilities` и `aria-readonly` реализованы и документированы в `packages/core/README.md:77-119` и `packages/react/CHANGELOG.md:38-45` (отсутствует только отдельная модель состояния/ARIA `disabled`).
8. **Устаревший псевдоним пропса `grid` у Prebuilt `DataGrid`**: `AGENTS.md:161-163` упоминает устаревший псевдоним `grid` в `DataGrid`, но `packages/react/src/components/prebuilt/data-grid.tsx` и `props-types.ts` принимают только `instance`.
