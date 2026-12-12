# Technical Specification — Zealakit Data Grid (Zealagrid)

## 1. Layered Architecture & Dependency Rules

### 1.1 Package Topology

Zealakit Data Grid aplica un flujo de dependencias unidireccional estricto (`core → dom → adapters`):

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

| Paquete | Ruta | Visibilidad | Rol y compilación |
| --- | --- | --- | --- |
| `@zealakit/datagrid` | [`packages/core`](../../../packages/core/package.json) | `private: true` | Motor TypeScript puro en 18 carpetas de dominio exportadas por subruta (`tsc -p tsconfig.build.json`, `"sideEffects": false`). |
| `@zealakit/datagrid-dom` | [`packages/dom`](../../../packages/dom/package.json) | `private: true` | Runtime DOM sin framework (`clipboard`, `diagnostics`, `fill`, `grid`, `interaction`, `keyboard`, `selection`, `server`, `shared`, `sizing`, `state`, `tanstack`, `types`) + suite compartida de conformidad de adaptadores (`packages/dom/tests/conformance`). |
| `@zealakit/datagrid-react` | [`packages/react`](../../../packages/react/package.json) | Público (`1.0.0-beta.1`) | Adaptador principal de React. `core` y `dom` son `devDependencies` empaquetados (vendored) en `dist/vendor/{core,dom}` al generar el paquete. |
| `@zealakit/datagrid-vue` / `-svelte` / `-vanilla` | `packages/{vue,svelte,vanilla}` | Ver Sección 6 | Adaptadores hermanos que comparten `dom` y superan `packages/dom/tests/conformance`. |

### 1.2 Domain DAG (`scripts/check-domains.ts`)

`pnpm check:domains` analiza las aristas estáticas y dinámicas de `import`/`export` en `packages/core/src` y `packages/react/src` y sale con código distinto de cero ante cualquier dependencia cruzada entre carpetas no permitida:

- **Core (`packages/core/src/*`)**:
  - `foundation` → `[]`
  - `view` → `["foundation"]`
  - `store`, `headers` → `["foundation", "view"]`
  - `sizing`, `selection` → `["foundation", "view", "store"]`
  - `editing`, `modules` → `["foundation", "view", "store", "selection"]` (nota: `modules` omite `selection`, usa `["foundation", "view", "store", "editing"]`)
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
  - Carpetas de dominio (`a11y`, `headers`, `sizing`, `selection`, `editing`, `history`, `announcements`) → `["types", "shared", "state"]`
  - Carpetas compuestas (`keyboard`, `clipboard`, `frozen-layout`, `server`, `layout`, `data-export`) → `lowerLayers` + `domainFolders`; `context-menu` permite adicionalmente `"clipboard"`, `"history"`.
  - `grid` → todas las carpetas anteriores; `components/base` → todas las carpetas + `"grid"`; `components/prebuilt` → todas las carpetas + `"grid"` + `"components/base"`.
  - Los módulos de implementación deben importar módulos directos, **nunca** el barrel raíz (`packages/react/src/index.ts`).

### 1.3 Package Isolation (`scripts/check-isolation.mjs`)

Aplica la **Regla X36**: escanea todos los archivos del repositorio (excluyendo `node_modules`, `dist`, `build`, `coverage`, `artifacts`, `.next`, `.svelte-kit`, `README*`, `CHANGELOG*`, lockfiles y markdown en `plans/docs/_plans`) siguiendo enlaces simbólicos. Falla si aparece cualquier `@zealakit/<other-component>` o ruta hermana relativa (`../<other-component>`) para `overlay`, `disclosure`, `omniselect`, `chrono`, `notice`, `pattern-input`, `treeview` o `quill`. Solo se comparte `@zealakit/ui-engine`.

### 1.4 `@zealakit/ui-engine` Integration Points

`@zealakit/ui-engine` (`^1.0.0-beta.1`) se usa estrictamente para coordinación a nivel de página, nunca para estilos visuales:

