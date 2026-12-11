# Business Requirements Document (BRD) — Zealakit Data Grid (Zealagrid)

## 1. Document Metadata & Release Context

- **Producto:** Zealakit Data Grid (`zealakit-datagrid` / Zealagrid)
- **Paquete público principal:** `@zealakit/datagrid-react` (`v1.0.0-beta.1`, licencia MIT, ESM, `"sideEffects": false`)
- **Paquetes privados integrados (vendored):** `@zealakit/datagrid`, `@zealakit/datagrid-dom` (integrados en `dist/vendor/{core,dom}` al empaquetar; nunca se publican por separado)
- **Paquetes adaptadores hermanos:** `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, `@zealakit/datagrid-vanilla` (véase la Sección 8 sobre el estado de publicación)
- **Dependencias peer obligatorias:** `react` (`^18.0.0 || ^19.0.0`), `react-dom` (`^18.0.0 || ^19.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.1`)
- **Línea base de runtime y espacio de trabajo:** Node `>=22.12.0`, `pnpm@12.14.0`, código fuente exclusivamente TypeScript (`^7.0.2`)
- **Fase del ciclo de vida de lanzamiento:** **Phase 13 — validación de candidato a lanzamiento `v1.0.0-beta.1`** (modo prerelease activo en [`.changeset/pre.json`](../../../.changeset/pre.json) con `"tag": "beta"`).

---

## 2. Product Vision & Positioning

Zealakit Data Grid es un **data grid para React con enfoque headless-first y capacidades de hoja de cálculo**. La cuadrícula gestiona toda la mecánica de interacción de hoja de cálculo —identidad lógica de celdas, selección, geometría de rangos, sesiones de edición, navegación por teclado, portapapeles, relleno/reemplazo, historial de deshacer/rehacer, pipelines modulares de filas/columnas e indexación de virtualización—, mientras que el código de la aplicación conserva la propiedad total sobre la obtención/mutación de datos, el marcado DOM, los estilos/temas y los editores personalizados.

### Key Positioning Pillars

1. **API Progresiva de Tres Capas desde un Único Punto de Entrada (`@zealakit/datagrid-react`)**
   - **Componentes Prebuilt (`<DataGrid>`)**: marcado y comportamientos listos para usar sobre `features` declarativas (modo gestionado) o una `instance` externa (modo externo).
   - **Componentes Base (`<Grid>`, `<GridHeader>`, `<GridBody>`, `<GridRow>`, `<GridCell>`, `<DataGridEditor>`, etc.)**: primitivas componibles sin estilos y con reenvío de `ref` que protegen los atributos ARIA y de identidad gestionados mientras dejan el marcado y los estilos en manos del consumidor.
   - **Hooks y Funciones (`createDataGrid`, `useDataGrid*`, helpers de props)**: acceso programático directo y respaldado por `useSyncExternalStore` al estado de la cuadrícula, comandos, dimensionamiento, portapapeles, historial, módulos de filas/columnas, exportación y persistencia de diseño.
   - Las tres capas operan sobre **exactamente la misma instancia de `DataGrid`** y pueden mezclarse en la misma página o cuadrícula sin duplicar el estado.

2. **Integración Mínima y Enfocada de `@zealakit/ui-engine`**
   - `@zealakit/ui-engine` se utiliza estrictamente para infraestructura de página compartida entre componentes: anuncios de región viva para lectores de pantalla en toda la página (`announce`) y coordinación de la pila de Escape/superposiciones (`createLayer`).
   - `@zealakit/ui-engine` **no** es un sistema de estilos, proveedor de temas ni kit de componentes visuales para la cuadrícula.

3. **Usabilidad de Primer Nivel para Desarrolladores Humanos y Agentes de Codificación IA**
   - **Para Desarrolladores Humanos:** cero importaciones de subrutas obligatorias, inferencia de tipos TypeScript en definiciones de columnas y escritores, paquetes de mensajes i18n integrados (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`) y diagnósticos de desarrollo en tiempo de ejecución (p. ej., advertencia `columns-identity-churn`).
   - **Para Agentes de Codificación IA:** invariantes de estado deterministas, códigos de error explícitos (`DG0001`–`DG0012`), patrones de llamada prohibidos claros y reglas de límites inequívocas aplicadas mediante scripts automatizados del repositorio (`check:domains`, `check:isolation`, `api:check`, `validate:package`, `validate:tree-shaking`).

