# Technical Specification — Zealakit Data Grid (Zealagrid)

## 1. Layered Architecture & Dependency Rules

### 1.1 Package Topology

Zealakit Data Grid обеспечивает строгий однонаправленный поток зависимостей (`core → dom → adapters`):

```text
@zealakit/datagrid (private, DOM-free, framework-agnostic)
          │
          ▼
@zealakit/datagrid-dom (private, framework-free DOM runtime, focus, TanStack interop, conformance)
          │
          ├──▶ @zealakit/datagrid-react (public v1.0.0-beta.1; peer: react, react-dom, @zealakit/ui-engine)
          ├──▶ @zealakit/datagrid-vue (Vue 3 adapter; conformance-tested)
          ├──▶ @zealakit/datagrid-svelte (Svelte 5 adapter; conformance-tested)
          └──▶ @zealakit/datagrid-vanilla (Vanilla DOM adapter; conformance-tested)
```

| Пакет | Путь | Видимость | Роль и сборка |
| --- | --- | --- | --- |
| `@zealakit/datagrid` | [`packages/core`](../../../packages/core/package.json) | `private: true` | Чистый TypeScript-движок из 18 доменных каталогов с subpath-экспортом (`tsc -p tsconfig.build.json`, `"sideEffects": false`). |
| `@zealakit/datagrid-dom` | [`packages/dom`](../../../packages/dom/package.json) | `private: true` | DOM-среда выполнения без привязки к фреймворку (`clipboard`, `diagnostics`, `fill`, `grid`, `interaction`, `keyboard`, `selection`, `server`, `shared`, `sizing`, `state`, `tanstack`, `types`) + общий набор тестов соответствия адаптеров (`packages/dom/tests/conformance`). |
| `@zealakit/datagrid-react` | [`packages/react`](../../../packages/react/package.json) | Публичный (`1.0.0-beta.1`) | Основной адаптер React. `core` и `dom` являются `devDependencies`, встраиваемыми в `dist/vendor/{core,dom}` при упаковке. |
| `@zealakit/datagrid-vue` / `-svelte` / `-vanilla` | `packages/{vue,svelte,vanilla}` | См. раздел 6 | Родственные адаптеры, разделяющие `dom` и проходящие `packages/dom/tests/conformance`. |

### 1.2 Domain DAG (`scripts/check-domains.ts`)

`pnpm check:domains` анализирует статические и динамические рёбра `import`/`export` в `packages/core/src` и `packages/react/src` и завершается с ненулевым кодом при любой недопустимой межкаталожной зависимости:

- **Core (`packages/core/src/*`)**:
  - `foundation` → `[]`
  - `view` → `["foundation"]`
  - `store`, `headers` → `["foundation", "view"]`
  - `sizing`, `selection` → `["foundation", "view", "store"]`
  - `editing`, `modules` → `["foundation", "view", "store", "selection"]` (примечание: `modules` опускает `selection`, использует `["foundation", "view", "store", "editing"]`)
  - `history` → `["foundation", "view", "store", "editing"]`
  - `clipboard` → `["foundation", "view", "store", "selection", "editing"]`
  - `keyboard` → `["foundation", "view", "selection", "editing"]`
  - `fill` → `["foundation", "view", "store", "editing", "clipboard"]`
  - `serialization` → `["foundation", "clipboard"]`
  - `row-model`, `columns`, `rows` → `["foundation", "view", "modules"]`
  - `data-source` → `["foundation", "row-model"]`
  - `grid` → `["foundation", "view", "store", "headers", "sizing", "selection", "editing", "history", "clipboard", "keyboard", "modules", "fill"]`
- **React (`packages/react/src/*`)**:
  - `types` → `[]`
  - `shared` → `["types"]`
  - `state` → `["types", "shared"]`
  - Доменные каталоги (`a11y`, `headers`, `sizing`, `selection`, `editing`, `history`, `announcements`) → `["types", "shared", "state"]`
  - Составные каталоги (`keyboard`, `clipboard`, `frozen-layout`, `server`, `layout`, `data-export`) → `lowerLayers` + `domainFolders`; `context-menu` дополнительно разрешает `"clipboard"`, `"history"`.
  - `grid` → все каталоги выше; `components/base` → все каталоги + `"grid"`; `components/prebuilt` → все каталоги + `"grid"` + `"components/base"`.
  - Модули реализации должны импортировать целевые модули напрямую и **никогда** корневой barrel (`packages/react/src/index.ts`).