| Primitiva | Sitios de llamada React | Sitios de llamada de adaptadores hermanos | Comportamiento y contrato |
| --- | --- | --- | --- |
| `announce` | [`packages/react/src/announcements/announcements.ts`](../../../packages/react/src/announcements/announcements.ts), [`packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx) | `vue/src/composables-extra.ts`, `svelte/src/readers-extra.ts`, `vanilla/src/attach.ts` | Envía mensajes formateados de cuadrícula/paginador (`active-cell`, `range`, `edit-start`, `edit-end`, `edit-validation-failed`, `clipboard`, `clear`, `history`) a la región live de página del motor. `useDataGridAnnouncements` solo devuelve `{ announce }` (sin elemento de región renderizado). |
| `createLayer` | [`packages/react/src/components/base/data-grid-editor.tsx`](../../../packages/react/src/components/base/data-grid-editor.tsx), [`packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx) | `vue/src/components.ts`, `svelte/src/components/DataGridEditor.svelte`, `vanilla/src/attach.ts` | Registra `DataGridEditor` y `PrebuiltContextMenu` activos en la pila de capas del motor para que `Escape` cierre las capas superiores (p. ej., desplegables) antes de cancelar la edición o cerrar un diálogo contenedor. Los editores personalizados llaman a `preventDefault()` para conservar `Escape`. |

---

## 2. Public API Contract (`packages/react/src/index.ts` & Types)

- **Punto de entrada único**: `package.json` define `exports["."] = { types: "./dist/index.d.ts", import: "./dist/index.js", default: "./dist/index.js" }` (`scripts/validate-package.ts` rechaza cualquier exportación por subruta o comodines `export * from`).
- **Tres capas progresivas**:
  1. **Hooks y funciones**: `createDataGrid`, hooks de estado/suscripción (`useDataGridState`, `useDataGridView`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection`, `useDataGridEditing`, `useDataGridCell`, `useDataGridRowIds`, `useDataGridColumnIds`, `useDataGridModule`), hooks de interacción (`useDataGridKeyboard`, `useDataGridClipboard`, `useDataGridHistory`, `useDataGridEditInteraction`, `useDataGridEditorFocusTarget`, `useDataGridEditorKeyboard`, `useDataGridContextMenu`, `useDataGridAnnouncements`), dimensionamiento/diseño/virtualización (`useDataGridSizing`, `useDataGridColumnResize`, `useDataGridRowResize`, `useDataGridFrozenLayout`, `useDataGridVirtualizer`, `useDataGridAutoScroll`, `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`), módulos de fila/columna (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, además de hooks, helpers de props, predicados, `flattenSubRows`), relleno (`getDataGridFillHandleProps`, `useDataGridFillPreview`, `useDataGridCellError`), servidor (`useDataGridLoading`, `useDataGridPendingWrites`), persistencia/exportación (`getDataGridLayoutState`, `setDataGridLayoutState`, `useDataGridLayoutState`, `exportDataGridCsv`, `exportDataGridCsvChunks`, `importDataGridCsv`, `getDataGridExportMatrix`, `getDataGridPrintModel`, `printDataGrid`, `printModelToHtml`, `useDataGridExport`, `downloadText`), `fromTanStackTable`, guardas de resultado (`isDataGridSuccess`, `isDataGridError`, `isDataGridNoop`) y paquetes de mensajes Prebuilt (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`).
  2. **Componentes base**: `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridSelectableColumnHeader`, `GridCornerHeader`, `GridBody`, `GridRow`, `GridRowHeader`, `GridCell`, `GridColumnResizeHandle`, `GridRowResizeHandle`, `GridEditor`, `DataGridEditor`.
  3. **Componentes Prebuilt**: `DataGrid` (exporta tanto el valor del componente como el tipo de instancia `DataGrid<TRow, TRowId, TColumnId>`).

### 2.1 Prebuilt `<DataGrid>` Modes & Customization