---

## 3. Target Personas & Core Use Cases

### 3.1 Target Personas

| Persona | Capa de entrada principal | Objetivos y preocupaciones clave | Errores comunes y barreras de protección |
| --- | --- | --- | --- |
| **Desarrollador React de adopción rápida / principiante** | Prebuilt `<DataGrid>` (Modo gestionado) | Entregar rápidamente una tabla editable o de solo lectura con ordenación, filtrado, paginación o portapapeles sin cablear almacenes de estado manualmente. | 1) Definir `columns` en línea en cada renderizado dispara advertencias `columns-identity-churn` tras 3 renderizados: memorice `columns` o defínalas fuera del renderizado.<br>2) Cambiar `features` de capacidades/módulos (`history`, `sorting`, `filtering`, etc.) o `onCellsChange` recrea la instancia gestionada.<br>3) Esperar temas CSS integrados: el marcado y los estilos siguen siendo propiedad de la aplicación.<br>4) Habilitar `cut`/`paste`/`history`/`fillHandle` sin pasar `onCellsChange` desactiva silenciosamente las escrituras por lotes. |
| **Desarrollador avanzado / UI personalizada** | Componentes Base (`<Grid*>`) + Hooks (`createDataGrid`, `useDataGrid*`) | Construir diseños de tabla personalizados, editores a medida (incluidos portales/popovers), barras de herramientas externas, paneles congelados/fijos o virtualizadores propios compartiendo un mismo almacén. | 1) Crear `createDataGrid(...)` dentro del renderizado: créelo fuera del renderizado o en un inicializador estable.<br>2) Confiar en blur/unmount para confirmar ediciones automáticamente: los commits/cancelaciones deben ser explícitos.<br>3) Llamar a `useDataGridState` dentro de cada celda en lugar de `useDataGridCell` por celda provoca re-renderizados de toda la cuadrícula. |
| **Agente de Codificación IA** | Las 3 capas (respetando el límite `core → dom → react`) | Generar integraciones correctas, seguras en tipos y accesibles sin violar los invariantes de Core/Adapter ni introducir antipatrones. | Seguir el contrato explícito de invariantes y patrones prohibidos en la Sección 3.3. |

### 3.2 Primary Business Workflows

1. **Tablas CRUD Administrativas y Operativas**
   - Columnas tipadas (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), editabilidad por celda (`isCellEditable`), validación de campos síncrona/asíncrona (`validate`), ciclo de vida explícito de confirmación/cancelación, selección de filas mediante casillas (módulo `rows` con selección total en modo exclusión O(1)) y planificación de inserción/eliminación/duplicación/reordenación de filas mediante `commitRowChanges`.
2. **Hoja de Cálculo y Entrada Masiva de Datos**
   - Selección de celda única y rango rectangular `{ anchor, focus }` (`Shift+Arrow`, `Shift+Click`, arrastre con puntero con `useDataGridAutoScroll` opcional, `Shift+Space` para fila, `Ctrl/Cmd+Space` para columna, `Ctrl/Cmd+A` para todo).
   - Copiar/cortar/pegar en el portapapeles del navegador mediante TSV y análisis/serialización de HTML `<table>` sin DOM, pegado en mosaico (`fill: "tile"`), protección contra inyección de fórmulas (`formulaGuard`, por defecto `"prefix-quote"` en Prebuilt), controlador de relleno por arrastre (`"copy" | "series"`), escrituras agrupadas (`transaction`, `fill`, `replace`), `Ctrl/Cmd+Enter` para confirmar en rango, deshacer/rehacer con comprobación de conflictos (límite predeterminado `100`) y manejo seguro de composición IME/Telex (`isComposing` + `keyCode === 229`).
3. **Tablas de Datos con Caché por Bloques en Servidor**
   - Caché de bloques `data-source` con expulsión LRU (sin expulsar nunca el bloque de la fila activa o en edición), cancelación mediante `AbortSignal` ante cambios de ordenación/filtrado, descarte de respuestas obsoletas, filas marcador de posición navegables y no editables (`{ kind: "placeholder", index }`), hooks de carga y escrituras pendientes (`useDataGridLoading`, `useDataGridPendingWrites`), y superposiciones opcionales de escritura `"optimistic"` que solo se registran en el historial tras la confirmación del servidor.
