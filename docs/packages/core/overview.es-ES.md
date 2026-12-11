# @zealakit/datagrid

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)

El motor principal headless e independiente de frameworks de Zealakit Data Grid (Zealagrid). Aquí no hay DOM, ni React, ni Vue, ni Svelte — solo estado, comandos y suscripciones.

## Installation

```bash
pnpm add @zealakit/datagrid
```

Si utilizas un adaptador de framework (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte` o `@zealakit/datagrid-vanilla`), instala `@zealakit/datagrid` junto con tu adaptador y `@zealakit/ui-engine`.

## What it is

`createGridStore(options)` devuelve un store por instancia. El adaptador invoca comandos y lee instantáneas; el store notifica a los suscriptores cuando cambia el estado de interacción.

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
store.getState(); // immutable snapshot
```

## Modules

Core está organizado por carpetas de dominio; cada una tiene un `index.ts` y se expone como subruta (`@zealakit/datagrid/<domain>`). `pnpm check:domains` exige la dirección de importación.

| Folder | Responsibility |
| --- | --- |
| `foundation` | `CellAddress`, igualdad, guarda de listeners, códigos `GridError` / `GridRangeError` |
| `view` | Tipos de columna/rango/capacidad, orden de navegación, modelo de celda, geometría de rango y banderas de borde |
| `store` | Núcleo compartido: estado, pasadas de notificación, transacción de confirmación de estado |
| `headers` | Etiquetas de columna A/B/C, normalización de configuración de cabecera |
| `sizing` | Dimensiones por ID estable, sesiones de redimensionamiento, límites min/max |
| `selection` | Celda activa/seleccionada, rangos, selección completa de fila/columna/todo |
| `editing` | Sesiones de edición, orquestación de validación/confirmación, tipos de cambio por lotes |
| `history` | Deshacer/rehacer basado en operaciones |
| `clipboard` | Códec TSV etiquetado, planificación de copiar/cortar/pegar/limpiar |
| `keyboard` | `KeyboardInput` normalizado → `KeyboardResult`, atajos de teclado, `getKeyboardIntent` (sin DOM) |
| `modules` | Contrato de módulos de características, núcleo de módulo restringido, pipeline de etapas de vista de row-model |
| `row-model` | Módulos de ordenación, filtrado, búsqueda, agrupación, agregados, árbol y paginación |
| `columns` | Visibilidad de columnas, orden, fijación, grupos de cabeceras multinivel y anchos flex |
| `rows` | Selección de filas por casilla, paneles de detalle, filas fijadas y planificadores CRUD de filas |
| `fill` | Escrituras agrupadas (`transaction`, `fill`, `replace`), continuación de series, errores por celda |
| `data-source` | Caché de bloques del servidor, desalojo LRU, IDs de marcador de posición y capas de escritura optimista |
| `serialization` | Exportación/importación CSV RFC 4180 y saneamiento de estado de diseño no confiable |
| `grid` | Raíz de composición (`createGridStore`), `updateView`, cambios de capacidad en tiempo de ejecución |

## Invariants

1. **La identidad es lógica.** `{ rowId, columnId }` a partir de tu `getRowId` y los IDs de columna. Los IDs duplicados se rechazan en la construcción. Las posiciones en el array nunca son identidad.
2. **Uno de cada.** Como máximo una celda activa, una celda seleccionada, un rango sin procesar y una sesión de edición por instancia.
3. **La selección se congela durante la edición.** Cambiar la selección o el rango lanza un error durante una edición.
4. **Los borradores nunca tocan `rows`.** La sesión mantiene `initialValue` / `draftValue`; solo `commitEdit` (o un callback por lotes) puede escribir datos de la aplicación.
5. **Validar, luego confirmar.** La validación precede al callback de confirmación opcional; una validación fallida deja la sesión abierta con el borrador intacto.
6. **Los resultados asíncronos están protegidos.** Los resultados tardíos de validación/confirmación se descartan si cambió el ID de sesión, la revisión del borrador o la instancia.
7. **Las operaciones nulas son silenciosas.** Establecer el mismo valor no notifica a los suscriptores ni incrementa `version` (excepto los lotes de portapapeles exitosos, que sí la incrementan).
8. **Las notificaciones son por celda.** Un suscriptor de celda solo se dispara cuando cambia la pertenencia al rango, el estado de edición o la versión de datos de esa celda.
9. **Core no tiene DOM.** Sin eventos, foco, portales, IME ni acceso al portapapeles. Los adaptadores traducen.
10. **Un solo escritor.** Las filas solo cambian mediante callbacks de la aplicación — incluidos cortar/pegar/deshacer.
11. **Las actualizaciones de vista son atómicas.** `updateView` valida todo el modelo de filas/columnas antes de mutar el estado; un ID duplicado o una restricción inválida deja intacta la vista anterior.
12. **Los listeners están aislados.** Un listener que lanza una excepción nunca bloquea a los demás, y los comandos de selección diferidos siempre se vacían en la misma pasada. Sin `onListenerError`, el primer error (o un `AggregateError`) se relanza tras la pasada; con él, los errores se notifican allí y no se relanza nada. Core nunca registra logs.
13. **Dos versiones.** `version` cambia en cualquier cambio de instantánea; `dataVersion` cambia solo cuando cambian los datos o la vista, nunca en un cambio exclusivo de selección.
14. **Las capacidades controlan las mutaciones.** Cada capacidad está habilitada por defecto. El modo de solo lectura a nivel de cuadrícula y la editabilidad por celda son comprobados por el store antes de cualquier ruta de mutación.

## Capabilities

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  capabilities: {
    editable: true, // default
    selectable: true, // default
    rangeSelectable: true, // default
    clipboard: { copy: true, cut: true, paste: true }, // defaults
  },
  isCellEditable: ({ row, rowId, columnId }) => row.locked !== true,
});
```

Las capacidades resueltas están disponibles desde `getCapabilities()`; la editabilidad se consulta con `isCellEditable(cell)`. Precedencia:

1. `editable: false` bloquea la edición sin importar `isCellEditable`.
2. `isCellEditable` se evalúa contra el objeto de fila/columna actual en cada comprobación; nunca se almacena en caché, y un resolver que lanza un error se trata como no editable.
3. `selectable` controla los comandos de selección; `rangeSelectable` controla además la selección de rango/cabecera. La selección de una sola celda sigue funcionando cuando solo `rangeSelectable` es `false`.
4. Las banderas del portapapeles son independientes. Copiar no requiere editabilidad; cortar/pegar/limpiar requieren editabilidad para cada celda afectada y se aplican atómicamente.

Las mutaciones bloqueadas devuelven resultados explícitos (`not-editable` con las celdas afectadas, `disabled`). Cortar/pegar/limpiar comprueba todas las celdas objetivo antes del callback por lotes, por lo que los permisos mixtos nunca escriben parcialmente. Deshacer/rehacer se bloquean cuando la cuadrícula es de solo lectura o una celda objetivo no es editable; las pilas de historial permanecen intactas. Las capacidades pueden cambiar en tiempo de ejecución sin recrear la instancia:

```ts
store.setCapabilities({ editable: false }); // { status: "updated" | "unchanged" }
store.setCellEditabilityResolver(({ row }) => !row.locked); // or null to remove
```

Desactivar `editable` cancela una edición activa; desactivar `rangeSelectable` colapsa el rango. Solo se notifican las celdas observadas cuya editabilidad cambió, y los suscriptores de estado reciben una nueva `version`. Ambos lanzan un error si se llaman mientras se ejecuta una pasada de notificación. Los permisos por celda también siguen a `updateView`, y una sesión de edición se cancela si su celda pierde la editabilidad.

## Cell range state

`getCellRangeInfo(cell)` devuelve `{ inRange, isAnchor, edges }`; `edges` marca los lados de la celda que están en el perímetro del rango (`null` fuera de un rango). Los suscriptores de celda son notificados cuando cambia cualquiera de pertenencia, ancla o bordes, por lo que extender un rango solo toca a los nuevos miembros y al antiguo perímetro, nunca al interior.

## Keyboard

Atajos predeterminados (normalizados, sin DOM): flechas, Shift+flechas (extender), Ctrl/Cmd+flechas (saltar al borde de la cuadrícula; Shift extiende), Home/End y Ctrl/Cmd+Home/End (inicio y fin de fila/cuadrícula; Shift extiende), PageUp/PageDown (Shift extiende), Delete/Backspace (`clear-requested`; el adaptador ejecuta `clearSelectedCells`), Shift+Space (seleccionar fila), Ctrl/Cmd+Space (seleccionar columna), Ctrl/Cmd+A (seleccionar todo). Space simple sigue iniciando la edición al escribir (type-to-edit). Tab, Enter, Escape, F2 y type-to-edit son fijos.

`KeyboardOptions.bindings` sobrescribe los atajos por intención (`DEFAULT_KEYBOARD_BINDINGS` lista los nombres). Una intención listada queda vinculada exactamente a los atajos indicados; `null` la desactiva. El salto consciente de datos a la siguiente celda no vacía no está implementado; los movimientos al borde van hasta el límite de la cuadrícula.

## Feature modules

`GridOptions.modules` compone módulos de características al crearse. Un módulo recibe un núcleo restringido (leer instantáneas, `notifyCells`, `touchDataCells` y `commitCellChanges` bajo el bloqueo de escritura; sin mapas mutables sin procesar) y devuelve `{ api, getState?, subscribe?, deriveView?, onViewChange?, onDispose? }`. Búscalo con `store.getModule(name)`. Los nombres deben ser únicos (`DG0010`).

Las etapas de modelo de filas (`deriveView`) tienen un tipo: `filter | sort | group | paginate`. Se ejecutan en ese orden canónico sin importar el orden en que se listen (`store.deriveRowOrder(rowIds)`); dos etapas del mismo tipo son rechazadas (`DG0011`). El orden de navegación sigue automáticamente la vista mostrada derivada.

## Row model: sorting, filtering, search, tree, pagination

Las características de modelo de filas son módulos (`GridOptions.modules`). El pipeline posee las filas **fuente** y deriva las filas **mostradas** mediante etapas en un orden fijo: filter → sort → group (tree) → paginate. La selección, el rango, el portapapeles, el historial y la virtualización solo ven las filas mostradas, por lo que no hay un segundo modelo de selección; el orden mostrado se aplica mediante la misma actualización de vista que `updateView`, que ajusta la selección y colapsa un rango inválido.

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  modules: [createSortingModule(), createFilteringModule(), createPaginationModule()],
});
```