### 1.3 Package Isolation (`scripts/check-isolation.mjs`)

Обеспечивает соблюдение **Правила X36**: сканирует все файлы репозитория (исключая `node_modules`, `dist`, `build`, `coverage`, `artifacts`, `.next`, `.svelte-kit`, `README*`, `CHANGELOG*`, lock-файлы и markdown в `plans/docs/_plans`), переходя по символическим ссылкам. Завершается ошибкой при обнаружении любого `@zealakit/<other-component>` или относительного соседнего пути (`../<other-component>`) для `overlay`, `disclosure`, `omniselect`, `chrono`, `notice`, `pattern-input`, `treeview` или `quill`. Общим является только `@zealakit/ui-engine`.

### 1.4 `@zealakit/ui-engine` Integration Points

`@zealakit/ui-engine` (`^1.0.0-beta.1`) используется строго для координации на уровне страницы и никогда для визуальной стилизации:

| Примитив | Точки вызова React | Точки вызова родственных адаптеров | Поведение и контракт |
| --- | --- | --- | --- |
| `announce` | [`packages/react/src/announcements/announcements.ts`](../../../packages/react/src/announcements/announcements.ts), [`packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx) | `vue/src/composables-extra.ts`, `svelte/src/readers-extra.ts`, `vanilla/src/attach.ts` | Отправляет отформатированные сообщения таблицы/пагинатора (`active-cell`, `range`, `edit-start`, `edit-end`, `edit-validation-failed`, `clipboard`, `clear`, `history`) в общестраничный live region движка. `useDataGridAnnouncements` возвращает только `{ announce }` (без рендеринга элемента region). |
| `createLayer` | [`packages/react/src/components/base/data-grid-editor.tsx`](../../../packages/react/src/components/base/data-grid-editor.tsx), [`packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx) | `vue/src/components.ts`, `svelte/src/components/DataGridEditor.svelte`, `vanilla/src/attach.ts` | Регистрирует активные `DataGridEditor` и `PrebuiltContextMenu` в стеке слоёв движка, чтобы `Escape` закрывал верхние оверлеи (например, выпадающие списки) до отмены редактирования или закрытия внешнего диалога. Пользовательские редакторы вызывают `preventDefault()` для удержания `Escape`. |

---

## 2. Public API Contract (`packages/react/src/index.ts` & Types)

- **Единая точка входа**: `package.json` определяет `exports["."] = { types: "./dist/index.d.ts", import: "./dist/index.js", default: "./dist/index.js" }` (`scripts/validate-package.ts` отклоняет любые subpath-экспорты и подстановочные знаки `export * from`).
- **Три прогрессивных уровня**:
  1. **Хуки и функции**: `createDataGrid`, хуки состояния/подписки (`useDataGridState`, `useDataGridView`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection`, `useDataGridEditing`, `useDataGridCell`, `useDataGridRowIds`, `useDataGridColumnIds`, `useDataGridModule`), хуки взаимодействия (`useDataGridKeyboard`, `useDataGridClipboard`, `useDataGridHistory`, `useDataGridEditInteraction`, `useDataGridEditorFocusTarget`, `useDataGridEditorKeyboard`, `useDataGridContextMenu`, `useDataGridAnnouncements`), размеры/макет/виртуализация (`useDataGridSizing`, `useDataGridColumnResize`, `useDataGridRowResize`, `useDataGridFrozenLayout`, `useDataGridVirtualizer`, `useDataGridAutoScroll`, `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`), модули строк/столбцов (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, а также хуки, вспомогательные функции пропсов, предикаты, `flattenSubRows`), заполнение (`getDataGridFillHandleProps`, `useDataGridFillPreview`, `useDataGridCellError`), сервер (`useDataGridLoading`, `useDataGridPendingWrites`), сохранение/экспорт (`getDataGridLayoutState`, `setDataGridLayoutState`, `useDataGridLayoutState`, `exportDataGridCsv`, `exportDataGridCsvChunks`, `importDataGridCsv`, `getDataGridExportMatrix`, `getDataGridPrintModel`, `printDataGrid`, `printModelToHtml`, `useDataGridExport`, `downloadText`), `fromTanStackTable`, предикаты результата (`isDataGridSuccess`, `isDataGridError`, `isDataGridNoop`) и пакеты сообщений Prebuilt (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`).
  2. **Базовые компоненты**: `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridSelectableColumnHeader`, `GridCornerHeader`, `GridBody`, `GridRow`, `GridRowHeader`, `GridCell`, `GridColumnResizeHandle`, `GridRowResizeHandle`, `GridEditor`, `DataGridEditor`.
  3. **Готовые компоненты (Prebuilt)**: `DataGrid` (экспортирует как значение компонента, так и тип экземпляра `DataGrid<TRow, TRowId, TColumnId>`).