4. **Vistas Jerárquicas, Agrupadas y Maestro-Detalle**
   - Módulo `tree` (`getParentId`, `flattenSubRows`, modos de filtro `keep-ancestors`/`leaf-only`, atributos ARIA `treegrid`).
   - Módulo `grouping` (agrupación multicolumna, agregados integrados `sum`/`avg`/`min`/`max`/`count`/`countDistinct` o funciones de agregación personalizadas, pie de grupo opcional, `GroupRowId` sintéticos).
   - Paneles expandibles `rowDetail` y filas fijas superiores/inferiores `pinnedRows`.

### 3.3 AI Coding Agent Golden Rules & Forbidden Patterns

- **Nunca** importe `@zealakit/datagrid` o `@zealakit/datagrid-dom` directamente en el código del consumidor/aplicación; importe exclusivamente desde `@zealakit/datagrid-react`.
- **Nunca** mute las filas de origen dentro de un borrador del editor; los borradores viven solo en la sesión de edición de Core hasta que `commitEdit` / `commitCellChanges` tenga éxito.
- **Nunca** pase simultáneamente `instance` y props gestionadas (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) a `<DataGrid>` (lanza un error síncrono en `packages/react/src/components/prebuilt/data-grid.tsx`).
- **Nunca** combine los módulos `grouping` y `tree` en la misma cuadrícula (ambos registran una etapa de vista `group` y lanzan `DG0011`).
- **Nunca** llame a `updateView({ columns })` al usar un `dataSource` de servidor (descarta los accesores de servidor envueltos).
- **Nunca** emita comandos de selección/rango/edición/vista/capacidad dentro de un pase síncrono de notificación del almacén (`DG0004`, excepto comandos de selección reentrantes diferidos).
- **Nunca** cambie la selección o el rango mientras una sesión de edición esté activa (`DG0005`).

---

## 4. Functional Requirements

