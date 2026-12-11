# Zealakit Data Grid (Zealagrid)

[English](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid (**Zealagrid**) es una tabla de datos **headless-first con capacidades de hoja de cálculo** construida alrededor de un único motor independiente del framework. Ofrece navegación por teclado, selección de celdas y rangos, edición en línea con validación asíncrona, portapapeles TSV/HTML, historial undo/redo, controlador de relleno (fill handle), ordenación, filtrado, búsqueda, agrupación, filas en árbol, paginación, virtualización, redimensionamiento de columnas/filas y exportación CSV/layout, manteniendo tus datos, marcado, editores y estilos 100% bajo control de la aplicación.

Estado: **`1.0.0-beta.3` — versión preliminar beta; las APIs pueden cambiar hasta `1.0.0`.**

> **Note**
> `@zealakit/datagrid` y sus adaptadores (`react`, `vue`, `svelte`, `vanilla`) no incluyen temas CSS obligatorios ni mutan nunca tu arreglo `rows`. Instala `@zealakit/datagrid`, el adaptador de tu framework y `@zealakit/ui-engine`.

## Packages (`v1.0.0-beta.3`)

Instala `@zealakit/datagrid` para uso headless o instala el adaptador de tu framework junto con `@zealakit/datagrid` y `@zealakit/ui-engine` (usado únicamente para anuncios de accesibilidad live-region y apilamiento de overlays/Escape — cero estilos):

| Paquete | Stack | Instalación | Guía y AI Skill |
| --- | --- | --- | --- |
| [`@zealakit/datagrid`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md) | Headless Core (TS/JS) | `pnpm add @zealakit/datagrid` | [Core Guide](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md) |
| [`@zealakit/datagrid-react`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) | React 18 & 19 | `pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine` | [React Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) |
| [`@zealakit/datagrid-vue`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.es-ES.md) | Vue 3.5+ | `pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine` | [Vue Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) |
| [`@zealakit/datagrid-svelte`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md) | Svelte 5 | `pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine` | [Svelte Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) |
| [`@zealakit/datagrid-vanilla`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.es-ES.md) | Vanilla DOM / TS | `pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine` | [Vanilla Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md) |

## Three Progressive API Levels

Cada adaptador de framework expone las mismas tres capas sobre una única instancia compartida del motor:

| Nivel de API | Ideal para |
| --- | --- |
| **1. Prebuilt `<DataGrid>`** | Una tabla funcional en 60 segundos con valores predeterminados y banderas de funciones. |
| **2. Base `<Grid*>` Components** | Control total sobre el marcado, los estilos (Tailwind, shadcn/ui, CSS) y editores personalizados. |
| **3. Hooks / Composables / Runes / Imperative** | Suscripciones reactivas directas, barras de herramientas personalizadas e integración headless. |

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

¿Buscas Vue, Svelte o Vanilla DOM? Ve directamente a [`docs/packages/vue/overview.es-ES.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.es-ES.md), [`docs/packages/svelte/overview.es-ES.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md) o [`docs/packages/vanilla/overview.es-ES.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.es-ES.md).

## Key Concepts

- **Identidad estable de celdas:** Cada celda es `{ rowId, columnId }`, derivada de `getRowId` y los IDs de columna — nunca un índice de arreglo.
- **Una instancia por grid:** Existe como máximo una celda activa, un rango de selección y una sesión de edición por instancia. Prebuilt, Base y las UIs de hooks/composables comparten la misma instancia.
- **Los borradores no son datos:** La edición guarda `initialValue` y `draftValue` dentro de la sesión. Tus filas solo se actualizan cuando `onCellChange` o `onCellsChange` confirma los cambios.
- **Edición explícita:** La validación síncrona/asíncrona se ejecuta antes de confirmar (con cancelación por `AbortSignal`). La tabla nunca confirma en silencio al perder foco, desmontarse o desplazarse.
- **Datos y estilos propiedad de la aplicación:** La tabla nunca muta tus filas ni incluye temas CSS obligatorios.
- **Pipeline modular integrado:** Activa según necesites `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, caché de bloques en servidor `dataSource`, virtualización Fenwick `virtualization`, `clipboard`, `history`, `fillHandle` y exportación CSV/layout.

## Runnable Examples

Cada ejemplo es una muestra completa con 3 pestañas (Prebuilt, Base + Validación personalizada y Benchmark de 1,000+ filas):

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

- [React Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) · [Prebuilt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)
- [Vue Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.es-ES.md)
- [Svelte Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.es-ES.md)
- [Vanilla Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.es-ES.md)

### AI Skills & Technical Specs

- AI Skills por framework: [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) · [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) · [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) · [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)
- Arquitectura y especificaciones: [`docs/specs/brd/brd.es-ES.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/brd/brd.es-ES.md) · [`docs/specs/spec/spec.es-ES.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/spec/spec.es-ES.md) · [`docs/specs/a11y-matrix/a11y-matrix.es-ES.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/a11y-matrix/a11y-matrix.es-ES.md) · [`docs/packages/core/overview.es-ES.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md)
- Contribución y benchmarks: [`CONTRIBUTING.md`](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md) · [`AGENTS.md`](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) · [`benchmarks/README.md`](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)

## Scope and Limitations

- **Incluido:** 4 adaptadores públicos (`react`, `vue`, `svelte`, `vanilla`), pipeline modular de filas/columnas (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`), caché de bloques en servidor (`dataSource`), virtualización Fenwick integrada (`useDataGridVirtualizer` y auto-virtualización en Prebuilt por encima de 1,000 filas), portapapeles TSV y HTML `<table>` con protección de fórmulas, deshacer/rehacer basado en operaciones, controlador de relleno, redimensionamiento de columnas/filas, interoperabilidad con TanStack Table y serialización CSV/layout.
- **Fuera de alcance en `v1.0.0-beta.3`:** Escritor binario XLSX integrado (las apps generan XLSX mediante `getDataGridExportMatrix`), selección de múltiples rangos, historial colaborativo/persistente (solo undo/redo en memoria) y combinar `grouping` + `tree` simultáneamente (`DG0011`).

## License

MIT