`DataGrid` ([`data-grid.tsx`](../../../packages/react/src/components/prebuilt/data-grid.tsx), [`props-types.ts`](../../../packages/react/src/components/prebuilt/props-types.ts)) acepta dos formas de props mutuamente excluyentes:
- **Modo gestionado (`DataGridProps`)**: Requiere `rows`, `columns`, `getRowId`. Acepta `features`, alias de conveniencia de nivel superior (`editable`, `clipboard`, `history`), `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editingBehavior`, `contextMenu`, `frozenLayout`, `rowProps`, `getRowHeader`, `onGridReady`, `emptyState`, `messages`.
- **Modo de instancia externa (`DataGridExternalProps`)**: Acepta `instance` (`DataGrid<TRow, TRowId, string>`) y `DataGridExternalFeatures` solo de presentación (`columnResizing`, `rowResizing`, `rowHeaders`, `filtering`, `grouping`, `columns`, `rowSelection`, `rowDetail`, `pinnedRows`, `rowOperations`, `fillHandle`, `virtualization`, `export`). Mezclar `instance` con cualquier prop gestionada (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) lanza una excepción síncrona al renderizar.

**Superficie de personalización**:
- **Columnas (`DataGridColumnDef` en [`column-types.ts`](../../../packages/react/src/components/prebuilt/columns/column-types.ts))**: `type` (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), `accessorKey` o `getValue`, `formatValue`, renderizadores de celda personalizados, `editable` (booleano o predicado), `validate`, `clipboardCodec`, `sort`, `filter`, `aggregate`, `fillSeries`, `hideable`, `reorderable`, `flex`.
- **Editores**: `column.component` recibe `DataGridColumnEditorProps` (`value`, `initialValue`, `setValue`, `commit`, `cancel`, `registerFocusTarget`, `a11y: { "aria-invalid", "aria-busy", "aria-describedby" }`).
- **Marco y menús**: `rowProps`, `getRowHeader`, `emptyState`, `contextMenu.render`, `messages` (`Partial<DataGridMessages>`).
- **Módulos**: Declarativamente mediante `features` en Prebuilt o imperativamente mediante `createDataGrid({ modules: [...] })` / `useDataGridModule` en modo Hooks/Base (`GridModule` recibe un `ModuleKernel` restringido).

### 2.2 Error Codes (`packages/core/src/foundation/errors.ts`) & Result Vocabulary

Core lanza `GridError` (o `GridRangeError` para violaciones numéricas/de restricciones) con códigos estables; los ID de fila/columna residen en `error.details`, nunca en `error.message`:

| Código | Significado | Sitios principales de lanzamiento |
| --- | --- | --- |
| `DG0001` | ID de fila duplicado | `store/kernel.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0002` | ID de columna duplicado | `store/kernel.ts`, `grid/update-view.ts` |
| `DG0003` | Store eliminado (disposed) | `store/kernel.ts` |
| `DG0004` | Comando emitido durante un pase de notificación | `editing/create-editing.ts`, `selection/create-selection.ts`, `grid/runtime-config.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0005` | Cambio de selección mientras hay una sesión de edición activa | `selection/create-selection.ts` |
| `DG0006` | La dirección de celda no existe | `view/cell-model.ts` |
| `DG0007` | ID de fila/columna/encabezado desconocido | `sizing/create-sizing.ts`, `selection/create-selection.ts` |
| `DG0008` | Tamaño o restricción de tamaño no válidos | `sizing/constraints.ts`, `sizing/context.ts` |
| `DG0009` | Configuración de encabezado no válida | `headers/header-config.ts` |
| `DG0010` | Nombre de módulo duplicado | `modules/create-modules.ts` |
| `DG0011` | Dos etapas de vista del mismo tipo (`filter \| sort \| group \| paginate`) | `modules/view-pipeline.ts` |
| `DG0012` | Orden de parche de filas no válido | `view/row-patch.ts` |

Los resultados de comandos devuelven objetos de estado discriminados en lugar de lanzar excepciones para rechazos esperados: `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`, `disabled`, `not-configured`, `invalid-*`, `in-progress`, `stale`, `not-editable`, `too-large`, `reorder-blocked-by-sort`.

---

## 3. Core & Adapter Mechanics & Invariants

### 3.1 Store, Identity & Notifications