| Área | Resumen de requisitos | Implementación / API real |
| --- | --- | --- |
| **Identidad Lógica** | Cada celda se direcciona mediante `{ rowId, columnId }` derivado de `getRowId` y los IDs de columna, nunca mediante índices de array. Los IDs de fila/columna duplicados deben fallar atómicamente (`DG0001`, `DG0002`). | `packages/core/src/foundation/`, `packages/core/src/store/kernel.ts` |
| **Selección y Rangos** | Una celda activa, una celda seleccionada y un único rango `{ anchor, focus }`; controlados por capacidades (`selectable`, `rangeSelectable`); `Shift+Arrow`, `Shift+Click`, arrastre con puntero, `Home`/`End`, `PageUp`/`PageDown`, `Ctrl/Cmd+Arrows`. | `packages/core/src/selection/`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection` |
| **Ciclo de Vida de Edición** | Los borradores aíslan la entrada no confirmada (igualdad `Object.is`); la validación precede a la confirmación; sin confirmación en blur/unmount/scroll; los resultados de validación/confirmación asíncronos están protegidos por ID de sesión, revisión del borrador y `AbortSignal`. El desmontaje/remontaje virtualizado preserva la sesión y restaura el foco del editor. | `packages/core/src/editing/`, `DataGridEditor`, `useDataGridEditing`, `useDataGridEditorFocusTarget` |
| **Capacidades y Permisos** | Control a nivel de cuadrícula (`editable`, `selectable`, `rangeSelectable`, `clipboard.{copy,cut,paste}`) y por celda (`isCellEditable`). Actualizaciones en tiempo de ejecución mediante `setCapabilities` / `setCellEditabilityResolver`; deshabilitar `editable` cancela ediciones activas; los objetivos de solo lectura emiten `aria-readonly`. | `packages/core/src/grid/runtime-config.ts`, `packages/core/src/view/` |
| **Pipeline de Modelo de Filas y Columnas** | Orden canónico de etapas: `filter → sort → group → paginate` (+ etapa final `pin` en `rows`). Las filas editadas permanecen fijadas en su lugar hasta que termina la edición (`deferReorderWhileEditing`, por defecto `true`). El módulo de columnas gestiona visibilidad, orden, fijación izquierda/derecha, grupos de encabezados multinivel y anchos `flex` (`setContainerWidth`). | `packages/core/src/modules/`, `packages/core/src/row-model/`, `packages/core/src/columns/`, `packages/core/src/rows/` |
| **Portapapeles, Relleno e Historial** | Portapapeles TSV + HTML `<table>`, pegado en mosaico, `clipboardCodec` por columna, `formulaGuard` (`"off" \| "prefix-quote" \| "strip"`), controlador de relleno (`"copy" \| "series"`), escrituras agrupadas (`transaction`/`fill`/`replace`) y deshacer/rehacer en memoria con comprobación de conflictos (límite predeterminado `100`). | `packages/core/src/clipboard/`, `packages/core/src/fill/`, `packages/core/src/history/` |
| **Virtualización** | Índice de tamaños mediante árbol de Fenwick sobre el dimensionamiento de Core (`useDataGridVirtualizer`) + `useDataGridAutoScroll`. Prebuilt habilita automáticamente la virtualización de filas cuando `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`), con altura de ventana gráfica predeterminada de `480px` y sobreescaneo (overscan) de `5` filas. | `packages/react/src/virtualization/`, `packages/react/src/components/prebuilt/features.ts` |
| **Serialización e Interoperabilidad** | Exportación CSV RFC 4180, exportación CSV por fragmentos (async-generator/chunked sobre bloques de servidor), importación CSV mediante `pasteText`, matriz de exportación (`getDataGridExportMatrix`), modelo/HTML de impresión (`printDataGrid`), persistencia de diseño saneada (`sanitizeLayoutState` + `useDataGridLayoutState`) e interoperabilidad con TanStack Table (`fromTanStackTable`). | `packages/core/src/serialization/`, `packages/react/src/data-export/`, `packages/react/src/layout/`, `packages/react/src/tanstack/` |
| **Accesibilidad e i18n** | Foco DOM real + `tabIndex` itinerante (sin `aria-activedescendant`), respaldo `tabIndex=-1` en el contenedor, inversión horizontal de flechas en RTL (`direction: "auto"`), `tabBehavior` (`"navigate"` por defecto frente a `"exit"`), anuncios de región viva y pila de capas de `@zealakit/ui-engine`, y paquetes de mensajes Prebuilt EN/VI/zh-CN. | `packages/react/src/a11y/`, `packages/react/src/announcements/`, `packages/react/src/components/prebuilt/messages/` |

---

## 5. Non-Functional Requirements

1. **Rendimiento de Renderizado y Algorítmico**
   - Suscripciones granulares por celda mediante `useSyncExternalStore` + `subscribeCell`: las ediciones de datos de una sola celda, pegados, cortes y deshacer solo re-renderizan las celdas afectadas; las actualizaciones de solo borrador no re-renderizan las celdas que no están en edición.
   - La diferenciación de rangos por banderas de bits (`inRange`, `isAnchor`, `edges`) se ejecuta en `O(min(observed, changed region))`.
   - `updateView({ rows })` y `patchRows` toman una ruta rápida `O(replaced rows)` cuando coinciden la longitud, los IDs y el orden.
   - Copiar/cortar/pegar en portapapeles aplica `maxCells` (por defecto `100,000`) de antemano; la validación por celda al pegar utiliza concurrencia acotada (`pasteValidationConcurrency`, por defecto `16`).
2. **Tamaño del Paquete y Tree-Shaking**
   - El tamaño combinado comprimido con gzip de todos los archivos `.js` en `packages/{core,dom,react}/dist` debe mantenerse dentro de **`170,890` bytes gzip ± 2%** (**`174,307` bytes máx.** según `scripts/size-budget.json` y `scripts/check-size.ts`).
   - El paquete debe mantener `"sideEffects": false` y superar la verificación de tree-shaking en producción con Vite en paquetes Hooks-only, Base-only, Prebuilt-only y Mixed-API (`scripts/validate-tree-shaking.ts`).
3. **Seguridad y Límites Seguros del DOM**
   - El texto de hoja de cálculo copiado/cortado admite `formulaGuard` (Prebuilt usa `"prefix-quote"` por defecto) para neutralizar los caracteres iniciales `=`, `+`, `-`, `@`, `\t`, `\r` en valores de cadena preservando los tipos numéricos.
   - Cero sumideros de inyección HTML en `packages/` y `examples/`: `scripts/check-html-sinks.ts` bloquea `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")` y `style.cssText`.
   - Los mensajes de `GridError` / `GridRangeError` nunca incrustan IDs de fila o columna (`details` transporta los IDs estructurados).
   - `sanitizeLayoutState` nunca lanza excepciones con JSON no confiable, descarta claves de contaminación de prototipos (`__proto__`) y limita el tamaño de la carga útil del diseño.