- **Sorting** (`createSortingModule`): `SortingModel` multicolumna, estable, un cálculo de clave por fila por ejecución, comparadores `compareText` (`Intl.Collator`, numeric), `compareNumber`, `compareDate`, `compareBy` y `autoCompare` para tipos mixtos. Las opciones de columna viven en `GridColumn.sort` (`sortable`, `comparator`, `value`, `undefined`, `descFirst`). `toggleSort` cicla asc → desc → none. `manual: true` solo almacena el modelo.
- **Filtering** (`createFilteringModule`): AND entre columnas más filtro rápido; integrados `includesText` (insensible a mayúsculas/diacríticos), `equals`, `notEquals`, `inSet`, `between`, `isEmpty`, `isNotEmpty`, `startsWith`, `regex` (longitud limitada, un patrón inválido no coincide con nada) y árboles `FilterExpression` (`filter.fn: "expression"`). `getColumnFacets` devuelve valores al estilo Excel y recuentos sobre las filas que pasan todos los demás filtros. Opciones de columna: `GridColumn.filter`.
- **Search** (`createSearchModule`): buscar y resaltar, no filtrar. Las coincidencias son direcciones de celda en orden de navegación (limitadas por `maxMatches`); `next`/`previous` mueven la celda activa.
- **Tree** (`createTreeModule({ getParentId })`): las filas de árbol son filas de datos ordinarias. Los hermanos mantienen el orden de clasificación; `filterMode` es `keep-ancestors` (predeterminado) o `leaf-only`. `flattenSubRows` convierte datos anidados en una lista plana. `getRowInfo(rowId)` devuelve depth, `canExpand`, `expanded`, `setSize` y `posInSet` para ARIA.
- **Pagination** (`createPaginationModule`): corta el orden aplanado; `manual: true` + `rowCount` para paginación en servidor. Un rango cuyos extremos salen de la página se colapsa a la celda activa. Cruzar el límite de página con el teclado se detiene en el borde (no cambia de página).
- **Grouping** (`createGroupingModule`): agrupa por una o más columnas con agregados (`GridColumn.aggregate`: `sum`, `avg`, `min`, `max`, `count`, `countDistinct` o una función) y un pie opcional. Las cabeceras de grupo y el pie son **filas sintéticas** con `GroupRowId` internados (`{ kind, path }`, rutas iguales devuelven el mismo objeto). Core nunca las pasa a los callbacks de la aplicación, nunca son editables, pegar y cortar las omiten (`not-editable`), y copiar escribe su texto mostrado: la clave de grupo en la columna agrupada y un agregado calculado perezosamente y almacenado en caché en las demás. `getRowKind`, `getRowInfo` (profundidad, contadores ARIA), `getGroupChildren` y `getAggregate` las describen. Editar una celda de datos invalida solo los agregados de sus grupos ancestros y notifica exactamente a esas celdas; reemplazar las filas fuente las actualiza tras aplicar la vista. El módulo envuelve las columnas que ve Core para que las filas sintéticas puedan suministrar valores (`store.getCellValue(cell)` lee el valor mostrado). No se puede combinar con el módulo de árbol (ambos son etapas `group`). Con agrupación, los `rowId` de la vista pueden ser `GroupRowId`.