- **Identidad lógica**: Las celdas se indexan por `{ rowId, columnId }`. `getRowId` debe ser determinista por objeto de fila para que `updateView({ rows })` y `patchRows` puedan tomar su ruta rápida `O(replaced rows)` cuando coinciden la longitud, los ID y el orden.
- **Dos contadores de versión**: `GridState.version` se incrementa en cualquier cambio de instantánea de estado; `GridState.dataVersion` se incrementa solo en mutaciones de vista/datos (nunca en cambios solo de selección), evitando que los cambios de selección invaliden planes de portapapeles/relleno.
- **Suscripciones por celda y diffs de rango**: `useDataGridCell` se suscribe mediante `subscribeCell`; las actualizaciones de rango calculan diffs de banderas de bits (`inRange`, `isAnchor`, `edges`) en `O(min(observed, changed region))` usando deduplicación lineal que preserva el orden.
- **Aislamiento de listeners y reentrancia**: Los listeners se ejecutan aislados (`onListenerError`, o `AggregateError` si varios lanzan errores). Los comandos de selección reentrantes se vacían en el mismo pase de notificación; los comandos de rango, edición, vista y capacidades lanzan `DG0004` si se invocan en medio de una notificación.

### 3.2 Editing Lifecycle & Focus Restoration

- **Máquina de estados**: `editing → validating → committing → closed` (`commit-failed` mantiene abiertos la sesión y el borrador). Los borradores usan igualdad `Object.is` y nunca mutan las filas de origen.
- **Seguridad asíncrona**: Los validadores y manejadores de confirmación reciben `{ signal: AbortSignal }`, abortado al eliminar, reemplazar el borrador, finalizar la sesión o cambiar los datos durante el pegado. Los resultados asíncronos obsoletos se descartan comprobando el ID de sesión y la revisión del borrador.
- **Gestión del foco**: `DataGridEditor` se monta solo para la celda en edición activa. Los editores registran su input mediante `registerFocusTarget`; el desmontaje/remontaje por virtualización preserva la sesión de Core y reenfoca síncronamente al remontar, mientras que un desmontaje real recurre al contenedor de la cuadrícula mediante microtarea solo si el foco cayó a `document.body`. No existe confirmación al perder el foco (commit-on-blur) ni al desmontar (commit-on-unmount).

### 3.3 Row-Model, Column & Row Pipelines

- **Orden de etapas**: Los módulos registran hooks `ViewStage` ejecutados en orden canónico: `filter → sort → group → paginate`, seguidos por la etapa `pin` del módulo `rows`. La memoización de etapas rastrea la identidad de entrada, la versión del modelo y las columnas leídas (editar una columna no ordenada no reordena).
- **Fijación durante edición**: Con `rowModel.deferReorderWhileEditing` (por defecto `true`), una fila editada permanece fijada en su posición visual hasta que se cierra la edición. `rowModel.selectionOnHide` tiene como valor predeterminado `"clamp"` (o `"clear"`).
- **Exclusión mutua entre Grouping y Tree**: Tanto `grouping` como `tree` registran una etapa `group`; instalar ambos lanza `DG0011`. `grouping` genera `GroupRowId` internalizados (`{ kind, path }`) que nunca son editables, se omiten al cortar/pegar y nunca se pasan a callbacks de fila de la aplicación.
- **Diseño de columnas (módulo `columns`)**: Gestiona `{ order, hidden, pinned: { left, right } }`, encabezados `groups` y distribución de ancho `flex` mediante `setContainerWidth`. Reordenar columnas rederiva la vista una vez (`subscribeView`) sin disparar suscriptores de celda.
- **Funciones de fila (módulo `rows`)**: La selección de filas con casilla usa `{ mode: "include" | "exclude", ids }` (seleccionar todo en O(1)), separada de los rangos de celdas; los paneles `detail` se excluyen del orden de navegación; `insertRows`/`deleteRows`/`duplicateRows`/`moveRows` planifican operaciones para `commitRowChanges` y mantienen una pila separada `undoRows`/`redoRows` con comprobación de conflictos (el reordenamiento se bloquea mientras está ordenado salvo `allowReorderWhileSorted`).

### 3.4 Clipboard, Fill & History