### 2.1 Prebuilt `<DataGrid>` Modes & Customization

`DataGrid` ([`data-grid.tsx`](../../../packages/react/src/components/prebuilt/data-grid.tsx), [`props-types.ts`](../../../packages/react/src/components/prebuilt/props-types.ts)) принимает две взаимоисключающие формы пропсов:
- **Управляемый режим (`DataGridProps`)**: Требует `rows`, `columns`, `getRowId`. Принимает `features`, псевдонимы верхнего уровня (`editable`, `clipboard`, `history`), `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editingBehavior`, `contextMenu`, `frozenLayout`, `rowProps`, `getRowHeader`, `onGridReady`, `emptyState`, `messages`.
- **Режим внешнего экземпляра (`DataGridExternalProps`)**: Принимает `instance` (`DataGrid<TRow, TRowId, string>`) и чисто презентационные `DataGridExternalFeatures` (`columnResizing`, `rowResizing`, `rowHeaders`, `filtering`, `grouping`, `columns`, `rowSelection`, `rowDetail`, `pinnedRows`, `rowOperations`, `fillHandle`, `virtualization`, `export`). Смешивание `instance` с любым управляемым пропом (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) синхронно выбрасывает ошибку при рендере.

**Поверхность настройки**:
- **Столбцы (`DataGridColumnDef` в [`column-types.ts`](../../../packages/react/src/components/prebuilt/columns/column-types.ts))**: `type` (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), `accessorKey` или `getValue`, `formatValue`, пользовательские рендереры ячеек, `editable` (boolean или предикат), `validate`, `clipboardCodec`, `sort`, `filter`, `aggregate`, `fillSeries`, `hideable`, `reorderable`, `flex`.
- **Редакторы**: `column.component` получает `DataGridColumnEditorProps` (`value`, `initialValue`, `setValue`, `commit`, `cancel`, `registerFocusTarget`, `a11y: { "aria-invalid", "aria-busy", "aria-describedby" }`).
- **Оформление и меню**: `rowProps`, `getRowHeader`, `emptyState`, `contextMenu.render`, `messages` (`Partial<DataGridMessages>`).
- **Модули**: Декларативно через `features` в Prebuilt или императивно через `createDataGrid({ modules: [...] })` / `useDataGridModule` в режиме Hooks/Base (`GridModule` получает ограниченный `ModuleKernel`).

### 2.2 Error Codes (`packages/core/src/foundation/errors.ts`) & Result Vocabulary

Core выбрасывает `GridError` (или `GridRangeError` для числовых/ограничительных нарушений) со стабильными кодами; идентификаторы строк/столбцов находятся в `error.details` и никогда в `error.message`:

| Код | Значение | Основные места выброса |
| --- | --- | --- |
| `DG0001` | Дублирующийся ID строки | `store/kernel.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0002` | Дублирующийся ID столбца | `store/kernel.ts`, `grid/update-view.ts` |
| `DG0003` | Хранилище (store) удалено | `store/kernel.ts` |
| `DG0004` | Команда вызвана во время прохода уведомлений | `editing/create-editing.ts`, `selection/create-selection.ts`, `grid/runtime-config.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0005` | Изменение выделения при активной сессии редактирования | `selection/create-selection.ts` |
| `DG0006` | Адрес ячейки не существует | `view/cell-model.ts` |
| `DG0007` | Неизвестный ID строки/столбца/заголовка | `sizing/create-sizing.ts`, `selection/create-selection.ts` |
| `DG0008` | Недопустимый размер или ограничение размера | `sizing/constraints.ts`, `sizing/context.ts` |
| `DG0009` | Недопустимая конфигурация заголовка | `headers/header-config.ts` |
| `DG0010` | Дублирующееся имя модуля | `modules/create-modules.ts` |
| `DG0011` | Две стадии представления одного вида (`filter \| sort \| group \| paginate`) | `modules/view-pipeline.ts` |
| `DG0012` | Недопустимый порядок патча строк | `view/row-patch.ts` |