Reglas: los comandos de ordenar/filtrar/expandir nunca lanzan error durante la edición; la fila editada queda **fijada en su lugar** hasta que termina la edición (`rowModel.deferReorderWhileEditing`, predeterminado `true`), y luego se mueve. `rowModel.selectionOnHide` es `"clamp"` (predeterminado) o `"clear"`. Un cambio de datos solo vuelve a ejecutar las etapas que leen la columna cambiada (editar una columna no ordenada nunca vuelve a ordenar). Las filas ocultas se excluyen de copiar/pegar y no pueden deshacerse hasta que vuelvan a ser visibles. `getRowSourceIndex(rowId)` y `getSourceRowCount()` exponen las posiciones fuente. No implementado: `crossPageNavigation: "turn-page"`, ordenar grupos por un agregado y un pie fijado (el pie es la última fila de la última página).

## Column layout

`createColumnsModule` (`@zealakit/datagrid/columns`) posee una vista de columnas `{ order, hidden, pinned: { left, right } }` y opcionalmente `groups` de cabecera. Es una etapa de columnas en el pipeline: el anfitrión mantiene las columnas fuente y aplica solo las mostradas a Core (fijadas a la izquierda, centro, fijadas a la derecha), por lo que la navegación, el portapapeles y la selección ven un único modelo de columnas. Los comandos (`setColumnHidden`, `toggleColumn`, `showAllColumns`, `moveColumn`, `setColumnOrder`, `pinColumn`) devuelven un estado (`unchanged`, `unknown-column`, `not-hideable`, `not-reorderable`, `last-visible`); los movimientos se limitan al grupo de fijación de la columna. Las columnas aceptan `hideable`, `reorderable` y `flex`; `setContainerWidth` distribuye el ancho restante entre las columnas `flex` hasta que un ancho de usuario las fija. Un movimiento recalcula la vista una vez (`subscribeView`) y no notifica a ningún suscriptor de celda.

