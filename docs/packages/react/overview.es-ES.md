# @zealakit/datagrid-react

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

El adaptador de React para Zealakit Data Grid (Zealagrid). Proporciona comportamiento de interacción tipo hoja de cálculo — selección, rangos, edición, navegación por teclado, portapapeles y deshacer/rehacer — mientras deja los datos, el marcado, los editores y el estilo visual en manos de la aplicación.

El motor principal (`@zealakit/datagrid`) y `@zealakit/ui-engine` (usado estrictamente para anuncios de accesibilidad live-region y apilamiento de superposiciones/Escape) son peer dependencies junto con React y React DOM. El runtime DOM compartido (`@zealakit/datagrid-dom`) es privado y se incluye automáticamente en este adaptador.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

Requisitos:

- React y React DOM `^18.0.0 || ^19.0.0`
- `@zealakit/ui-engine` `^1.0.0-beta.2` (anuncios de accesibilidad y capa de superposición)
- Empaquetador compatible con ESM o entorno Node
- `@zealakit/datagrid`, `@zealakit/ui-engine`, `react` y `react-dom` están declarados como peer dependencies

## Three API levels

| Nivel de API | Ideal para |
| --- | --- |
| **Prebuilt Components** | Obtener una tabla funcional con la mínima configuración. |
| **Base Components** | Construir diseños y comportamientos de tabla personalizados. |
| **Hooks & Functions** | Integrar el comportamiento de la tabla en componentes propios y lógica de aplicación. |

Los tres niveles usan la misma instancia de tabla, motor Core, estado, manejadores de interacción y ciclo de vida. Pasar de `DataGrid` a `Grid` o hooks no cambia el modelo subyacente.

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

No hay importaciones de subrutas soportadas (`/hooks`, `/components`, `/prebuilt`, `/utils`). Toda API pública y tipo público está disponible desde `@zealakit/datagrid-react`.

## Documentation

Comienza con Prebuilt Components. Pasa a Base Components o Hooks & Functions solo cuando necesites mayor control.

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — punto de partida recomendado
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — compone tu propia interfaz de tabla
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — estado, comandos y comportamiento personalizado
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — ejemplos prácticos para cada nivel de API
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — métodos de instancia, opciones, tipos y mapa de teclado

Relacionado:

- [Resumen del repositorio](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md)
- [Internos del motor Core](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md)
- [Guía de contribución](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Rendering untrusted data

Los valores de celda y encabezados se tratan como datos no confiables. Los renderizadores y editores integrados los muestran como texto (React escapa el texto por defecto), y ningún componente de tabla acepta `dangerouslySetInnerHTML` (se omite de todos los tipos de props personalizados). El adaptador nunca construye valores `href`, `src`, `action` o `style` a partir de datos de celda.

Los renderizadores personalizados (`cell`, `header`, editores) son tu código, así que mantenlo así: renderiza valores como React children, valida cualquier URL que construyas desde datos (permite `https:`/`mailto:` y rechaza `javascript:`), y nunca inyectes HTML desde valores de celda.

El texto copiado puede pegarse en hojas de cálculo, las cuales pueden ejecutar celdas que comiencen con `=`, `+`, `-` o `@` como fórmulas. El `DataGrid` preconstruido antepone una comilla a dicho texto por defecto (`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`); los hooks y Base Components usan `off` por defecto (`createDataGrid({ formulaGuard })`). Los números nunca se alteran y el valor tipado sobrevive a una copia y pegado interno. Los validadores y manejadores de confirmación reciben un `AbortSignal` (`context.signal`) que se aborta cuando el borrador es reemplazado, la sesión termina o la tabla se desecha, permitiendo cancelar llamadas de red. Copiar, cortar y pegar están acotados (100 000 celdas por defecto) e informan `too-large`.

## Quick tips for beginners & AI agents

- **Memoriza `columns`, `features` y callbacks** pasados a `<DataGrid>` (o eleva constantes fuera de tu componente) para evitar recreación innecesaria de instancias.
- **Pasa `onCellsChange`** siempre que habilites `clipboard` (cortar/pegar), `history` (deshacer/rehacer) o `fillHandle`.
- **Diseño de tabla fijo para redimensionar:** Añade `table-layout: fixed; width: 0; min-width: 100%;` a tu `<table>` para que los anchos de columna y los controles de redimensionado funcionen con precisión.
- **Auto-virtualización** se activa automáticamente cuando `rows.length > 1000`; pasa `features.virtualization: { height: 480, overscan: 5 }` para habilitar la virtualización en conjuntos de datos más pequeños.
- **Consulta la demostración ejecutable de 3 pestañas** en [`examples/react`](https://github.com/zealakit/datagrid/tree/main/examples/react) (`pnpm dev:react`) y el contrato completo para IA/profesionales en [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md).

## A note on data ownership

La tabla nunca muta tus `rows`. Suministra `rows` y `columns`, confirma los cambios mediante `onCellChange`/`onCellsChange` y actualiza tu propio estado. Para UI avanzada, crea una instancia con `createDataGrid` y pásala a Base Components o úsala mediante hooks.

Los módulos integrados cubren ordenación, filtrado, búsqueda, agrupación, filas en árbol, paginación, virtualización Fenwick, redimensionado de columnas/filas, portapapeles TSV/HTML, historial de deshacer/rehacer, controlador de relleno y serialización CSV/diseño. Consulta la [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) y el [resumen del repositorio](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md#scope-and-limitations) para conocer el alcance completo y las limitaciones.

## License

MIT