- **Portapapeles**: Las cargas internas etiquetan celdas `{ kind: "value" | "empty" }`; se admiten TSV (`strict` / `lenient`) y HTML `<table>` sin DOM (`parseClipboardHtml` / `serializeClipboardHtml` con `x:num`/`x:bool` de Excel y `data-sheets-value` de Sheets). `formulaGuard` (`"off" | "prefix-quote" | "strip"`, por defecto en Prebuilt `"prefix-quote"`) protege el texto de cadena copiado. Las operaciones que exceden `maxCells` (por defecto `100,000`) fallan por adelantado con `too-large`; la validación por celda al pegar tiene por defecto `pasteValidationConcurrency = 16`.
- **Escrituras agrupadas (dominio `fill`)**: `transaction`, `fill` y `replace` comparten un bloqueo de escritura, una tubería de validación y una única operación de historial. Las escrituras fallidas almacenan errores por celda legibles mediante `getCellError` / `useDataGridCellError`.
- **Historial**: Almacena deltas anterior/nuevo de celdas afectadas (límite por defecto `100`), comprueba conflictos con los valores actuales antes de aplicar lotes inversos `commitCellChanges`, no revalida al deshacer/rehacer y mueve las pilas solo tras resolverse la confirmación. Prebuilt habilita `recordCommittedValues: true`.

### 3.5 Prebuilt Managed Instance Lifecycle ([`managed-data-grid.tsx`](../../../packages/react/src/components/prebuilt/managed-data-grid.tsx) & [`features.ts`](../../../packages/react/src/components/prebuilt/features.ts))

- **Actualizable en tiempo de ejecución (sin recreación)**: `selection`, `editing`, `clipboard.{copy,cut,paste}` se actualizan mediante `grid.setCapabilities(...)`; `columnResizing`, `rowResizing`, `rowHeaders`, `virtualization`, `export` son solo de presentación.
- **Disparador de recreación (`resolvedFeatures.signature`)**: Cambiar `history` (habilitado/límite), la presencia de `onCellsChange`, `formulaGuard`, `sorting`, `filtering`, `grouping`, `columns`, `rows`, `fillHandle`, `tree` o `pagination` dispara la recreación de la instancia.
- **Actualización/recreación diferida durante ediciones activas**: Si `grid.getState().editing !== null`, las actualizaciones de vista (`pendingViewRef`) y recreaciones (`pendingRecreateRef`) se difieren y se ejecutan mediante `queueMicrotask` en cuanto se cierra la edición. Las recreaciones preservan `activeCell` y `range` cuando siguen siendo válidos.
- **Diagnóstico**: Cambiar la identidad del arreglo `columns` durante ≥3 renderizados consecutivos con definiciones superficialmente idénticas emite una advertencia `columns-identity-churn` mediante `warnOnce`.

### 3.6 Virtualization

- `useDataGridVirtualizer` mantiene un árbol de Fenwick sobre los tamaños de fila/columna de Core, registra `scrollToCell` con el gestor de foco para recuperar el foco fuera de pantalla y limita la altura de desplazamiento mediante `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`.
- Prebuilt (`PrebuiltGridView`) habilita la virtualización de filas automáticamente cuando `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`, `overscan = 5`, `height = 480` de viewport), salvo anulación explícita con `features.virtualization: false | { overscan, height }`.

### 3.7 Server Data-Source (`data-source` domain & `grid.server`)

- **Caché de bloques y concurrencia**: Carga rangos de filas en bloques con desalojo LRU (fijando el bloque de la fila activa/en edición contra el desalojo). Los cambios en el modelo de ordenación/filtrado abortan las solicitudes en curso (`AbortSignal`), purgan la caché y descartan respuestas obsoletas.
- **Filas de marcador de posición (Placeholder)**: Los índices no cargados se resuelven en ID internalizados `{ kind: "placeholder", index }` (`grid.server.isPlaceholder(id)`). Los marcadores de posición son navegables, nunca editables, se copian como vacíos, exponen `loading`/`data-loading` y transfieren la selección de celda activa a la fila cargada en ese índice una vez resuelta.
- **Escrituras y restricciones estrictas**: Admite superposiciones por celda `"optimistic"` (el historial registra solo después de resolverse la promesa del servidor). **Restricciones**: `search` consulta solo filas cargadas; copiar áreas no cargadas produce celdas vacías; pegar en marcadores de posición falla; `selectAll` usa modo exclude; **llamar a `updateView({ columns })` en modo servidor está prohibido** porque sobrescribe los accesores del servidor envueltos.