## Row features

`createRowsModule` (`@zealakit/datagrid/rows`, instalado como `rows()` en React) añade:

- **Selección de filas** (registros marcados, separado del rango de celdas): `{ mode: "include" | "exclude", ids }`. Seleccionar todo usa el modo de exclusión (O(1), "todo excepto"); `toggleRow`, `selectRows`, `selectRowRange` (orden mostrado), `selectAllRows({ scope })`, `getRowSelectionSummary` y `subscribeRowChecked` por fila. Se respetan `isRowSelectable` y `mode: "single"`; limpiar la selección de filas nunca toca el rango de celdas.
- **Filas de detalle**: estado de expansión, `getDetailPanelId` (para `aria-controls`) y `setRowDetailHeight`. El panel no es una fila de navegación.
- **Filas fijadas**: una etapa final `pin` en el pipeline que coloca las filas superiores/inferiores en los extremos del orden de navegación.
- **Operaciones de fila**: `insertRows`, `deleteRows`, `duplicateRows`, `moveRows` son planificadores que llaman a `commitRowChanges(ops)`; Core nunca muta las filas. Cada operación exitosa es una entrada de la propia pila de deshacer con comprobación de conflictos del módulo (`undoRows`/`redoRows`; las pilas avanzan solo tras el éxito). Reordenar se bloquea mientras hay una ordenación activa (`reorder-blocked-by-sort`), salvo que `allowReorderWhileSorted` esté activo.