Результаты команд возвращают дискриминированные объекты состояния вместо выброса исключений для ожидаемых отказов: `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`, `disabled`, `not-configured`, `invalid-*`, `in-progress`, `stale`, `not-editable`, `too-large`, `reorder-blocked-by-sort`.

---

## 3. Core & Adapter Mechanics & Invariants

### 3.1 Store, Identity & Notifications

- **Логическая идентификация**: Ячейки индексируются по `{ rowId, columnId }`. Функция `getRowId` должна быть детерминированной для каждого объекта строки, чтобы `updateView({ rows })` и `patchRows` могли использовать быстрый путь `O(replaced rows)` при совпадении длины, ID и порядка.
- **Два счётчика версий**: `GridState.version` увеличивается при любом изменении снимка состояния; `GridState.dataVersion` увеличивается только при мутациях представления/данных (никогда при изменении только выделения), предотвращая инвалидацию планов буфера обмена/заполнения при смене выделения.
- **Поячеечные подписки и диффы диапазона**: `useDataGridCell` подписывается через `subscribeCell`; обновления диапазона вычисляют битовые диффы (`inRange`, `isAnchor`, `edges`) за `O(min(observed, changed region))` с линейной дедупликацией с сохранением порядка.
- **Изоляция слушателей и повторный вход**: Слушатели выполняются изолированно (`onListenerError` или `AggregateError` при нескольких исключениях). Реентерабельные команды выделения обрабатываются в том же проходе уведомлений; команды диапазона, редактирования, представления и возможностей выбрасывают `DG0004` при вызове во время уведомления.

### 3.2 Editing Lifecycle & Focus Restoration

- **Конечный автомат**: `editing → validating → committing → closed` (`commit-failed` оставляет сессию и черновик открытыми). Черновики используют равенство `Object.is` и никогда не мутируют исходные строки.
- **Асинхронная безопасность**: Валидаторы и обработчики фиксации получают `{ signal: AbortSignal }`, который прерывается при dispose, замещении черновика, завершении сессии или изменении данных во время вставки. Устаревшие асинхронные результаты отбрасываются путём проверки ID сессии и ревизии черновика.
- **Управление фокусом**: `DataGridEditor` монтируется только для активной редактируемой ячейки. Редакторы регистрируют своё поле ввода через `registerFocusTarget`; размонтирование/повторное монтирование при виртуализации сохраняет сессию Core и синхронно возвращает фокус при повторном монтировании, тогда как истинное размонтирование откатывается к контейнеру таблицы через микрозадачу только если фокус упал на `document.body`. Фиксация по потере фокуса (commit-on-blur) или размонтированию (commit-on-unmount) отсутствует.

### 3.3 Row-Model, Column & Row Pipelines

- **Порядок стадий**: Модули регистрируют хуки `ViewStage`, выполняемые в каноническом порядке: `filter → sort → group → paginate`, за которыми следует стадия `pin` модуля `rows`. Мемоизация стадий отслеживает идентичность входных данных, версию модели и прочитанные столбцы (редактирование несортированного столбца не запускает пересортировку).
- **Закрепление при редактировании**: При `rowModel.deferReorderWhileEditing` (по умолчанию `true`) редактируемая строка остаётся закреплённой на своей визуальной позиции до закрытия редактирования. `rowModel.selectionOnHide` по умолчанию имеет значение `"clamp"` (или `"clear"`).
- **Взаимоисключение Grouping и Tree**: И `grouping`, и `tree` регистрируют стадию `group`; установка обоих выбрасывает `DG0011`. `grouping` генерирует интернированные `GroupRowId` (`{ kind, path }`), которые никогда не редактируются, пропускаются при вырезании/вставке и никогда не передаются в колбэки строк приложения.
- **Макет столбцов (модуль `columns`)**: Управляет `{ order, hidden, pinned: { left, right } }`, заголовками `groups` и распределением ширины `flex` через `setContainerWidth`. Изменение порядка столбцов перестраивает представление один раз (`subscribeView`) без вызова подписчиков ячеек.
- **Функции строк (модуль `rows`)**: Выбор строк флажками использует `{ mode: "include" | "exclude", ids }` (выбор всех за O(1)), отдельно от диапазонов ячеек; панели `detail` исключаются из порядка навигации; `insertRows`/`deleteRows`/`duplicateRows`/`moveRows` планируют операции для `commitRowChanges` и поддерживают отдельный стек `undoRows`/`redoRows` с проверкой конфликтов (переупорядочивание блокируется при активной сортировке, если не включено `allowReorderWhileSorted`).