4. **Arquitectura, Aislamiento y Portabilidad**
   - DAG de dominios estricto aplicado por `scripts/check-domains.ts`.
   - Aislamiento entre componentes (Rule X36) aplicado por `scripts/check-isolation.mjs` (sin referencias a componentes hermanos `@zealakit/*` distintos de `@zealakit/ui-engine`).
   - Fugas de rutas internas del espacio de trabajo bloqueadas por `scripts/check-internal-leak.ts`.
   - Nombres de archivo fuente en kebab-case aplicados por `scripts/check-file-names.ts`.
   - Las dependencias peer externas (`react`, `react-dom`, `@zealakit/ui-engine`) nunca deben empaquetarse en `dist/`.

---

## 6. Release Scope (`v1.0.0-beta.1`) vs. Deferred Scope

| En alcance (`v1.0.0-beta.1`) | Diferido explícitamente / Fuera de alcance |
| --- | --- |
| API pública de tres capas `@zealakit/datagrid-react` + `core` y `dom` integrados | Publicar `@zealakit/datagrid-vue` / `@zealakit/datagrid-svelte` (según `AGENTS.md` / `.changeset/README.md`; véase Sección 8) |
| Portapapeles TSV + subconjunto HTML `<table>` sin DOM (`parseClipboardHtml` / `serializeClipboardHtml`) | Formatos de portapapeles binarios/XML exclusivos de Rich/Excel; escritor de archivos XLSX integrado (las aplicaciones usan `getDataGridExportMatrix`) |
| Rango rectangular único `{ anchor, focus }` | Selección multirango / de rangos disjuntos |
| Historial de operaciones en memoria (límite `100`), con comprobación de conflictos | Historial colaborativo, persistente o de viaje en el tiempo |
| Ranura `DataGridEditor` por celda + integración con `createLayer` | Decisión final de ubicación de la capa del editor flotante (ADR 0006 sigue en estado Open) |
| Modelo de editabilidad y capacidades (`editable`, `selectable`, `rangeSelectable`, `isCellEditable`, `aria-readonly`) | Modelo separado de capacidades ARIA para estado `disabled` |
| Helper de interoperabilidad `fromTanStackTable` | Adaptador completo dedicado para TanStack Table (ADR 0007 Deferred) |
| Módulos `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columns`, `rows`, `fill`, `data-source` | `crossPageNavigation: "turn-page"`, ordenación de grupos por agregado, pie de grupo fijo, salto a celda no vacía consciente de datos |

---

## 7. Acceptance Criteria & Phase 13 Release Readiness

### 7.1 Automated Release Gates

Todas las comprobaciones en el [`package.json`](../../../package.json) raíz deben pasar antes del lanzamiento:
1. **`pnpm check`**: ejecuta `pnpm build`, `pnpm typecheck`, `pnpm test` (suite unitaria/jsdom de Vitest), `pnpm check:isolation`, `pnpm test:scripts`, `pnpm lint` (`oxlint`), `pnpm format:check` (`oxfmt`), `pnpm check:domains`, `pnpm validate:package`, `pnpm api:check` (`@microsoft/api-extractor` frente a `packages/react/etc/public-api.d.ts`), `pnpm size:check`, `pnpm readme:check`, `pnpm check:local-engine`, `pnpm check:html-sinks`, `pnpm check:engine-usage`, `pnpm check:internal-leak` y `pnpm check:file-names`.
2. **Puertas RC adicionales**: `pnpm validate:tree-shaking` (verificación DCE de Vite), `pnpm test:browser` (Vitest browser + Playwright), `pnpm compat` (matriz de compatibilidad React/TypeScript), `pnpm bench` (benchmarks de core + React) y `pnpm release:check` (validación de tarball y manifiesto en `scripts/publish.ts`).

### 7.2 Known Phase 13 Gaps & Trade-offs