## Spreadsheet editing: grouped writes, fill, tiling, replace, HTML clipboard

- **Escrituras agrupadas** (dominio `fill`): transacciones, relleno y reemplazo comparten una única ruta (bloqueo de escritura, validación como en pegado, recomprobación de editabilidad, un `commitCellChanges`, una operación de historial, notificaciones de datos). `transaction(fn, { label })` encola `tx.set(cell, value)`; los tipos de operación de historial son `"transaction"`, `"fill"`, `"replace"` (con un `label` opcional). Un cambio de datos durante la validación hace fallar la escritura. El último error de validación de una escritura fallida se conserva por celda (`getCellError`, limpiado en la siguiente escritura de la celda).
- **Relleno (Fill)**: `planFill(source, target, { mode })` → `applyFill(plan)` (los planes llevan versión/ID como en pegado). El destino es todo el rango resultante y debe extender el origen a lo largo de un eje por un lado. `"series"` continúa números lineales, fechas con paso constante de días/meses y texto con número final, con `column.fillSeries` como hook personalizado; de lo contrario copia. `fillSelection("down" | "right")` es Ctrl+D / Ctrl+R (`fill-down` / `fill-right` son atajos opcionales).
- **Pegado en mosaico (Tiling paste)**: `planPaste(data, undefined, { fill: "tile" })` repite el bloque sobre un rango seleccionado que sea múltiplo entero de este.
- **Reemplazar**: `search.replaceCurrent/replaceAll(text)` escriben mediante una escritura agrupada; las coincidencias no editables se reportan en `skipped`, las columnas tipadas se convierten mediante `clipboardCodec.parse`. Sin atajo predeterminado.
- **Ergonomía de edición**: `enterDirection` (`"down"`, `"right"`, `"none"`), y `commitEditToRange(sessionId)` (Ctrl/Cmd+Enter en editores) escribe el borrador en el rango donde comenzó la edición.
- **Portapapeles HTML**: `parseClipboardHtml` / `serializeClipboardHtml` leen y escriben el subconjunto `<table>` sin DOM (tokenizador; solo texto; script/style omitidos; los spans se expanden a celdas vacías; las pistas de Excel `x:num`/`x:bool` y de Sheets `data-sheets-value` se convierten en valores tipados; mismos límites de tamaño que TSV).

## Dynamic data view

`updateView({ rows?, columns? })` reemplaza el modelo de filas y/o columnas sin recrear el store. Las dimensiones omitidas se conservan.