### 3.4 Clipboard, Fill & History

- **Буфер обмена**: Внутренние полезные нагрузки помечают ячейки как `{ kind: "value" | "empty" }`; поддерживаются TSV (`strict` / `lenient`) и независимый от DOM HTML `<table>` (`parseClipboardHtml` / `serializeClipboardHtml` с `x:num`/`x:bool` Excel и `data-sheets-value` Sheets). `formulaGuard` (`"off" | "prefix-quote" | "strip"`, в Prebuilt по умолчанию `"prefix-quote"`) защищает скопированный строковый текст. Операции, превышающие `maxCells` (по умолчанию `100,000`), сразу завершаются с `too-large`; параллельность поячеечной валидации при вставке по умолчанию равна `pasteValidationConcurrency = 16`.
- **Групповые записи (домен `fill`)**: `transaction`, `fill` и `replace` разделяют одну блокировку записи, конвейер валидации и единую операцию истории. Неудачные записи сохраняют поячеечные ошибки, доступные через `getCellError` / `useDataGridCellError`.
- **История**: Хранит дельты старых/новых значений затронутых ячеек (лимит по умолчанию `100`), проверяет конфликты текущих значений перед применением обратных пакетов `commitCellChanges`, не выполняет повторную валидацию при отмене/повторе и перемещает указатель стека только после разрешения фиксации. Prebuilt включает `recordCommittedValues: true`.

### 3.5 Prebuilt Managed Instance Lifecycle ([`managed-data-grid.tsx`](../../../packages/react/src/components/prebuilt/managed-data-grid.tsx) & [`features.ts`](../../../packages/react/src/components/prebuilt/features.ts))

- **Обновляемые в runtime (без пересоздания)**: `selection`, `editing`, `clipboard.{copy,cut,paste}` обновляются через `grid.setCapabilities(...)`; `columnResizing`, `rowResizing`, `rowHeaders`, `virtualization`, `export` являются чисто презентационными.
- **Триггер пересоздания (`resolvedFeatures.signature`)**: Изменение `history` (включение/лимит), наличия `onCellsChange`, `formulaGuard`, `sorting`, `filtering`, `grouping`, `columns`, `rows`, `fillHandle`, `tree` или `pagination` запускает пересоздание экземпляра.
- **Отложенное обновление/пересоздание при активном редактировании**: Если `grid.getState().editing !== null`, обновления представления (`pendingViewRef`) и пересоздания (`pendingRecreateRef`) откладываются и выполняются через `queueMicrotask` сразу после закрытия редактирования. Пересоздание сохраняет `activeCell` и `range`, если они всё ещё действительны.
- **Диагностика**: Изменение ссылки массива `columns` в течение ≥3 последовательных рендеров с поверхностно идентичными определениями выводит предупреждение `columns-identity-churn` через `warnOnce`.

### 3.6 Virtualization

- `useDataGridVirtualizer` поддерживает дерево Фенвика поверх размеров строк/столбцов Core, регистрирует `scrollToCell` в менеджере фокуса для восстановления фокуса за пределами экрана и ограничивает высоту прокрутки через `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`.
- Prebuilt (`PrebuiltGridView`) автоматически включает виртуализацию строк при `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`, `overscan = 5`, высота области просмотра `height = 480`), если явно не переопределено через `features.virtualization: false | { overscan, height }`.

### 3.7 Server Data-Source (`data-source` domain & `grid.server`)