- **Matriz manual de lectores de pantalla e IME sin ejecutar:** [`docs/specs/a11y-matrix/a11y-matrix.es-ES.md`](../a11y-matrix/a11y-matrix.es-ES.md) enumera escenarios de NVDA, JAWS, VoiceOver (macOS/iOS), TalkBack y Safari/Firefox CJK + Telex vietnamita con estado `not run`.
- **Matriz de hidratación incompleta:** el [`README.md`](../../../README.md) raíz documenta que las matrices manuales de lectores de pantalla e hidratación SSR no están completas para `v1.0.0-beta.1`.
- **Prueba de navegador limitada a Chrome:** `packages/react/tests/browser/grid.browser.test.tsx:91` utiliza `it.skipIf(!navigator.userAgent.includes("Chrome"))`.
- **Compromisos de teclado y puntero:** `Tab`/`Shift+Tab` se mantienen dentro de la cuadrícula por defecto (`tabBehavior: "exit"` es opcional); el autoscroll al arrastrar con puntero es opcional mediante `useDataGridAutoScroll`.

---

## 8. Discrepancies & Follow-ups

Las siguientes discrepancias se observaron durante la auditoría inicial y **han sido remediadas** (política multi-adaptador `1.0.0-beta.1`):

1. **`scripts/check-local-engine.ts` frente a `packages/react/package.json` y `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` falla si algún paquete incluye `@zealakit/ui-engine` en `peerDependencies`, lo que contradice directamente `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` y `scripts/validate-package.ts:206-210` (que exigen `@zealakit/ui-engine` en `peerDependencies`). Además, `packages/vue`, `packages/svelte` y `packages/vanilla` importan `@zealakit/ui-engine` en `src/` pero solo lo listan en `devDependencies`, no en `peerDependencies`.
2. **`scripts/check-engine-usage.ts` exige `@zealakit/ui-engine` en `packages/dom/src`**: `scripts/check-engine-usage.ts:5` incluye `"dom"` en `REQUIRED_PACKAGES`, pero `packages/dom/src` no contiene ninguna importación de `@zealakit/ui-engine`.
3. **Publicabilidad de los adaptadores Vue / Svelte / Vanilla**: `AGENTS.md` (líneas 24, 31, 61) y `.changeset/README.md` afirman que solo `@zealakit/datagrid-react` es publicable mientras que Vue/Svelte son privados/no publicables, mientras que `packages/{vue,svelte,vanilla}/package.json` establecen `"private": false`, `"version": "1.0.0-beta.1"` y `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` afirma que Vue y Svelte deben ser publicables; `scripts/publish.ts:8-13` empaqueta/publica los cuatro adaptadores; y `artifacts/` contiene tarballs `1.0.0-beta.1.tgz` para los cuatro.
4. **La sección "Scope and limitations" del `README.md` raíz está desfasada respecto a las funciones implementadas**: `README.md:115-118` afirma que no hay ordenación, filtrado, paginación, virtualizador, portapapeles HTML ni controlador de relleno integrados, mientras que todos ellos están implementados y exportados en `packages/react/src/index.ts`.
5. **Falta el código de error `DG0012` en `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` define `DG0012` (orden de parche de fila inválido, lanzado en `packages/core/src/view/row-patch.ts:56,63`), pero `packages/core/README.md:375-387` se detiene en `DG0011`.
6. **La tabla de módulos en `packages/core/README.md` está incompleta**: `packages/core/README.md:32-45` documenta 12 carpetas de dominio y omite 6 carpetas activas (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) presentes en `packages/core/src/`, `packages/core/package.json` y `scripts/check-domains.ts`.
7. **Redacción del modelo de capacidades en `AGENTS.md` y `packages/core/README.md`**: `AGENTS.md:31-32,211` y `packages/core/README.md:425-426` afirman que no existe ningún modelo de capacidades disabled/read-only, mientras que `capabilities`, `isCellEditable`, `setCapabilities` y `aria-readonly` están implementados y documentados en `packages/core/README.md:77-119` y `packages/react/CHANGELOG.md:38-45` (solo falta un modelo separado de estado/ARIA `disabled`).
8. **Alias de prop `grid` obsoleto en Prebuilt `DataGrid`**: `AGENTS.md:161-163` menciona un alias `grid` obsoleto en `DataGrid`, pero `packages/react/src/components/prebuilt/data-grid.tsx` y `props-types.ts` solo aceptan `instance`.