- **Atómica.** Los IDs duplicados y las restricciones de tamaño inválidas lanzan un error antes de cualquier cambio de estado.
- **Identidad primero.** Reordenar mantiene `{ rowId, columnId }`; los nuevos IDs pasan a ser navegables y los eliminados dejan de serlo.
- **`unchanged`** significa que ningún array de dimensión fue proporcionado como una referencia diferente. Un nuevo array con elementos idénticos sigue siendo una actualización, pero las celdas solo se notifican cuando cambia su resultado efectivo de `getValue` (`Object.is`).
- **Selección.** Se conserva una celda activa/seleccionada válida. Una celda eliminada se ajusta a la fila/columna superviviente más cercana en su posición anterior; el resultado informa `clamped`. Si no queda ninguna celda válida, la selección se informa como `cleared`. Un rango se conserva solo mientras existan ambos extremos; de lo contrario colapsa (el rango sin procesar pasa a ser `null`) y los límites se recalculan usando el nuevo orden.
- **Edición.** Una celda en edición válida mantiene su sesión y borrador durante el reemplazo y reordenamiento de filas/columnas. Eliminar la celda en edición cancela la sesión. Si hay una validación/confirmación asíncrona en curso y se reemplaza su objeto de fila o columna, la sesión se cancela para que no pueda aplicarse el resultado obsoleto. Core nunca auto-confirma durante una actualización de vista.
- **Historial.** El historial no se reescribe ni se descarta. Las operaciones dirigidas a celdas eliminadas devuelven `invalid-cell`; reintroducir el mismo ID vuelve a hacer elegible la operación, sujeta a la comprobación normal de conflicto con el valor actual.
- **Dimensionamiento.** Los anchos/alturas explícitos se conservan por ID, se ajustan a las nuevas restricciones y se podan para los IDs eliminados. Los nuevos IDs usan los valores predeterminados configurados. Las etiquetas de cabecera y los límites de rango se recalculan a partir del nuevo orden.
- **Notificaciones.** Las celdas modificadas obtienen una nueva versión de datos; las celdas sin cambios no notifican. Las suscripciones de cabecera se disparan cuando cambian etiquetas/índices. La pertenencia al rango se recalcula tras reordenar, insertar o eliminar.

Ordenar, filtrar y paginar siguen siendo responsabilidad de la aplicación: calcula el array de filas deseado y llama a `updateView`.

## Editing lifecycle

```
editing ──validateEdit──▶ validating ──ok──▶ committing ──ok──▶ (closed, change returned)
   ▲                          │                   │
   └──────── error ◀──────────┘                   └──▶ commit-failed (draft kept, retryable)
```

Los resultados de confirmación están discriminados: `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`. No hay bus de eventos — el resultado exitoso transporta el `EditChange`.

`Tab`/`Enter` se resuelven en core: confirmar primero, navegar solo cuando el resultado es `committed` o `unchanged`. La navegación se detiene en los bordes. Las teclas imprimibles siembran un borrador mediante las opciones de `beginEdit`, una vez.

Home/End se mueven dentro de la fila actual; Ctrl/Cmd+Home/End se mueven a los límites de la cuadrícula; PageUp/PageDown se mueven por `pageRowCount` (predeterminado 10) y se detienen en los bordes. Las variantes con Shift extienden el rango. `Ctrl` y `Meta` son equivalentes; otras teclas modificadoras son propiedad del navegador. El tamaño de página lo suministra el adaptador mediante `handleKeyboardInput(store, input, { pageRowCount })`, por lo que Core permanece libre de conocimiento sobre el viewport/DOM.

## Clipboard and history