- **Блочный кэш и конкурентность**: Загружает диапазоны строк блоками с вытеснением LRU (закрепляя блок активной/редактируемой строки от вытеснения). Изменения модели сортировки/фильтрации прерывают текущие запросы (`AbortSignal`), очищают кэш и отбрасывают устаревшие ответы.
- **Строки-заполнители (Placeholder)**: Незагруженные индексы разрешаются в интернированные ID `{ kind: "placeholder", index }` (`grid.server.isPlaceholder(id)`). Заполнители доступны для навигации, никогда не редактируются, копируются как пустые, выставляют `loading`/`data-loading` и передают выделение активной ячейки загруженной строке по этому индексу после разрешения.
- **Запись и жёсткие ограничения**: Поддерживает поячеечные `"optimistic"` наложения (история записывается только после разрешения промиса сервера). **Ограничения**: `search` опрашивает только загруженные строки; копирование незагруженного даёт пустые ячейки; вставка в заполнители завершается ошибкой; `selectAll` использует режим исключения; **вызов `updateView({ columns })` в серверном режиме запрещён**, так как он перезаписывает обёрнутые серверные аксессоры.

---

## 4. Build, Vendoring, Verification & Release Pipeline

### 4.1 Build & Pack-Time Vendoring

1. **Несборная (unbundled) сборка TypeScript**: Каждый пакет собирается через `tsc -p tsconfig.build.json` (заменил Rslib согласно [`.changeset/tsc-build.md`](../../../.changeset/tsc-build.md)), выводя ESM `.js` и `.d.ts` в `dist/`.
2. **Вендоринг при упаковке ([`scripts/vendor-private-packages.ts`](../../../scripts/vendor-private-packages.ts))**:
   - Распаковывает архив `pnpm pack` адаптера во временный каталог.
   - Копирует `packages/core/dist` → `package/dist/vendor/core` и `packages/dom/dist` → `package/dist/vendor/dom`.
   - Переписывает все закавыченные спецификаторы `@zealakit/datagrid` и `@zealakit/datagrid-dom` в файлах `.js`, `.d.ts` и `.svelte` на относительные пути в `dist/vendor/{core,dom}` (выбрасывает ошибку, если переписано 0 спецификаторов или остался нелитеральный шаблонный спецификатор).
   - Удаляет `@zealakit/datagrid`, `@zealakit/datagrid-dom` и все `devDependencies` из упакованного `package.json`, объединяет все runtime `dependencies` из `core`/`dom` и перепаковывает через `npm pack --ignore-scripts`.

### 4.2 Quality, Budget & API Verification Gates

| Скрипт | Источник | Проверяемое правило / Порог |
| --- | --- | --- |
| `pnpm api:check` | [`scripts/check-api.ts`](../../../scripts/check-api.ts) | Запускает `@microsoft/api-extractor` (`api:rollup` → `packages/react/.api/index.d.ts`) и требует точного побайтового совпадения с зафиксированным [`packages/react/etc/public-api.d.ts`](../../../packages/react/etc/public-api.d.ts). |
| `pnpm size:check` | [`scripts/check-size.ts`](../../../scripts/check-size.ts), [`scripts/size-budget.json`](../../../scripts/size-budget.json) | Сжатый gzip JS по `packages/{core,dom,react}/dist`: базовый уровень **`170,890` байт gzip**, **допуск `0.02` (2%)**, максимум **`174,307` байт**. |
| `pnpm validate:package` | [`scripts/validate-package.ts`](../../../scripts/validate-package.ts) | Упаковывает вендоренный архив; проверяет `dist/vendor/{core,dom}`, отсутствие приватных спецификаторов в `.d.ts`/`.js`, внешние `react`/`react-dom`/`react/jsx-runtime`/`@zealakit/ui-engine`, только `exports["."]`, `sideEffects: false`, согласованность тега prerelease и чистое выполнение у потребителя. |
| `pnpm validate:tree-shaking` | [`scripts/validate-tree-shaking.ts`](../../../scripts/validate-tree-shaking.ts) | Запускает production-сборки Vite для сценариев `A-minimal-base-components`, `B-hooks-only`, `C-prebuilt-data-grid` и `D-mixed-api`; проверяет, что неиспользуемые слои/маркеры (`DataGrid`, `useDataGridContextMenu`, `useDataGridFrozenLayout`, `useDataGridAnnouncements`, `sorting` и т. д.) удалены как мёртвый код. |
| `pnpm check:domains` | [`scripts/check-domains.ts`](../../../scripts/check-domains.ts) | Блокирует любой недопустимый межкаталожный импорт в `packages/core/src` или `packages/react/src` (раздел 1.2). |
| `pnpm check:isolation` | [`scripts/check-isolation.mjs`](../../../scripts/check-isolation.mjs) | Сканирование межкомпонентной изоляции по правилу X36 (раздел 1.3). |
| `pnpm check:html-sinks` | [`scripts/check-html-sinks.ts`](../../../scripts/check-html-sinks.ts) | Блокирует `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")`, `style.cssText` в `packages/` и `examples/`. |
| `pnpm check:internal-leak` | [`scripts/check-internal-leak.ts`](../../../scripts/check-internal-leak.ts) | Отклоняет `/Users/`, `_plans-finish` и `_plans-init-monitor` в `src/` и `README.md` публичных адаптеров. |
| `pnpm check:file-names` | [`scripts/check-file-names.ts`](../../../scripts/check-file-names.ts) | Требует имена файлов в kebab-case для `.ts`/`.tsx`/`.js`/`.mjs`/`.css` (и `PascalCase.svelte` для Svelte). |
| `pnpm check:readmes` | [`scripts/check-readmes.ts`](../../../scripts/check-readmes.ts) | Проверяет `README.md` (>50 символов, без `TODO`, упоминает имя пакета) и `LICENSE` у публичных адаптеров. |
| `pnpm check:local-engine` | [`scripts/check-local-engine.ts`](../../../scripts/check-local-engine.ts) | Проверяет размещение `@zealakit/ui-engine` и запрещает спецификаторы `link:`/`file:` (см. раздел 6 о конфликте). |
| `pnpm check:engine-usage` | [`scripts/check-engine-usage.ts`](../../../scripts/check-engine-usage.ts) | Проверяет импорты `@zealakit/ui-engine` в обязательных деревьях `src/` (см. раздел 6 о конфликте `dom`). |
| `pnpm test` / `test:browser` / `test:scripts` | Корневой [`package.json`](../../../package.json) | Набор модульных/jsdom-тестов Vitest, браузерный набор Playwright Vitest, тестовый раннер Node для `scripts/tests/*.test.ts`. |
| `pnpm compat` / `pnpm bench` | `scripts/compat-matrix.ts`, `benchmarks/` | Матрица совместимости React/TypeScript + бенчмарки Core/React. |