---

## 4. Build, Vendoring, Verification & Release Pipeline

### 4.1 Build & Pack-Time Vendoring

1. **Compilación TypeScript sin empaquetado (Unbundled)**: Cada paquete se compila con `tsc -p tsconfig.build.json` (reemplazó a Rslib según [`.changeset/tsc-build.md`](../../../.changeset/tsc-build.md)), emitiendo ESM `.js` y `.d.ts` en `dist/`.
2. **Vendoring en tiempo de empaquetado ([`scripts/vendor-private-packages.ts`](../../../scripts/vendor-private-packages.ts))**:
   - Desempaqueta el tarball `pnpm pack` del adaptador en un directorio temporal de preparación.
   - Copia `packages/core/dist` → `package/dist/vendor/core` y `packages/dom/dist` → `package/dist/vendor/dom`.
   - Reescribe todos los especificadores entrecomillados `@zealakit/datagrid` y `@zealakit/datagrid-dom` en archivos `.js`, `.d.ts` y `.svelte` a rutas relativas dentro de `dist/vendor/{core,dom}` (lanza error si se reescribieron 0 especificadores o queda algún especificador de plantilla no literal).
   - Elimina `@zealakit/datagrid`, `@zealakit/datagrid-dom` y todas las `devDependencies` del `package.json` empaquetado, fusiona las `dependencies` de ejecución desde `core`/`dom` y reempaqueta mediante `npm pack --ignore-scripts`.

### 4.2 Quality, Budget & API Verification Gates

| Script | Fuente | Regla / Umbral aplicado |
| --- | --- | --- |
| `pnpm api:check` | [`scripts/check-api.ts`](../../../scripts/check-api.ts) | Ejecuta `@microsoft/api-extractor` (`api:rollup` → `packages/react/.api/index.d.ts`) y exige igualdad exacta byte a byte con el archivo [`packages/react/etc/public-api.d.ts`](../../../packages/react/etc/public-api.d.ts) confirmado. |
| `pnpm size:check` | [`scripts/check-size.ts`](../../../scripts/check-size.ts), [`scripts/size-budget.json`](../../../scripts/size-budget.json) | JS comprimido con gzip en `packages/{core,dom,react}/dist`: línea base **`170,890` bytes gzip**, **tolerancia `0.02` (2%)**, máximo **`174,307` bytes**. |
| `pnpm validate:package` | [`scripts/validate-package.ts`](../../../scripts/validate-package.ts) | Empaqueta el tarball con vendoring; verifica `dist/vendor/{core,dom}`, cero especificadores privados en `.d.ts`/`.js`, `react`/`react-dom`/`react/jsx-runtime`/`@zealakit/ui-engine` externos, solo `exports["."]`, `sideEffects: false`, alineación de etiqueta prerelease y ejecución limpia del consumidor. |
| `pnpm validate:tree-shaking` | [`scripts/validate-tree-shaking.ts`](../../../scripts/validate-tree-shaking.ts) | Ejecuta compilaciones de producción Vite para los escenarios `A-minimal-base-components`, `B-hooks-only`, `C-prebuilt-data-grid` y `D-mixed-api`; verifica que las capas/marcadores no utilizados (`DataGrid`, `useDataGridContextMenu`, `useDataGridFrozenLayout`, `useDataGridAnnouncements`, `sorting`, etc.) se eliminen como código muerto. |
| `pnpm check:domains` | [`scripts/check-domains.ts`](../../../scripts/check-domains.ts) | Bloquea cualquier importación cruzada ilegal entre carpetas en `packages/core/src` o `packages/react/src` (Sección 1.2). |
| `pnpm check:isolation` | [`scripts/check-isolation.mjs`](../../../scripts/check-isolation.mjs) | Escaneo de aislamiento entre componentes de la Regla X36 (Sección 1.3). |
| `pnpm check:html-sinks` | [`scripts/check-html-sinks.ts`](../../../scripts/check-html-sinks.ts) | Bloquea `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")`, `style.cssText` en `packages/` y `examples/`. |
| `pnpm check:internal-leak` | [`scripts/check-internal-leak.ts`](../../../scripts/check-internal-leak.ts) | Rechaza `/Users/`, `_plans-finish` y `_plans-init-monitor` en `src/` y `README.md` de adaptadores públicos. |
| `pnpm check:file-names` | [`scripts/check-file-names.ts`](../../../scripts/check-file-names.ts) | Exige nombres de archivo en kebab-case `.ts`/`.tsx`/`.js`/`.mjs`/`.css` (y `PascalCase.svelte` para Svelte). |
| `pnpm check:readmes` | [`scripts/check-readmes.ts`](../../../scripts/check-readmes.ts) | Verifica `README.md` (>50 caracteres, sin `TODO`, menciona el nombre del paquete) y `LICENSE` en adaptadores públicos. |
| `pnpm check:local-engine` | [`scripts/check-local-engine.ts`](../../../scripts/check-local-engine.ts) | Comprueba la ubicación de `@zealakit/ui-engine` y prohíbe especificadores `link:`/`file:` (ver Sección 6 para el conflicto). |
| `pnpm check:engine-usage` | [`scripts/check-engine-usage.ts`](../../../scripts/check-engine-usage.ts) | Comprueba importaciones de `@zealakit/ui-engine` en árboles `src/` requeridos (ver Sección 6 para el conflicto de `dom`). |
| `pnpm test` / `test:browser` / `test:scripts` | [`package.json`](../../../package.json) raíz | Suite unitaria/jsdom de Vitest, suite de navegador Playwright de Vitest, ejecutor de pruebas de Node para `scripts/tests/*.test.ts`. |
| `pnpm compat` / `pnpm bench` | `scripts/compat-matrix.ts`, `benchmarks/` | Matriz de compatibilidad React/TypeScript + benchmarks de Core/React. |