- Los datos del portapapeles son celdas `{ kind: "value" | "empty" }`; TSV es el único formato externo.
- Una columna puede proporcionar `clipboardCodec.serialize` / `clipboardCodec.parse`. El texto serializado se transporta junto al valor sin procesar para el texto de cortar/copiar; el análisis se ejecuta antes de la validación/confirmación para el texto externo. Las celdas vacías son operaciones de limpieza y nunca se analizan. Las excepciones del códec hacen fallar copiar/cortar/pegar explícitamente; el pegado sigue siendo atómico.
- Los planes de copiar/cortar/pegar llevan un id + `dataVersion`, por lo que los planes obsoletos por un cambio de datos y los planes duplicados o en curso son rechazados en lugar de aplicarse dos veces. Los cambios de selección por sí solos no invalidan un plan. Un plan se marca como aplicado solo tras una confirmación exitosa, por lo que un lote fallido puede reintentarse; esto asume que `commitCellChanges` no escribe nada cuando lanza un error (la aplicación posee la atomicidad).
- `planPaste(data, target?, { overflow })` rechaza los datos que no caben (`"reject"`, predeterminado) o pega la parte que cabe e informa del resto en `plan.clipped` (`"clip"`). `parseClipboardText(text, { mode: "lenient" })` lee texto externo como Excel/Sheets (las comillas sueltas son literales); el modo predeterminado `"strict"` realiza ida y vuelta con `serializeClipboardData`. La caché de duplicados está acotada; los IDs retenidos cubren el ciclo de vida soportado de la aplicación.
- Cortar captura primero la carga útil y luego limpia el origen con **un** lote `commitCellChanges`.
- `clearSelectedCells()` usa el mismo bloqueo de escritura por lotes y canal de historial que cortar, sin carga útil de portapapeles ni validación. Registra una operación `clear`.
- El historial almacena valores previos/nuevos de las celdas afectadas (nunca instantáneas de la cuadrícula). Una operación exitosa = una entrada; fallos, operaciones nulas y cancelaciones no se registran. Deshacer/rehacer reutilizan `commitCellChanges`, mueven las pilas solo tras el éxito y rechazan sobrescribir un valor que cambió fuera de la cuadrícula. No revalidan.
- `history.recordCommittedValues` registra el valor objetivo confirmado cuando la aplicación aún no lo ha reflejado en el store (por ejemplo, una actualización inmutable de estado en React). Por defecto es `false`; la Simple React API lo habilita.

## Security notes

- `formulaGuard` (predeterminado `off`, `prefix-quote`, `strip`) reescribe el **texto** copiado/cortado que comienza con `=`, `+`, `-`, `@`, tabulación o CR (inyección de fórmulas en hojas de cálculo). Los números nunca se protegen y el valor tipado permanece en la carga útil, por lo que copiar→pegar interno mantiene el ciclo completo. Anulación por columna: `clipboardCodec.formulaGuard`; por llamada: `copySelection({ formulaGuard })`.
- `copySelection`, `createCutPlan` y `planPaste` rechazan más de `maxCells` (predeterminado 100 000) con `too-large`, antes de hacer el trabajo. Un copiar/cortar/pegar rechazado de 1M de celdas tarda mucho menos de 50 ms.
- Los validadores y manejadores de confirmación reciben un segundo argumento `{ signal }` (los validadores de edición reciben `context.signal`). La señal se aborta al desechar; las señales de edición también se abortan cuando se reemplaza el borrador o termina la sesión; la validación de pegado también se aborta cuando cambian los datos (el pegado devuelve entonces `stale`).
- Los mensajes de error nunca incrustan IDs de fila/columna (consulta la tabla de códigos de error).

## Complexity notes

- Los cambios de rango notifican solo a las celdas observadas cuyas banderas cambiaron. El diff recorre la diferencia simétrica de los rectángulos antiguo y nuevo más sus perímetros cuando eso es menor que el número de celdas observadas; de lo contrario escanea las celdas observadas con límites enteros: O(min(observed, changed region)).
- `updateView({ rows })` y `patchRows` toman una ruta O(replaced rows) cuando la longitud, los IDs y el orden no cambian (las filas con una identidad de objeto sin cambios no se vuelven a leer mediante `getRowId`). Cualquier otra cosa reconstruye los mapas. Por tanto, `getRowId` debe ser estable por objeto de fila.
- `copySelection({ maxCells })` rechaza selecciones de más de 100 000 celdas por defecto (`too-large`).
- La validación de pegado ejecuta validadores por celda mediante un pequeño pool (`pasteValidationConcurrency`, predeterminado 16) o una llamada por lotes `validateCellChanges`, y se detiene con `stale` si cambian los datos.
- El analizador TSV corta segmentos ordinarios en lugar de anexar caracteres.

## Errors and result vocabulary

Las violaciones de estado/uso lanzan `GridError` (o `GridRangeError`, un `RangeError`, para números incorrectos) con un `code` estable y `details`. Los mensajes nunca incrustan IDs de fila/columna; los valores están en `details`.