### 4.3 Changesets & Release Pipeline

- `.changeset/pre.json` находится в `"mode": "pre"` с `"tag": "beta"`.
- `pnpm changeset` → `pnpm version-packages` → `pnpm release:check` (пробный прогон `scripts/publish.ts`) → `pnpm release:beta` (`scripts/publish.ts --publish --tag beta`).
- `scripts/publish.ts` проверяет соответствие prerelease-версий `-beta.N` файлу `.changeset/pre.json`, собирает все пакеты, упаковывает вендоренные архивы в `artifacts/`, проверяет каждый архив на наличие обязательных файлов `dist/vendor/{core,dom}`, запрещает `/src/`, `/tests/`, `node_modules/`, `workspace:`, `link:` и непереписанные строки `@zealakit/datagrid-{core,dom}` перед публикацией.

---

## 5. Known Limitations, Edge Cases & Open Decisions

- **Открытые архитектурные решения (`AGENTS.md`, `packages/core/README.md`)**:
  - **ADR 0006 (Открыто)**: Размещение слоя плавающего редактора (`DataGridEditor` сейчас рендерится как нейтральный к слою поячеечный слот, интегрированный с `createLayer`).
  - **ADR 0007 (Отложено)**: Выделенный адаптер TanStack Table (только интеграция `fromTanStackTable(table).sync()`).
  - **Компромиссы клавиатуры и ARIA**: `Tab`/`Shift+Tab` по умолчанию удерживаются внутри таблицы (`keyboard.tabBehavior: "exit"` включается опционально); модель возможностей ARIA для состояния disabled отсутствует.