### 4.3 Changesets & Release Pipeline

- `.changeset/pre.json` está en `"mode": "pre"` con `"tag": "beta"`.
- `pnpm changeset` → `pnpm version-packages` → `pnpm release:check` (ejecución de prueba de `scripts/publish.ts`) → `pnpm release:beta` (`scripts/publish.ts --publish --tag beta`).
- `scripts/publish.ts` verifica que las versiones prerelease `-beta.N` coincidan con `.changeset/pre.json`, compila todos los paquetes, empaqueta tarballs con vendoring en `artifacts/`, revisa cada tarball en busca de archivos requeridos en `dist/vendor/{core,dom}` y prohíbe `/src/`, `/tests/`, `node_modules/`, `workspace:`, `link:` y cadenas `@zealakit/datagrid-{core,dom}` sin reescribir antes de publicar.

---

## 5. Known Limitations, Edge Cases & Open Decisions

- **Decisiones de diseño abiertas (`AGENTS.md`, `packages/core/README.md`)**:
  - **ADR 0006 (Abierto)**: Ubicación de capa del editor flotante (`DataGridEditor` se renderiza actualmente como un slot por celda neutral respecto a capas integrado con `createLayer`).
  - **ADR 0007 (Diferido)**: Adaptador dedicado de TanStack Table (solo interoperabilidad `fromTanStackTable(table).sync()`).
  - **Compromisos de teclado y ARIA**: `Tab`/`Shift+Tab` se mantienen dentro de la cuadrícula por defecto (`keyboard.tabBehavior: "exit"` es opcional); no existe un modelo de capacidades ARIA de estado deshabilitado.