| Code | Meaning |
| --- | --- |
| `DG0001` | ID de fila duplicado (`details.index`, `details.rowId`) |
| `DG0002` | ID de columna duplicado |
| `DG0003` | Store desechado |
| `DG0004` | Comando emitido durante una pasada de notificación |
| `DG0005` | Cambio de selección mientras hay una sesión de edición activa |
| `DG0006` | La dirección de celda no existe |
| `DG0007` | ID de fila/columna/cabecera desconocido |
| `DG0008` | Tamaño o restricción de tamaño inválida |
| `DG0009` | Configuración de cabecera inválida |
| `DG0010` | Nombre de módulo duplicado |
| `DG0011` | Dos etapas de vista del mismo tipo |
| `DG0012` | Orden de parche de filas inválido |

Los resultados de comando usan un vocabulario de estado único: `disabled` (una capacidad está desactivada), `not-configured` (falta un manejador), `invalid-*` (ID/sesión/plan desconocido), `in-progress` (bloqueo de escritura retenido), `stale` (los datos cambiaron) y `unchanged` (sin cambios).

## What core does not do

DOM, foco, eventos de teclado, IME, acceso al portapapeles, renderizado, virtualización/medición, algoritmos de ordenación/filtrado/paginación, persistencia de datos. La _política_ de capacidades vive en la aplicación; Core posee la _aplicación_ de capacidades para las mutaciones de estado. `updateView` acepta una vista calculada por la aplicación pero nunca calcula una.

## Design decisions

Comprimido de los ADR originales; "open" significa que la decisión no es definitiva.

| # | Decision | Status |
| --- | --- | --- |
| 0001 | Identidad de celda estable `{ rowId, columnId }`, nunca índices | Final |
| 0002 | Store transaccional por instancia con instantáneas inmutables | Final |
| 0003 | Las sesiones de edición poseen el estado del borrador; commit/cancel explícito | Final |
| 0004 | Core posee la lógica, los adaptadores poseen el DOM/foco/renderizado | Final |
| 0005 | Core y DOM son paquetes públicos; los adaptadores los declaran como peer dependencies | Final |
| 0006 | Capa de editor: ranura por celda ahora, capa flotante después | **Open** |
| 0007 | Adaptador de TanStack Table | **Deferred** |
| 0008 | Entrada de teclado normalizada y resolución de comandos en core | Final |
| 0009 | Límite del adaptador de React: un store externo, sin proveedor | Final |
| 0010 | La virtualización pertenece a la aplicación; el adaptador solo solicita desplazamiento + foco | Final |
| 0011 | Foco real + índice de tabulación rotativo (roving tab index), sin `aria-activedescendant` | Final |
| 0012 | El rango vive en la instantánea de selección como `{ anchor, focus }` | Final |
| 0013 | Planificación de portapapeles en core, eventos de navegador en el adaptador, escrituras por lotes en la app | Final |
| 0014 | Historial basado en operaciones, con comprobación de conflictos, solo en memoria | Final |
| 0015 | Versiones de datos por celda en lugar de memoización general | Final |
| 0016 | Vista de datos dinámica atómica; preservación de identidad, ordenación/filtrado en el adaptador | Final |
| 0017 | Mutaciones controladas por capacidad; editabilidad por celda resuelta contra la vista actual | Final |
| 0018 | Códecs de portapapeles por columna; TSV sigue siendo el único formato externo | Final |

También abierto: `Tab` sigue siendo una tecla de navegación de la cuadrícula (compromiso documentado); las capacidades de editabilidad/solo lectura (`aria-readonly`) están implementadas, mientras que un modelo ARIA separado de estado deshabilitado está diferido.

## Testing and benchmarks

```bash
pnpm test        # core unit tests run in Node, without a DOM
pnpm bench:core  # 10k-row store/selection/range/clipboard scenarios
pnpm typecheck
```

Los cambios en las rutas de notificación necesitan un benchmark antes/después y una prueba que demuestre que las celdas no relacionadas no se vuelven a renderizar.