- **Непроверенное / ограниченное тестовое покрытие**:
  - [`docs/a11y-matrix.md`](../a11y-matrix/a11y-matrix.ru-RU.md): Ручная матрица скринридеров (NVDA, JAWS, VoiceOver macOS/iOS, TalkBack) и матрица IME (Safari/Firefox для японского, упрощённого китайского, корейского, вьетнамского Telex) имеют статус `not run`.
  - Корневой [`README.md`](../../../README.md): Ручные матрицы скринридеров и гидратации не завершены для `v1.0.0-beta.1`.
  - [`packages/react/tests/browser/grid.browser.test.tsx:91`](../../../packages/react/tests/browser/grid.browser.test.tsx#L91): Браузерный тест пропускается на user-agent, отличных от Chrome (`it.skipIf(!navigator.userAgent.includes("Chrome"))`).
- **Архитектурные узкие места и граничные случаи**:
  - **Перестроение представления**: Добавление/удаление/переупорядочивание строк в `updateView({ rows })` перестраивает внутренние карты (быстрый путь `O(replaced rows)` применяется только при неизменных длине, ID и порядке строк).
  - **Пересоздание управляемого экземпляра**: Переключение модульных `features` или смена идентичности `onCellsChange` на `<DataGrid>` уничтожает и пересоздаёт хранилище (откладывается во время редактирования).
  - **Частичный кэш в серверном режиме**: Поиск охватывает только загруженные строки; копирование незагруженного даёт пустые ячейки; вставка в заполнители заблокирована; `updateView({ columns })` ломает серверные аксессоры.
  - **Синхронные уведомления макета**: Core отправляет уведомления макета/размеров синхронно, поэтому хуки сохранения вроде `useDataGridLayoutState` должны использовать `debounceMs`.

---

## 6. Discrepancies & Follow-ups

Следующие несоответствия были выявлены при первичном аудите и **были устранены** (политика мульти-адаптера `1.0.0-beta.1`):

1. **`scripts/check-local-engine.ts` против `packages/react/package.json` и `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` завершается ошибкой, если какой-либо пакет помещает `@zealakit/ui-engine` в `peerDependencies`, что прямо противоречит `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` и `scripts/validate-package.ts:206-210`, требующим `"@zealakit/ui-engine": "^1.0.0-beta.1"` в `peerDependencies`. Более того, `packages/vue`, `packages/svelte` и `packages/vanilla` импортируют `@zealakit/ui-engine` в `src/`, указывая его только в `devDependencies`.
2. **`scripts/check-engine-usage.ts` против `packages/dom/src`**: `scripts/check-engine-usage.ts:5` требует, чтобы `"dom"` импортировал `@zealakit/ui-engine`, но `packages/dom/src` не содержит импортов `@zealakit/ui-engine`.
3. **Публикуемость Vue / Svelte / Vanilla**: `AGENTS.md` (строки 24, 31, 61) и `.changeset/README.md` описывают Vue/Svelte как приватные/непубликуемые и утверждают, что публикуем только React, тогда как `packages/{vue,svelte,vanilla}/package.json` объявляют `"private": false`, `"version": "1.0.0-beta.1"` и `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` проверяет, что Vue и Svelte публикуемы; `scripts/publish.ts:8-13` публикует все четыре адаптера; а `artifacts/` содержит архивы `1.0.0-beta.1.tgz` для всех четырёх.
4. **Устаревшие ограничения в корневом `README.md`**: `README.md:115-118` заявляет об отсутствии встроенной сортировки, фильтрации, пагинации, виртуализатора, HTML-буфера обмена и маркера заполнения, что противоречит реализованным и экспортированным модулям в `packages/react/src/index.ts`.
5. **Недокументированный `DG0012` в `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` определяет `DG0012` (выбрасывается в `packages/core/src/view/row-patch.ts:56,63`), который пропущен в `packages/core/README.md:375-387`.
6. **Неполная таблица модулей в `packages/core/README.md`**: `packages/core/README.md:32-45` перечисляет 12 доменных каталогов и пропускает 6 активных каталогов (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`), присутствующих в `packages/core/src/`, `packages/core/package.json` и `scripts/check-domains.ts`.
7. **Утверждения о модели возможностей в `AGENTS.md` и `packages/core/README.md`**: `AGENTS.md:31-32,211` и `packages/core/README.md:425-426` утверждают, что модель возможностей disabled/read-only отсутствует, тогда как `capabilities`, `isCellEditable`, `setCapabilities` и `aria-readonly` реализованы и задокументированы в `packages/core/README.md:77-119` и `packages/react/CHANGELOG.md:38-45` (отсутствует лишь отдельная модель состояния/ARIA для `disabled`).
8. **Устаревший псевдоним `grid` в `AGENTS.md`**: `AGENTS.md:161-163` упоминает устаревший псевдоним `grid` в Prebuilt `DataGrid`, тогда как `packages/react/src/components/prebuilt/data-grid.tsx` и `props-types.ts` принимают только `instance`.