- **Cobertura de pruebas no verificada / restringida**:
  - [`docs/a11y-matrix.md`](../a11y-matrix/a11y-matrix.es-ES.md): La matriz manual de lectores de pantalla (NVDA, JAWS, VoiceOver macOS/iOS, TalkBack) y la matriz IME (Safari/Firefox para japonés, chino simplificado, coreano, vietnamita Telex) figuran como `not run`.
  - [`README.md`](../../../README.md) raíz: Las matrices manuales de lectores de pantalla e hidratación están incompletas para `v1.0.0-beta.1`.
  - [`packages/react/tests/browser/grid.browser.test.tsx:91`](../../../packages/react/tests/browser/grid.browser.test.tsx#L91): Prueba de navegador omitida en agentes de usuario distintos de Chrome (`it.skipIf(!navigator.userAgent.includes("Chrome"))`).
- **Cuellos de botella arquitectónicos y casos límite**:
  - **Reconstrucciones de vista**: Añadir/eliminar/reordenar filas en `updateView({ rows })` reconstruye los mapas internos (la ruta rápida `O(replaced rows)` se aplica solo cuando la longitud, los ID y el orden de filas no cambian).
  - **Recreación de instancia gestionada**: Alternar `features` respaldadas por módulos o la identidad de `onCellsChange` en `<DataGrid>` destruye y recrea el store (diferido durante la edición).
  - **Caché parcial en modo servidor**: La búsqueda cubre solo filas cargadas; copiar áreas no cargadas produce celdas vacías; pegar en marcadores de posición está bloqueado; `updateView({ columns })` rompe los accesores del servidor.
  - **Notificaciones de diseño síncronas**: Core emite notificaciones de diseño/dimensionamiento de forma síncrona, por lo que los hooks de persistencia como `useDataGridLayoutState` deben usar `debounceMs`.

---

## 6. Discrepancies & Follow-ups

Las siguientes discrepancias se observaron durante la auditoría inicial y **han sido remediadas** (política multi-adaptador `1.0.0-beta.1`):

1. **`scripts/check-local-engine.ts` vs. `packages/react/package.json` y `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` falla si algún paquete coloca `@zealakit/ui-engine` en `peerDependencies`, contradiciendo directamente `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` y `scripts/validate-package.ts:206-210`, que exigen `"@zealakit/ui-engine": "^1.0.0-beta.1"` en `peerDependencies`. Además, `packages/vue`, `packages/svelte` y `packages/vanilla` importan `@zealakit/ui-engine` en `src/` mientras lo listan solo en `devDependencies`.
2. **`scripts/check-engine-usage.ts` vs. `packages/dom/src`**: `scripts/check-engine-usage.ts:5` exige que `"dom"` importe `@zealakit/ui-engine`, pero `packages/dom/src` no contiene importaciones de `@zealakit/ui-engine`.
3. **Publicabilidad de Vue / Svelte / Vanilla**: `AGENTS.md` (líneas 24, 31, 61) y `.changeset/README.md` describen Vue/Svelte como privados/no publicables y afirman que solo React es publicable, mientras que `packages/{vue,svelte,vanilla}/package.json` declaran `"private": false`, `"version": "1.0.0-beta.1"` y `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` afirma que Vue y Svelte son publicables; `scripts/publish.ts:8-13` publica los cuatro adaptadores; y `artifacts/` contiene tarballs `1.0.0-beta.1.tgz` para los cuatro.
4. **Limitaciones obsoletas en el `README.md` raíz**: `README.md:115-118` afirma que no hay ordenación, filtrado, paginación, virtualizador, portapapeles HTML ni controlador de relleno integrados, lo que contradice los módulos implementados y exportados en `packages/react/src/index.ts`.
5. **`DG0012` sin documentar en `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` define `DG0012` (lanzado en `packages/core/src/view/row-patch.ts:56,63`), omitido en `packages/core/README.md:375-387`.
6. **Tabla de módulos incompleta en `packages/core/README.md`**: `packages/core/README.md:32-45` enumera 12 carpetas de dominio y omite 6 carpetas activas (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) presentes en `packages/core/src/`, `packages/core/package.json` y `scripts/check-domains.ts`.
7. **Declaraciones sobre el modelo de capacidades en `AGENTS.md` y `packages/core/README.md`**: `AGENTS.md:31-32,211` y `packages/core/README.md:425-426` afirman que no existe un modelo de capacidades disabled/read-only, mientras que `capabilities`, `isCellEditable`, `setCapabilities` y `aria-readonly` están implementados y documentados en `packages/core/README.md:77-119` y `packages/react/CHANGELOG.md:38-45` (solo falta un modelo de estado/ARIA `disabled` separado).
8. **Alias `grid` obsoleto en `AGENTS.md`**: `AGENTS.md:161-163` menciona un alias `grid` obsoleto en Prebuilt `DataGrid`, mientras que `packages/react/src/components/prebuilt/data-grid.tsx` y `props-types.ts` solo aceptan `instance`.
